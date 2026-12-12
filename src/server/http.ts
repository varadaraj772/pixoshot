import { NextResponse } from 'next/server';
import { BYOK_COOKIE_NAME, decryptByokPayload } from '../app/lib/byokCookie';
import { serverApiKey } from './providerEnv';
import type { ProviderId } from '../types/providers';

export { serverApiKey } from './providerEnv';

/** Error that route handlers convert to a JSON `{ detail }` response. */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly extra: Record<string, unknown> = {}
  ) {
    super(message);
  }
}

export const MAX_UPLOAD_BYTES =
  Number.parseInt(process.env.MAX_UPLOAD_BYTES || '', 10) || 20 * 1024 * 1024;

/** Cap for a whole multipart request, enforced before the body is buffered. */
export const MAX_REQUEST_BYTES =
  Number.parseInt(process.env.MAX_REQUEST_BYTES || '', 10) || 40 * 1024 * 1024;

export function formatBytes(bytes: number): string {
  return `${Math.max(1, Math.floor(bytes / (1024 * 1024)))}MB`;
}

export function errorResponse(error: unknown): NextResponse {
  if (error instanceof HttpError) {
    return NextResponse.json({ detail: error.message, ...error.extra }, { status: error.status });
  }
  if (error instanceof TypeError && /Content-Type|form ?data|multipart/i.test(error.message)) {
    return NextResponse.json({ detail: 'Expected a multipart/form-data request body.' }, { status: 400 });
  }
  const message = error instanceof Error ? error.message : 'Unexpected error';
  console.error('Unhandled API error:', error);
  return NextResponse.json({ detail: message }, { status: 500 });
}

function cookieValue(request: Request, name: string): string {
  const header = request.headers.get('cookie') || '';
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return '';
}

/** Key from the encrypted httpOnly BYOK cookie, else an optional server-side key. Never from the request body. */
export function resolveApiKey(request: Request, provider: ProviderId, modelId?: string): string {
  const fromCookie = decryptByokPayload(cookieValue(request, BYOK_COOKIE_NAME))[provider];
  const key = fromCookie || serverApiKey(provider);
  if (!key) {
    throw new HttpError(
      401,
      `API key is required for provider '${provider}'${modelId ? ` (model '${modelId}')` : ''}. Add your API key in Settings.`,
      { provider }
    );
  }
  return key;
}

/** Reads the BYOK cookie without falling back to a server key. */
export function byokKeyFromRequest(request: Request, provider: ProviderId): string | null {
  const fromCookie = decryptByokPayload(cookieValue(request, BYOK_COOKIE_NAME))[provider];
  return fromCookie || null;
}

export function parseBool(value: FormDataEntryValue | null | undefined, fallback = false): boolean {
  if (value === null || value === undefined) return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).trim().toLowerCase());
}

export function formString(form: FormData, name: string): string | undefined {
  const value = form.get(name);
  return typeof value === 'string' ? value : undefined;
}

export function formFiles(form: FormData, ...names: string[]): File[] {
  const files: File[] = [];
  for (const name of names) {
    for (const value of form.getAll(name)) {
      if (typeof value !== 'string' && value.size >= 0) files.push(value);
    }
  }
  return files;
}

/**
 * Parse a multipart body with a hard byte cap. `request.formData()` buffers the whole body
 * before any per-file check, so an oversized request is rejected from `Content-Length` or
 * by aborting the stream as soon as the limit is crossed.
 */
export async function readFormData(
  request: Request,
  limit = MAX_REQUEST_BYTES
): Promise<FormData> {
  const contentType = request.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('multipart/form-data')) {
    throw new HttpError(400, 'Expected a multipart/form-data request body.');
  }

  const declared = Number(request.headers.get('content-length') || 0);
  if (Number.isFinite(declared) && declared > limit) {
    throw new HttpError(413, `Request body must be smaller than ${formatBytes(limit)}.`);
  }
  if (!request.body) return request.formData();

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel().catch(() => {});
      throw new HttpError(413, `Request body must be smaller than ${formatBytes(limit)}.`);
    }
    chunks.push(value);
  }

  const blob = new Blob(chunks as BlobPart[], { type: contentType });
  return new Response(blob, { headers: { 'content-type': contentType } }).formData();
}

export interface UploadedImage {
  bytes: Buffer;
  mimeType: string;
  filename: string;
}

const IMAGE_SIGNATURES: ReadonlyArray<{ mimeType: string; matches: (bytes: Buffer) => boolean }> = [
  {
    mimeType: 'image/png',
    matches: (bytes) =>
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a,
  },
  {
    mimeType: 'image/jpeg',
    matches: (bytes) => bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  },
  {
    mimeType: 'image/webp',
    matches: (bytes) =>
      bytes.length >= 12 &&
      bytes.toString('ascii', 0, 4) === 'RIFF' &&
      bytes.toString('ascii', 8, 12) === 'WEBP',
  },
];

/** Identify an image from its magic bytes. The request's declared Content-Type is not trusted. */
export function sniffImageMimeType(bytes: Buffer): string | null {
  return IMAGE_SIGNATURES.find((signature) => signature.matches(bytes))?.mimeType ?? null;
}

/** Validate an uploaded file is a real PNG/JPEG/WebP under the size limit and read it. */
export async function readImageUpload(file: File, label = 'Each image'): Promise<UploadedImage> {
  if (!(file.type || '').startsWith('image/')) {
    throw new HttpError(400, 'All uploaded files must be images.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new HttpError(400, `${label} must be smaller than ${formatBytes(MAX_UPLOAD_BYTES)}.`);
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  const mimeType = sniffImageMimeType(bytes);
  if (!mimeType) {
    throw new HttpError(400, `${label} must be a PNG, JPEG, or WebP image.`);
  }
  return {
    bytes,
    mimeType,
    filename: file.name || 'uploaded_image.jpg',
  };
}

interface RateBucket {
  times: number[];
  lastSeen: number;
}

const rateBuckets = new Map<string, RateBucket>();
const MAX_RATE_BUCKETS = 5000;
const STALE_BUCKET_SECONDS = 60 * 60;

function sweepRateBuckets(now: number): void {
  for (const [key, bucket] of rateBuckets) {
    if (now - bucket.lastSeen > STALE_BUCKET_SECONDS) rateBuckets.delete(key);
  }
  if (rateBuckets.size > MAX_RATE_BUCKETS) {
    const oldest = [...rateBuckets.entries()]
      .sort((a, b) => a[1].lastSeen - b[1].lastSeen)
      .slice(0, Math.ceil(rateBuckets.size / 4));
    for (const [key] of oldest) rateBuckets.delete(key);
  }
}

/** Fixed-window limiter kept in process memory. Idle buckets are swept so the map stays bounded. */
export function enforceRateLimit(key: string, limit: number, windowSeconds: number): void {
  const now = Date.now() / 1000;
  let bucket = rateBuckets.get(key);
  if (!bucket) {
    if (rateBuckets.size >= MAX_RATE_BUCKETS) sweepRateBuckets(now);
    bucket = { times: [], lastSeen: now };
    rateBuckets.set(key, bucket);
  }
  bucket.times = bucket.times.filter((time) => time >= now - windowSeconds);
  bucket.lastSeen = now;
  if (bucket.times.length >= limit) {
    throw new HttpError(429, 'Too many requests. Please wait a moment and try again.', {
      retry_after_seconds: Math.max(1, Math.ceil(windowSeconds - (now - (bucket.times[0] ?? now)))),
    });
  }
  bucket.times.push(now);
}

/** Test helper: clear every rate-limit bucket. */
export function resetRateLimits(): void {
  rateBuckets.clear();
}

/**
 * Client address for rate limiting.
 *
 * Behind a trusted proxy (`TRUST_PROXY=1`, or Vercel), the first `X-Forwarded-For` hop is the
 * client. Otherwise the last hop is used: a client can prepend a fake value, but the nearest
 * proxy appends the address it saw. With no proxy headers all direct callers share one bucket.
 */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for') || '';
  const hops = forwarded
    .split(',')
    .map((hop) => hop.trim())
    .filter(Boolean);
  const trustProxy =
    ['1', 'true', 'yes', 'on'].includes((process.env.TRUST_PROXY ?? '').toLowerCase()) ||
    Boolean(process.env.VERCEL);
  const ip = trustProxy ? hops[0] : hops[hops.length - 1];
  return ip || request.headers.get('x-real-ip')?.trim() || 'direct';
}

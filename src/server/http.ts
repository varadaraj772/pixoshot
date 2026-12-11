import { NextResponse } from 'next/server';
import { BYOK_COOKIE_NAME, decryptByokPayload } from '../app/lib/byokCookie';
import type { ProviderId } from '../types/providers';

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

const SERVER_KEY_ENV: Record<ProviderId, string> = {
  gemini: 'GOOGLE_AI_API_KEY',
  openai: 'OPENAI_API_KEY',
  bfl: 'BFL_API_KEY',
  xai: 'XAI_API_KEY',
  bytedance: 'BYTEPLUS_API_KEY',
  fal: 'FAL_KEY',
  ideogram: 'IDEOGRAM_API_KEY',
  luma: 'LUMA_API_KEY',
  kling: 'KLING_API_KEY',
  foundry: 'FOUNDRY_API_KEY',
  qwen: 'DASHSCOPE_API_KEY',
};

function allowServerFallback(): boolean {
  const raw = (process.env.ALLOW_SERVER_FALLBACK_KEYS ?? 'false').trim().toLowerCase();
  return ['1', 'true', 'yes', 'on'].includes(raw);
}

export function serverApiKey(provider: ProviderId): string | null {
  if (!allowServerFallback()) return null;
  const value = (process.env[SERVER_KEY_ENV[provider]] || '').trim();
  if (!value || value.startsWith('your_')) return null;
  return value;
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
      `API key is required for provider '${provider}'${modelId ? ` (model '${modelId}')` : ''}. Add your API key in Settings.`
    );
  }
  return key;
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

export interface UploadedImage {
  bytes: Buffer;
  mimeType: string;
  filename: string;
}

/** Validate an uploaded file is an image under the size limit and read it. */
export async function readImageUpload(file: File, label = 'Each image'): Promise<UploadedImage> {
  if (!(file.type || '').startsWith('image/')) {
    throw new HttpError(400, 'All uploaded files must be images.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new HttpError(400, `${label} must be smaller than ${Math.floor(MAX_UPLOAD_BYTES / (1024 * 1024))}MB.`);
  }
  return {
    bytes: Buffer.from(await file.arrayBuffer()),
    mimeType: file.type || 'image/jpeg',
    filename: file.name || 'uploaded_image.jpg',
  };
}

const rateBuckets = new Map<string, number[]>();

export function enforceRateLimit(key: string, limit: number, windowSeconds: number): void {
  const now = Date.now() / 1000;
  const bucket = (rateBuckets.get(key) || []).filter((t) => t >= now - windowSeconds);
  if (bucket.length >= limit) {
    rateBuckets.set(key, bucket);
    throw new HttpError(429, 'Too many requests. Please wait a moment and try again.');
  }
  bucket.push(now);
  rateBuckets.set(key, bucket);
}

export function clientIp(request: Request): string {
  return (request.headers.get('x-forwarded-for') || '').split(',')[0]?.trim() || 'unknown';
}

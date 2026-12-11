/** Small shared helpers for provider REST calls (internal). */

export function isTimeoutError(err: unknown): boolean {
  return err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export function toBlob(bytes: Uint8Array, type: string): Blob {
  return new Blob([bytes as BlobPart], { type });
}

export function b64encode(bytes: Uint8Array): string {
  return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64');
}

export function b64decode(text: string): Uint8Array {
  return new Uint8Array(Buffer.from(text, 'base64'));
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const MAX_DOWNLOAD_BYTES = 40 * 1024 * 1024;

/** True when the URL is https and does not point at localhost or a private address literal. */
export function isSafeRemoteUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:') return false;
  const host = url.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.internal') || host.endsWith('.local')) return false;
  if (host.includes(':')) return false; // IPv6 literal
  const ipv4 = host.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) {
      return false;
    }
  }
  return true;
}

/** Download an image a provider returned by URL. Provider-controlled, so https only and size capped. */
export async function downloadImage(url: string, timeoutMs = 60_000): Promise<{ data: Uint8Array; mimeType: string }> {
  if (!isSafeRemoteUrl(url)) throw new Error('Provider returned an unsafe image URL');
  const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), redirect: 'error' });
  if (!response.ok) throw new Error(`Image download failed (${response.status})`);
  const declared = Number(response.headers.get('content-length') ?? 0);
  if (declared > MAX_DOWNLOAD_BYTES) throw new Error('Provider image is too large');
  const data = new Uint8Array(await response.arrayBuffer());
  if (data.byteLength > MAX_DOWNLOAD_BYTES) throw new Error('Provider image is too large');
  const type = (response.headers.get('content-type') || '').split(';')[0]!.trim();
  return { data, mimeType: type.startsWith('image/') ? type : 'image/png' };
}

/** Map an HTTP status from a provider to the status our API reports. */
export function mapProviderStatus(status: number): number {
  return [401, 403].includes(status) ? 401 : status === 429 ? 429 : 502;
}

export function isRetryableStatus(status: number): boolean {
  return [429, 500, 502, 503, 504].includes(status);
}

/** Pixel size for a ratio at a target area, snapped to a multiple and clamped to a pixel range. */
export function sizeForRatio(
  aspectRatio: string,
  targetArea: number,
  opts: { multiple: number; minPixels: number; maxPixels: number; maxEdge?: number },
): [number, number] {
  const [rw, rh] = aspectRatio.split(':').map(Number);
  const ratio = rw && rh ? rw / rh : 1;
  const snap = (value: number) => Math.max(opts.multiple, Math.round(value / opts.multiple) * opts.multiple);
  let width = snap(Math.sqrt(targetArea * ratio));
  let height = snap(Math.sqrt(targetArea / ratio));
  const maxEdge = opts.maxEdge ?? Infinity;
  width = Math.min(width, maxEdge);
  height = Math.min(height, maxEdge);
  while (width * height < opts.minPixels) {
    width += opts.multiple;
    height += opts.multiple;
  }
  while (width * height > opts.maxPixels) {
    width -= opts.multiple;
    height -= opts.multiple;
  }
  return [width, height];
}

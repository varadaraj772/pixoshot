// @vitest-environment node
import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import {
  HttpError,
  readFormData,
  readImageUpload,
  sniffImageMimeType,
} from '../../server/http';
import { clientIp, enforceRateLimit, resetRateLimits } from '../../server/rateLimit';
import { encryptByokPayload, isByokCookieTooLarge } from '../../app/lib/byokCookie';

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]);
const WEBP = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x04, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);

async function formRequest(fields: Record<string, string> = {}): Promise<Request> {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  const serialized = new Response(form);
  const contentType = serialized.headers.get('content-type');
  const body = await serialized.arrayBuffer();
  return new Request('http://localhost/api/test', {
    method: 'POST',
    headers: contentType ? { 'content-type': contentType } : undefined,
    body,
  });
}

describe('multipart request limits', () => {
  it('parses a multipart body under the cap', async () => {
    const parsed = await readFormData(await formRequest({ hello: 'world' }), 1024 * 1024);
    expect(parsed.get('hello')).toBe('world');
  });

  it('rejects a declared Content-Length above the cap before parsing', async () => {
    const request = new Request('http://localhost/api/test', {
      method: 'POST',
      headers: {
        'content-type': 'multipart/form-data; boundary=x',
        'content-length': '999999',
      },
      body: 'small',
    });
    await expect(readFormData(request, 1024)).rejects.toMatchObject({ status: 413 });
  });

  it('aborts the stream once the cap is crossed', async () => {
    const request = new Request('http://localhost/api/test', {
      method: 'POST',
      headers: { 'content-type': 'multipart/form-data; boundary=x' },
      body: 'x'.repeat(4096),
    });
    await expect(readFormData(request, 32)).rejects.toMatchObject({ status: 413 });
  });

  it('rejects non-multipart bodies', async () => {
    const request = new Request('http://localhost/api/test', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    });
    await expect(readFormData(request)).rejects.toMatchObject({ status: 400 });
  });
});

describe('upload MIME sniffing', () => {
  it('identifies PNG, JPEG and WebP signatures', () => {
    expect(sniffImageMimeType(Buffer.from(PNG))).toBe('image/png');
    expect(sniffImageMimeType(Buffer.from(JPEG))).toBe('image/jpeg');
    expect(sniffImageMimeType(Buffer.from(WEBP))).toBe('image/webp');
  });

  it('does not trust a declared image type for non-image bytes', () => {
    expect(sniffImageMimeType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBeNull();
  });

  it('rejects an SVG upload that claims to be an image', async () => {
    const file = new File(['<svg onload="alert(1)"></svg>'], 'attack.svg', { type: 'image/svg+xml' });
    await expect(readImageUpload(file)).rejects.toMatchObject({ status: 400 });
  });

  it('uses the sniffed MIME type instead of the declared one', async () => {
    const file = new File([PNG as BlobPart], 'photo.jpg', { type: 'image/jpeg' });
    const upload = await readImageUpload(file);
    expect(upload.mimeType).toBe('image/png');
  });
});

describe('rate limiting', () => {
  beforeEach(() => resetRateLimits());

  it('allows requests up to the limit and then returns 429', async () => {
    await enforceRateLimit('test:ip', 2, 60);
    await enforceRateLimit('test:ip', 2, 60);
    await expect(enforceRateLimit('test:ip', 2, 60)).rejects.toBeInstanceOf(HttpError);
    try {
      await enforceRateLimit('test:ip', 2, 60);
    } catch (error) {
      expect((error as HttpError).status).toBe(429);
      expect((error as HttpError).extra.retry_after_seconds).toBeGreaterThan(0);
    }
  });

  it('reset clears every bucket', async () => {
    await enforceRateLimit('test:reset', 1, 60);
    await expect(enforceRateLimit('test:reset', 1, 60)).rejects.toBeInstanceOf(HttpError);
    resetRateLimits();
    await expect(enforceRateLimit('test:reset', 1, 60)).resolves.toBeUndefined();
  });
});

describe('clientIp', () => {
  const original = process.env.TRUST_PROXY;

  afterEach(() => {
    if (original === undefined) delete process.env.TRUST_PROXY;
    else process.env.TRUST_PROXY = original;
  });

  it('uses the last hop when the proxy is not trusted', () => {
    delete process.env.TRUST_PROXY;
    const request = new Request('http://localhost', {
      headers: { 'x-forwarded-for': '1.1.1.1, 2.2.2.2' },
    });
    expect(clientIp(request)).toBe('2.2.2.2');
  });

  it('uses the first hop behind a trusted proxy', () => {
    process.env.TRUST_PROXY = 'true';
    const request = new Request('http://localhost', {
      headers: { 'x-forwarded-for': '1.1.1.1, 2.2.2.2' },
    });
    expect(clientIp(request)).toBe('1.1.1.1');
  });

  it('falls back to x-real-ip and then a shared bucket', () => {
    delete process.env.TRUST_PROXY;
    expect(clientIp(new Request('http://localhost', { headers: { 'x-real-ip': '3.3.3.3' } }))).toBe('3.3.3.3');
    expect(clientIp(new Request('http://localhost'))).toBe('direct');
  });
});

describe('BYOK cookie size guard', () => {
  it('stays under the limit for a normal payload', () => {
    const value = encryptByokPayload({ gemini: 'a'.repeat(64), openai: 'b'.repeat(64) });
    expect(isByokCookieTooLarge(value)).toBe(false);
  });

  it('flags a payload a browser would drop', () => {
    const value = encryptByokPayload({
      gemini: 'a'.repeat(2000),
      openai: 'b'.repeat(2000),
      bfl: 'c'.repeat(2000),
      xai: 'd'.repeat(2000),
    });
    expect(isByokCookieTooLarge(value)).toBe(true);
  });
});

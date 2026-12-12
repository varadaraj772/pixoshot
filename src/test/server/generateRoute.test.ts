// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { POST } from '../../app/api/generate/route';
import { POST as improvePrompt } from '../../app/api/improve-prompt/route';
import { BYOK_COOKIE_NAME, encryptByokPayload } from '../../app/lib/byokCookie';
import { resetRateLimits } from '../../server/rateLimit';

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0, 0, 0]);

async function generateRequest(
  overrides: { preset?: string; template?: string; bytes?: Uint8Array; type?: string; cookie?: string } = {}
): Promise<Request> {
  const form = new FormData();
  form.append('preset', overrides.preset ?? 'studio');
  form.append('template_id', overrides.template ?? 'ecommerce');
  form.append('image_count', '1');
  form.append(
    'images',
    new File([(overrides.bytes ?? PNG) as BlobPart], 'product.png', { type: overrides.type ?? 'image/png' })
  );
  const serialized = new Response(form);
  const contentType = serialized.headers.get('content-type');
  const headers: Record<string, string> = {};
  if (contentType) headers['content-type'] = contentType;
  if (overrides.cookie) headers.cookie = overrides.cookie;
  return new Request('http://localhost/api/generate', {
    method: 'POST',
    headers,
    body: await serialized.arrayBuffer(),
  });
}

const geminiCookie = `${BYOK_COOKIE_NAME}=${encryptByokPayload({ gemini: 'test-key-not-used' })}`;

describe('POST /api/generate validation', () => {
  beforeEach(() => resetRateLimits());

  it('rejects an unknown preset before reading a key', async () => {
    const response = await POST(await generateRequest({ preset: 'not-a-preset' }));
    expect(response.status).toBe(400);
    const body = (await response.json()) as { detail: string };
    expect(body.detail).toContain('Unsupported preset');
  });

  it('returns 401 and names the provider when no key is configured', async () => {
    const response = await POST(await generateRequest());
    expect(response.status).toBe(401);
    const body = (await response.json()) as { detail: string; provider: string };
    expect(body.provider).toBe('gemini');
    expect(body.detail).toContain('API key is required');
  });

  it('rejects a file whose bytes are not a PNG, JPEG or WebP', async () => {
    const response = await POST(
      await generateRequest({
        cookie: geminiCookie,
        bytes: new TextEncoder().encode('<html>not an image</html>'),
        type: 'image/png',
      })
    );
    expect(response.status).toBe(400);
    const body = (await response.json()) as { detail: string };
    expect(body.detail).toContain('PNG, JPEG, or WebP');
  });

  it('rejects an oversized declared body with 413', async () => {
    const request = new Request('http://localhost/api/generate', {
      method: 'POST',
      headers: {
        'content-type': 'multipart/form-data; boundary=x',
        'content-length': String(1024 * 1024 * 1024),
      },
      body: 'x',
    });
    const response = await POST(request);
    expect(response.status).toBe(413);
  });

  it('rate limits repeated generation calls', async () => {
    resetRateLimits();
    for (let index = 0; index < 60; index += 1) {
      await POST(await generateRequest({ preset: 'not-a-preset' }));
    }
    const response = await POST(await generateRequest({ preset: 'not-a-preset' }));
    expect(response.status).toBe(429);
  });
});

describe('POST /api/improve-prompt', () => {
  beforeEach(() => resetRateLimits());

  it('explains that prompt polishing needs a Gemini key instead of a bare 401', async () => {
    const form = new FormData();
    form.append('prompt', 'A blue bottle on a white background');
    const serialized = new Response(form);
    const contentType = serialized.headers.get('content-type');
    const request = new Request('http://localhost/api/improve-prompt', {
      method: 'POST',
      headers: contentType ? { 'content-type': contentType } : undefined,
      body: await serialized.arrayBuffer(),
    });

    const response = await improvePrompt(request);
    expect(response.status).toBe(400);
    const body = (await response.json()) as { detail: string };
    expect(body.detail).toContain('Gemini API key');
    expect(body.detail).toContain('image generation still works');
  });
});

// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { upscaleImage } from '../app/services/upscaleService';

const asset = {
  id: 'up_0',
  url: 'data:image/png;base64,bmV3',
  mime_type: 'image/png',
  width: 4096,
  height: 4096,
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('upscaleService', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('uploads the source image and returns the first asset', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' })))
      .mockResolvedValueOnce(jsonResponse({ success: true, assets: [asset] }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await upscaleImage('data:image/png;base64,AQID', '4K', 'nano-banana-3');
    expect(result).toEqual(asset);

    const init = fetchMock.mock.calls[1]?.[1] as RequestInit;
    const form = init.body as FormData;
    expect(form.get('target')).toBe('4K');
    expect(form.get('model')).toBe('nano-banana-3');
    expect((form.get('images') as File).name).toBe('image');
  });

  it('surfaces the server detail on failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(new Response(new Blob(['x'])))
        .mockResolvedValueOnce(jsonResponse({ success: false, detail: 'Model does not support upscaling' }, 400))
    );
    await expect(upscaleImage('data:image/png;base64,AQID', '2K', 'gpt-image-2')).rejects.toThrow(
      'Model does not support upscaling'
    );
  });

  it('falls back to the HTTP status when the body is not JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(new Response(new Blob(['x'])))
        .mockResolvedValueOnce(new Response('bad gateway', { status: 502 }))
    );
    await expect(upscaleImage('data:image/png;base64,AQID', '8K', 'nano-banana-3')).rejects.toThrow(
      'Upscale failed (HTTP 502)'
    );
  });

  it('rejects a successful response with no assets', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(new Response(new Blob(['x'])))
        .mockResolvedValueOnce(jsonResponse({ success: true, assets: [] }))
    );
    await expect(upscaleImage('data:image/png;base64,AQID', '2K', 'nano-banana-3')).rejects.toThrow(
      'Upscale returned no image'
    );
  });
});

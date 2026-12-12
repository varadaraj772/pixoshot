// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { imageRecordToBlob } from '../app/lib/imageBlobs';

describe('imageRecordToBlob', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('returns the stored Blob without a network call', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const blob = new Blob(['bytes'], { type: 'image/png' });
    await expect(imageRecordToBlob({ blob })).resolves.toBe(blob);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('converts a legacy data URL on demand', async () => {
    const blob = new Blob(['legacy'], { type: 'image/jpeg' });
    vi.stubGlobal('fetch', vi.fn(async () => new Response(blob)));
    await expect(imageRecordToBlob({ url: 'data:image/jpeg;base64,bGVnYWN5' })).resolves.toBeInstanceOf(Blob);
  });

  it('rejects a record with no source', async () => {
    await expect(imageRecordToBlob({})).rejects.toThrow('Image data is unavailable');
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { db } from '../app/lib/dexie';
import {
  buildReferenceImage,
  createProductProfile,
  createThumbnailDataUrl,
  deleteProductProfile,
  duplicateProductProfile,
  getProductProfileWithImages,
  listProductProfiles,
  updateProductProfile,
  validateReferenceFile,
} from '../app/services/productProfileService';

describe('productProfileService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('validates reference file MIME types and size limits', () => {
    const validPng = new File([new Uint8Array([1, 2])], 'angle1.png', { type: 'image/png' });
    expect(validateReferenceFile(validPng)).toBeNull();

    const badPdf = new File([new Uint8Array([1, 2])], 'spec.pdf', { type: 'application/pdf' });
    expect(validateReferenceFile(badPdf)).toContain('Unsupported file type');

    const oversized = new File([new Uint8Array([1])], 'huge.png', { type: 'image/png' });
    Object.defineProperty(oversized, 'size', { value: 21 * 1024 * 1024 });
    expect(validateReferenceFile(oversized)).toContain('20MB');
  });

  it('generates thumbnails when createImageBitmap and canvas are available', async () => {
    const closeSpy = vi.fn();
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn().mockResolvedValue({ width: 320, height: 160, close: closeSpy })
    );
    const drawImageSpy = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: drawImageSpy,
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/jpeg;base64,THUMB');

    const thumb = await createThumbnailDataUrl(new Blob(['img'], { type: 'image/png' }), 160);
    expect(thumb).toBe('data:image/jpeg;base64,THUMB');
    expect(drawImageSpy).toHaveBeenCalledTimes(1);
    expect(closeSpy).toHaveBeenCalledTimes(1);
  });

  it('performs full CRUD, duplication, reordering, and preserves existing session images on delete', async () => {
    const fileA = new File([new Uint8Array([1, 2, 3])], 'front.png', { type: 'image/png' });
    const fileB = new File([new Uint8Array([4, 5, 6])], 'side.jpg', { type: 'image/jpeg' });
    const refA = await buildReferenceImage(fileA, 0);
    const refB = await buildReferenceImage(fileB, 1);

    const profile = await createProductProfile({
      name: 'Espresso Grinder',
      description: 'Matte black aluminum',
      attributes: { brand: 'Pixoshot Test', category: 'Kitchen' },
      references: [refA, refB],
    });

    expect(profile.referenceImageIds).toHaveLength(2);
    expect(await listProductProfiles()).toHaveLength(1);

    // Seed an existing session image to verify profile updates/deletion don't touch sessionImages
    await db.sessionImages.put({
      id: 'sess_img_keep',
      sessionId: 'sess_1',
      turnId: null,
      blob: new Blob(['keep'], { type: 'image/png' }),
      mimeType: 'image/png',
      width: 100,
      height: 100,
      createdAt: Date.now(),
      role: 'original',
      name: 'keep.png',
    });

    // Reorder references (B before A) and update name
    const updated = await updateProductProfile(profile.id, {
      name: 'Espresso Grinder Pro',
      references: [refB, refA],
    });
    expect(updated?.name).toBe('Espresso Grinder Pro');
    const fetched = await getProductProfileWithImages(profile.id);
    expect(fetched.images.map((i) => i.name)).toEqual(['side.jpg', 'front.png']);

    // Duplicate
    const copy = await duplicateProductProfile(profile.id);
    expect(copy?.name).toBe('Espresso Grinder Pro (Copy)');
    expect(await listProductProfiles()).toHaveLength(2);

    // Delete original profile
    await deleteProductProfile(profile.id);
    expect(await listProductProfiles()).toHaveLength(1);
    expect(await db.sessionImages.get('sess_img_keep')).toBeDefined();
  });
});

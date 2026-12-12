import Dexie, { type Table } from 'dexie';
import type { AddImagesResult, GeneratedImageRecord } from '../../types/images';
import type { SessionLayer } from '../../types/layers';
import type { ProductIdentityProfile, ProfileImageRecord } from '../../types/productProfiles';
import type { EditingSession, EditingTurn, SessionImage } from '../../types/sessions';
import type { SvgProjectRecord } from '../../types/svg';

export class PixoshotDatabase extends Dexie {
  images!: Table<GeneratedImageRecord, string>;
  editingSessions!: Table<EditingSession, string>;
  editingTurns!: Table<EditingTurn, string>;
  sessionImages!: Table<SessionImage, string>;
  sessionLayers!: Table<SessionLayer, string>;
  svgProjects!: Table<SvgProjectRecord, string>;
  productProfiles!: Table<ProductIdentityProfile, string>;
  profileImages!: Table<ProfileImageRecord, string>;

  constructor(name = 'PixoshotDB') {
    super(name);
    this.version(1).stores({
      images: 'id, createdAt',
    });
    this.version(2).stores({
      images: 'id, createdAt',
      editingSessions: 'id, updatedAt, status',
      editingTurns: 'id, sessionId, sequenceNumber',
      sessionImages: 'id, sessionId, turnId, createdAt',
      productProfiles: 'id, updatedAt',
      profileImages: 'id, profileId, order',
    });
    this.version(3).stores({
      images: 'id, createdAt',
      editingSessions: 'id, updatedAt, status',
      editingTurns: 'id, sessionId, sequenceNumber',
      sessionImages: 'id, sessionId, turnId, createdAt',
      sessionLayers: 'id, sessionId, sourceImageId, decompositionId, order, createdAt',
      productProfiles: 'id, updatedAt',
      profileImages: 'id, profileId, order',
    });
    this.version(4).stores({
      images: 'id, createdAt',
      editingSessions: 'id, updatedAt, status',
      editingTurns: 'id, sessionId, sequenceNumber',
      sessionImages: 'id, sessionId, turnId, createdAt',
      sessionLayers: 'id, sessionId, sourceImageId, decompositionId, order, createdAt',
      svgProjects: 'id, sessionId, updatedAt, createdAt',
      productProfiles: 'id, updatedAt',
      profileImages: 'id, profileId, order',
    });
    // Canonicalise legacy snake_case fields onto the camelCase record shape.
    this.version(5)
      .stores({
        images: 'id, createdAt',
        editingSessions: 'id, updatedAt, status',
        editingTurns: 'id, sessionId, sequenceNumber',
        sessionImages: 'id, sessionId, turnId, createdAt',
        sessionLayers: 'id, sessionId, sourceImageId, decompositionId, order, createdAt',
        svgProjects: 'id, sessionId, updatedAt, createdAt',
        productProfiles: 'id, updatedAt',
        profileImages: 'id, profileId, order',
      })
      .upgrade((transaction) =>
        transaction
          .table('images')
          .toCollection()
          .modify((row: Record<string, unknown>) => {
            if (row.aspectRatio === undefined) row.aspectRatio = row.aspect_ratio;
            if (row.exportName === undefined) row.exportName = row.export_name;
            if (row.sourceImageName === undefined) row.sourceImageName = row.source_input_name;
            if (row.sourceInputIndex === undefined) row.sourceInputIndex = row.source_input_index;
            delete row.aspect_ratio;
            delete row.export_name;
            delete row.source_input_name;
            delete row.source_input_index;
          })
      );
  }
}

export const db = new PixoshotDatabase();

export const MAX_IMAGES = 50;

const THUMBNAIL_MAX_EDGE = 480;
const THUMBNAIL_MIN_SOURCE_CHARS = 40_000;

const isQuotaError = (error: unknown): boolean =>
  error instanceof DOMException
    ? error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED'
    : error instanceof Error &&
      (error.name === 'QuotaExceededError' || /quota/i.test(error.message));

/**
 * Build a small JPEG preview for gallery grids. Full-resolution images stay in `url`;
 * the thumbnail only avoids decoding a 2K-8K image for every card.
 */
export const createThumbnail = async (url: string): Promise<string | undefined> => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return undefined;
  if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) return undefined;
  if (!url.startsWith('data:image/') || url.length < THUMBNAIL_MIN_SOURCE_CHARS) return undefined;

  return new Promise<string | undefined>((resolve) => {
    const image = new window.Image();
    const finish = (value?: string) => {
      image.onload = null;
      image.onerror = null;
      resolve(value);
    };
    image.onload = () => {
      try {
        const width = image.naturalWidth || image.width;
        const height = image.naturalHeight || image.height;
        if (!width || !height) return finish();
        const scale = Math.min(1, THUMBNAIL_MAX_EDGE / Math.max(width, height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        const context = canvas.getContext('2d');
        if (!context) return finish();
        context.imageSmoothingQuality = 'high';
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        return finish(canvas.toDataURL('image/jpeg', 0.72));
      } catch {
        return finish();
      }
    };
    image.onerror = () => finish();
    image.src = url;
  });
};

const enforceLimit = async (): Promise<number> => {
  const all = await db.images.orderBy('createdAt').reverse().toArray();

  if (all.length > MAX_IMAGES) {
    const toDelete = all.slice(MAX_IMAGES);
    await db.images.bulkDelete(toDelete.map((i) => i.id));
    return toDelete.length;
  }
  return 0;
};

export const addImages = async (
  images: GeneratedImageRecord[]
): Promise<AddImagesResult> => {
  let processed: GeneratedImageRecord[] = images.map((img, index) => {
    const createdAt = img.createdAt || Date.now() + index;
    return {
      ...img,
      id: img.id || `img_${Date.now()}_${Math.random()}`,
      createdAt,
      timestamp: img.timestamp || new Date(createdAt).toISOString(),
    };
  });

  processed = await Promise.all(
    processed.map(async (image) => {
      const thumbUrl =
        image.thumbUrl ?? (image.url ? await createThumbnail(image.url) : undefined);
      if (!image.url || !thumbUrl || image.blob) return { ...image, thumbUrl };

      // Store the full image as bytes. IndexedDB keeps Blobs out of the JS heap and a
      // base64 data URL roughly doubles the stored size.
      try {
        const blob = await (await fetch(image.url)).blob();
        const next: GeneratedImageRecord = { ...image, blob, thumbUrl };
        delete next.url;
        return next;
      } catch {
        // If conversion fails, keep the data URL rather than losing the image.
        return { ...image, thumbUrl };
      }
    })
  );

  try {
    await db.images.bulkPut(processed);
  } catch (error) {
    if (!isQuotaError(error)) {
      console.error('Error adding images:', error);
      return { insertedCount: 0, trimmedCount: 0, failedCount: processed.length, error: 'unknown' };
    }
    // Keep as many images as fit instead of failing the whole batch.
    let insertedCount = 0;
    for (const image of processed) {
      try {
        await db.images.put(image);
        insertedCount += 1;
      } catch {
        // Stop at the first image that no longer fits.
        break;
      }
    }
    const trimmedCount = insertedCount > 0 ? await enforceLimit() : 0;
    return {
      insertedCount,
      trimmedCount,
      failedCount: processed.length - insertedCount,
      error: 'quota',
    };
  }

  const trimmedCount = await enforceLimit();
  return { insertedCount: processed.length, trimmedCount };
};

/** Approximate browser storage usage, when the Storage API is available. */
export const estimateStorage = async (): Promise<{ usage: number; quota: number } | null> => {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null;
  try {
    const estimate = await navigator.storage.estimate();
    return { usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 };
  } catch {
    return null;
  }
};

export const deleteImage = async (id: string): Promise<void> => {
  try {
    await db.images.delete(id);
  } catch (error) {
    console.error('Error deleting image:', error);
  }
};

export const updateImage = async (
  id: string,
  updates: Partial<GeneratedImageRecord>
): Promise<boolean> => {
  try {
    const existing = await db.images.get(id);
    if (!existing) return false;
    await db.images.put({
      ...existing,
      ...updates,
    });
    return true;
  } catch (error) {
    console.error('Error updating image:', error);
    return false;
  }
};

export const clearAllImages = async (): Promise<void> => {
  try {
    await db.images.clear();
  } catch (error) {
    console.error('Error clearing images:', error);
  }
};

export const dataUrlToBlob = async (dataUrl: string): Promise<Blob> => {
  const response = await fetch(dataUrl);
  return response.blob();
};

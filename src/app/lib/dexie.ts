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

  constructor() {
    super('PixoshotDB');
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
  }
}

export const db = new PixoshotDatabase();

const MAX_IMAGES = 50;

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
  try {
    const processed: GeneratedImageRecord[] = images.map((img, index) => {
      const createdAt = img.createdAt || Date.now() + index;
      return {
        ...img,
        id: img.id || `img_${Date.now()}_${Math.random()}`,
        createdAt,
        timestamp: img.timestamp || new Date(createdAt).toISOString(),
      };
    });

    await db.images.bulkPut(processed);

    const trimmedCount = await enforceLimit();
    return { insertedCount: processed.length, trimmedCount };
  } catch (error) {
    console.error('Error adding images:', error);
    return { insertedCount: 0, trimmedCount: 0 };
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

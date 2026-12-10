import { db } from '../lib/dexie';
import type {
  ProductAttributes,
  ProductIdentityProfile,
  ProfileImageRecord,
  ReferenceImage,
} from '../../types/productProfiles';

const MAX_REFERENCE_FILE_BYTES = 20 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/heic',
  'image/heif',
]);

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function validateReferenceFile(file: File): string | null {
  if (!file.type || !ALLOWED_IMAGE_TYPES.has(file.type.toLowerCase())) {
    return `Unsupported file type '${file.type || 'unknown'}'. Use PNG, JPEG, or WebP.`;
  }
  if (file.size > MAX_REFERENCE_FILE_BYTES) {
    return `'${file.name}' exceeds the 20MB per-file limit.`;
  }
  return null;
}

export async function createThumbnailDataUrl(blob: Blob, maxSize = 160): Promise<string> {
  if (typeof document === 'undefined' || typeof createImageBitmap !== 'function') {
    return '';
  }
  try {
    const bitmap = await createImageBitmap(blob);
    const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      return '';
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    return canvas.toDataURL('image/jpeg', 0.8);
  } catch {
    return '';
  }
}

export async function buildReferenceImage(file: File, order: number): Promise<ReferenceImage> {
  const validationError = validateReferenceFile(file);
  if (validationError) {
    throw new Error(validationError);
  }
  const thumbnailDataUrl = await createThumbnailDataUrl(file);
  return {
    id: makeId('ref'),
    name: file.name,
    mimeType: file.type || 'image/jpeg',
    size: file.size,
    blob: file,
    thumbnailDataUrl,
    order,
    createdAt: Date.now(),
  };
}

export async function listProductProfiles(): Promise<ProductIdentityProfile[]> {
  return db.productProfiles.orderBy('updatedAt').reverse().toArray();
}

export async function getProductProfileWithImages(profileId: string): Promise<{
  profile: ProductIdentityProfile | undefined;
  images: ProfileImageRecord[];
}> {
  const [profile, images] = await Promise.all([
    db.productProfiles.get(profileId),
    db.profileImages.where('profileId').equals(profileId).sortBy('order'),
  ]);
  return { profile, images };
}

export async function createProductProfile(params: {
  name: string;
  description?: string;
  attributes?: ProductAttributes;
  references: ReferenceImage[];
}): Promise<ProductIdentityProfile> {
  const profileId = makeId('prof');
  const now = Date.now();
  const records: ProfileImageRecord[] = params.references.map((ref, idx) => ({
    ...ref,
    id: makeId('pimg'),
    profileId,
    order: idx,
  }));

  const profile: ProductIdentityProfile = {
    id: profileId,
    name: params.name.trim() || 'Untitled Product',
    description: (params.description || '').trim(),
    referenceImageIds: records.map((r) => r.id),
    attributes: params.attributes || {},
    createdAt: now,
    updatedAt: now,
  };

  await db.transaction('rw', [db.productProfiles, db.profileImages], async () => {
    await db.profileImages.bulkPut(records);
    await db.productProfiles.put(profile);
  });

  return profile;
}

export async function updateProductProfile(
  profileId: string,
  updates: {
    name?: string;
    description?: string;
    attributes?: ProductAttributes;
    references?: ReferenceImage[];
  }
): Promise<ProductIdentityProfile | undefined> {
  const existing = await db.productProfiles.get(profileId);
  if (!existing) return undefined;

  let nextRefIds = existing.referenceImageIds;
  await db.transaction('rw', [db.productProfiles, db.profileImages], async () => {
    if (updates.references) {
      await db.profileImages.where('profileId').equals(profileId).delete();
      const newRecords: ProfileImageRecord[] = updates.references.map((ref, idx) => ({
        ...ref,
        id: ref.id || makeId('pimg'),
        profileId,
        order: idx,
      }));
      await db.profileImages.bulkPut(newRecords);
      nextRefIds = newRecords.map((r) => r.id);
    }
    await db.productProfiles.put({
      ...existing,
      name: updates.name !== undefined ? updates.name.trim() : existing.name,
      description:
        updates.description !== undefined ? updates.description.trim() : existing.description,
      attributes: updates.attributes ?? existing.attributes,
      referenceImageIds: nextRefIds,
      updatedAt: Date.now(),
    });
  });

  return db.productProfiles.get(profileId);
}

export async function duplicateProductProfile(
  profileId: string
): Promise<ProductIdentityProfile | undefined> {
  const { profile, images } = await getProductProfileWithImages(profileId);
  if (!profile) return undefined;

  return createProductProfile({
    name: `${profile.name} (Copy)`,
    description: profile.description,
    attributes: { ...profile.attributes },
    references: images.map((img, idx) => ({ ...img, order: idx })),
  });
}

export async function deleteProductProfile(profileId: string): Promise<void> {
  await db.transaction('rw', [db.productProfiles, db.profileImages], async () => {
    await db.profileImages.where('profileId').equals(profileId).delete();
    await db.productProfiles.delete(profileId);
  });
}

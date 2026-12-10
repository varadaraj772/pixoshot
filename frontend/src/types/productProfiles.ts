export interface ReferenceImage {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  blob: Blob;
  thumbnailDataUrl: string;
  order: number;
  createdAt: number;
}

export interface ProfileImageRecord extends ReferenceImage {
  profileId: string;
}

export interface ProductAttributes {
  brand?: string;
  category?: string;
  colorNotes?: string;
}

export interface ProductIdentityProfile {
  id: string;
  name: string;
  description: string;
  referenceImageIds: string[];
  attributes: ProductAttributes;
  createdAt: number;
  updatedAt: number;
}

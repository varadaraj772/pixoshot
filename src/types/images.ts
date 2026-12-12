import type { AspectRatio, GenerationPreset, ImageModelId, ImageQuality } from './providers';

export interface UploadedImageItem {
  file: File;
  preview: string;
  name: string;
  size: number;
}

export interface QaCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface QaReport {
  passed: boolean;
  checks: QaCheck[];
}

/** Approximate product-fidelity comparison between the source photo and the generated image. */
export interface FidelityCheck {
  id: string;
  label: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
}

export interface FidelityReport {
  /** 0-100, higher is closer to the source product. */
  score: number;
  passed: boolean;
  checks: FidelityCheck[];
  note: string;
}

export interface GeneratedImageRecord {
  id: string;
  /** Legacy full image source. New records store `blob` instead. */
  url?: string;
  /** Full-resolution image bytes. Stored directly in IndexedDB instead of a base64 string. */
  blob?: Blob;
  /** Small JPEG preview used by gallery grids so full-size images are decoded only on demand. */
  thumbUrl?: string;
  template: string;
  template_id?: string;
  preset?: GenerationPreset | string;
  aspectRatio?: AspectRatio | string;
  resolution: string;
  quality?: ImageQuality | 'marketplace' | string;
  model?: ImageModelId | string;
  width?: number | null;
  height?: number | null;
  bytes?: number | null;
  resized?: boolean;
  isFavorite: boolean;
  createdAt?: number;
  timestamp: string;
  name?: string;
  exportName?: string;
  originalImageName?: string;
  sourceImageName?: string;
  /** Index of the uploaded photo this image came from. */
  sourceInputIndex?: number;
  /** Server-side verification of marketplace presets (size, weight, fill, white border). */
  qa?: QaReport;
  fidelity?: FidelityReport;
  /** IPTC DigitalSourceType written into exports. Defaults to trainedAlgorithmicMedia. */
  provenanceKind?: 'trainedAlgorithmicMedia' | 'compositeSynthetic' | 'algorithmicMedia';
  /** Adds the Amazon contains-synthetic-performer keyword when a photorealistic AI person appears. */
  containsSyntheticPerformer?: boolean;
}

/** Wire shape returned by `POST /api/generate` (snake_case at the API boundary). */
export interface GeneratedImageResponse {
  id: string;
  url: string;
  template: string;
  template_id: string;
  aspect_ratio: string;
  resolution: string;
  quality: string;
  model: string;
  preset: string;
  timestamp: string;
  isFavorite: boolean;
  source_input_index: number;
  source_input_name: string;
  width?: number | null;
  height?: number | null;
  bytes?: number | null;
  resized?: boolean;
  export_name?: string;
  qa?: QaReport;
  fidelity?: FidelityReport;
  provenance_kind?: 'trainedAlgorithmicMedia' | 'compositeSynthetic' | 'algorithmicMedia';
  contains_synthetic_performer?: boolean;
}

export interface AddImagesResult {
  insertedCount: number;
  trimmedCount: number;
  /** Images that could not be stored, usually because the browser storage quota is full. */
  failedCount?: number;
  error?: 'quota' | 'unknown';
}

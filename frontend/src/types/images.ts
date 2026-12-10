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

export interface GeneratedImageRecord {
  id: string;
  url: string;
  template: string;
  template_id?: string;
  preset?: GenerationPreset | string;
  aspectRatio?: AspectRatio | string;
  aspect_ratio?: AspectRatio | string;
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
  source_input_index?: number;
  source_input_name?: string;
  export_name?: string;
  /** Server-side verification of marketplace presets (size, weight, fill, white border). */
  qa?: QaReport;
}

export interface AddImagesResult {
  insertedCount: number;
  trimmedCount: number;
}

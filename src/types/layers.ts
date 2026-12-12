import type { ProviderId } from './providers';

export type LayerAlignmentMode =
  | 'full_canvas_registered'
  | 'explicit_offset'
  | 'unaligned_dimensions';

export interface LayerMetadata {
  width: number;
  height: number;
  hasAlpha: boolean;
  offsetX: number | null;
  offsetY: number | null;
  alignmentMode: LayerAlignmentMode;
}

export interface SessionLayer {
  id: string;
  sessionId: string;
  sourceImageId: string;
  decompositionId: string;
  name: string;
  order: number;
  visible: boolean;
  blob: Blob;
  mimeType: string;
  metadata: LayerMetadata;
  canvasWidth: number;
  canvasHeight: number;
  alignmentGuaranteed: boolean;
  alignmentNote: string;
  createdAt: number;
  updatedAt: number;
}

export interface DecomposeApiLayer {
  id: string;
  name: string | null;
  order: number;
  url: string;
  mime_type: string;
  width: number;
  height: number;
  has_alpha: boolean;
  offset_x: number | null;
  offset_y: number | null;
  alignment_mode: LayerAlignmentMode;
}

export interface DecomposeApiResponse {
  success: boolean;
  session_id: string;
  decomposition_id: string;
  interaction_id: string | null;
  model_id: string;
  provider: ProviderId;
  canvas_width: number;
  canvas_height: number;
  alignment_guaranteed: boolean;
  alignment_note: string;
  output_text: string | null;
  layers: DecomposeApiLayer[];
}

export interface LayerProjectManifest {
  version: 1;
  sessionId: string;
  decompositionId: string;
  canvasWidth: number;
  canvasHeight: number;
  alignmentGuaranteed: boolean;
  alignmentNote: string;
  exportedAt: string;
  provenance?: {
    digitalSourceType: string;
    note: string;
  };
  layers: Array<{
    id: string;
    file: string;
    name: string;
    order: number;
    visible: boolean;
    width: number;
    height: number;
    hasAlpha: boolean;
    offsetX: number | null;
    offsetY: number | null;
    alignmentMode: LayerAlignmentMode;
  }>;
}

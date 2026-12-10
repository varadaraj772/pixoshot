import type { ProviderId } from './providers';

export interface SvgLayerNode {
  id: string;
  name: string;
  tag: string;
  order: number;
  visible: boolean;
  editableText: boolean;
  hasRaster: boolean;
  translateX: number;
  translateY: number;
  scale: number;
}

export interface SvgEditableTextNode {
  id: string;
  text: string;
  fontSize: string;
  fill: string;
  textAnchor: 'start' | 'middle' | 'end';
}

export interface SvgApiLayerItem {
  id: string;
  name: string;
  tag: string;
  order: number;
  editable_text: boolean;
  has_raster: boolean;
}

export interface SvgLayeringApiResponse {
  success: boolean;
  svg_id: string;
  model_id: string;
  provider: ProviderId;
  svg: string;
  png_preview_url: string | null;
  width: number | null;
  height: number | null;
  view_box: string | null;
  layers: SvgApiLayerItem[];
  warnings: string[];
  output_text: string | null;
}

export interface SvgProjectRecord {
  id: string;
  sessionId: string;
  sourceImageId: string | null;
  modelId: string;
  provider: ProviderId;
  resolution: '1K' | '2K';
  originalSvgBlob: Blob;
  editedSvgBlob: Blob;
  pngPreviewBlob: Blob | null;
  width: number | null;
  height: number | null;
  viewBox: string | null;
  warnings: string[];
  createdAt: number;
  updatedAt: number;
}

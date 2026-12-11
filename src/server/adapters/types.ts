/** Base contracts for Pixoshot's centralized model registry and provider adapters. */

export type ProviderId = 'gemini' | 'bfl' | 'openai' | 'xai' | 'bytedance' | 'fal' | 'ideogram' | 'luma' | 'kling' | 'foundry' | 'qwen';
export type ModelStatus = 'available' | 'experimental' | 'deprecated' | 'unavailable';

export class ProviderAdapterError extends Error {
  readonly provider: string;
  readonly statusCode: number;
  readonly retryable: boolean;
  readonly interactionExpired: boolean;

  constructor(
    message: string,
    opts: {
      provider: string;
      statusCode?: number;
      retryable?: boolean;
      interactionExpired?: boolean;
    },
  ) {
    super(message);
    this.name = 'ProviderAdapterError';
    this.provider = opts.provider;
    this.statusCode = opts.statusCode ?? 502;
    this.retryable = opts.retryable ?? false;
    this.interactionExpired = opts.interactionExpired ?? false;
  }
}

/** Authoritative metadata for a single registered image model (snake_case matches the public API). */
export type OptionValue = string | number | boolean;

/** A control a model exposes beyond the common prompt, size and quality. Rendered by the studio from this schema. */
export interface ModelOption {
  id: string;
  label: string;
  type: 'select' | 'toggle' | 'number' | 'text';
  choices?: { value: string; label: string }[];
  default?: OptionValue;
  min?: number;
  max?: number;
  step?: number;
  help?: string;
}

export interface ModelDefinition {
  id: string;
  provider: ProviderId;
  api_model_id: string;
  name: string;
  description: string;
  capabilities: string[];
  supported_resolutions: string[];
  supported_aspect_ratios: string[];
  max_reference_images: number | null;
  options: ModelOption[];
  supports_transparency: boolean;
  supports_image_editing: boolean;
  supports_multi_turn: boolean;
  supports_binary_mask: boolean;
  supports_soft_mask: boolean;
  supports_layer_decomposition: boolean;
  supports_svg_layering: boolean;
  supports_upscale: boolean;
  max_mask_resolution: string | null;
  max_mask_pixels: number | null;
  status: ModelStatus;
  dimensions_by_resolution: Record<string, Record<string, number[]>>;
}

export type PublicModelDefinition = Omit<ModelDefinition, 'dimensions_by_resolution'>;

export interface ReferenceImageInput {
  data: Uint8Array;
  mimeType?: string;
  name?: string;
}

export type MaskMode = 'binary' | 'visual_annotation';

export interface GenerationRequest {
  model: ModelDefinition;
  apiKey: string;
  prompt: string;
  imageBytes?: Uint8Array | null;
  mimeType?: string; // default image/jpeg
  referenceImages?: ReferenceImageInput[];
  previousInteractionId?: string | null;
  multiTurn?: boolean;
  maskBytes?: Uint8Array | null;
  maskMode?: MaskMode | null;
  transparentBackground?: boolean;
  aspectRatio?: string; // default 1:1
  resolution?: string; // default 1K
  quality?: string; // default high
  /** Validated model-specific options, keyed by ModelOption.id. */
  options?: Record<string, OptionValue>;
  outputMimeType?: string | null;
  /** Gemini thinking level for Nano Banana 3 (default: model default). */
  thinkingLevel?: 'minimal' | 'medium' | 'high' | null;
  /** Enable Google Search grounding (Nano Banana 3). */
  grounding?: boolean;
}

export interface GeneratedAsset {
  data: Uint8Array;
  mimeType: string;
}

export interface GenerationResult {
  assets: GeneratedAsset[];
  provider: ProviderId;
  modelId: string;
  apiModelId: string;
  interactionId?: string | null;
  outputText?: string | null;
}

export type AlignmentMode = 'full_canvas_registered' | 'explicit_offset' | 'unaligned_dimensions';

export interface LayerMetadata {
  width: number;
  height: number;
  hasAlpha: boolean;
  offsetX: number | null;
  offsetY: number | null;
  alignmentMode: AlignmentMode;
}

export interface DecomposedLayer {
  layerId: string;
  name: string | null;
  order: number;
  data: Uint8Array;
  mimeType: string;
  metadata: LayerMetadata;
}

export interface DecompositionRequest {
  model: ModelDefinition;
  apiKey: string;
  imageBytes: Uint8Array;
  mimeType?: string; // default image/png
  instructions?: string | null;
  targetLayers?: number | null;
  aspectRatio?: string; // default 1:1
  resolution?: string; // default 2K
  thinkingLevel?: 'low' | 'medium' | 'high'; // default high
  previousInteractionId?: string | null;
}

export interface DecompositionResult {
  layers: DecomposedLayer[];
  provider: ProviderId;
  modelId: string;
  apiModelId: string;
  canvasWidth: number;
  canvasHeight: number;
  alignmentGuaranteed: boolean;
  alignmentNote: string;
  interactionId?: string | null;
  outputText?: string | null;
}

export interface SvgLayerInfo {
  id: string;
  name: string;
  tag: string;
  order: number;
  editableText: boolean;
  hasRaster: boolean;
}

export interface SvgLayeringRequest {
  model: ModelDefinition;
  apiKey: string;
  prompt?: string | null;
  imageBytes?: Uint8Array | null;
  mimeType?: string | null;
  instructions?: string | null;
  aspectRatio?: string; // default 1:1
  resolution?: string; // default 2K
}

export interface SvgLayeringResult {
  svgText: string;
  pngPreviewBytes: Uint8Array | null;
  provider: ProviderId;
  modelId: string;
  apiModelId: string;
  width: number | null;
  height: number | null;
  viewBox: string | null;
  layers: SvgLayerInfo[];
  warnings: string[];
  outputText?: string | null;
}

export type UpscaleTarget = '2K' | '4K' | '8K';

export interface UpscaleRequest {
  model: ModelDefinition;
  apiKey: string;
  images: ReferenceImageInput[]; // 1 to 14
  target: UpscaleTarget;
  outputMimeType?: string | null;
}

export interface UpscaleResult {
  assets: GeneratedAsset[];
  provider: ProviderId;
  modelId: string;
  apiModelId: string;
}

/** Result shape expected from the SVG sanitizer (src/server/svg). */
export interface SanitizedSvg {
  svgText: string;
  width: number | null;
  height: number | null;
  viewBox: string | null;
  layers: SvgLayerInfo[];
  warnings: string[];
}

/** Sanitizer signature; throws on unsafe SVG. */
export type SvgSanitizer = (raw: Uint8Array) => Promise<SanitizedSvg>;

export abstract class ModelAdapter {
  abstract readonly provider: ProviderId;

  abstract generate(request: GenerationRequest): Promise<GenerationResult>;

  async decomposeLayers(request: DecompositionRequest): Promise<DecompositionResult> {
    throw new ProviderAdapterError(
      `Model '${request.model.id}' does not support native layer decomposition.`,
      { provider: this.provider, statusCode: 400 },
    );
  }

  async upscale(request: UpscaleRequest): Promise<UpscaleResult> {
    throw new ProviderAdapterError(
      `Model '${request.model.id}' does not support native upscaling.`,
      { provider: this.provider, statusCode: 400 },
    );
  }

  async generateSvgLayers(request: SvgLayeringRequest): Promise<SvgLayeringResult> {
    throw new ProviderAdapterError(
      `Model '${request.model.id}' does not support native editable SVG layering.`,
      { provider: this.provider, statusCode: 400 },
    );
  }
}

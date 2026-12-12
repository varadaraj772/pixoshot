export type ProviderId = 'gemini' | 'bfl' | 'openai' | 'xai' | 'bytedance' | 'fal' | 'ideogram' | 'luma' | 'kling' | 'foundry' | 'qwen';

/** Single source of truth for every provider the studio supports. */
export const PROVIDER_IDS: readonly ProviderId[] = [
  'gemini',
  'bfl',
  'openai',
  'xai',
  'bytedance',
  'fal',
  'ideogram',
  'luma',
  'kling',
  'foundry',
  'qwen',
];

export type ModelStatus = 'available' | 'experimental' | 'deprecated' | 'unavailable';

export type ImageModelId = string;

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
  max_reference_images?: number | null;
  options?: ModelOption[];
  supports_transparency: boolean;
  supports_image_editing: boolean;
  supports_multi_turn: boolean;
  supports_binary_mask?: boolean;
  supports_soft_mask?: boolean;
  supports_layer_decomposition?: boolean;
  supports_svg_layering?: boolean;
  supports_upscale?: boolean;
  max_mask_resolution?: string | null;
  max_mask_pixels?: number | null;
  status: ModelStatus;
}

export type AspectRatio =
  | '1:1'
  | '4:5'
  | '9:16'
  | '3:4'
  | '2:3'
  | '16:9'
  | '3:2'
  | '4:3'
  | '5:4'
  | '21:9'
  | '1:4'
  | '4:1'
  | '1:8'
  | '8:1';

export type ResolutionTier = '512' | '1K' | '2K' | '4K' | '8K';

export type ThinkingLevel = 'minimal' | 'medium' | 'high';

export type ImageQuality = 'low' | 'medium' | 'high';

export type GenerationPreset =
  | 'studio'
  | 'amazon_main'
  | 'amazon_lifestyle'
  | 'infographic'
  | 'shopify_hero'
  | 'ebay_main'
  | 'walmart_main'
  | 'etsy_listing'
  | 'social_feed'
  | 'social_story'
  | 'pinterest_pin'
  | 'web_banner';

export type ConfiguredProvidersMap = Record<ProviderId, boolean>;

export type ByokPayload = Partial<Record<ProviderId, string>>;

export interface ProviderKeyConfigItem {
  id: ProviderId;
  label: string;
  placeholder: string;
  legacyKey: string;
  /** Providers with a per-account host also need an endpoint. */
  endpointLabel?: string;
  endpointPlaceholder?: string;
}

export interface ModelOption {
  id: ImageModelId;
  name: string;
  desc: string;
}

export interface AspectRatioOption {
  id: AspectRatio;
  name: string;
}

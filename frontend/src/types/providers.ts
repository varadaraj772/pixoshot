export type ProviderId = 'gemini' | 'bfl' | 'openai';

export type ImageModelId =
  | 'gemini-3.1-flash-image-preview'
  | 'gemini-3-pro-image-preview'
  | 'flux-2-pro'
  | 'gpt-image-1';

export type AspectRatio =
  | '1:1'
  | '4:5'
  | '9:16'
  | '3:4'
  | '2:3'
  | '16:9'
  | '3:2'
  | '4:3';

export type ResolutionTier = '512' | '1K' | '2K' | '4K';

export type ImageQuality = 'low' | 'medium' | 'high';

export type GenerationPreset =
  | 'studio'
  | 'amazon_main'
  | 'amazon_lifestyle'
  | 'infographic'
  | 'shopify_hero';

export type ConfiguredProvidersMap = Record<ProviderId, boolean>;

export type ByokPayload = Partial<Record<ProviderId, string>>;

export interface ProviderKeyConfigItem {
  id: ProviderId;
  label: string;
  placeholder: string;
  legacyKey: string;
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

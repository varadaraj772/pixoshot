import type {
  AspectRatio,
  GenerationPreset,
  ImageModelId,
  ImageQuality,
  ResolutionTier,
  ThinkingLevel,
} from './providers';

export interface TemplateItem {
  id: string;
  name: string;
  description: string;
  icon: string;
  prompt: string;
  color: string;
}

export interface AdvancedStudioOptions {
  preset: GenerationPreset;
  useCustomPrompt: boolean;
  customPrompt: string;
  outputCount: number;
  aspectRatio: AspectRatio;
  resolution: ResolutionTier;
  imageQuality: ImageQuality;
  model: ImageModelId;
  backgroundColor: string;
  infographicHeadline: string;
  infographicSubheadline: string;
  infographicBullets: string;
  infographicAccent: string;
  /** Empty string = model default. */
  thinkingLevel: ThinkingLevel | '';
  grounding: boolean;
  /** Model-specific options keyed by ModelOption.id. Reset when the model changes. */
  modelOptions: Record<string, string | number | boolean>;
}

export interface GenerateImagesOptions {
  template_id: string;
  preset: GenerationPreset;
  use_custom_prompt: boolean;
  custom_prompt?: string;
  image_count: number;
  aspect_ratio: AspectRatio;
  resolution: ResolutionTier;
  image_quality: ImageQuality;
  model: ImageModelId;
  background_color?: string;
  infographic_headline?: string;
  infographic_subheadline?: string;
  infographic_bullets?: string;
  infographic_accent?: string;
  thinking_level?: ThinkingLevel;
  grounding?: boolean;
  model_options?: Record<string, string | number | boolean>;
}

export interface BatchProgressState {
  current: number;
  total: number;
  isProcessing: boolean;
}

export type GenerationErrorAction = 'key' | 'input' | 'retry';

export interface ClassifiedGenerationError {
  title: string;
  message: string;
  action: GenerationErrorAction;
}

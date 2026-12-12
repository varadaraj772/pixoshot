import type { GeneratedImageResponse } from './images';
import type { ConfiguredProvidersMap, ModelDefinition } from './providers';

export interface ModelsRegistryResponse {
  success: boolean;
  default_model: string;
  models: ModelDefinition[];
}

export interface ByokApiResponse {
  success: boolean;
  configured: ConfiguredProvidersMap;
  detail?: string;
}

export interface GenerateApiResponse {
  success: boolean;
  images?: GeneratedImageResponse[];
  error?: string;
  detail?: string;
  provider?: string;
  stopped_early?: boolean;
}

export interface ImprovePromptApiResponse {
  success: boolean;
  original_prompt?: string;
  improved_prompt?: string;
  detail?: string;
}

export interface SimpleSuccessResponse {
  success: boolean;
  message?: string;
  detail?: string;
}

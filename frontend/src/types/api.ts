import type { LegalConsentRecord, UserProfile } from './auth';
import type { GeneratedImageRecord } from './images';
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
  images?: GeneratedImageRecord[];
  error?: string;
  detail?: string;
}

export interface ImprovePromptApiResponse {
  success: boolean;
  original_prompt?: string;
  improved_prompt?: string;
  detail?: string;
}

export interface UserProfileApiResponse {
  success: boolean;
  user?: UserProfile;
  detail?: string;
}

export interface LegalConsentApiResponse {
  success: boolean;
  consent?: LegalConsentRecord | null;
  deduplicated?: boolean;
  detail?: string;
}

export interface SimpleSuccessResponse {
  success: boolean;
  message?: string;
  detail?: string;
}

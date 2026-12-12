import { useCallback, useState } from 'react';
import { getApiBaseUrl } from '../lib/config';
import type {
  GenerateApiResponse,
  ImprovePromptApiResponse,
  ModelsRegistryResponse,
} from '../../types/api';
import type { GenerateImagesOptions, TemplateItem } from '../../types/generation';
import type { GeneratedImageResponse } from '../../types/images';
import type { ModelDefinition } from '../../types/providers';

const ECOMMERCE_TEMPLATE: TemplateItem = {
  id: 'ecommerce',
  name: 'Ecommerce',
  icon: 'P',
  description: 'Product-focused photoshoot template for online stores.',
  prompt: 'Professional product photography on a clean white background.',
  color: 'emerald',
};

export interface UseApiReturn {
  isLoading: boolean;
  error: string | null;
  fetchModels: () => Promise<ModelsRegistryResponse>;
  fetchTemplates: () => Promise<TemplateItem[]>;
  generateImages: (
    imageFiles: File | File[],
    options: GenerateImagesOptions
  ) => Promise<GeneratedImageResponse[]>;
  improvePrompt: (prompt: string) => Promise<string>;
}

/** API failure that keeps the HTTP status and the provider the server blamed. */
export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly provider?: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function responseError(response: Response, fallback: string): Promise<ApiError> {
  let message = response.statusText || fallback;
  let provider: string | undefined;
  try {
    const data = (await response.json()) as { detail?: string; message?: string; provider?: string };
    message = data.detail || data.message || message;
    provider = data.provider;
  } catch {
    // Keep the status text when the body is not JSON.
  }
  return new ApiError(message, response.status, provider);
}

const isValidModelDefinition = (item: unknown): item is ModelDefinition => {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.provider === 'string' &&
    typeof candidate.api_model_id === 'string' &&
    typeof candidate.name === 'string' &&
    Array.isArray(candidate.supported_resolutions) &&
    Array.isArray(candidate.supported_aspect_ratios)
  );
};

export const useApi = (): UseApiReturn => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchModels = useCallback(async (): Promise<ModelsRegistryResponse> => {
    const response = await fetch(`${getApiBaseUrl()}/api/v2/models`, { cache: 'no-store' });
    if (!response.ok) {
      throw new Error(`Failed to fetch model registry (HTTP ${response.status})`);
    }
    const data: unknown = await response.json();
    if (!data || typeof data !== 'object') {
      throw new Error('Invalid model registry response');
    }
    const record = data as Record<string, unknown>;
    const rawModels = Array.isArray(record.models) ? record.models : [];
    const models = rawModels.filter(isValidModelDefinition);
    const defaultModel =
      typeof record.default_model === 'string' && record.default_model
        ? record.default_model
        : models[0]?.id || 'nano-banana-3';
    return {
      success: Boolean(record.success),
      default_model: defaultModel,
      models,
    };
  }, []);

  const fetchTemplates = useCallback(async (): Promise<TemplateItem[]> => {
    try {
      setIsLoading(true);
      setError(null);
      const response = await fetch(`${getApiBaseUrl()}/api/templates`);
      if (!response.ok) throw new Error('Failed to fetch templates');
      const data: unknown = await response.json();

      const templates = Array.isArray(data) ? (data as TemplateItem[]) : [];
      if (templates.length === 0) {
        return [ECOMMERCE_TEMPLATE];
      }
      return templates;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch templates';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const generateImages = useCallback(
    async (
      imageFiles: File | File[],
      options: GenerateImagesOptions
    ): Promise<GeneratedImageResponse[]> => {
      try {
        setIsLoading(true);
        setError(null);

        if (!options.template_id) {
          throw new Error('Template ID is required');
        }
        if (!options.image_count || Number.isNaN(options.image_count)) {
          throw new Error('Valid image count is required');
        }

        const files = (Array.isArray(imageFiles) ? imageFiles : [imageFiles]).filter(
          (f): f is File => Boolean(f)
        );
        if (files.length === 0) {
          throw new Error('At least one image file is required');
        }

        const formData = new FormData();
        files.forEach((file) => {
          formData.append('images', file);
        });
        formData.append('template_id', options.template_id);
        formData.append('use_custom_prompt', options.use_custom_prompt ? 'true' : 'false');

        if (options.custom_prompt && options.use_custom_prompt) {
          formData.append('custom_prompt', options.custom_prompt);
        }

        const imageCount = Number.parseInt(String(options.image_count), 10) || 1;
        formData.append('image_count', imageCount.toString());

        formData.append('aspect_ratio', options.aspect_ratio || '1:1');
        formData.append('resolution', options.resolution || '1K');
        formData.append('image_quality', options.image_quality || 'high');
        formData.append('model', options.model || 'nano-banana-3');
        formData.append('preset', options.preset || 'studio');

        if (options.background_color) {
          formData.append('background_color', options.background_color);
        }
        if (options.infographic_headline) {
          formData.append('infographic_headline', options.infographic_headline);
        }
        if (options.infographic_subheadline) {
          formData.append('infographic_subheadline', options.infographic_subheadline);
        }
        if (options.infographic_bullets) {
          formData.append('infographic_bullets', options.infographic_bullets);
        }
        if (options.infographic_accent) {
          formData.append('infographic_accent', options.infographic_accent);
        }
        if (options.thinking_level) {
          formData.append('thinking_level', options.thinking_level);
        }
        if (options.grounding) {
          formData.append('grounding', 'true');
        }
        if (options.model_options && Object.keys(options.model_options).length > 0) {
          formData.append('model_options', JSON.stringify(options.model_options));
        }

        const response = await fetch(`${getApiBaseUrl()}/api/generate`, {
          method: 'POST',
          body: formData,
        });

        if (!response.ok) {
          throw await responseError(response, 'Generation failed');
        }

        const data = (await response.json()) as GenerateApiResponse;
        if (!data.success) {
          throw new ApiError(data.error || 'Generation failed', 502, data.provider);
        }

        return data.images || [];
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Generation failed';
        console.error('API Error:', err);
        setError(message);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const improvePrompt = useCallback(async (prompt: string): Promise<string> => {
    try {
      setIsLoading(true);
      setError(null);

      const formData = new FormData();
      formData.append('prompt', prompt);

      const response = await fetch(`${getApiBaseUrl()}/api/improve-prompt`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw await responseError(response, 'Prompt improvement failed');
      }

      const data = (await response.json()) as ImprovePromptApiResponse & { error?: string };
      if (!data.success || !data.improved_prompt) {
        throw new Error(data.error || 'Prompt improvement failed');
      }

      return data.improved_prompt;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Prompt improvement failed';
      console.error('API Error:', err);
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    isLoading,
    error,
    fetchModels,
    fetchTemplates,
    generateImages,
    improvePrompt,
  };
};

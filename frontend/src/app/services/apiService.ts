import { getApiBaseUrl } from '../lib/config';
import type { GenerateApiResponse } from '../../types/api';
import type { GenerateImagesOptions, TemplateItem } from '../../types/generation';
import type { GeneratedImageRecord } from '../../types/images';

class ApiService {
  private baseURL: string;

  constructor() {
    this.baseURL = getApiBaseUrl();
  }

  getAuthHeaders(): HeadersInit {
    return { 'Content-Type': 'application/json' };
  }

  async fetchTemplates(): Promise<TemplateItem[]> {
    const response = await fetch(`${this.baseURL}/api/templates`);
    return (await response.json()) as TemplateItem[];
  }

  async generateImages(
    imageFiles: File | File[],
    options: GenerateImagesOptions
  ): Promise<GeneratedImageRecord[]> {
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

    formData.append('image_count', options.image_count.toString());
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
    if (options.api_key) {
      formData.append('api_key', options.api_key);
    }

    const response = await fetch(`${this.baseURL}/api/generate`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      let errorMessage = `HTTP ${response.status}`;
      try {
        const errorData = (await response.json()) as { detail?: string; message?: string };
        errorMessage = errorData.detail || errorData.message || errorMessage;
      } catch {
        errorMessage = response.statusText || errorMessage;
      }
      throw new Error(errorMessage);
    }

    const data = (await response.json()) as GenerateApiResponse;
    if (!data.success) {
      throw new Error(data.error || 'Generation failed');
    }

    return data.images || [];
  }
}

const apiService = new ApiService();
export default apiService;

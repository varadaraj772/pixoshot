import { getApiBaseUrl } from '../lib/config';
import type {
  GenerateApiResponse,
  LegalConsentApiResponse,
  SimpleSuccessResponse,
  UserProfileApiResponse,
} from '../../types/api';
import type { UserCreatePayload } from '../../types/auth';
import type { GenerateImagesOptions, TemplateItem, UserTemplateInput } from '../../types/generation';
import type { GeneratedImageRecord } from '../../types/images';

class ApiService {
  private baseURL: string;

  constructor() {
    this.baseURL = getApiBaseUrl();
  }

  getAuthHeaders(): HeadersInit {
    return { 'Content-Type': 'application/json' };
  }

  async createUser(userData: UserCreatePayload): Promise<UserProfileApiResponse> {
    const response = await fetch(`${this.baseURL}/api/user/create`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(userData),
    });
    return (await response.json()) as UserProfileApiResponse;
  }

  async getUserProfile(): Promise<UserProfileApiResponse> {
    const response = await fetch(`${this.baseURL}/api/user/profile`, {
      headers: this.getAuthHeaders(),
    });
    return (await response.json()) as UserProfileApiResponse;
  }

  async recordLegalConsent(
    version: string,
    documents: string[] = []
  ): Promise<LegalConsentApiResponse> {
    const response = await fetch(`${this.baseURL}/api/legal/consent`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ version, documents }),
    });
    return (await response.json()) as LegalConsentApiResponse;
  }

  async getLegalConsent(): Promise<LegalConsentApiResponse> {
    const response = await fetch(`${this.baseURL}/api/legal/consent`, {
      headers: this.getAuthHeaders(),
    });
    return (await response.json()) as LegalConsentApiResponse;
  }

  async saveImage(imageData: {
    url: string;
    template: string;
    aspectRatio: string;
    quality: string;
    model?: string;
    isFavorite?: boolean;
    originalImageName: string;
  }): Promise<SimpleSuccessResponse> {
    const response = await fetch(`${this.baseURL}/api/images/save`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(imageData),
    });
    return (await response.json()) as SimpleSuccessResponse;
  }

  async getUserImages(): Promise<{ success: boolean; images?: GeneratedImageRecord[] }> {
    const response = await fetch(`${this.baseURL}/api/images`, {
      headers: this.getAuthHeaders(),
    });
    return (await response.json()) as { success: boolean; images?: GeneratedImageRecord[] };
  }

  async updateImageFavorite(imageId: string, isFavorite: boolean): Promise<SimpleSuccessResponse> {
    const response = await fetch(
      `${this.baseURL}/api/images/${imageId}/favorite?is_favorite=${String(isFavorite)}`,
      {
        method: 'PUT',
        headers: this.getAuthHeaders(),
      }
    );
    return (await response.json()) as SimpleSuccessResponse;
  }

  async deleteImage(imageId: string): Promise<SimpleSuccessResponse> {
    const response = await fetch(`${this.baseURL}/api/images/${imageId}`, {
      method: 'DELETE',
      headers: this.getAuthHeaders(),
    });
    return (await response.json()) as SimpleSuccessResponse;
  }

  async saveGeneration(generationData: {
    template: string;
    imageCount: number;
    originalImage: string;
    model?: string;
    imageIds: string[];
  }): Promise<SimpleSuccessResponse> {
    const response = await fetch(`${this.baseURL}/api/generations/save`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(generationData),
    });
    return (await response.json()) as SimpleSuccessResponse;
  }

  async getUserGenerations(): Promise<SimpleSuccessResponse> {
    const response = await fetch(`${this.baseURL}/api/generations`, {
      headers: this.getAuthHeaders(),
    });
    return (await response.json()) as SimpleSuccessResponse;
  }

  async fetchTemplates(): Promise<TemplateItem[]> {
    const response = await fetch(`${this.baseURL}/templates`);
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
    formData.append('model', options.model || 'gemini-3.1-flash-image-preview');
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

    const response = await fetch(`${this.baseURL}/generate`, {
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

  async updateUserName(name: string): Promise<SimpleSuccessResponse> {
    const response = await fetch(`${this.baseURL}/api/user/update-name`, {
      method: 'PUT',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ name }),
    });
    return (await response.json()) as SimpleSuccessResponse;
  }

  async getUserTemplates(): Promise<TemplateItem[]> {
    const response = await fetch(`${this.baseURL}/user-templates`, {
      headers: this.getAuthHeaders(),
    });
    if (!response.ok) throw new Error('Failed to fetch user templates');
    return (await response.json()) as TemplateItem[];
  }

  async saveUserTemplate(data: UserTemplateInput): Promise<TemplateItem> {
    const response = await fetch(`${this.baseURL}/user-templates`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error('Failed to save user template');
    return (await response.json()) as TemplateItem;
  }

  async deleteUserTemplate(templateId: string): Promise<SimpleSuccessResponse> {
    const response = await fetch(`${this.baseURL}/user-templates/${templateId}`, {
      method: 'DELETE',
      headers: this.getAuthHeaders(),
    });
    if (!response.ok) throw new Error('Failed to delete user template');
    return (await response.json()) as SimpleSuccessResponse;
  }
}

const apiService = new ApiService();
export default apiService;

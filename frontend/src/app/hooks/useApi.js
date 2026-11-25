import { useCallback, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { getApiBaseUrl } from '../lib/config';

const ECOMMERCE_TEMPLATE = {
  id: 'ecommerce',
  name: 'Ecommerce',
  icon: 'P',
  description: 'Product-focused photoshoot template for online stores.'
};

export const useApi = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const { refreshUserData } = useAuth();

  const fetchTemplates = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const response = await fetch(`${getApiBaseUrl()}/templates`);
      if (!response.ok) throw new Error('Failed to fetch templates');
      const data = await response.json();
      
      const templates = Array.isArray(data) ? data : [];
      if (templates.length === 0) {
        return [ECOMMERCE_TEMPLATE];
      }
      return templates;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const generateImages = useCallback(async (imageFiles, options) => {
    try {
      setIsLoading(true);
      setError(null);

      // Validate required options
      if (!options.template_id) {
        throw new Error('Template ID is required');
      }
      if (!options.image_count || isNaN(options.image_count)) {
        throw new Error('Valid image count is required');
      }

      const files = Array.isArray(imageFiles) ? imageFiles.filter(Boolean) : [imageFiles].filter(Boolean);
      if (files.length === 0) {
        throw new Error('At least one image file is required');
      }

      // Create FormData for multipart/form-data request
      const formData = new FormData();
      files.forEach((file) => {
        formData.append('images', file);
      });
      formData.append('template_id', options.template_id);
      formData.append('use_custom_prompt', options.use_custom_prompt ? 'true' : 'false');
      
      if (options.custom_prompt && options.use_custom_prompt) {
        formData.append('custom_prompt', options.custom_prompt);
      }
      
      // Ensure image_count is a valid number
      const imageCount = parseInt(options.image_count) || 1;
      formData.append('image_count', imageCount.toString());
      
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

      const response = await fetch(`${getApiBaseUrl()}/generate`, {
        method: 'POST',
        body: formData,
        // Don't set Content-Type header, let browser set it with boundary
      });

      if (!response.ok) {
        let errorMessage = `HTTP ${response.status}`;
        try {
          const errorData = await response.json();
          errorMessage = errorData.detail || errorData.message || errorMessage;
        } catch (e) {
          // If can't parse JSON, use status text
          errorMessage = response.statusText || errorMessage;
        }
        throw new Error(errorMessage);
      }
      
      const data = await response.json();
      
      if (!data.success) {
        throw new Error(data.error || 'Generation failed');
      }
      
      // Refresh user data to get updated imagesGenerated count
      try {
        await refreshUserData();
      } catch (userError) {
        // Don't fail the generation if user data refresh fails
      }
      
      return data.images || [];
    } catch (err) {
      console.error('API Error:', err);
      setError(err.message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [refreshUserData]);

  const improvePrompt = useCallback(async (prompt, apiKey) => {
    try {
      setIsLoading(true);
      setError(null);

      const formData = new FormData();
      formData.append('prompt', prompt);
      
      if (apiKey) {
        formData.append('api_key', apiKey);
      }

      const response = await fetch(`${getApiBaseUrl()}/improve-prompt`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        let errorMessage = `HTTP ${response.status}`;
        try {
          const errorData = await response.json();
          errorMessage = errorData.detail || errorData.message || errorMessage;
        } catch (e) {
          errorMessage = response.statusText || errorMessage;
        }
        throw new Error(errorMessage);
      }
      
      const data = await response.json();
      
      if (!data.success) {
        throw new Error(data.error || 'Prompt improvement failed');
      }
      
      return data.improved_prompt;
    } catch (err) {
      console.error('API Error:', err);
      setError(err.message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    isLoading,
    error,
    fetchTemplates,
    generateImages,
    improvePrompt
  };
};

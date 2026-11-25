import { getApiBaseUrl } from '../lib/config';

class ApiService {
  constructor() {
    this.baseURL = getApiBaseUrl();
  }

  // Better Auth uses an httpOnly cookie; same-origin requests include it.
  getAuthHeaders() {
    return { 'Content-Type': 'application/json' };
  }

  // User management
  async createUser(userData) {
    const response = await fetch(`${this.baseURL}/api/user/create`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(userData)
    });
    return response.json();
  }

  async getUserProfile() {
    const response = await fetch(`${this.baseURL}/api/user/profile`, {
      headers: this.getAuthHeaders()
    });
    return response.json();
  }

  async checkGenerationLimit() {
    const response = await fetch(`${this.baseURL}/api/user/can-generate`, {
      headers: this.getAuthHeaders()
    });
    return response.json();
  }

  async incrementGenerationCount() {
    const response = await fetch(`${this.baseURL}/api/user/increment-generation`, {
      method: 'POST',
      headers: this.getAuthHeaders()
    });
    return response.json();
  }

  async recordLegalConsent(version, documents = []) {
    const response = await fetch(`${this.baseURL}/api/legal/consent`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ version, documents })
    });
    return response.json();
  }

  async getLegalConsent() {
    const response = await fetch(`${this.baseURL}/api/legal/consent`, {
      headers: this.getAuthHeaders()
    });
    return response.json();
  }

  // Image management
  async saveImage(imageData) {
    const response = await fetch(`${this.baseURL}/api/images/save`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(imageData)
    });
    return response.json();
  }

  async getUserImages() {
    const response = await fetch(`${this.baseURL}/api/images`, {
      headers: this.getAuthHeaders()
    });
    return response.json();
  }

  async updateImageFavorite(imageId, isFavorite) {
    const response = await fetch(`${this.baseURL}/api/images/${imageId}/favorite?is_favorite=${isFavorite}`, {
      method: 'PUT',
      headers: this.getAuthHeaders()
    });
    return response.json();
  }

  async deleteImage(imageId) {
    const response = await fetch(`${this.baseURL}/api/images/${imageId}`, {
      method: 'DELETE',
      headers: this.getAuthHeaders()
    });
    return response.json();
  }

  // Generation management
  async saveGeneration(generationData) {
    const response = await fetch(`${this.baseURL}/api/generations/save`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(generationData)
    });
    return response.json();
  }

  async getUserGenerations() {
    const response = await fetch(`${this.baseURL}/api/generations`, {
      headers: this.getAuthHeaders()
    });
    return response.json();
  }

  // Templates and generation (existing)
  async fetchTemplates() {
    const response = await fetch(`${this.baseURL}/templates`);
    return response.json();
  }

  async generateImages(imageFiles, options) {
    const files = Array.isArray(imageFiles) ? imageFiles.filter(Boolean) : [imageFiles].filter(Boolean);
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
      headers: this.getAuthHeaders(),
      body: formData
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
      throw new Error(data.error || 'Generation failed');
    }
    
    return data.images || [];
  }

  async updateUserName(name) {
    const response = await fetch(`${this.baseURL}/api/user/update-name`, {
      method: 'PUT',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ name })
    });
    return response.json();
  }

  async getCreditBalance() {
    const response = await fetch(`${this.baseURL}/api/billing/credits`, {
      headers: this.getAuthHeaders()
    });
    return response.json();
  }

  async getCreditPacks() {
    const response = await fetch(`${this.baseURL}/api/billing/credit-packs`, {
      headers: this.getAuthHeaders()
    });
    return response.json();
  }

  async getCreditPricing() {
    const response = await fetch(`${this.baseURL}/api/billing/pricing`, {
      headers: this.getAuthHeaders()
    });
    return response.json();
  }

  async createCreditCheckout(packId, amountUsd) {
    const payload = { pack_id: packId };
    if (amountUsd !== undefined && amountUsd !== null && amountUsd !== '') {
      payload.amount_usd = Number(amountUsd);
    }
    const response = await fetch(`${this.baseURL}/api/billing/checkout`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(payload)
    });
    return response.json();
  }

  async verifyCreditCheckout(orderId, paymentId, signature) {
    const response = await fetch(`${this.baseURL}/api/billing/checkout/verify`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({
        order_id: orderId,
        payment_id: paymentId,
        signature
      })
    });
    return response.json();
  }

  async restoreCreditPurchases(orderIds) {
    const response = await fetch(`${this.baseURL}/api/billing/razorpay/restore`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ order_ids: orderIds })
    });
    return response.json();
  }

  // User Templates
  async getUserTemplates() {
    const response = await fetch(`${this.baseURL}/user-templates`, {
      headers: this.getAuthHeaders()
    });
    if (!response.ok) throw new Error('Failed to fetch user templates');
    return response.json();
  }

  async saveUserTemplate(data) {
    const response = await fetch(`${this.baseURL}/user-templates`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(data)
    });
    if (!response.ok) throw new Error('Failed to save user template');
    return response.json();
  }

  async deleteUserTemplate(templateId) {
    const response = await fetch(`${this.baseURL}/user-templates/${templateId}`, {
      method: 'DELETE',
      headers: this.getAuthHeaders()
    });
    if (!response.ok) throw new Error('Failed to delete user template');
    return response.json();
  }
}

export default new ApiService();

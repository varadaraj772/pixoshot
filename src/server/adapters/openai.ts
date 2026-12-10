/** OpenAI Images API provider adapter. */
import { b64decode, errorMessage, isTimeoutError, toBlob } from './http';
import {
  ModelAdapter,
  ProviderAdapterError,
  type GenerationRequest,
  type GenerationResult,
} from './types';

const OPENAI_SIZE_BY_ASPECT_RATIO: Record<string, string> = {
  '1:1': '1024x1024',
  '3:2': '1536x1024',
  '2:3': '1024x1536',
};

export class OpenAIAdapter extends ModelAdapter {
  readonly provider = 'openai' as const;

  async generate(request: GenerationRequest): Promise<GenerationResult> {
    const size = OPENAI_SIZE_BY_ASPECT_RATIO[request.aspectRatio ?? '1:1'] ?? '1024x1024';
    const quality = ['low', 'medium', 'high'].includes(request.quality ?? '') ? request.quality! : 'high';
    const mimeType = request.mimeType || 'image/jpeg';
    const ext = mimeType.includes('png') ? 'png' : 'jpg';

    const form = new FormData();
    form.append('model', request.model.api_model_id);
    form.append('prompt', request.prompt);
    form.append('size', size);
    form.append('quality', quality);
    form.append('image[]', toBlob(request.imageBytes ?? new Uint8Array(), mimeType), `product.${ext}`);

    let response: Response;
    try {
      response = await fetch('https://api.openai.com/v1/images/edits', {
        method: 'POST',
        headers: { Authorization: `Bearer ${request.apiKey}` },
        body: form,
        signal: AbortSignal.timeout(120_000),
      });
    } catch (err) {
      if (isTimeoutError(err)) {
        throw new ProviderAdapterError('OpenAI Images API request timed out', {
          provider: 'openai',
          statusCode: 504,
          retryable: true,
        });
      }
      throw new ProviderAdapterError(`OpenAI Images API transport error: ${errorMessage(err)}`, {
        provider: 'openai',
        statusCode: 502,
        retryable: true,
      });
    }

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      const status = [401, 403].includes(response.status) ? 401 : response.status === 429 ? 429 : 502;
      throw new ProviderAdapterError(
        `OpenAI Images API error (${response.status}): ${text.slice(0, 300)}`,
        {
          provider: 'openai',
          statusCode: status,
          retryable: [429, 500, 502, 503, 504].includes(response.status),
        },
      );
    }

    const payload = (await response.json()) as { data?: Array<{ b64_json?: string }> };
    const first = payload.data?.[0];
    if (!first?.b64_json) {
      throw new ProviderAdapterError('OpenAI Images API did not return image data', {
        provider: 'openai',
        statusCode: 502,
      });
    }

    return {
      assets: [{ data: b64decode(first.b64_json), mimeType: 'image/png' }],
      provider: this.provider,
      modelId: request.model.id,
      apiModelId: request.model.api_model_id,
    };
  }
}

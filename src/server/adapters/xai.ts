/** xAI Grok Imagine provider adapter (image editing). */
import { b64decode, b64encode, downloadImage, errorMessage, isRetryableStatus, isTimeoutError, mapProviderStatus } from './http';
import { ModelAdapter, ProviderAdapterError, type GenerationRequest, type GenerationResult } from './types';

const MAX_SOURCE_IMAGES = 5;

export class XAIAdapter extends ModelAdapter {
  readonly provider = 'xai' as const;

  async generate(request: GenerationRequest): Promise<GenerationResult> {
    const sources = [{ bytes: request.imageBytes ?? new Uint8Array(), type: request.mimeType || 'image/jpeg' }];
    for (const ref of request.referenceImages ?? []) {
      if (sources.length >= MAX_SOURCE_IMAGES) break;
      sources.push({ bytes: ref.data, type: ref.mimeType || 'image/png' });
    }
    const images = sources.map((item) => ({ url: `data:${item.type};base64,${b64encode(item.bytes)}`, type: 'image_url' }));

    const body: Record<string, unknown> = {
      model: request.model.api_model_id,
      prompt: request.prompt,
      aspect_ratio: request.aspectRatio ?? '1:1',
      response_format: 'b64_json',
    };
    if (request.resolution) body.resolution = request.resolution.toLowerCase() === '2k' ? '2k' : '1k';
    if (request.options?.quality) body.quality = request.options.quality;
    if (images.length === 1) body.image = images[0];
    else body.images = images;

    let response: Response;
    try {
      response = await fetch('https://api.x.ai/v1/images/edits', {
        method: 'POST',
        headers: { Authorization: `Bearer ${request.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(120_000),
      });
    } catch (err) {
      throw new ProviderAdapterError(
        isTimeoutError(err) ? 'xAI Images API request timed out' : `xAI Images API transport error: ${errorMessage(err)}`,
        { provider: 'xai', statusCode: isTimeoutError(err) ? 504 : 502, retryable: true },
      );
    }

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw new ProviderAdapterError(`xAI Images API error (${response.status}): ${text.slice(0, 300)}`, {
        provider: 'xai',
        statusCode: mapProviderStatus(response.status),
        retryable: isRetryableStatus(response.status),
      });
    }

    const payload = (await response.json()) as { data?: Array<{ b64_json?: string; url?: string }> };
    const first = payload.data?.[0];
    let asset: { data: Uint8Array; mimeType: string } | null = null;
    if (first?.b64_json) asset = { data: b64decode(first.b64_json), mimeType: 'image/jpeg' };
    else if (first?.url) {
      try {
        asset = await downloadImage(first.url);
      } catch (err) {
        throw new ProviderAdapterError(`xAI image download failed: ${errorMessage(err)}`, { provider: 'xai', statusCode: 502, retryable: true });
      }
    }
    if (!asset) throw new ProviderAdapterError('xAI Images API did not return image data', { provider: 'xai', statusCode: 502 });

    return { assets: [asset], provider: this.provider, modelId: request.model.id, apiModelId: request.model.api_model_id };
  }
}

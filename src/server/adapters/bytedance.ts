/** ByteDance Seedream (BytePlus ModelArk) provider adapter. */
import { b64decode, b64encode, downloadImage, errorMessage, isRetryableStatus, isTimeoutError, mapProviderStatus, sizeForRatio } from './http';
import { ModelAdapter, ProviderAdapterError, type GenerationRequest, type GenerationResult } from './types';

const MAX_INPUT_IMAGES = 10;
const AREA: Record<string, number> = { '1K': 1024 * 1024, '2K': 2048 * 2048 };

/** Seedream 5.x accepts WxH with 921,600 to 8,294,400 pixels. */
export function seedreamSize(aspectRatio = '1:1', resolution = '2K'): string {
  const [w, h] = sizeForRatio(aspectRatio, AREA[resolution.toUpperCase()] ?? AREA['2K']!, {
    multiple: 16,
    minPixels: 921_600,
    maxPixels: 8_294_400,
  });
  return `${w}x${h}`;
}

export class ByteDanceAdapter extends ModelAdapter {
  readonly provider = 'bytedance' as const;

  async generate(request: GenerationRequest): Promise<GenerationResult> {
    const toUrl = (bytes: Uint8Array, type: string) => `data:${type};base64,${b64encode(bytes)}`;
    const images = [toUrl(request.imageBytes ?? new Uint8Array(), request.mimeType || 'image/jpeg')];
    for (const ref of request.referenceImages ?? []) {
      if (images.length >= MAX_INPUT_IMAGES) break;
      images.push(toUrl(ref.data, ref.mimeType || 'image/png'));
    }

    const body: Record<string, unknown> = {
      model: request.model.api_model_id,
      prompt: request.prompt,
      image: images.length === 1 ? images[0] : images,
      size: seedreamSize(request.aspectRatio ?? '1:1', request.resolution ?? '2K'),
      response_format: 'b64_json',
      output_format: request.options?.output_format === 'jpeg' && !request.transparentBackground ? 'jpeg' : 'png',
      watermark: false,
    };
    if (request.transparentBackground && request.model.supports_transparency) body.background = 'transparent';

    let response: Response;
    try {
      response = await fetch('https://ark.ap-southeast.bytepluses.com/api/v3/images/generations', {
        method: 'POST',
        headers: { Authorization: `Bearer ${request.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(120_000),
      });
    } catch (err) {
      throw new ProviderAdapterError(
        isTimeoutError(err) ? 'Seedream API request timed out' : `Seedream API transport error: ${errorMessage(err)}`,
        { provider: 'bytedance', statusCode: isTimeoutError(err) ? 504 : 502, retryable: true },
      );
    }

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw new ProviderAdapterError(`Seedream API error (${response.status}): ${text.slice(0, 300)}`, {
        provider: 'bytedance',
        statusCode: mapProviderStatus(response.status),
        retryable: isRetryableStatus(response.status),
      });
    }

    const payload = (await response.json()) as { data?: Array<{ b64_json?: string; url?: string }> };
    const first = payload.data?.[0];
    let asset: { data: Uint8Array; mimeType: string } | null = null;
    if (first?.b64_json) asset = { data: b64decode(first.b64_json), mimeType: 'image/png' };
    else if (first?.url) {
      try {
        asset = await downloadImage(first.url);
      } catch (err) {
        throw new ProviderAdapterError(`Seedream image download failed: ${errorMessage(err)}`, { provider: 'bytedance', statusCode: 502, retryable: true });
      }
    }
    if (!asset) throw new ProviderAdapterError('Seedream API did not return image data', { provider: 'bytedance', statusCode: 502 });

    return { assets: [asset], provider: this.provider, modelId: request.model.id, apiModelId: request.model.api_model_id };
  }
}

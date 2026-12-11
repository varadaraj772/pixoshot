/** OpenAI Images API provider adapter. */
import { b64decode, b64encode, errorMessage, isTimeoutError } from './http';
import {
  ModelAdapter,
  ProviderAdapterError,
  type GenerationRequest,
  type GenerationResult,
} from './types';

/** The edits endpoint accepts up to 16 input images for GPT Image models. */
const MAX_INPUT_IMAGES = 16;
const MIN_PIXELS = 655_360;
const MAX_PIXELS = 8_294_400;
const MAX_EDGE = 3840;
const TARGET_AREA: Record<string, number> = { '1K': 1024 * 1024, '2K': 2048 * 2048 };

/**
 * GPT Image 2 and newer accept any WIDTHxHEIGHT where both edges are multiples of 16, neither
 * edge exceeds 3840, the ratio is between 1:3 and 3:1 and the pixel count is 655,360 to 8,294,400.
 * Outputs above 2560x1440 are labelled experimental, so 1K and 2K stay below that area.
 */
export function openAISize(aspectRatio = '1:1', resolution = '1K'): string {
  const [rw, rh] = aspectRatio.split(':').map(Number);
  const ratio = rw && rh ? rw / rh : 1;
  const area = TARGET_AREA[resolution.toUpperCase()] ?? TARGET_AREA['1K']!;
  const snap = (value: number) => Math.max(16, Math.round(value / 16) * 16);
  let width = snap(Math.sqrt(area * ratio));
  let height = snap(Math.sqrt(area / ratio));
  width = Math.min(width, MAX_EDGE);
  height = Math.min(height, MAX_EDGE);
  while (width * height < MIN_PIXELS) {
    width += 16;
    height += 16;
  }
  while (width * height > MAX_PIXELS) {
    width -= 16;
    height -= 16;
  }
  return `${width}x${height}`;
}

export class OpenAIAdapter extends ModelAdapter {
  readonly provider = 'openai' as const;

  async generate(request: GenerationRequest): Promise<GenerationResult> {
    const size = openAISize(request.aspectRatio ?? '1:1', request.resolution ?? '1K');
    const optionQuality = typeof request.options?.quality === 'string' ? request.options.quality : '';
    const quality = optionQuality || (['low', 'medium', 'high'].includes(request.quality ?? '') ? request.quality! : 'high');
    const outputFormat = ['png', 'jpeg', 'webp'].includes(String(request.options?.output_format)) ? String(request.options?.output_format) : 'png';
    const mimeType = request.mimeType || 'image/jpeg';
    const toDataUrl = (bytes: Uint8Array, type: string) => ({ image_url: `data:${type};base64,${b64encode(bytes)}` });

    const images = [toDataUrl(request.imageBytes ?? new Uint8Array(), mimeType)];
    for (const ref of request.referenceImages ?? []) {
      if (images.length >= MAX_INPUT_IMAGES) break;
      images.push(toDataUrl(ref.data, ref.mimeType || 'image/png'));
    }

    const body: Record<string, unknown> = {
      model: request.model.api_model_id,
      prompt: request.prompt,
      images,
      size,
      quality,
      n: 1,
      output_format: outputFormat,
    };
    if (typeof request.options?.output_compression === 'number' && (body.output_format === 'jpeg' || body.output_format === 'webp')) {
      body.output_compression = request.options.output_compression;
    }
    if (typeof request.options?.moderation === 'string') body.moderation = request.options.moderation;
    if (typeof request.options?.complexity === 'string') body.complexity = request.options.complexity;
    if (request.transparentBackground && request.model.supports_transparency) {
      body.background = 'transparent';
      if (outputFormat === 'jpeg') {
        body.output_format = 'png';
        delete body.output_compression;
      }
    }

    let response: Response;
    try {
      response = await fetch('https://api.openai.com/v1/images/edits', {
        method: 'POST',
        headers: { Authorization: `Bearer ${request.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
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
      assets: [{ data: b64decode(first.b64_json), mimeType: `image/${body.output_format === 'jpeg' ? 'jpeg' : body.output_format === 'webp' ? 'webp' : 'png'}` }],
      provider: this.provider,
      modelId: request.model.id,
      apiModelId: request.model.api_model_id,
    };
  }
}

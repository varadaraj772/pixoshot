/** ByteDance Seedream (BytePlus ModelArk) provider adapter. */
import { b64decode, b64encode, downloadImage, errorMessage, isRetryableStatus, isTimeoutError, mapProviderStatus, sizeForRatio } from './http';
import { parseLayerImage } from './imageUtils';
import {
  ModelAdapter,
  ProviderAdapterError,
  type DecomposedLayer,
  type DecompositionRequest,
  type DecompositionResult,
  type GenerationRequest,
  type GenerationResult,
} from './types';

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

  /** Seedream layer decomposition: one image in, a base plus up to 99 RGBA layers out (all-or-nothing). */
  override async decomposeLayers(request: DecompositionRequest): Promise<DecompositionResult> {
    const body: Record<string, unknown> = {
      model: request.model.api_model_id,
      image: `data:${request.mimeType || 'image/png'};base64,${b64encode(request.imageBytes)}`,
      layer_decomposition: true,
      layer_decomposition_options: { max_images: Math.min(100, Math.max(2, request.targetLayers ?? 8)) },
      size: 'auto',
      response_format: 'b64_json',
      watermark: false,
    };
    if (request.instructions) body.prompt = request.instructions;

    let response: Response;
    try {
      response = await fetch('https://ark.ap-southeast.bytepluses.com/api/v3/images/generations', {
        method: 'POST',
        headers: { Authorization: `Bearer ${request.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(240_000),
      });
    } catch (err) {
      throw new ProviderAdapterError(
        isTimeoutError(err) ? 'Seedream layer request timed out' : `Seedream transport error: ${errorMessage(err)}`,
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

    const payload = (await response.json()) as {
      data?: Array<{ b64_json?: string; url?: string; z_index?: number; name?: string; error?: unknown }>;
    };
    const items = (payload.data ?? []).filter((item) => !item.error && (item.b64_json || item.url));
    if (!items.length) throw new ProviderAdapterError('Seedream did not return any layers', { provider: 'bytedance', statusCode: 502 });
    items.sort((a, b) => (a.z_index ?? 0) - (b.z_index ?? 0));

    const layers: DecomposedLayer[] = [];
    for (const [idx, item] of items.entries()) {
      let bytes: Uint8Array;
      try {
        bytes = item.b64_json ? b64decode(item.b64_json) : (await downloadImage(item.url!)).data;
      } catch (err) {
        throw new ProviderAdapterError(`Seedream layer ${idx} download failed: ${errorMessage(err)}`, { provider: 'bytedance', statusCode: 502, retryable: true });
      }
      const parsed = await parseLayerImage(bytes).catch((err: unknown) => {
        throw new ProviderAdapterError(`Malformed layer ${idx} returned by Seedream: ${errorMessage(err)}`, { provider: 'bytedance', statusCode: 502 });
      });
      layers.push({
        layerId: `layer_${idx}`,
        name: item.name || (idx === 0 ? 'Background' : `Layer ${idx}`),
        order: idx,
        data: parsed.png,
        mimeType: 'image/png',
        metadata: { width: parsed.width, height: parsed.height, hasAlpha: parsed.hasAlpha, offsetX: null, offsetY: null, alignmentMode: 'full_canvas_registered' },
      });
    }

    const { width: canvasWidth, height: canvasHeight } = layers[0]!.metadata;
    const allMatch = layers.every((l) => l.metadata.width === canvasWidth && l.metadata.height === canvasHeight);
    for (const l of layers) {
      if (allMatch) {
        l.metadata.offsetX = 0;
        l.metadata.offsetY = 0;
      } else if (l.metadata.width !== canvasWidth || l.metadata.height !== canvasHeight) {
        l.metadata.alignmentMode = 'unaligned_dimensions';
      }
    }
    return {
      layers,
      provider: this.provider,
      modelId: request.model.id,
      apiModelId: request.model.api_model_id,
      canvasWidth,
      canvasHeight,
      alignmentGuaranteed: false,
      alignmentNote: allMatch
        ? `All ${layers.length} layers share the ${canvasWidth}x${canvasHeight} canvas, but Seedream does not document alignment guarantees.`
        : 'Seedream returned layers of different sizes without usable offsets, so exact reconstruction is not guaranteed.',
    };
  }
}

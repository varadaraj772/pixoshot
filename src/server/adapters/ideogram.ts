/** Ideogram direct API: Precise Edit (multipart form, Api-Key header). */
import sharp from 'sharp';
import { downloadImage, errorMessage, isRetryableStatus, isTimeoutError, mapProviderStatus, toBlob } from './http';
import { ModelAdapter, ProviderAdapterError, type GenerationRequest, type GenerationResult } from './types';

/** Whole-image edits are bounded by 4,194,304 pixels; larger images are scaled down by the API. */
const MAX_EDIT_PIXELS = 4_194_304;

/** Scale oversized sources ourselves so the output size is predictable instead of silently reduced. */
async function fitToEditLimit(bytes: Uint8Array, type: string): Promise<{ bytes: Uint8Array; type: string }> {
  try {
    const meta = await sharp(bytes).metadata();
    const pixels = (meta.width ?? 0) * (meta.height ?? 0);
    if (pixels <= MAX_EDIT_PIXELS) return { bytes, type };
    const scale = Math.sqrt(MAX_EDIT_PIXELS / pixels);
    const resized = await sharp(bytes)
      .resize(Math.floor((meta.width ?? 1) * scale), Math.floor((meta.height ?? 1) * scale))
      .png()
      .toBuffer();
    return { bytes: new Uint8Array(resized), type: 'image/png' };
  } catch {
    return { bytes, type };
  }
}

export class IdeogramAdapter extends ModelAdapter {
  readonly provider = 'ideogram' as const;

  async generate(request: GenerationRequest): Promise<GenerationResult> {
    const form = new FormData();
    form.append('prompt', request.prompt);
    const source = await fitToEditLimit(request.imageBytes ?? new Uint8Array(), request.mimeType || 'image/png');
    form.append('image', toBlob(source.bytes, source.type), 'image.png');
    // Up to 4 references (3 with a mask; Pixoshot sends no mask).
    for (const ref of (request.referenceImages ?? []).slice(0, 4)) {
      form.append('reference_images', toBlob(ref.data, ref.mimeType || 'image/png'), 'reference.png');
    }
    form.append('quality', String(request.options?.quality ?? 'medium'));
    form.append('num_images', '1');

    let res: Response;
    try {
      res = await fetch(`https://api.ideogram.ai/v2/image/precise-edit/${request.model.api_model_id}`, {
        method: 'POST',
        headers: { 'Api-Key': request.apiKey },
        body: form,
        signal: AbortSignal.timeout(180_000),
      });
    } catch (err) {
      throw new ProviderAdapterError(
        isTimeoutError(err) ? 'Ideogram request timed out' : `Ideogram transport error: ${errorMessage(err)}`,
        { provider: 'ideogram', statusCode: isTimeoutError(err) ? 504 : 502, retryable: true },
      );
    }
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new ProviderAdapterError(`Ideogram error (${res.status}): ${text.slice(0, 300)}`, {
        provider: 'ideogram',
        statusCode: mapProviderStatus(res.status),
        retryable: isRetryableStatus(res.status),
      });
    }
    const payload = (await res.json()) as { data?: Array<{ url?: string; is_image_safe?: boolean }> };
    const first = payload.data?.[0];
    if (!first?.url) {
      throw new ProviderAdapterError(
        first && first.is_image_safe === false ? 'Ideogram filtered the result as unsafe' : 'Ideogram did not return an image',
        { provider: 'ideogram', statusCode: 502 },
      );
    }
    let asset;
    try {
      asset = await downloadImage(first.url);
    } catch (err) {
      throw new ProviderAdapterError(`Ideogram image download failed: ${errorMessage(err)}`, { provider: 'ideogram', statusCode: 502, retryable: true });
    }
    return { assets: [asset], provider: this.provider, modelId: request.model.id, apiModelId: request.model.api_model_id };
  }
}

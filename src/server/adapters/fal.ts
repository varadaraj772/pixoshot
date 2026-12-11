/** fal.ai provider adapter: one key, many hosted image-editing models (queue API). */
import { b64encode, downloadImage, errorMessage, isRetryableStatus, isTimeoutError, mapProviderStatus, sleep } from './http';
import { ModelAdapter, ProviderAdapterError, type GenerationRequest, type GenerationResult } from './types';

const REQUEST_TIMEOUT_MS = 60_000;
const POLL_DEADLINE_MS = 180_000;
const POLL_INTERVAL_MS = 1_500;
const MAX_INPUT_IMAGES = 10;

/** fal schemas differ per model, so each family gets its own body (verified against fal schema pages, 2026-12-11). */
export function buildFalBody(request: GenerationRequest, imageUrls: string[]): Record<string, unknown> {
  const id = request.model.api_model_id;
  const ratio = request.aspectRatio ?? '1:1';
  const res = (request.resolution ?? '1K').toUpperCase();
  const body: Record<string, unknown> = { prompt: request.prompt };
  const opts = request.options ?? {};

  if (id.startsWith('microsoft/mai-image')) {
    body.image_urls = imageUrls.slice(0, 5);
    body.resolution = res === '2K' ? '2K' : '1K';
    body.output_format = 'png';
    if (request.transparentBackground) body.background = 'transparent';
  } else if (id.startsWith('blackforestlabs/flux-3.1')) {
    body.image_urls = imageUrls;
    body.aspect_ratio = ratio;
    body.resolution = res.toLowerCase();
    body.output_format = 'png';
  } else if (id.startsWith('ideogram/')) {
    body.image_url = imageUrls[0];
    if (imageUrls.length > 1) body.reference_image_urls = imageUrls.slice(1, 4);
    body.quality = opts.quality ?? 'medium';
    if (request.transparentBackground) body.background = 'transparent';
  } else if (id.startsWith('kling/')) {
    body.image_urls = imageUrls;
    body.aspect_ratio = ratio;
    body.resolution = res === '4K' ? '4K' : '2K';
    body.num_images = 1;
  } else if (id.startsWith('luma/')) {
    body.image_url = imageUrls[0];
    if (imageUrls.length > 1) body.reference_image_urls = imageUrls.slice(1);
    body.output_format = 'png';
  } else {
    body.image_urls = imageUrls;
    body.aspect_ratio = ratio;
    body.num_images = 1;
    body.output_format = 'png';
  }
  return body;
}

interface QueueSubmit {
  request_id?: string;
  status_url?: string;
  response_url?: string;
}

export class FalAdapter extends ModelAdapter {
  readonly provider = 'fal' as const;

  async generate(request: GenerationRequest): Promise<GenerationResult> {
    const limit = Math.min(MAX_INPUT_IMAGES, (request.model.max_reference_images ?? MAX_INPUT_IMAGES - 1) + 1);
    const toUrl = (bytes: Uint8Array, type: string) => `data:${type};base64,${b64encode(bytes)}`;
    const imageUrls = [toUrl(request.imageBytes ?? new Uint8Array(), request.mimeType || 'image/jpeg')];
    for (const ref of request.referenceImages ?? []) {
      if (imageUrls.length >= limit) break;
      imageUrls.push(toUrl(ref.data, ref.mimeType || 'image/png'));
    }

    const headers = { Authorization: `Key ${request.apiKey}`, 'Content-Type': 'application/json' };
    const fail = async (res: Response, what: string): Promise<never> => {
      const text = await res.text().catch(() => '');
      throw new ProviderAdapterError(`fal ${what} error (${res.status}): ${text.slice(0, 300)}`, {
        provider: 'fal',
        statusCode: mapProviderStatus(res.status),
        retryable: isRetryableStatus(res.status),
      });
    };

    try {
      const submit = await fetch(`https://queue.fal.run/${request.model.api_model_id}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(buildFalBody(request, imageUrls)),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (!submit.ok) return await fail(submit, 'submit');
      const queued = (await submit.json()) as QueueSubmit;
      if (!queued.status_url || !queued.response_url) {
        throw new ProviderAdapterError('fal did not return queue URLs', { provider: 'fal', statusCode: 502 });
      }

      const deadline = Date.now() + POLL_DEADLINE_MS;
      while (Date.now() < deadline) {
        await sleep(POLL_INTERVAL_MS);
        const poll = await fetch(queued.status_url, { headers, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
        if (!poll.ok) return await fail(poll, 'status');
        const state = (await poll.json()) as { status?: string };
        if (state.status === 'COMPLETED') {
          const result = await fetch(queued.response_url, { headers, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
          if (!result.ok) return await fail(result, 'result');
          const payload = (await result.json()) as { images?: Array<{ url?: string }> };
          const url = payload.images?.[0]?.url;
          if (!url) throw new ProviderAdapterError('fal did not return an image', { provider: 'fal', statusCode: 502 });
          const asset = await downloadImage(url);
          return { assets: [asset], provider: this.provider, modelId: request.model.id, apiModelId: request.model.api_model_id };
        }
        if (state.status && !['IN_QUEUE', 'IN_PROGRESS'].includes(state.status)) {
          throw new ProviderAdapterError(`fal job ended with status ${state.status}`, { provider: 'fal', statusCode: 502 });
        }
      }
      throw new ProviderAdapterError('fal generation timed out', { provider: 'fal', statusCode: 504, retryable: true });
    } catch (err) {
      if (err instanceof ProviderAdapterError) throw err;
      throw new ProviderAdapterError(
        isTimeoutError(err) ? 'fal request timed out' : `fal transport error: ${errorMessage(err)}`,
        { provider: 'fal', statusCode: isTimeoutError(err) ? 504 : 502, retryable: true },
      );
    }
  }
}

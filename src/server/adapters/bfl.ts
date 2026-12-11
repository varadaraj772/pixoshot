/** Black Forest Labs (FLUX.2 Pro) provider adapter. */
import { b64encode, errorMessage, isTimeoutError, sizeForRatio, sleep } from './http';
import {
  ModelAdapter,
  ProviderAdapterError,
  type GenerationRequest,
  type GenerationResult,
} from './types';

const REQUEST_TIMEOUT_MS = 60_000;
const POLL_DEADLINE_MS = 120_000;
const POLL_INTERVAL_MS = 750;

const SIZE_AREA: Record<string, number> = { '1K': 1_000_000, '2K': 3_900_000 };
const FLUX3_RESOLUTION: Record<string, string> = { '1K': '1k', '2K': '2k', '4K': '4k' };

type OptionMap = Record<string, string | number | boolean>;
const opt = (request: GenerationRequest): OptionMap => request.options ?? {};

/**
 * Build the request body for a BFL endpoint.
 * FLUX.2 takes input_image, input_image_2 ... and width/height (no aspect_ratio field).
 * FLUX 3 and 3.1 take an images array plus aspect_ratio and a resolution tier.
 */
export function buildBflBody(request: GenerationRequest): Record<string, unknown> {
  const id = request.model.api_model_id;
  const options = opt(request);
  const maxImages = (request.model.max_reference_images ?? 0) + 1;
  const sources = [request.imageBytes ?? new Uint8Array(), ...(request.referenceImages ?? []).map((ref) => ref.data)].slice(0, maxImages);
  const encoded = sources.map((bytes) => b64encode(bytes));
  const body: Record<string, unknown> = { prompt: request.prompt };
  const set = (key: string, value: unknown) => {
    if (value !== undefined && value !== '') body[key] = value;
  };

  if (id.startsWith('flux-3')) {
    body.images = encoded;
    body.aspect_ratio = request.aspectRatio ?? '1:1';
    body.resolution = FLUX3_RESOLUTION[(request.resolution ?? '1K').toUpperCase()] ?? '1k';
    set('safety_tolerance', options.safety_tolerance);
    if (id === 'flux-3.1-image') {
      set('mode', options.mode);
      set('grounding', options.grounding);
      set('output_format', options.output_format);
    } else if (id === 'flux-3-image') {
      if (typeof options.grounding === 'boolean') body.grounding = options.grounding;
    } else {
      set('seed', options.seed);
      set('steps', options.steps);
      set('output_format', options.output_format);
    }
    return body;
  }

  encoded.forEach((data, index) => {
    body[index === 0 ? 'input_image' : `input_image_${index + 1}`] = data;
  });
  const [width, height] = sizeForRatio(request.aspectRatio ?? '1:1', SIZE_AREA[(request.resolution ?? '1K').toUpperCase()] ?? SIZE_AREA['1K']!, {
    multiple: 16,
    minPixels: 4_096,
    maxPixels: 4_000_000,
  });
  body.width = width;
  body.height = height;
  set('seed', options.seed);
  set('output_format', options.output_format);
  set('safety_tolerance', options.safety_tolerance);
  if (id === 'flux-2-flex') {
    set('steps', options.steps);
    set('guidance', options.guidance);
    if (typeof options.prompt_upsampling === 'boolean') body.prompt_upsampling = options.prompt_upsampling;
  } else if ((id === 'flux-2-pro' || id === 'flux-2-max') && options.prompt_upsampling === false) {
    body.disable_pup = true;
  }
  return body;
}

export class BFLAdapter extends ModelAdapter {
  readonly provider = 'bfl' as const;

  async generate(request: GenerationRequest): Promise<GenerationResult> {
    const apiKey = request.apiKey;
    const body = buildBflBody(request);

    try {
      const submit = await fetch(`https://api.bfl.ai/v1/${request.model.api_model_id}`, {
        method: 'POST',
        headers: { 'x-key': apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (!submit.ok) {
        const text = await submit.text().catch(() => '');
        const status = [401, 403].includes(submit.status) ? 401 : submit.status === 429 ? 429 : 502;
        throw new ProviderAdapterError(`BFL API error (${submit.status}): ${text.slice(0, 300)}`, {
          provider: 'bfl',
          statusCode: status,
          retryable: [429, 500, 502, 503, 504].includes(submit.status),
        });
      }

      const submitData = (await submit.json()) as { polling_url?: string };
      const pollingUrl = submitData.polling_url;
      if (!pollingUrl) {
        throw new ProviderAdapterError('BFL API did not return polling_url', {
          provider: 'bfl',
          statusCode: 502,
        });
      }

      const deadline = Date.now() + POLL_DEADLINE_MS;
      while (Date.now() < deadline) {
        await sleep(POLL_INTERVAL_MS);
        const poll = await fetch(pollingUrl, {
          headers: { 'x-key': apiKey },
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
        if (!poll.ok) {
          const text = await poll.text().catch(() => '');
          throw new ProviderAdapterError(`BFL polling error (${poll.status}): ${text.slice(0, 300)}`, {
            provider: 'bfl',
            statusCode: 502,
          });
        }
        const data = (await poll.json()) as {
          status?: string;
          result?: { sample?: string };
          details?: Record<string, unknown>;
        };
        const status = data.status;
        if (status === 'Ready') {
          const sampleUrl = data.result?.sample;
          if (!sampleUrl) {
            throw new ProviderAdapterError('BFL Ready response missing result.sample', {
              provider: 'bfl',
              statusCode: 502,
            });
          }
          // BFL docs: do not send x-key header when downloading from delivery URL.
          const asset = await fetch(sampleUrl, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
          if (!asset.ok) {
            throw new ProviderAdapterError(`Failed to download BFL output (${asset.status})`, {
              provider: 'bfl',
              statusCode: 502,
            });
          }
          const contentType = (asset.headers.get('content-type') ?? 'image/jpeg').split(';')[0]!.trim();
          return {
            assets: [{ data: new Uint8Array(await asset.arrayBuffer()), mimeType: contentType }],
            provider: this.provider,
            modelId: request.model.id,
            apiModelId: request.model.api_model_id,
          };
        }
        if (status && ['Error', 'Failed', 'Request Moderated', 'Content Moderated'].includes(status)) {
          const reasons = data.details?.['Moderation Reasons'];
          const detail = Array.isArray(reasons) && reasons.length ? ` (${reasons.join(', ')})` : '';
          throw new ProviderAdapterError(`BFL generation failed with status: ${status}${detail}`, {
            provider: 'bfl',
            statusCode: 502,
          });
        }
      }
    } catch (err) {
      if (err instanceof ProviderAdapterError) throw err;
      if (isTimeoutError(err)) {
        throw new ProviderAdapterError('BFL generation timed out', {
          provider: 'bfl',
          statusCode: 504,
          retryable: true,
        });
      }
      throw new ProviderAdapterError(`BFL transport error: ${errorMessage(err)}`, {
        provider: 'bfl',
        statusCode: 502,
        retryable: true,
      });
    }

    throw new ProviderAdapterError('BFL generation timed out', { provider: 'bfl', statusCode: 504 });
  }
}

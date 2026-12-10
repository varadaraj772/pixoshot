/** Black Forest Labs (FLUX.2 Pro) provider adapter. */
import { b64encode, errorMessage, isTimeoutError, sleep } from './http';
import {
  ModelAdapter,
  ProviderAdapterError,
  type GenerationRequest,
  type GenerationResult,
} from './types';

const REQUEST_TIMEOUT_MS = 60_000;
const POLL_DEADLINE_MS = 120_000;
const POLL_INTERVAL_MS = 750;

export class BFLAdapter extends ModelAdapter {
  readonly provider = 'bfl' as const;

  async generate(request: GenerationRequest): Promise<GenerationResult> {
    const imageB64 = b64encode(request.imageBytes ?? new Uint8Array());
    const apiKey = request.apiKey;

    try {
      const submit = await fetch(`https://api.bfl.ai/v1/${request.model.api_model_id}`, {
        method: 'POST',
        headers: { 'x-key': apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: request.prompt,
          input_image: imageB64,
          aspect_ratio: request.aspectRatio ?? '1:1',
        }),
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
        const data = (await poll.json()) as { status?: string; result?: { sample?: string } };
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
          throw new ProviderAdapterError(`BFL generation failed with status: ${status}`, {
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

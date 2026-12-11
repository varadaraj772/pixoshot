/** Luma Agents API direct adapter (image_edit with Uni-1). */
import { b64encode, downloadImage, errorMessage, isRetryableStatus, isTimeoutError, mapProviderStatus, sleep } from './http';
import { ModelAdapter, ProviderAdapterError, type GenerationRequest, type GenerationResult } from './types';

const BASE = 'https://agents.lumalabs.ai/v1';
const POLL_INTERVAL_MS = 2_500;
const POLL_DEADLINE_MS = 180_000;

export class LumaAdapter extends ModelAdapter {
  readonly provider = 'luma' as const;

  async generate(request: GenerationRequest): Promise<GenerationResult> {
    const media = (bytes: Uint8Array, type: string) => ({ data: b64encode(bytes), media_type: type });
    const body: Record<string, unknown> = {
      type: 'image_edit',
      prompt: request.prompt.slice(0, 6000),
      model: request.model.api_model_id,
      source: media(request.imageBytes ?? new Uint8Array(), request.mimeType || 'image/png'),
      output_format: 'png',
    };
    const refs = (request.referenceImages ?? []).slice(0, 8).map((ref) => media(ref.data, ref.mimeType || 'image/png'));
    if (refs.length) body.image_ref = refs;

    const headers = { Authorization: `Bearer ${request.apiKey}`, 'Content-Type': 'application/json' };
    const fail = async (res: Response, what: string): Promise<never> => {
      const text = await res.text().catch(() => '');
      throw new ProviderAdapterError(`Luma ${what} error (${res.status}): ${text.slice(0, 300)}`, {
        provider: 'luma',
        statusCode: mapProviderStatus(res.status),
        retryable: isRetryableStatus(res.status),
      });
    };

    try {
      const create = await fetch(`${BASE}/generations`, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(60_000) });
      if (!create.ok) return await fail(create, 'submit');
      const { id } = (await create.json()) as { id?: string };
      if (!id) throw new ProviderAdapterError('Luma did not return a generation id', { provider: 'luma', statusCode: 502 });

      const deadline = Date.now() + POLL_DEADLINE_MS;
      while (Date.now() < deadline) {
        await sleep(POLL_INTERVAL_MS);
        const poll = await fetch(`${BASE}/generations/${encodeURIComponent(id)}`, { headers, signal: AbortSignal.timeout(60_000) });
        if (!poll.ok) return await fail(poll, 'poll');
        const data = (await poll.json()) as { state?: string; failure_reason?: string; output?: Array<{ url?: string }> };
        if (data.state === 'failed') {
          throw new ProviderAdapterError(`Luma generation failed${data.failure_reason ? `: ${data.failure_reason}` : ''}`, { provider: 'luma', statusCode: 502 });
        }
        if (data.state === 'completed') {
          const url = data.output?.[0]?.url;
          if (!url) throw new ProviderAdapterError('Luma completed without an image', { provider: 'luma', statusCode: 502 });
          const asset = await downloadImage(url);
          return { assets: [asset], provider: this.provider, modelId: request.model.id, apiModelId: request.model.api_model_id };
        }
      }
      throw new ProviderAdapterError('Luma generation timed out', { provider: 'luma', statusCode: 504, retryable: true });
    } catch (err) {
      if (err instanceof ProviderAdapterError) throw err;
      throw new ProviderAdapterError(
        isTimeoutError(err) ? 'Luma request timed out' : `Luma transport error: ${errorMessage(err)}`,
        { provider: 'luma', statusCode: isTimeoutError(err) ? 504 : 502, retryable: true },
      );
    }
  }
}

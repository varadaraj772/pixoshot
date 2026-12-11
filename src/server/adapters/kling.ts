/** Kling Image 4.0 direct adapter (Singapore endpoint, Bearer API key). */
import sharp from 'sharp';
import { b64encode, downloadImage, errorMessage, isRetryableStatus, isTimeoutError, mapProviderStatus, sleep } from './http';
import { ModelAdapter, ProviderAdapterError, type GenerationRequest, type GenerationResult } from './types';

const BASE = 'https://api-singapore.klingai.com';
const POLL_INTERVAL_MS = 2_500;
const POLL_DEADLINE_MS = 240_000;
const MAX_IMAGES = 10;

export class KlingAdapter extends ModelAdapter {
  readonly provider = 'kling' as const;

  async generate(request: GenerationRequest): Promise<GenerationResult> {
    // Kling documents JPEG and PNG reference images only, so re-encode anything else as PNG.
    const normalise = async (bytes: Uint8Array): Promise<Uint8Array> => {
      try {
        const meta = await sharp(bytes).metadata();
        if (meta.format === 'png' || meta.format === 'jpeg') return bytes;
        return new Uint8Array(await sharp(bytes).png().toBuffer());
      } catch {
        return bytes;
      }
    };
    const images = await Promise.all(
      [request.imageBytes ?? new Uint8Array(), ...(request.referenceImages ?? []).map((r) => r.data)].slice(0, MAX_IMAGES).map(normalise),
    );
    const refs = images.map((bytes, i) => `@Image${i + 1}`);
    const contents: Array<Record<string, unknown>> = [
      { type: 'prompt', text: `Edit ${refs[0]}${refs.length > 1 ? ` using ${refs.slice(1).join(', ')} as references` : ''}. ${request.prompt}` },
      ...images.map((bytes, i) => ({ type: 'refer_image', url: b64encode(bytes), id: `Image${i + 1}` })),
    ];
    const resolution = (request.resolution ?? '2K').toLowerCase() === '4k' ? '4k' : '2k';
    const body = {
      contents,
      settings: { result_type: 'single', n: 1, resolution, aspect_ratio: request.aspectRatio ?? 'auto' },
    };

    const headers = { Authorization: `Bearer ${request.apiKey}`, 'Content-Type': 'application/json' };
    const fail = async (res: Response, what: string): Promise<never> => {
      const text = await res.text().catch(() => '');
      throw new ProviderAdapterError(`Kling ${what} error (${res.status}): ${text.slice(0, 300)}`, {
        provider: 'kling',
        statusCode: mapProviderStatus(res.status),
        retryable: isRetryableStatus(res.status),
      });
    };

    try {
      const create = await fetch(`${BASE}/image-generation/kling-4.0`, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(60_000) });
      if (!create.ok) return await fail(create, 'submit');
      const created = (await create.json()) as { code?: number; message?: string; data?: { id?: string } };
      const id = created.data?.id;
      if (!id) {
        throw new ProviderAdapterError(`Kling did not return a task id${created.message ? `: ${created.message}` : ''}`, { provider: 'kling', statusCode: 502 });
      }

      const deadline = Date.now() + POLL_DEADLINE_MS;
      while (Date.now() < deadline) {
        await sleep(POLL_INTERVAL_MS);
        const poll = await fetch(`${BASE}/tasks?task_ids=${encodeURIComponent(id)}`, { headers, signal: AbortSignal.timeout(60_000) });
        if (!poll.ok) return await fail(poll, 'poll');
        const payload = (await poll.json()) as { data?: Array<{ status?: string; outputs?: Array<{ url?: string }> }> };
        const task = payload.data?.[0];
        if (task?.status === 'failed') throw new ProviderAdapterError('Kling generation failed', { provider: 'kling', statusCode: 502 });
        if (task?.status === 'succeeded') {
          const url = task.outputs?.[0]?.url;
          if (!url) throw new ProviderAdapterError('Kling finished without an image', { provider: 'kling', statusCode: 502 });
          const asset = await downloadImage(url);
          return { assets: [asset], provider: this.provider, modelId: request.model.id, apiModelId: request.model.api_model_id };
        }
      }
      throw new ProviderAdapterError('Kling generation timed out', { provider: 'kling', statusCode: 504, retryable: true });
    } catch (err) {
      if (err instanceof ProviderAdapterError) throw err;
      throw new ProviderAdapterError(
        isTimeoutError(err) ? 'Kling request timed out' : `Kling transport error: ${errorMessage(err)}`,
        { provider: 'kling', statusCode: isTimeoutError(err) ? 504 : 502, retryable: true },
      );
    }
  }
}

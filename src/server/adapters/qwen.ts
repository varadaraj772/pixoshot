/** Alibaba Model Studio adapter for Qwen-Image 2.0 edits (Bearer key, per-workspace endpoint). */
import { b64encode, downloadImage, errorMessage, isRetryableStatus, isTimeoutError, mapProviderStatus } from './http';
import { unpackCredential, validateEndpoint } from './endpoint';
import { ModelAdapter, ProviderAdapterError, type GenerationRequest, type GenerationResult } from './types';

const MAX_IMAGES = 3;

export class QwenAdapter extends ModelAdapter {
  readonly provider = 'qwen' as const;

  async generate(request: GenerationRequest): Promise<GenerationResult> {
    const { endpoint, key } = unpackCredential(request.apiKey);
    if (!endpoint) {
      throw new ProviderAdapterError('Add your Model Studio endpoint in Settings together with the key.', { provider: 'qwen', statusCode: 401 });
    }
    let origin: string;
    try {
      origin = validateEndpoint('qwen', endpoint);
    } catch (err) {
      throw new ProviderAdapterError(errorMessage(err), { provider: 'qwen', statusCode: 400 });
    }

    const toUrl = (bytes: Uint8Array, type: string) => `data:${type};base64,${b64encode(bytes)}`;
    const content: Array<Record<string, string>> = [{ image: toUrl(request.imageBytes ?? new Uint8Array(), request.mimeType || 'image/png') }];
    for (const ref of (request.referenceImages ?? []).slice(0, MAX_IMAGES - 1)) {
      content.push({ image: toUrl(ref.data, ref.mimeType || 'image/png') });
    }
    content.push({ text: request.prompt });

    let res: Response;
    try {
      res = await fetch(`${origin}/api/v1/services/aigc/multimodal-generation/generation`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: request.model.api_model_id,
          input: { messages: [{ role: 'user', content }] },
          parameters: { n: 1, watermark: false },
        }),
        signal: AbortSignal.timeout(180_000),
      });
    } catch (err) {
      throw new ProviderAdapterError(
        isTimeoutError(err) ? 'Qwen request timed out' : `Qwen transport error: ${errorMessage(err)}`,
        { provider: 'qwen', statusCode: isTimeoutError(err) ? 504 : 502, retryable: true },
      );
    }
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new ProviderAdapterError(`Qwen error (${res.status}): ${text.slice(0, 300)}`, {
        provider: 'qwen',
        statusCode: mapProviderStatus(res.status),
        retryable: isRetryableStatus(res.status),
      });
    }
    const payload = (await res.json()) as { output?: { choices?: Array<{ message?: { content?: Array<{ image?: string }> } }> } };
    const url = payload.output?.choices?.[0]?.message?.content?.find((item) => item.image)?.image;
    if (!url) throw new ProviderAdapterError('Qwen did not return an image', { provider: 'qwen', statusCode: 502 });
    let asset;
    try {
      asset = await downloadImage(url);
    } catch (err) {
      throw new ProviderAdapterError(`Qwen image download failed: ${errorMessage(err)}`, { provider: 'qwen', statusCode: 502, retryable: true });
    }
    return { assets: [asset], provider: this.provider, modelId: request.model.id, apiModelId: request.model.api_model_id };
  }
}

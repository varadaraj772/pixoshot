/** Microsoft Foundry adapter for MAI-Image 2.7 edits (multipart, api-key header, per-resource endpoint). */
import { b64decode, errorMessage, isRetryableStatus, isTimeoutError, mapProviderStatus, toBlob } from './http';
import { unpackCredential, validateEndpoint } from './endpoint';
import { ModelAdapter, ProviderAdapterError, type GenerationRequest, type GenerationResult } from './types';

const MAX_IMAGES = 5;

export class FoundryAdapter extends ModelAdapter {
  readonly provider = 'foundry' as const;

  async generate(request: GenerationRequest): Promise<GenerationResult> {
    const { endpoint, key } = unpackCredential(request.apiKey);
    if (!endpoint) {
      throw new ProviderAdapterError('Add your Foundry endpoint in Settings together with the key.', { provider: 'foundry', statusCode: 401 });
    }
    let origin: string;
    try {
      origin = validateEndpoint('foundry', endpoint);
    } catch (err) {
      throw new ProviderAdapterError(errorMessage(err), { provider: 'foundry', statusCode: 400 });
    }

    const form = new FormData();
    // The deployment name must match the model name, as in the Pixoshot Foundry guide.
    form.append('model', request.model.api_model_id);
    form.append('prompt', request.prompt);
    form.append('image', toBlob(request.imageBytes ?? new Uint8Array(), request.mimeType || 'image/png'), 'image.png');
    for (const ref of (request.referenceImages ?? []).slice(0, MAX_IMAGES - 1)) {
      form.append('image', toBlob(ref.data, ref.mimeType || 'image/png'), 'reference.png');
    }

    let res: Response;
    try {
      res = await fetch(`${origin}/mai/v1/images/edits`, {
        method: 'POST',
        headers: { 'api-key': key },
        body: form,
        signal: AbortSignal.timeout(180_000),
      });
    } catch (err) {
      throw new ProviderAdapterError(
        isTimeoutError(err) ? 'Foundry request timed out' : `Foundry transport error: ${errorMessage(err)}`,
        { provider: 'foundry', statusCode: isTimeoutError(err) ? 504 : 502, retryable: true },
      );
    }
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new ProviderAdapterError(`Foundry error (${res.status}): ${text.slice(0, 300)}`, {
        provider: 'foundry',
        statusCode: mapProviderStatus(res.status),
        retryable: isRetryableStatus(res.status),
      });
    }
    const payload = (await res.json()) as { data?: Array<{ b64_json?: string }> };
    const b64 = payload.data?.[0]?.b64_json;
    if (!b64) throw new ProviderAdapterError('Foundry did not return an image', { provider: 'foundry', statusCode: 502 });
    return {
      assets: [{ data: b64decode(b64), mimeType: 'image/png' }],
      provider: this.provider,
      modelId: request.model.id,
      apiModelId: request.model.api_model_id,
    };
  }
}

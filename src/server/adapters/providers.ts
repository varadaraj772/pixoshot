/** Convenience facade over the adapter registry. */
import { getAdapterForModel, resolveModel } from './registry';
import { serverApiKey } from '../providerEnv';
import type { ProviderId } from './types';

export function getProviderForModel(model: string): ProviderId {
  return resolveModel(model).provider;
}

/** Returns the server-side API key from env for a provider, or null if unset/placeholder. */
export function getServerApiKey(provider: string): string | null {
  return serverApiKey(provider as ProviderId);
}

/** Dispatch image-to-image generation through the centralized adapter layer. */
export async function generateImageWithProvider(args: {
  model: string;
  apiKey: string;
  prompt: string;
  imageBytes: Uint8Array;
  mimeType: string;
  aspectRatio: string;
  resolution: string;
  quality: string;
  outputMimeType?: string | null;
}): Promise<{ data: Uint8Array; mimeType: string }> {
  const { definition, adapter } = getAdapterForModel(args.model);
  const result = await adapter.generate({
    model: definition,
    apiKey: args.apiKey,
    prompt: args.prompt,
    imageBytes: args.imageBytes,
    mimeType: args.mimeType,
    aspectRatio: args.aspectRatio,
    resolution: args.resolution,
    quality: args.quality,
    outputMimeType: args.outputMimeType ?? null,
  });
  const first = result.assets[0]!;
  return { data: first.data, mimeType: first.mimeType };
}

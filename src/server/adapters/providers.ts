/** Convenience facade over the adapter registry. */
import { getAdapterForModel, resolveModel } from './registry';
import type { ProviderId } from './types';

export function getProviderForModel(model: string): ProviderId {
  return resolveModel(model).provider;
}

/** Returns the server-side API key from env for a provider, or null if unset/placeholder. */
export function getServerApiKey(provider: string): string | null {
  const envVar: Record<string, string> = {
    gemini: 'GOOGLE_AI_API_KEY',
    openai: 'OPENAI_API_KEY',
    bfl: 'BFL_API_KEY',
    xai: 'XAI_API_KEY',
    bytedance: 'BYTEPLUS_API_KEY',
    fal: 'FAL_KEY',
    ideogram: 'IDEOGRAM_API_KEY',
    luma: 'LUMA_API_KEY',
    kling: 'KLING_API_KEY',
    foundry: 'FOUNDRY_API_KEY',
    qwen: 'DASHSCOPE_API_KEY',
  };
  const name = envVar[provider];
  if (!name) return null;
  const value = (process.env[name] ?? '').trim();
  if (!value || value.startsWith('your_')) return null;
  return value;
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

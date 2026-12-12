import { PROVIDER_IDS, type ProviderId } from '../types/providers';

/** Environment variable that holds a server-side fallback key for each provider. */
export const PROVIDER_KEY_ENV: Record<ProviderId, string> = {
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

export function allowServerFallback(): boolean {
  const raw = (process.env.ALLOW_SERVER_FALLBACK_KEYS ?? 'false').trim().toLowerCase();
  return ['1', 'true', 'yes', 'on'].includes(raw);
}

/** Returns the server-side API key from env for a provider, or null if unset/placeholder/disabled. */
export function serverApiKey(provider: ProviderId): string | null {
  if (!allowServerFallback()) return null;
  const value = (process.env[PROVIDER_KEY_ENV[provider]] || '').trim();
  if (!value || value.startsWith('your_')) return null;
  return value;
}

/** Compile-time guard: every provider id must have an env var entry. */
export const PROVIDER_KEY_ENV_VARS: readonly string[] = PROVIDER_IDS.map(
  (provider) => PROVIDER_KEY_ENV[provider]
);

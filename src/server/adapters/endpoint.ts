/**
 * Providers with a per-account host (Microsoft Foundry, Alibaba Model Studio) store the endpoint
 * and key together in the encrypted BYOK cookie. The endpoint is user-supplied and the server
 * calls it with the key, so it is restricted to each provider's own domains.
 */
import type { ProviderId } from './types';

const ALLOWED_HOST_SUFFIXES: Partial<Record<ProviderId, string[]>> = {
  foundry: ['.services.ai.azure.com'],
  qwen: ['.maas.aliyuncs.com', 'dashscope-intl.aliyuncs.com'],
};

export const ENDPOINT_PROVIDERS: readonly ProviderId[] = ['foundry', 'qwen'];

export function needsEndpoint(provider: string): boolean {
  return (ENDPOINT_PROVIDERS as readonly string[]).includes(provider);
}

/** Returns a normalised https origin, or throws an Error with a user-facing message. */
export function validateEndpoint(provider: ProviderId, raw: string): string {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new Error('Endpoint must be a full https URL.');
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) {
    throw new Error('Endpoint must be a plain https URL without credentials or a port.');
  }
  const host = url.hostname.toLowerCase();
  const suffixes = ALLOWED_HOST_SUFFIXES[provider] ?? [];
  if (!suffixes.some((suffix) => host === suffix || host.endsWith(suffix.startsWith('.') ? suffix : `.${suffix}`))) {
    throw new Error(`Endpoint host must end with ${suffixes.filter((s) => s.startsWith('.')).join(' or ')}.`);
  }
  return url.origin;
}

export function packCredential(endpoint: string, key: string): string {
  return `${endpoint}\n${key}`;
}

export function unpackCredential(credential: string): { endpoint: string | null; key: string } {
  const index = credential.indexOf('\n');
  if (index < 0) return { endpoint: null, key: credential };
  return { endpoint: credential.slice(0, index), key: credential.slice(index + 1) };
}

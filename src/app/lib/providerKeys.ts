import type { ByokApiResponse } from '../../types/api';
import {
  PROVIDER_IDS,
  type ConfiguredProvidersMap,
  type ProviderId,
  type ProviderKeyConfigItem,
} from '../../types/providers';

export const PROVIDER_KEY_CONFIG: readonly ProviderKeyConfigItem[] = [
  {
    id: 'gemini',
    label: 'Google Gemini (Nano Banana 2 & Pro)',
    placeholder: 'Paste your Gemini API key',
    legacyKey: 'pixoshot_api_key',
  },
  {
    id: 'bfl',
    label: 'Black Forest Labs (FLUX.2 Pro)',
    placeholder: 'Paste your BFL API key',
    legacyKey: 'pixoshot_bfl_api_key',
  },
  {
    id: 'openai',
    label: 'OpenAI (GPT Image 2.6 & 2.5)',
    placeholder: 'Paste your OpenAI API key',
    legacyKey: 'pixoshot_openai_api_key',
  },
  {
    id: 'xai',
    label: 'xAI (Grok Imagine)',
    placeholder: 'Paste your xAI API key',
    legacyKey: 'pixoshot_xai_api_key',
  },
  {
    id: 'bytedance',
    label: 'ByteDance (Seedream)',
    placeholder: 'Paste your BytePlus ModelArk API key',
    legacyKey: 'pixoshot_bytedance_api_key',
  },
  {
    id: 'fal',
    label: 'fal.ai (MAI, Ideogram, FLUX 3.1, Kling, Luma)',
    placeholder: 'Paste your fal key',
    legacyKey: 'pixoshot_fal_api_key',
  },
  {
    id: 'ideogram',
    label: 'Ideogram (direct)',
    placeholder: 'Paste your Ideogram API key',
    legacyKey: 'pixoshot_ideogram_api_key',
  },
  {
    id: 'luma',
    label: 'Luma (direct)',
    placeholder: 'Paste your Luma API key',
    legacyKey: 'pixoshot_luma_api_key',
  },
  {
    id: 'kling',
    label: 'Kling (direct)',
    placeholder: 'Paste your Kling API key',
    legacyKey: 'pixoshot_kling_api_key',
  },
  {
    id: 'foundry',
    label: 'Microsoft Foundry (MAI-Image)',
    placeholder: 'Paste your Foundry API key',
    legacyKey: 'pixoshot_foundry_api_key',
    endpointLabel: 'Foundry endpoint',
    endpointPlaceholder: 'https://your-resource.services.ai.azure.com',
  },
  {
    id: 'qwen',
    label: 'Alibaba Qwen-Image (Model Studio)',
    placeholder: 'Paste your DashScope API key',
    legacyKey: 'pixoshot_qwen_api_key',
    endpointLabel: 'Model Studio endpoint',
    endpointPlaceholder: 'https://YOUR_WORKSPACE.ap-southeast-1.maas.aliyuncs.com',
  },
];

export const EMPTY_CONFIGURED: ConfiguredProvidersMap = (() => {
  const configured = {} as ConfiguredProvidersMap;
  for (const provider of PROVIDER_IDS) configured[provider] = false;
  return configured;
})();

export type KeyCheckStatus = 'valid' | 'invalid' | 'unsupported' | 'error';

export const isProviderId = (value: string): value is ProviderId =>
  (PROVIDER_IDS as readonly string[]).includes(value);

export const getProviderForModel = (
  model: string,
  registryModels?: readonly { id: string; api_model_id: string; provider: ProviderId }[]
): ProviderId => {
  const match = registryModels?.find((m) => m.id === model || m.api_model_id === model);
  if (match) return match.provider;
  if (model.startsWith('flux-')) return 'bfl';
  if (model.startsWith('gpt-')) return 'openai';
  if (model.startsWith('grok-')) return 'xai';
  if (model.startsWith('seedream')) return 'bytedance';
  if (model.startsWith('fal-')) return 'fal';
  if (model.startsWith('ideogram')) return 'ideogram';
  if (model.startsWith('luma')) return 'luma';
  if (model.startsWith('kling')) return 'kling';
  if (model.startsWith('mai-image')) return 'foundry';
  if (model.startsWith('qwen')) return 'qwen';
  return 'gemini';
};

export const clearLegacyLocalStorageKeys = (): void => {
  if (typeof window === 'undefined') return;
  for (const item of PROVIDER_KEY_CONFIG) {
    localStorage.removeItem(item.legacyKey);
  }
};

const REJECTED_KEY_PREFIX = 'pixoshot_key_rejected:';

/** Remember a provider 401/403 so Settings can point at the key that needs replacing. */
export const markProviderKeyRejected = (provider: ProviderId): void => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`${REJECTED_KEY_PREFIX}${provider}`, '1');
  } catch {
    // Storage can be unavailable in private mode; the error message still tells the user what to do.
  }
};

export const clearProviderKeyRejected = (provider: ProviderId): void => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(`${REJECTED_KEY_PREFIX}${provider}`);
  } catch {
    // Ignore.
  }
};

export const getRejectedProviders = (): ProviderId[] => {
  if (typeof window === 'undefined') return [];
  return PROVIDER_IDS.filter((provider) => {
    try {
      return localStorage.getItem(`${REJECTED_KEY_PREFIX}${provider}`) === '1';
    } catch {
      return false;
    }
  });
};

export const fetchConfiguredProviders = async (): Promise<ConfiguredProvidersMap> => {
  clearLegacyLocalStorageKeys();
  const response = await fetch('/api/byok', { cache: 'no-store' });
  if (!response.ok) {
    return { ...EMPTY_CONFIGURED };
  }
  const data = (await response.json()) as Partial<ByokApiResponse>;
  return data.configured || { ...EMPTY_CONFIGURED };
};

export const verifyProviderKey = async (
  providerId: ProviderId
): Promise<{ status: KeyCheckStatus; detail?: string }> => {
  const response = await fetch('/api/byok/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ provider: providerId }),
  });
  const data = (await response.json().catch(() => ({}))) as {
    status?: KeyCheckStatus;
    detail?: string;
  };
  if (!response.ok) {
    throw new Error(data.detail || 'Could not test this key');
  }
  return { status: data.status || 'error', detail: data.detail };
};

export const saveProviderKey = async (
  providerId: ProviderId,
  apiKey: string,
  endpoint?: string
): Promise<ConfiguredProvidersMap> => {
  clearLegacyLocalStorageKeys();
  const response = await fetch('/api/byok', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ provider: providerId, apiKey, endpoint }),
  });
  const data = (await response.json()) as Partial<ByokApiResponse>;
  if (!response.ok || !data.success) {
    throw new Error(data.detail || 'Could not save API key');
  }
  clearProviderKeyRejected(providerId);
  return data.configured || { ...EMPTY_CONFIGURED };
};

export const clearProviderKey = async (
  providerId: ProviderId
): Promise<ConfiguredProvidersMap> => {
  clearLegacyLocalStorageKeys();
  const response = await fetch('/api/byok', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ provider: providerId }),
  });
  const data = (await response.json()) as Partial<ByokApiResponse>;
  if (!response.ok || !data.success) {
    throw new Error(data.detail || 'Could not remove API key');
  }
  clearProviderKeyRejected(providerId);
  return data.configured || { ...EMPTY_CONFIGURED };
};

export const PROVIDER_KEY_CONFIG = [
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
    label: 'OpenAI (GPT Image 1)',
    placeholder: 'Paste your OpenAI API key',
    legacyKey: 'pixoshot_openai_api_key',
  },
];

export const getProviderForModel = (model) => {
  if (model === 'flux-2-pro') return 'bfl';
  if (model === 'gpt-image-1') return 'openai';
  return 'gemini';
};

export const clearLegacyLocalStorageKeys = () => {
  if (typeof window === 'undefined') return;
  for (const item of PROVIDER_KEY_CONFIG) {
    localStorage.removeItem(item.legacyKey);
  }
};

export const fetchConfiguredProviders = async () => {
  clearLegacyLocalStorageKeys();
  const response = await fetch('/api/byok', { cache: 'no-store' });
  if (!response.ok) {
    return { gemini: false, bfl: false, openai: false };
  }
  const data = await response.json();
  return data.configured || { gemini: false, bfl: false, openai: false };
};

export const saveProviderKey = async (providerId, apiKey) => {
  clearLegacyLocalStorageKeys();
  const response = await fetch('/api/byok', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ provider: providerId, apiKey }),
  });
  const data = await response.json();
  if (!response.ok || !data.success) {
    throw new Error(data.detail || 'Could not save API key');
  }
  return data.configured || { gemini: false, bfl: false, openai: false };
};

export const clearProviderKey = async (providerId) => {
  clearLegacyLocalStorageKeys();
  const response = await fetch('/api/byok', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ provider: providerId }),
  });
  const data = await response.json();
  if (!response.ok || !data.success) {
    throw new Error(data.detail || 'Could not remove API key');
  }
  return data.configured || { gemini: false, bfl: false, openai: false };
};

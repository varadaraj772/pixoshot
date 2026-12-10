"use client";

import React, { useEffect, useState } from 'react';
import {
  Key,
  Settings as SettingsIcon,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useStudio } from '../contexts/StudioContext';
import {
  PROVIDER_KEY_CONFIG,
  clearProviderKey,
  fetchConfiguredProviders,
  saveProviderKey,
} from '../lib/providerKeys';
import type { ConfiguredProvidersMap, ProviderId } from '../../types/providers';

const Settings = () => {
  const { clearGeneratedImages } = useStudio();
  const [selectedProvider, setSelectedProvider] = useState<ProviderId>('gemini');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [configuredKeys, setConfiguredKeys] = useState<ConfiguredProvidersMap>({
    gemini: false,
    bfl: false,
    openai: false,
  });
  const [showApiKey, setShowApiKey] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    fetchConfiguredProviders()
      .then((configured) => setConfiguredKeys(configured))
      .catch(() => {});
  }, []);

  const activeProviderConfig =
    PROVIDER_KEY_CONFIG.find((item) => item.id === selectedProvider) ?? PROVIDER_KEY_CONFIG[0]!;

  const handleApiKeySave = async () => {
    if (!apiKeyInput.trim()) return;
    try {
      const configured = await saveProviderKey(selectedProvider, apiKeyInput);
      setConfiguredKeys(configured);
      setApiKeyInput('');
      setStatusMessage(`${activeProviderConfig.label} key saved.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not save API key.';
      setStatusMessage(message);
    }
  };

  const handleApiKeyClear = async () => {
    try {
      const configured = await clearProviderKey(selectedProvider);
      setConfiguredKeys(configured);
      setApiKeyInput('');
      setStatusMessage(`${activeProviderConfig.label} key removed.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not remove API key.';
      setStatusMessage(message);
    }
  };

  const handleClearGallery = async () => {
    if (!confirm('Delete all images stored in this browser? This cannot be undone.')) return;
    await clearGeneratedImages();
    setStatusMessage('Local gallery cleared.');
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 md:p-8">
      <div className="flex items-center gap-3 border-b border-zinc-200 pb-5">
        <div className="rounded-xl bg-zinc-900 p-2.5 text-white">
          <SettingsIcon className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-xl font-bold tracking-tight text-zinc-950">
            BYOK & Local Storage Settings
          </h2>
          <p className="mt-0.5 text-xs text-zinc-500">
            Configure your own provider API keys and manage browser-local assets.
          </p>
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-2.5 text-sm text-zinc-800">
          {statusMessage}
        </div>
      )}

      <section className="rounded-xl border border-zinc-200 bg-white p-6">
        <div className="mb-4 flex items-center gap-3">
          <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-2">
            <Key className="h-5 w-5 text-zinc-700" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-zinc-950">Provider API keys (BYOK)</h3>
            <p className="text-sm text-zinc-600">
              Use your own Gemini, Black Forest Labs, or OpenAI key. You pay providers directly for usage.
            </p>
          </div>
        </div>

        <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {PROVIDER_KEY_CONFIG.map((provider) => {
            const active = selectedProvider === provider.id;
            const configured = Boolean(configuredKeys[provider.id]);
            return (
              <button
                key={provider.id}
                type="button"
                onClick={() => {
                  setSelectedProvider(provider.id);
                  setApiKeyInput('');
                }}
                className={`flex min-h-10 items-center justify-between rounded-lg border px-3 py-2 text-left text-sm font-medium transition ${
                  active
                    ? 'border-zinc-900 bg-zinc-900 text-white'
                    : 'border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50'
                }`}
              >
                <span className="truncate">{provider.label.split(' (')[0]}</span>
                {configured && (
                  <span className={`font-mono text-xs ${active ? 'text-emerald-300' : 'text-emerald-600'}`}>
                    Saved
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto]">
          <div className="relative">
            <input
              type={showApiKey ? 'text' : 'password'}
              value={apiKeyInput}
              onChange={(event) => setApiKeyInput(event.target.value)}
              placeholder={
                configuredKeys[selectedProvider]
                  ? 'Key saved (paste a new key to replace)'
                  : activeProviderConfig.placeholder
              }
              className="h-10 w-full rounded-lg border border-zinc-300 bg-white pl-3 pr-16 text-sm text-zinc-900 outline-none focus:border-zinc-900"
            />
            <button
              type="button"
              onClick={() => setShowApiKey((value) => !value)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-zinc-600 hover:text-zinc-950"
            >
              {showApiKey ? 'Hide' : 'Show'}
            </button>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleApiKeySave}
              disabled={!apiKeyInput.trim()}
              className="min-h-10 rounded-lg bg-emerald-600 px-5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Save key
            </button>
            <button
              type="button"
              onClick={handleApiKeyClear}
              className="min-h-10 rounded-lg border border-red-200 bg-white px-4 text-sm font-semibold text-red-600 hover:bg-red-50"
            >
              Clear
            </button>
          </div>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-zinc-500">
          Your API keys are encrypted in an httpOnly cookie (AES-256-GCM), inaccessible to browser scripts, and never stored in any database.
        </p>
      </section>

      <section className="rounded-xl border border-zinc-200 bg-white p-6">
        <div className="mb-4 flex items-center gap-3">
          <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-2">
            <ShieldCheck className="h-5 w-5 text-zinc-700" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-zinc-950">Local-first privacy & storage</h3>
            <p className="text-sm text-zinc-600">
              Generated images and history are stored locally in your browser&apos;s IndexedDB.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleClearGallery}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-red-200 bg-white px-4 text-sm font-semibold text-red-600 hover:bg-red-50"
        >
          <Trash2 className="h-4 w-4" />
          Clear local gallery
        </button>
      </section>
    </div>
  );
};

export default Settings;

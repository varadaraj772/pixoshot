"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Key,
  Settings as SettingsIcon,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { PROVIDER_DOCS } from '../content/providerDocs';
import { useStudio } from '../contexts/StudioContext';
import ConfirmDialog from './ConfirmDialog';
import {
  EMPTY_CONFIGURED,
  PROVIDER_KEY_CONFIG,
  clearProviderKey,
  clearProviderKeyRejected,
  fetchConfiguredProviders,
  getRejectedProviders,
  markProviderKeyRejected,
  saveProviderKey,
  verifyProviderKey,
  type KeyCheckStatus,
} from '../lib/providerKeys';
import { estimateStorage } from '../lib/dexie';
import type { ConfiguredProvidersMap, ProviderId } from '../../types/providers';

const Settings = () => {
  const { clearGeneratedImages } = useStudio();
  const [selectedProvider, setSelectedProvider] = useState<ProviderId>('gemini');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [endpointInput, setEndpointInput] = useState('');
  const [configuredKeys, setConfiguredKeys] = useState<ConfiguredProvidersMap>({ ...EMPTY_CONFIGURED });
  const [showApiKey, setShowApiKey] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [keyCheck, setKeyCheck] = useState<{ status: KeyCheckStatus; detail?: string } | null>(null);
  const [rejectedProviders, setRejectedProviders] = useState<ProviderId[]>([]);
  const [storage, setStorage] = useState<{ usage: number; quota: number } | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  useEffect(() => {
    fetchConfiguredProviders()
      .then((configured) => {
        setConfiguredKeys(configured);
        setRejectedProviders(getRejectedProviders());
      })
      .catch(() => {
        // Even if the key map cannot load, show any locally remembered rejections.
        setRejectedProviders(getRejectedProviders());
      });
    void estimateStorage().then(setStorage);
  }, []);

  const activeProviderConfig =
    PROVIDER_KEY_CONFIG.find((item) => item.id === selectedProvider) ?? PROVIDER_KEY_CONFIG[0]!;

  const handleApiKeySave = async () => {
    if (!apiKeyInput.trim()) return;
    if (activeProviderConfig.endpointLabel && !endpointInput.trim()) {
      setStatusMessage(`${activeProviderConfig.endpointLabel} is required.`);
      return;
    }
    try {
      const configured = await saveProviderKey(selectedProvider, apiKeyInput, endpointInput.trim() || undefined);
      setConfiguredKeys(configured);
      setApiKeyInput('');
      setEndpointInput('');
      setKeyCheck(null);
      setRejectedProviders(getRejectedProviders());
      setStatusMessage(`${activeProviderConfig.label} key saved. Test it with the button above if you want to confirm it works.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not save API key.';
      setStatusMessage(message);
    }
  };

  const handleVerifyKey = async () => {
    try {
      setVerifying(true);
      setKeyCheck(null);
      const result = await verifyProviderKey(selectedProvider);
      setKeyCheck(result);
      if (result.status === 'invalid') {
        markProviderKeyRejected(selectedProvider);
      } else if (result.status === 'valid') {
        clearProviderKeyRejected(selectedProvider);
      }
      setRejectedProviders(getRejectedProviders());
    } catch (err) {
      setKeyCheck({ status: 'error', detail: err instanceof Error ? err.message : 'Could not test this key.' });
    } finally {
      setVerifying(false);
    }
  };

  const handleApiKeyClear = async () => {
    try {
      const configured = await clearProviderKey(selectedProvider);
      setConfiguredKeys(configured);
      setApiKeyInput('');
      setKeyCheck(null);
      setRejectedProviders(getRejectedProviders());
      setStatusMessage(`${activeProviderConfig.label} key removed.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not remove API key.';
      setStatusMessage(message);
    }
  };

  const handleClearGallery = async () => {
    await clearGeneratedImages();
    void estimateStorage().then(setStorage);
    setConfirmClearOpen(false);
    setStatusMessage('Local gallery cleared.');
  };

  const formatStorage = (value: number): string =>
    value >= 1024 * 1024 * 1024
      ? `${(value / (1024 * 1024 * 1024)).toFixed(2)} GB`
      : `${Math.max(1, Math.round(value / (1024 * 1024)))} MB`;

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 md:p-8">
      <div className="flex items-center gap-3 border-b border-zinc-200 pb-5">
        <div className="rounded-xl bg-zinc-900 p-2.5 text-white">
          <SettingsIcon className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-xl font-bold tracking-tight text-zinc-950">
            Settings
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
            <h3 className="text-base font-semibold text-zinc-950">Your API keys</h3>
            <p className="text-sm text-zinc-600">
              Use your own Gemini, Black Forest Labs, or OpenAI key. You pay providers directly for usage.
            </p>
          </div>
        </div>

        <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {PROVIDER_KEY_CONFIG.map((provider) => {
            const active = selectedProvider === provider.id;
            const configured = Boolean(configuredKeys[provider.id]);
            const rejected = configured && rejectedProviders.includes(provider.id);
            return (
              <button
                key={provider.id}
                type="button"
                onClick={() => {
                  setSelectedProvider(provider.id);
                  setApiKeyInput('');
                  setKeyCheck(null);
                }}
                className={`flex min-h-10 items-center justify-between rounded-lg border px-3 py-2 text-left text-sm font-medium transition ${
                  active
                    ? 'border-zinc-900 bg-zinc-900 text-white'
                    : 'border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50'
                }`}
              >
                <span className="truncate">{provider.label.split(' (')[0]}</span>
                {rejected ? (
                  <span className={`font-mono text-xs ${active ? 'text-red-300' : 'text-red-600'}`}>
                    Rejected
                  </span>
                ) : configured ? (
                  <span className={`font-mono text-xs ${active ? 'text-emerald-300' : 'text-emerald-600'}`}>
                    Saved
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {activeProviderConfig.endpointLabel && (
          <div className="mb-3">
            <label htmlFor="provider-endpoint" className="mb-1 block text-xs font-semibold text-zinc-600">{activeProviderConfig.endpointLabel}</label>
            <input
              id="provider-endpoint"
              type="url"
              value={endpointInput}
              onChange={(event) => setEndpointInput(event.target.value)}
              placeholder={activeProviderConfig.endpointPlaceholder}
              className="h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-zinc-900"
            />
          </div>
        )}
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
              className="absolute right-1 top-1/2 inline-flex min-h-8 min-w-12 -translate-y-1/2 items-center justify-center text-xs font-semibold text-zinc-600 hover:text-zinc-950"
            >
              {showApiKey ? 'Hide' : 'Show'}
            </button>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleVerifyKey}
              disabled={!configuredKeys[selectedProvider] || verifying}
              className="min-h-10 rounded-lg border border-zinc-300 bg-white px-4 text-sm font-semibold text-zinc-800 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {verifying ? 'Testing...' : 'Test key'}
            </button>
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
        {keyCheck && (
          <p
            className={`mt-2 text-xs ${
              keyCheck.status === 'valid'
                ? 'text-emerald-700'
                : keyCheck.status === 'unsupported'
                  ? 'text-zinc-500'
                  : 'text-red-600'
            }`}
          >
            {keyCheck.status === 'valid'
              ? 'The provider accepted this key.'
              : keyCheck.status === 'invalid'
                ? keyCheck.detail || 'The provider rejected this key.'
                : keyCheck.status === 'unsupported'
                  ? keyCheck.detail
                  : `Could not verify: ${keyCheck.detail || 'the provider did not answer.'}`}
          </p>
        )}
        <div className="mt-5 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
          {(() => {
            const doc = PROVIDER_DOCS[selectedProvider];
            return (
              <>
                <h4 className="text-sm font-semibold text-zinc-950">How to get a {doc.name} API key</h4>
                <p className="mt-1 text-xs text-zinc-500">Used for: {doc.models.join(', ')}. {doc.keyShape}.</p>
                <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-zinc-700">
                  {doc.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
                <p className="mt-3 text-sm text-zinc-600">
                  <span className="font-semibold text-zinc-800">Cost:</span> {doc.billing}
                </p>
                {doc.tip && <p className="mt-2 text-sm text-zinc-600">{doc.tip}</p>}
                <div className="mt-4 flex flex-wrap gap-2">
                  <a
                    href={doc.keyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-10 items-center rounded-lg bg-zinc-900 px-4 text-sm font-semibold text-white hover:bg-zinc-800"
                  >
                    {doc.keyUrlLabel}
                  </a>
                  <a
                    href={doc.docsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-10 items-center rounded-lg border border-zinc-300 bg-white px-4 text-sm font-semibold text-zinc-800 hover:bg-zinc-50"
                  >
                    {doc.docsLabel}
                  </a>
                  <Link
                    href={`/guides/${doc.guideSlug}`}
                    className="inline-flex min-h-10 items-center rounded-lg border border-zinc-300 bg-white px-4 text-sm font-semibold text-zinc-800 hover:bg-zinc-50"
                  >
                    Full guide
                  </Link>
                </div>
                <p className="mt-3 text-xs text-zinc-500">
                  Provider consoles change. If a step looks different, follow the provider docs above.
                </p>
              </>
            );
          })()}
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
            <h3 className="text-base font-semibold text-zinc-950">Privacy and storage</h3>
            <p className="text-sm text-zinc-600">
              Your generated images stay in this browser. They are never uploaded to a Pixoshot server.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setConfirmClearOpen(true)}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-red-200 bg-white px-4 text-sm font-semibold text-red-600 hover:bg-red-50"
        >
          <Trash2 className="h-4 w-4" />
          Clear local gallery
        </button>
        {storage && storage.quota > 0 && (
          <p className="mt-3 text-xs text-zinc-500">
            Browser storage used: {formatStorage(storage.usage)} of {formatStorage(storage.quota)}. The gallery keeps the newest 50 images and removes older ones.
          </p>
        )}
        {storage && storage.quota > 0 && storage.usage / storage.quota > 0.8 && (
          <p className="mt-1 text-xs font-medium text-amber-700">
            Storage is nearly full. Download the images you want to keep, then clear the gallery to make room.
          </p>
        )}
      </section>

      {confirmClearOpen && (
        <ConfirmDialog
          title="Clear the local gallery?"
          description="This deletes every image stored in this browser. Downloaded files are not affected. This cannot be undone."
          confirmLabel="Delete all images"
          destructive
          onConfirm={() => void handleClearGallery()}
          onCancel={() => setConfirmClearOpen(false)}
        />
      )}
    </div>
  );
};

export default Settings;

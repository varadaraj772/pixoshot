"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Key,
  Settings as SettingsIcon,
  Loader2,
  LogIn,
  LogOut,
  Coins,
  ShieldCheck,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useStudio } from '../contexts/StudioContext';
import { useCreditCheckout } from '../hooks/useCreditCheckout';
import apiService from '../services/apiService';
import {
  PROVIDER_KEY_CONFIG,
  clearProviderKey,
  fetchConfiguredProviders,
  saveProviderKey,
} from '../lib/providerKeys';

const Settings = () => {
  const { user, userData, signOut, isAuthenticated, refreshUserData } = useAuth();
  const { clearGeneratedImages } = useStudio();
  const {
    buyCredits,
    restorePurchases,
    activePackId,
    statusMessage,
    isRestoring,
    pendingPurchaseCount,
  } = useCreditCheckout();
  const [selectedProvider, setSelectedProvider] = useState('gemini');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [configuredKeys, setConfiguredKeys] = useState({ gemini: false, bfl: false, openai: false });
  const [showApiKey, setShowApiKey] = useState(false);
  const [creditPacks, setCreditPacks] = useState([]);
  const [isLoadingPacks, setIsLoadingPacks] = useState(false);

  useEffect(() => {
    fetchConfiguredProviders()
      .then((configured) => setConfiguredKeys(configured))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (isAuthenticated) refreshUserData();
    // Refresh only when auth changes; refreshUserData changes identity each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  useEffect(() => {
    let active = true;
    const loadPacks = async () => {
      try {
        setIsLoadingPacks(true);
        const response = await apiService.getCreditPacks();
        if (active && response.success) setCreditPacks(response.packs || []);
      } catch (error) {
        console.error('Could not load credit packs:', error);
      } finally {
        if (active) setIsLoadingPacks(false);
      }
    };
    loadPacks();
    return () => {
      active = false;
    };
  }, []);

  const activeProviderConfig =
    PROVIDER_KEY_CONFIG.find((item) => item.id === selectedProvider) || PROVIDER_KEY_CONFIG[0];

  const handleApiKeySave = async () => {
    if (!apiKeyInput.trim()) return;
    try {
      const configured = await saveProviderKey(selectedProvider, apiKeyInput);
      setConfiguredKeys(configured);
      setApiKeyInput('');
      alert(`${activeProviderConfig.label} key saved.`);
    } catch (err) {
      alert(err.message || 'Could not save API key.');
    }
  };

  const handleApiKeyClear = async () => {
    try {
      const configured = await clearProviderKey(selectedProvider);
      setConfiguredKeys(configured);
      setApiKeyInput('');
      alert(`${activeProviderConfig.label} key removed.`);
    } catch (err) {
      alert(err.message || 'Could not remove API key.');
    }
  };

  const handleClearGallery = async () => {
    if (!confirm('Delete all images stored in this browser? This cannot be undone.')) return;
    await clearGeneratedImages();
    alert('Local gallery cleared.');
  };

  const creditsBalance = Number(userData?.creditsBalance || 0);

  return (
    <div className="mx-auto max-w-5xl space-y-8 p-4 md:p-8">
      <div className="flex items-center gap-3 border-b border-slate-100 pb-6">
        <div className="rounded-2xl bg-slate-900 p-3 text-white">
          <SettingsIcon className="h-6 w-6" />
        </div>
        <div>
          <h2 className="text-2xl font-black uppercase tracking-tight text-slate-900">
            Studio <span className="text-slate-400">Settings</span>
          </h2>
          <p className="mt-1 text-xs font-bold uppercase tracking-widest text-slate-500">
            Account, credits, and API key
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-center gap-3">
            <div className="rounded-xl bg-slate-500/10 p-2">
              <ShieldCheck className="h-5 w-5 text-slate-600" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">Account</h3>
              <p className="text-xs text-slate-500">Images stay in this browser.</p>
            </div>
          </div>

          {isAuthenticated ? (
            <div className="space-y-4">
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-sm font-bold text-slate-900">
                  {userData?.name || user?.displayName || 'Pixoshot user'}
                </p>
                <p className="text-xs text-slate-500">{userData?.email || user?.email}</p>
              </div>
              <button
                type="button"
                onClick={signOut}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-100 px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-200"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm leading-relaxed text-slate-600">
                Sign in to buy credits, keep your generation history in this browser, and
                access your account on this device.
              </p>
              <Link
                href="/signup?next=%2Fsettings"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-bold text-white hover:opacity-90"
              >
                <LogIn className="h-4 w-4" />
                Sign up or sign in
              </Link>
            </div>
          )}

          <div className="mt-5 border-t border-slate-100 pt-5">
            <button
              type="button"
              onClick={handleClearGallery}
              className="flex items-center gap-2 text-xs font-bold text-rose-500 hover:text-rose-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear local gallery
            </button>
          </div>
        </section>

        <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-amber-500/10 p-2">
                <Coins className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">Credits</h3>
                <p className="text-xs text-slate-500">Pay once. No subscription.</p>
              </div>
            </div>
            <span className="rounded-full bg-slate-900 px-3 py-1 text-xs font-black text-white">
              {creditsBalance} left
            </span>
          </div>

          {isLoadingPacks ? (
            <div className="flex items-center gap-2 py-6 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading packs…
            </div>
          ) : (
            <div className="space-y-2">
              {creditPacks.map((pack) => (
                <button
                  key={pack.id}
                  type="button"
                  disabled={!pack.available || Boolean(activePackId)}
                  onClick={() => buyCredits(pack.id)}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-200 p-3 text-left transition hover:border-slate-300 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span>
                    <span className="block text-sm font-bold text-slate-900">{pack.label}</span>
                    <span className="block text-[10px] text-slate-500">{pack.description}</span>
                  </span>
                  <span className="text-right">
                    <span className="block text-sm font-black text-slate-900">
                      {pack.display_currency === 'INR' ? '₹' : '$'}{pack.display_price}
                    </span>
                    <span className="block text-[10px] text-slate-500">{pack.credits} credits</span>
                  </span>
                </button>
              ))}
            </div>
          )}

          {!isAuthenticated && (
            <p className="mt-3 text-[10px] text-slate-500">
              Sign in to purchase credits.
            </p>
          )}
          {statusMessage && (
            <p className="mt-3 rounded-lg bg-slate-50 p-2 text-[10px] font-medium text-slate-600">
              {statusMessage}
            </p>
          )}

          {isAuthenticated && (
            <div className="mt-4 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={restorePurchases}
                disabled={isRestoring}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RotateCcw className={`h-3.5 w-3.5 ${isRestoring ? 'animate-spin' : ''}`} />
                {isRestoring ? 'Restoring…' : 'Restore purchase'}
              </button>
              <p className="mt-2 text-center text-[10px] leading-relaxed text-slate-400">
                Paid but credits did not appear? Restore is safe - it can never add credits twice.
                {pendingPurchaseCount > 0 ? ` ${pendingPurchaseCount} purchase(s) pending.` : ''}
              </p>
            </div>
          )}

          <p className="mt-3 text-[10px] text-slate-400">
            Need a custom plan? <Link href="/pricing" className="font-bold text-slate-600 underline">View pricing</Link>.
          </p>
        </section>

        <section className="rounded-xl border border-zinc-200 bg-white p-6 md:col-span-2">
          <div className="mb-4 flex items-center gap-3">
            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-2">
              <Key className="h-5 w-5 text-zinc-700" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-zinc-950">Personal API keys</h3>
              <p className="text-sm text-zinc-600">Optional. Use your own Gemini, FLUX.2, or OpenAI key for unlimited generations.</p>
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
            Your API keys are encrypted, inaccessible to browser scripts, and never stored in our database.
          </p>
        </section>
      </div>
    </div>
  );
};

export default Settings;

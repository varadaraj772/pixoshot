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
import { encryptData, decryptData } from '../lib/encryption';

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
  const [apiKey, setApiKey] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [creditPacks, setCreditPacks] = useState([]);
  const [isLoadingPacks, setIsLoadingPacks] = useState(false);

  useEffect(() => {
    const existingApiKey = localStorage.getItem('pixoshot_api_key') || '';
    setApiKey(decryptData(existingApiKey));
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

  const handleApiKeySave = () => {
    localStorage.setItem('pixoshot_api_key', encryptData(apiKey.trim()));
    alert('API key saved in this browser.');
  };

  const handleApiKeyClear = () => {
    localStorage.removeItem('pixoshot_api_key');
    setApiKey('');
    alert('API key removed.');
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
                Paid but credits did not appear? Restore is safe — it can never add credits twice.
                {pendingPurchaseCount > 0 ? ` ${pendingPurchaseCount} purchase(s) pending.` : ''}
              </p>
            </div>
          )}

          <p className="mt-3 text-[10px] text-slate-400">
            Need a custom plan? <Link href="/pricing" className="font-bold text-slate-600 underline">View pricing</Link>.
          </p>
        </section>

        <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm md:col-span-2">
          <div className="mb-5 flex items-center gap-3">
            <div className="rounded-xl bg-slate-500/10 p-2">
              <Key className="h-5 w-5 text-slate-600" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">Personal Gemini API key</h3>
              <p className="text-xs text-slate-500">Optional. Use your own key for unlimited generations.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_auto]">
            <div className="relative">
              <input
                type={showApiKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(event) => setApiKey(event.target.value)}
                placeholder="Paste your Gemini API key"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none focus:border-slate-400"
              />
              <button
                type="button"
                onClick={() => setShowApiKey((value) => !value)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-black uppercase text-slate-500"
              >
                {showApiKey ? 'Hide' : 'Show'}
              </button>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleApiKeySave}
                className="rounded-xl bg-slate-900 px-5 py-3 text-xs font-bold text-white"
              >
                Save key
              </button>
              <button
                type="button"
                onClick={handleApiKeyClear}
                className="rounded-xl bg-slate-100 px-4 py-3 text-xs font-bold text-slate-600"
              >
                Clear
              </button>
            </div>
          </div>
          <p className="mt-3 text-[10px] leading-relaxed text-slate-500">
            Your key is stored in your browser and sent only with the generation requests you
            start. It is not saved in our database. Using your own key bypasses credits.
          </p>
        </section>
      </div>
    </div>
  );
};

export default Settings;

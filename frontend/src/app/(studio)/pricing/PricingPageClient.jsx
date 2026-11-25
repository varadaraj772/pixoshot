'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Coins, ArrowRight, Loader2, RotateCcw, ShieldCheck } from 'lucide-react';
import apiService from '../../services/apiService';
import { useAuth } from '../../contexts/AuthContext';
import { useCreditCheckout } from '../../hooks/useCreditCheckout';

const PLAN_COPY = {
  starter: {
    title: 'Starter',
    badge: 'Try it',
    bestFor: 'Up to 4 products',
  },
  pro: {
    title: 'Growth',
    badge: 'Most popular',
    bestFor: 'Up to 10 products',
  },
  max: {
    title: 'Agency',
    badge: 'Best value',
    bestFor: 'Up to 25 products',
  },
};

const PricingPageClient = () => {
  const { isAuthenticated } = useAuth();
  const {
    buyCredits,
    restorePurchases,
    activePackId,
    statusMessage,
    isRestoring,
    pendingPurchaseCount,
  } = useCreditCheckout();
  const [packs, setPacks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        setLoading(true);
        const response = await apiService.getCreditPacks();
        if (!response.success) throw new Error(response.detail || 'Could not load pricing');
        if (active) setPacks(response.packs || []);
      } catch (err) {
        if (active) setError(err.message || 'Could not load pricing');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="mx-auto max-w-6xl space-y-12 p-4 pb-24 md:p-8">
      <div className="space-y-3 text-center">
        <p className="text-sm font-semibold text-zinc-600">
          Simple, prepaid pricing
        </p>
        <h1 className="text-4xl font-bold tracking-tight text-zinc-950 md:text-5xl">
          Buy image credits
        </h1>
        <p className="mx-auto max-w-xl text-sm leading-relaxed text-zinc-600">
          No subscription. No surprise renewals. Your first Amazon main image is free;
          lifestyle and infographic images use credits.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {loading && packs.length === 0 && (
          <div className="col-span-full flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading plans…
          </div>
        )}

        {packs.map((pack) => {
          const copy = PLAN_COPY[pack.id] || { title: pack.label, badge: '', bestFor: '' };
          const isBest = pack.id === 'max';
          return (
            <div
              key={pack.id}
              className={`relative flex flex-col rounded-[2rem] border p-6 ${
                isBest ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-900'
              }`}
            >
              <div className="mb-4 flex items-center justify-between">
                <span className={`text-xs font-semibold ${isBest ? 'text-zinc-300' : 'text-zinc-500'}`}>
                  {copy.badge}
                </span>
              </div>
              <h2 className="text-2xl font-bold tracking-tight">{copy.title}</h2>
              <p className={`mt-1 text-sm font-medium ${isBest ? 'text-zinc-300' : 'text-zinc-500'}`}>
                {copy.bestFor}
              </p>
              <div className="mt-6 flex items-baseline gap-1">
                <span className="font-mono text-4xl font-bold tracking-tight">
                  {pack.display_currency === 'INR' ? '₹' : '$'}{pack.display_price}
                </span>
                <span className={`text-xs font-medium ${isBest ? 'text-zinc-300' : 'text-zinc-500'}`}>one-time</span>
              </div>
              <p className={`mt-2 text-sm font-semibold ${isBest ? 'text-white' : 'text-zinc-950'}`}>
                {pack.credits} credits
              </p>
              <p className={`mt-1 text-sm leading-relaxed ${isBest ? 'text-zinc-300' : 'text-zinc-600'}`}>
                {pack.description}
              </p>
              <ul className={`mt-6 space-y-2 text-sm ${isBest ? 'text-zinc-200' : 'text-zinc-600'}`}>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 shrink-0" /> First Amazon main image free</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 shrink-0" /> Lifestyle + infographic presets</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 shrink-0" /> ZIP export with platform names</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 shrink-0" /> Credits never expire</li>
              </ul>
              <button
                type="button"
                disabled={!isAuthenticated || !pack.available || Boolean(activePackId)}
                onClick={() => buyCredits(pack.id)}
                className={`mt-8 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                  isBest ? 'bg-white text-slate-900 hover:bg-slate-100' : 'bg-slate-900 text-white hover:opacity-90'
                }`}
              >
                {activePackId === pack.id ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Opening checkout…
                  </>
                ) : isAuthenticated ? (
                  <>Buy {pack.credits} credits <ArrowRight className="h-4 w-4" /></>
                ) : (
                  'Sign in to buy'
                )}
              </button>
            </div>
          );
        })}
      </div>

      {error && (
        <p className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-center text-xs font-bold text-rose-600">
          {error}
        </p>
      )}
      {statusMessage && (
        <p className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center text-xs font-medium text-slate-600">
          {statusMessage}
        </p>
      )}

      {isAuthenticated && (
        <div className="text-center">
          <button
            type="button"
            onClick={restorePurchases}
            disabled={isRestoring}
            className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-zinc-600 underline underline-offset-4 transition hover:text-zinc-950 disabled:opacity-50"
          >
            <RotateCcw className={`h-4 w-4 ${isRestoring ? 'animate-spin' : ''}`} />
            {isRestoring ? 'Restoring...' : 'Restore a purchase'}
          </button>
          {pendingPurchaseCount > 0 && (
            <p className="mt-1 text-xs text-zinc-500">
              {pendingPurchaseCount} purchase(s) waiting for confirmation.
            </p>
          )}
        </div>
      )}

      <section className="grid grid-cols-1 gap-6 rounded-xl border border-zinc-200 bg-zinc-50 p-6 md:grid-cols-3 md:p-8">
        <div>
          <Coins className="mb-3 h-5 w-5 text-zinc-600" />
          <h3 className="text-base font-semibold text-zinc-950">What is a credit?</h3>
          <p className="mt-2 text-sm leading-relaxed text-zinc-600">
            A standard 1K image costs 2 credits. Higher resolutions and Pro models cost more.
            The price is shown before you generate.
          </p>
        </div>
        <div>
          <CheckCircle2 className="mb-3 h-5 w-5 text-zinc-600" />
          <h3 className="text-base font-semibold text-zinc-950">Why prepaid?</h3>
          <p className="mt-2 text-sm leading-relaxed text-zinc-600">
            It keeps the product cheap and predictable. No monthly subscription, no unused
            seat fees. Buy when you have products to shoot.
          </p>
        </div>
        <div>
          <ShieldCheck className="mb-3 h-5 w-5 text-zinc-600" />
          <h3 className="text-base font-semibold text-zinc-950">What about my images?</h3>
          <p className="mt-2 text-sm leading-relaxed text-zinc-600">
            Generated images are stored in your browser for this device. Download the ZIP to
            keep them permanently. We do not store your product images on our servers.
          </p>
        </div>
      </section>

      <div className="text-center">
        <Link href="/generate" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-zinc-950 hover:underline">
          Start with a free Amazon main image <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
};

export default PricingPageClient;

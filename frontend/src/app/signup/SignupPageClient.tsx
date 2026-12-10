'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Key,
  Loader2,
  Lock,
} from 'lucide-react';

import { useAuth } from '../contexts/AuthContext';
import { PROVIDER_KEY_CONFIG, saveProviderKey } from '../lib/providerKeys';
import { track } from '../lib/telemetry';
import type { ProviderId } from '../../types/providers';

const DEFAULT_NEXT = '/generate?preset=amazon_main';

const safeNext = (value: string | null): string => (
  typeof value === 'string' && value.startsWith('/') && !value.startsWith('//')
    ? value
    : DEFAULT_NEXT
);

const benefits = [
  'First Amazon Main image (2000x2000 pure white) is free',
  'Shopify Hero (2048x2048) and lifestyle presets included',
  'Credits never expire and require no subscription',
  'Generated product photos stay in your browser',
];

export default function SignupPageClient() {
  const {
    isAuthenticated,
    loading,
    signInWithEmail,
    signUpWithEmail,
    sendVerificationEmail,
  } = useAuth();

  const [nextPath, setNextPath] = useState(DEFAULT_NEXT);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<'signup' | 'signin'>('signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [apiProvider, setApiProvider] = useState<ProviderId>('gemini');
  const [apiKey, setApiKey] = useState('');
  const [showByok, setShowByok] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setNextPath(safeNext(params.get('next')));
    if (params.get('verified') === '1') {
      setNotice('Email verified. You can sign in now.');
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready && !loading && isAuthenticated) {
      window.location.assign(nextPath);
    }
  }, [isAuthenticated, loading, nextPath, ready]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      if (mode === 'signup') {
        await signUpWithEmail(name.trim(), email.trim(), password);
        track('signup_email_created', {});
      } else {
        await signInWithEmail(email.trim(), password);
        track('signin_email_success', {});
      }
      window.location.assign(nextPath);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Something went wrong. Please try again.';
      setError(message);
      setBusy(false);
    }
  };

  const handleResendVerification = async () => {
    setError('');
    if (!email.trim()) {
      setError('Enter your email first.');
      return;
    }
    try {
      await sendVerificationEmail(email.trim());
      setNotice('Verification email sent. Check your inbox.');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not send verification email.';
      setError(message);
    }
  };

  const handleApiKey = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = apiKey.trim();
    if (!trimmed) return;
    setError('');
    try {
      await saveProviderKey(apiProvider, trimmed);
      track('signup_api_key_continue', { provider: apiProvider });
      window.location.assign(nextPath);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not save API key.';
      setError(message);
    }
  };

  return (
    <main className="min-h-screen bg-zinc-50 text-zinc-900">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex h-12 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="text-base font-bold tracking-tight text-zinc-950">
            Pixoshot
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-zinc-600 hover:text-zinc-950"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to home
          </Link>
        </div>
      </header>

      <div className="mx-auto grid max-w-5xl grid-cols-1 items-center gap-8 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:py-16">
        {/* Left: Concise Value Context */}
        <div className="lg:col-span-5">
          <div className="flex items-center gap-4 text-sm font-medium text-zinc-600">
            <span className="inline-flex items-center gap-2">
              <img src="/brands/amazon.svg" alt="Amazon" className="h-4 w-4 object-contain" />
              Amazon
            </span>
            <span className="inline-flex items-center gap-2">
              <img src="/brands/shopify.svg" alt="Shopify" className="h-4 w-4 object-contain" />
              Shopify
            </span>
          </div>

          <h1 className="mt-4 text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">
            {mode === 'signup' ? 'Create your free account' : 'Sign in to Pixoshot'}
          </h1>
          <p className="mt-3 text-base leading-relaxed text-zinc-600">
            {mode === 'signup'
              ? 'Get your first Amazon main image free. No credit card required.'
              : 'Continue creating marketplace-ready product photos.'}
          </p>

          <ul className="mt-6 space-y-3">
            {benefits.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-sm text-zinc-700">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Right: Auth Card */}
        <div className="lg:col-span-7">
          <div className="rounded-xl border border-zinc-200 bg-white p-6 sm:p-8">
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-zinc-200 bg-zinc-50 p-1">
              <button
                type="button"
                onClick={() => { setMode('signup'); setError(''); setNotice(''); }}
                className={`min-h-10 rounded-md text-sm font-semibold transition ${
                  mode === 'signup' ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                Sign up
              </button>
              <button
                type="button"
                onClick={() => { setMode('signin'); setError(''); setNotice(''); }}
                className={`min-h-10 rounded-md text-sm font-semibold transition ${
                  mode === 'signin' ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                Sign in
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {mode === 'signup' && (
                <div>
                  <label htmlFor="auth-name" className="mb-1.5 block text-sm font-medium text-zinc-900">
                    Name <span className="text-red-600" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Your name"
                    required
                    aria-required="true"
                    className="h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900 placeholder:text-zinc-500 outline-none focus:border-zinc-900"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="mb-1.5 block text-sm font-medium text-zinc-900">
                  Email <span className="text-red-600" aria-hidden="true">*</span>
                </label>
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@company.com"
                  required
                  aria-required="true"
                  autoComplete="email"
                  className="h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900 placeholder:text-zinc-500 outline-none focus:border-zinc-900"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="auth-password" className="text-sm font-medium text-zinc-900">
                    Password <span className="text-red-600" aria-hidden="true">*</span>
                  </label>
                  <Link href="/forgot-password" className="text-xs font-medium text-zinc-600 hover:text-zinc-950 hover:underline">
                    Forgot password?
                  </Link>
                </div>
                <input
                  id="auth-password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="8+ characters"
                  required
                  aria-required="true"
                  minLength={8}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  className="h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900 placeholder:text-zinc-500 outline-none focus:border-zinc-900"
                />
              </div>

              {notice && (
                <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-700">
                  {notice}
                </p>
              )}
              {error && (
                <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-600">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                aria-busy={busy}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Please wait...
                  </>
                ) : mode === 'signup' ? (
                  <>
                    Create account
                    <ArrowRight className="h-4 w-4" />
                  </>
                ) : (
                  <>
                    Sign in
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>

              {mode === 'signin' && (
                <div className="text-center">
                  <button
                    type="button"
                    onClick={handleResendVerification}
                    className="min-h-10 text-sm font-medium text-zinc-600 underline underline-offset-2 hover:text-zinc-950"
                  >
                    Resend verification email
                  </button>
                </div>
              )}
            </form>

            {/* Optional BYOK */}
            <div className="mt-6 border-t border-zinc-200 pt-4">
              <button
                type="button"
                onClick={() => setShowByok((prev) => !prev)}
                className="flex min-h-10 w-full items-center justify-between text-left text-sm font-medium text-zinc-700 hover:text-zinc-950"
              >
                <span className="inline-flex items-center gap-2">
                  <Key className="h-4 w-4 text-zinc-500" />
                  Use your own API key instead
                </span>
                <span className="text-xs text-zinc-500">{showByok ? 'Hide' : 'Show'}</span>
              </button>

              {showByok && (
                <form onSubmit={handleApiKey} className="mt-3 space-y-3">
                  <div>
                    <label htmlFor="signup-api-provider" className="mb-1.5 block text-sm font-medium text-zinc-900">
                      Provider
                    </label>
                    <select
                      id="signup-api-provider"
                      value={apiProvider}
                      onChange={(event) => setApiProvider(event.target.value as ProviderId)}
                      className="h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-zinc-900"
                    >
                      {PROVIDER_KEY_CONFIG.map((item) => (
                        <option key={item.id} value={item.id}>{item.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="signup-api-key" className="mb-1.5 block text-sm font-medium text-zinc-900">
                      API key (optional)
                    </label>
                    <input
                      id="signup-api-key"
                      type="password"
                      value={apiKey}
                      onChange={(event) => setApiKey(event.target.value)}
                      placeholder={
                        PROVIDER_KEY_CONFIG.find((item) => item.id === apiProvider)?.placeholder ||
                        'Paste your API key'
                      }
                      className="h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900 placeholder:text-zinc-500 outline-none focus:border-zinc-900"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={!apiKey.trim()}
                    className="min-h-10 w-full rounded-lg border border-zinc-300 bg-white px-4 text-sm font-semibold text-zinc-800 transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Continue without account
                  </button>
                </form>
              )}
            </div>

            <p className="mt-4 flex items-start gap-2 border-t border-zinc-200 pt-4 text-xs leading-relaxed text-zinc-500">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                By continuing you agree to the{' '}
                <Link href="/terms" className="font-semibold text-zinc-700 underline">Terms</Link>{' '}
                and{' '}
                <Link href="/privacy" className="font-semibold text-zinc-700 underline">Privacy Policy</Link>.
              </span>
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}

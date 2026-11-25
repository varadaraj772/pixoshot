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
  Mail,
  Sparkles,
  User,
} from 'lucide-react';

import { useAuth } from '../contexts/AuthContext';
import { encryptData } from '../lib/encryption';
import { track } from '../lib/telemetry';

const DEFAULT_NEXT = '/generate?preset=amazon_main';

const safeNext = (value) => (
  typeof value === 'string' && value.startsWith('/') && !value.startsWith('//')
    ? value
    : DEFAULT_NEXT
);

const benefits = [
  'Your first Amazon main image is free',
  'Credits never expire — no subscription',
  'Product photos stay in your browser',
  'Ready-to-upload ZIP exports',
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
  const [mode, setMode] = useState('signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [apiKey, setApiKey] = useState('');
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

  const handleSubmit = async (event) => {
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
      setError(err?.message || 'Something went wrong. Please try again.');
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
      setError(err?.message || 'Could not send verification email.');
    }
  };

  const handleApiKey = (event) => {
    event.preventDefault();
    const trimmed = apiKey.trim();
    if (!trimmed) return;
    localStorage.setItem('pixoshot_api_key', encryptData(trimmed));
    track('signup_api_key_continue', {});
    window.location.assign(nextPath);
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 sm:px-6">
      <div className="w-full max-w-md">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" /> Back to home
        </Link>

        <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-7 shadow-sm sm:p-9">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <Sparkles className="h-5 w-5" />
          </div>

          <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            {mode === 'signup' ? 'Create your free account' : 'Welcome back'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {mode === 'signup'
              ? 'Sign up to get your free Amazon main image and buy credits. No card needed.'
              : 'Sign in to continue generating product photos.'}
          </p>

          <ul className="mt-5 space-y-2 rounded-2xl bg-slate-50 p-4">
            {benefits.map((item) => (
              <li key={item} className="flex items-start gap-2 text-xs font-medium text-slate-700">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                {item}
              </li>
            ))}
          </ul>

          <div className="mt-6 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => { setMode('signup'); setError(''); setNotice(''); }}
              className={`rounded-lg py-2 text-xs font-bold ${mode === 'signup' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
            >
              Sign up
            </button>
            <button
              type="button"
              onClick={() => { setMode('signin'); setError(''); setNotice(''); }}
              className={`rounded-lg py-2 text-xs font-bold ${mode === 'signin' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
            >
              Sign in
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3">
            {mode === 'signup' && (
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Your name"
                  required
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-slate-400"
                />
              </div>
            )}
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                required
                autoComplete="email"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-slate-400"
              />
            </div>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Password (8+ characters)"
                required
                minLength={8}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-slate-400"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? (
                <><Loader2 className="h-4 w-4 animate-spin" /> Please wait…</>
              ) : mode === 'signup' ? (
                <>Create account <ArrowRight className="h-4 w-4" /></>
              ) : (
                <>Sign in <ArrowRight className="h-4 w-4" /></>
              )}
            </button>
          </form>

          <div className="mt-3 flex items-center justify-between text-[11px]">
            <button
              type="button"
              onClick={handleResendVerification}
              className="font-bold text-slate-500 underline underline-offset-2"
            >
              Resend verification email
            </button>
            <Link href="/forgot-password" className="font-bold text-slate-500 underline underline-offset-2">
              Forgot password?
            </Link>
          </div>

          {notice && (
            <p className="mt-3 rounded-lg bg-emerald-50 p-3 text-xs font-medium text-emerald-700">{notice}</p>
          )}
          {error && (
            <p className="mt-3 rounded-lg bg-rose-50 p-3 text-xs font-medium text-rose-600">{error}</p>
          )}

          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">or</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <form onSubmit={handleApiKey} className="space-y-3">
            <label htmlFor="signup-api-key" className="flex items-center gap-2 text-xs font-bold text-slate-700">
              <Key className="h-4 w-4 text-slate-500" /> Use your own Gemini API key
            </label>
            <input
              id="signup-api-key"
              type="password"
              value={apiKey}
              onChange={(event) => setApiKey(event.target.value)}
              placeholder="Paste your Gemini API key"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none focus:border-slate-400"
            />
            <button
              type="submit"
              disabled={!apiKey.trim()}
              className="w-full rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Continue without an account
            </button>
            <p className="text-[10px] leading-relaxed text-slate-400">
              Your key is encrypted and stored only in this browser. It is sent only with the
              generation requests you start.
            </p>
          </form>

          <p className="mt-6 flex items-start gap-2 border-t border-slate-100 pt-5 text-[10px] leading-relaxed text-slate-400">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            By continuing you agree to the{' '}
            <Link href="/terms" className="font-bold text-slate-600 underline">Terms</Link>{' '}
            and{' '}
            <Link href="/privacy" className="font-bold text-slate-600 underline">Privacy Policy</Link>.
          </p>
        </div>
      </div>
    </main>
  );
}

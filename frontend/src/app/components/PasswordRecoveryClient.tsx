'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Loader2 } from 'lucide-react';
import { authClient } from '../lib/auth-client';

interface PasswordRecoveryClientProps {
  mode: 'forgot' | 'reset';
}

export default function PasswordRecoveryClient({ mode }: PasswordRecoveryClientProps) {
  const isReset = mode === 'reset';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [token, setToken] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isReset) return;
    const params = new URLSearchParams(window.location.search);
    setToken(params.get('token') || '');
    if (params.get('error')) {
      setError('This reset link is invalid or has expired. Please request a new one.');
    }
  }, [isReset]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      if (isReset) {
        const result = await authClient.resetPassword({ newPassword: password, token });
        if (result.error) throw new Error(result.error.message || 'Could not reset password');
        setNotice('Password updated. You can sign in now.');
      } else {
        const result = await authClient.requestPasswordReset({
          email,
          redirectTo: '/reset-password',
        });
        if (result.error) throw new Error(result.error.message || 'Could not send reset email');
        setNotice('If that email has an account, a reset link is on its way.');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Something went wrong. Please try again.';
      setError(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-zinc-50 text-zinc-900">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex h-12 max-w-md items-center justify-between px-4 sm:px-6">
          <Link href="/" className="text-base font-bold tracking-tight text-zinc-950">
            Pixoshot
          </Link>
          <Link href="/signup" className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-zinc-600 hover:text-zinc-950">
            <ArrowLeft className="h-4 w-4" /> Back to sign in
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
        <div className="rounded-xl border border-zinc-200 bg-white p-6 sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950">
            {isReset ? 'Choose a new password' : 'Reset your password'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-600">
            {isReset
              ? 'Enter a new password for your Pixoshot account.'
              : 'Enter your email and we will send you a reset link.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {isReset ? (
              <div>
                <label htmlFor="recovery-password" className="mb-1.5 block text-sm font-medium text-zinc-900">
                  New password <span className="text-red-600" aria-hidden="true">*</span>
                </label>
                <input
                  id="recovery-password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="8+ characters"
                  required
                  aria-required="true"
                  minLength={8}
                  className="h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900 placeholder:text-zinc-500 outline-none focus:border-zinc-900"
                />
              </div>
            ) : (
              <div>
                <label htmlFor="recovery-email" className="mb-1.5 block text-sm font-medium text-zinc-900">
                  Email <span className="text-red-600" aria-hidden="true">*</span>
                </label>
                <input
                  id="recovery-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@company.com"
                  required
                  aria-required="true"
                  className="h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900 placeholder:text-zinc-500 outline-none focus:border-zinc-900"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={busy || (isReset && !token)}
              aria-busy={busy}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? (
                <><Loader2 className="h-4 w-4 animate-spin" /> Please wait...</>
              ) : (
                <>{isReset ? 'Update password' : 'Send reset link'} <ArrowRight className="h-4 w-4" /></>
              )}
            </button>
          </form>

          {notice && (
            <p className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-700">{notice}</p>
          )}
          {error && (
            <p className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-600">{error}</p>
          )}
        </div>
      </div>
    </main>
  );
}

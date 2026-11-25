'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Loader2, Lock, Mail } from 'lucide-react';
import { authClient } from '../lib/auth-client';

export default function PasswordRecoveryClient({ mode }) {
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

  const handleSubmit = async (event) => {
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
      setError(err?.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 sm:px-6">
      <div className="w-full max-w-md">
        <Link href="/signup" className="inline-flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" /> Back to sign in
        </Link>

        <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-7 shadow-sm sm:p-9">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-slate-900">
            {isReset ? 'Choose a new password' : 'Reset your password'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {isReset
              ? 'Enter a new password for your Pixoshot account.'
              : 'Enter your email and we will send you a reset link.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-3">
            {isReset ? (
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="New password (8+ characters)"
                  required
                  minLength={8}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-sm outline-none focus:border-slate-400"
                />
              </div>
            ) : (
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  required
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-sm outline-none focus:border-slate-400"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={busy || (isReset && !token)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3.5 text-sm font-bold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? (
                <><Loader2 className="h-4 w-4 animate-spin" /> Please wait…</>
              ) : (
                <>{isReset ? 'Update password' : 'Send reset link'} <ArrowRight className="h-4 w-4" /></>
              )}
            </button>
          </form>

          {notice && (
            <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-xs font-medium text-emerald-700">{notice}</p>
          )}
          {error && (
            <p className="mt-4 rounded-lg bg-rose-50 p-3 text-xs font-medium text-rose-600">{error}</p>
          )}
        </div>
      </div>
    </main>
  );
}

'use client';

import React from 'react';
import Link from 'next/link';
import { captureException } from '../lib/telemetry';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo): void {
    captureException(error, { componentStack: info?.componentStack || '' });
  }

  override render(): React.ReactNode {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="theme-dark flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">
            Something went wrong
          </p>
          <h1 className="mt-3 text-2xl font-black uppercase tracking-tight text-slate-900">
            Pixoshot hit a snag
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            Your generated images are still saved in this browser. Reload the page to
            continue - nothing you uploaded was sent to our servers.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 w-full rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white"
          >
            Reload Pixoshot
          </button>
          <Link href="/" className="mt-3 block text-xs font-bold text-slate-500 underline">
            Back to home
          </Link>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;

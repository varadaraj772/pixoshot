import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Access Declined | Pixoshot',
  description: 'Consent was declined, so access to Pixoshot is not available.',
};

export default function DeclinedPage() {
  return (
    <main className="min-h-screen bg-white px-6 py-20">
      <div className="mx-auto flex max-w-2xl flex-col items-start rounded-[2rem] border border-slate-200 bg-slate-50 p-8 shadow-sm">
        <p className="text-sm font-semibold text-zinc-600">
          Access not enabled
        </p>
        <h1 className="mt-4 text-4xl font-black tracking-tight text-slate-900">
          You declined the terms
        </h1>
        <p className="mt-4 text-base leading-7 text-slate-600">
          Pixoshot cannot be used until the Terms of Service and Privacy Policy are accepted.
          If you change your mind, you can review the legal pages and come back here later.
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/terms"
            className="rounded-full bg-slate-900 px-5 py-3 text-sm font-bold text-white transition hover:bg-slate-800"
          >
            View Terms
          </Link>
          <Link
            href="/privacy"
            className="rounded-full border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-800 transition hover:bg-slate-100"
          >
            View Privacy Policy
          </Link>
          <Link
            href="/"
            className="rounded-full border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-800 transition hover:bg-slate-100"
          >
            Go Home
          </Link>
        </div>
      </div>
    </main>
  );
}

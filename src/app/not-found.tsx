import type { Metadata } from 'next';
import Link from 'next/link';
import { MarketingFooter, MarketingHeader } from './components/layout/MarketingChrome';

export const metadata: Metadata = {
  title: 'Page not found',
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <main className="theme-dark min-h-screen bg-zinc-50 text-zinc-900">
      <MarketingHeader />
      <div className="mx-auto max-w-3xl px-4 py-20 sm:px-6">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-950">Page not found</h1>
        <p className="mt-3 text-base text-zinc-600">That page does not exist. Try one of these instead:</p>
        <ul className="mt-4 space-y-1 text-sm">
          <li><Link href="/" className="text-emerald-700 hover:underline">Home</Link></li>
          <li><Link href="/guides" className="text-emerald-700 hover:underline">Product image guides</Link></li>
          <li><Link href="/tools/amazon-image-checker" className="text-emerald-700 hover:underline">Free Amazon image checker</Link></li>
        </ul>
      </div>
      <MarketingFooter />
    </main>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { MarketingFooter, MarketingHeader } from '../components/layout/MarketingChrome';
import { JsonLd, breadcrumbSchema } from '../components/seo/JsonLd';
import { GUIDES } from '../content/guides';

export const metadata: Metadata = {
  title: 'Amazon and Shopify Product Image Guides',
  description:
    'Practical guides to Amazon and Shopify product image requirements, sizes and best practices, with free checkers and an open-source AI studio.',
  alternates: { canonical: '/guides' },
};

export default function GuidesIndexPage() {
  return (
    <main className="min-h-screen bg-zinc-50 text-zinc-900">
      <JsonLd
        data={[
          breadcrumbSchema([
            { name: 'Pixoshot', path: '/' },
            { name: 'Guides', path: '/guides' },
          ]),
        ]}
      />
      <MarketingHeader />
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">Product image guides</h1>
        <p className="mt-3 text-base text-zinc-600">
          Requirements, sizes and best practices for Amazon and Shopify product photos.
        </p>
        <ul className="mt-8 space-y-3">
          {GUIDES.map((guide) => (
            <li key={guide.slug}>
              <Link
                href={`/guides/${guide.slug}`}
                className="block rounded-xl border border-zinc-200 bg-white p-5 hover:border-zinc-300"
              >
                <h2 className="text-base font-semibold text-zinc-950">{guide.title}</h2>
                <p className="mt-1 text-sm text-zinc-600">{guide.description}</p>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <MarketingFooter />
    </main>
  );
}

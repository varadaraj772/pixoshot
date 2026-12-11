import type { Metadata } from 'next';
import Link from 'next/link';
import { MarketingFooter, MarketingHeader } from '../components/layout/MarketingChrome';
import { JsonLd, breadcrumbSchema } from '../components/seo/JsonLd';
import { CATALOG, CATALOG_CHECKED, PROVIDER_COVERAGE_NOTE } from '../content/providerCatalog';

export const metadata: Metadata = {
  title: 'AI Image Model Providers: Features, Prices and Key Guides',
  description:
    'Compare Google Nano Banana, OpenAI GPT Image, FLUX, Grok Imagine, Seedream and fal.ai models for product photos: reference limits, sizes, list prices and how to get each API key.',
  alternates: { canonical: '/providers' },
};

export default function ProvidersPage() {
  return (
    <main className="theme-dark min-h-screen bg-zinc-50 text-zinc-900">
      <JsonLd data={[breadcrumbSchema([{ name: 'Pixoshot', path: '/' }, { name: 'Providers', path: '/providers' }])]} />
      <MarketingHeader />
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">AI image providers for product photos</h1>
        <p className="mt-3 max-w-2xl text-base text-zinc-600">
          Every provider Pixoshot supports, with its models, reference-image limits, sizes and list prices. Bring your own key and pick any of them in the studio.
          Prices were read from official pages on {CATALOG_CHECKED}. Confirm them in the provider console before large batches.
        </p>

        <div className="mt-8 overflow-x-auto rounded-xl border border-zinc-200 bg-white">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-zinc-200 text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="p-3">Model</th>
                <th className="p-3">Provider</th>
                <th className="p-3">References</th>
                <th className="p-3">Sizes</th>
                <th className="p-3">List price</th>
              </tr>
            </thead>
            <tbody>
              {CATALOG.flatMap((p) =>
                p.models.map((m) => (
                  <tr key={`${p.id}-${m.name}`} className="border-b border-zinc-100 align-top last:border-0">
                    <td className="p-3 font-medium text-zinc-950">{m.name}</td>
                    <td className="p-3"><Link href={`/providers/${p.id}`} className="text-emerald-700 hover:underline">{p.name}</Link></td>
                    <td className="p-3 text-zinc-600">{m.refs}</td>
                    <td className="p-3 text-zinc-600">{m.sizes}</td>
                    <td className="p-3 text-zinc-600">{m.price}</td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-zinc-500">{PROVIDER_COVERAGE_NOTE}</p>

        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {CATALOG.map((p) => (
            <Link key={p.id} href={`/providers/${p.id}`} className="rounded-xl border border-zinc-200 bg-white p-5 hover:border-zinc-300">
              <h2 className="text-base font-semibold text-zinc-950">{p.name}</h2>
              <p className="mt-2 text-sm text-zinc-600">{p.blurb}</p>
              <p className="mt-3 text-xs text-zinc-500">{p.models.length} models{p.experimental ? ', experimental in the studio' : ''}</p>
            </Link>
          ))}
        </div>

        <div className="mt-10 rounded-xl border border-zinc-200 bg-white p-5 text-sm text-zinc-600">
          Selling on a marketplace? The studio also has presets and free checkers for{' '}
          <Link href="/tools" className="text-emerald-700 hover:underline">Amazon, Shopify, eBay, Walmart, Etsy, Instagram and Pinterest</Link>, and a{' '}
          <Link href="/nano-banana-3-harness" className="text-emerald-700 hover:underline">harness</Link> that validates every output.
        </div>
      </div>
      <MarketingFooter />
    </main>
  );
}

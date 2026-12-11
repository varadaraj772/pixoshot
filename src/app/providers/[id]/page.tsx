import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { MarketingFooter, MarketingHeader } from '../../components/layout/MarketingChrome';
import { JsonLd, breadcrumbSchema } from '../../components/seo/JsonLd';
import { CATALOG, CATALOG_CHECKED, getCatalogProvider } from '../../content/providerCatalog';

export function generateStaticParams() {
  return CATALOG.map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const provider = getCatalogProvider((await params).id);
  if (!provider) return {};
  return {
    title: `${provider.name} for Product Photos: Models, Prices and API Key`,
    description: `${provider.blurb} Models, reference limits, sizes, list prices and how to get the API key.`,
    alternates: { canonical: `/providers/${provider.id}` },
  };
}

export default async function ProviderPage({ params }: { params: Promise<{ id: string }> }) {
  const provider = getCatalogProvider((await params).id);
  if (!provider) notFound();
  return (
    <main className="theme-dark min-h-screen bg-zinc-50 text-zinc-900">
      <JsonLd
        data={[
          breadcrumbSchema([
            { name: 'Pixoshot', path: '/' },
            { name: 'Providers', path: '/providers' },
            { name: provider.name, path: `/providers/${provider.id}` },
          ]),
        ]}
      />
      <MarketingHeader />
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <Link href="/providers" className="text-sm text-emerald-700 hover:underline">All providers</Link>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">{provider.name}</h1>
        <p className="mt-3 text-base text-zinc-600">{provider.blurb}</p>
        {provider.experimental && (
          <p className="mt-4 rounded-lg border border-amber-300/40 bg-amber-50 p-3 text-sm text-amber-900">
            Experimental in Pixoshot: the integration follows the official docs but has not been tested with a live key yet.
          </p>
        )}

        <h2 className="mt-10 text-xl font-bold tracking-tight text-zinc-950">Models and prices</h2>
        <div className="mt-4 space-y-4">
          {provider.models.map((m) => (
            <section key={m.name} className="rounded-xl border border-zinc-200 bg-white p-5">
              <h3 className="text-base font-semibold text-zinc-950">{m.name}</h3>
              <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-[8rem_1fr]">
                <dt className="text-zinc-500">List price</dt><dd className="text-zinc-700">{m.price}</dd>
                <dt className="text-zinc-500">References</dt><dd className="text-zinc-700">{m.refs}</dd>
                <dt className="text-zinc-500">Sizes</dt><dd className="text-zinc-700">{m.sizes}</dd>
                <dt className="text-zinc-500">Features</dt><dd className="text-zinc-700">{m.features.join(', ')}</dd>
              </dl>
              {m.note && <p className="mt-3 text-xs text-zinc-500">{m.note}</p>}
              {m.studioId && <p className="mt-3 text-xs text-zinc-500">Available in the studio as <code>{m.studioId}</code>.</p>}
            </section>
          ))}
        </div>

        <h2 className="mt-10 text-xl font-bold tracking-tight text-zinc-950">Platform notes</h2>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-zinc-700">
          {[...provider.platform, ...provider.limits].map((line) => <li key={line}>{line}</li>)}
        </ul>

        <h2 className="mt-10 text-xl font-bold tracking-tight text-zinc-950">Get a key</h2>
        <p className="mt-3 text-sm text-zinc-700">
          Follow the <Link href={provider.keyGuide} className="text-emerald-700 hover:underline">step-by-step key guide</Link>, then paste the key in Settings. It is stored encrypted in your browser session cookie, never in our database.
        </p>

        <h2 className="mt-10 text-xl font-bold tracking-tight text-zinc-950">Sources</h2>
        <ul className="mt-3 space-y-1 text-sm">
          {provider.sources.map((s) => (
            <li key={s.url}><a href={s.url} rel="noopener noreferrer" target="_blank" className="text-emerald-700 hover:underline">{s.label}</a></li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-zinc-500">Checked {CATALOG_CHECKED}. Prices change often. Confirm in the provider console before large batches.</p>
      </div>
      <MarketingFooter />
    </main>
  );
}

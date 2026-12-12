import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { MarketingFooter, MarketingHeader } from '../../components/layout/MarketingChrome';
import { JsonLd, breadcrumbSchema, faqSchema } from '../../components/seo/JsonLd';
import { CATALOG, CATALOG_CHECKED, CATALOG_STALE_AFTER_DAYS, catalogAgeDays, getCatalogProvider, modelSlug, type CatalogProvider } from '../../content/providerCatalog';
import { lastAvailabilityCheck, modelAvailability } from '../../content/providerAvailability';
import { MODEL_REGISTRY } from '../../../server/adapters/registry';
import { PROVIDER_DOCS } from '../../content/providerDocs';
import { absoluteUrl } from '../../lib/site';

function buildFaq(p: CatalogProvider): { q: string; a: string }[] {
  const doc = PROVIDER_DOCS[p.id];
  const cheapest = p.models[0]!;
  return [
    { q: `How much does ${p.name} cost for product photos?`, a: `${p.models.map((m) => `${m.name}: ${m.price}`).join(' ')} Prices were read from the provider on ${CATALOG_CHECKED} and change often, so confirm in the provider console.` },
    { q: `How do I get a ${p.name} API key?`, a: `${doc.steps.join(' ')} The full steps are in the Pixoshot key guide.` },
    { q: `How many reference images does ${p.name} accept?`, a: p.models.map((m) => `${m.name}: ${m.refs}.`).join(' ') },
    { q: `What is ${p.name} best for?`, a: `${p.bestFor} ${p.tldr}` },
    { q: `Can I use ${p.name} in Pixoshot for free?`, a: `Pixoshot is free and open source. You pay ${p.name} directly with your own key, and the key is stored encrypted in an httpOnly cookie, never in a database. ${cheapest.name} is available in the studio${cheapest.studioId ? ` as ${cheapest.studioId}` : ''}.` },
  ];
}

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
  const faq = buildFaq(provider);
  const doc = PROVIDER_DOCS[provider.id];
  const availabilityChecked = lastAvailabilityCheck();
  const url = absoluteUrl(`/providers/${provider.id}`);
  const others = CATALOG.filter((p) => p.id !== provider.id);
  const toc = [
    ['answer', 'Short answer'],
    ['models', 'Models and prices'],
    ['choose', 'Which model to pick'],
    ['key', 'Get an API key'],
    ['notes', 'Platform notes'],
    ['faq', 'FAQ'],
    ['sources', 'Sources'],
  ];
  return (
    <main className="theme-dark min-h-screen bg-zinc-50 text-zinc-900">
      <JsonLd
        data={[
          breadcrumbSchema([
            { name: 'Pixoshot', path: '/' },
            { name: 'Providers', path: '/providers' },
            { name: provider.name, path: `/providers/${provider.id}` },
          ]),
          faqSchema(faq),
          {
            '@type': 'WebPage',
            '@id': url,
            url,
            name: `${provider.name} for product photos`,
            description: provider.tldr,
            dateModified: CATALOG_CHECKED,
            isPartOf: { '@type': 'WebSite', url: absoluteUrl('/') },
            mainEntity: {
              '@type': 'ItemList',
              itemListElement: provider.models.map((m, i) => ({ '@type': 'ListItem', position: i + 1, name: m.name, description: `${m.price} ${m.refs}.` })),
            },
          },
          {
            '@type': 'HowTo',
            name: `How to get a ${provider.name} API key`,
            step: doc.steps.map((text, i) => ({ '@type': 'HowToStep', position: i + 1, text })),
          },
        ]}
      />
      <MarketingHeader />
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <Link href="/providers" className="text-sm text-emerald-700 hover:underline">All providers</Link>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">{provider.name} for product photos</h1>
        <p className="mt-2 text-xs text-zinc-500">By Pixoshot. Facts checked against official docs on {CATALOG_CHECKED}.</p>

        <nav aria-label="On this page" className="mt-6 flex flex-wrap gap-x-4 gap-y-2 text-sm">
          {toc.map(([id, label]) => <a key={id} href={`#${id}`} className="text-emerald-700 hover:underline">{label}</a>)}
        </nav>

        <section id="answer" className="mt-8 rounded-xl border border-emerald-600/30 bg-white p-5">
          <h2 className="text-lg font-bold text-zinc-950">Short answer</h2>
          <p className="mt-2 text-base text-zinc-800">{provider.tldr}</p>
          <p className="mt-2 text-sm text-zinc-600">Best for: {provider.bestFor}</p>
          <Link href="/generate" className="mt-4 inline-flex min-h-10 items-center rounded-lg bg-emerald-400 px-4 text-sm font-semibold text-zinc-950 hover:bg-emerald-300">
            Open the studio with this provider
          </Link>
        </section>
        {catalogAgeDays() > CATALOG_STALE_AFTER_DAYS && (
          <p className="mt-4 rounded-lg border border-amber-300/40 bg-amber-50 p-3 text-sm text-amber-900">
            These prices were last checked {catalogAgeDays()} days ago and may be out of date.
          </p>
        )}
        {provider.experimental && (
          <p className="mt-4 rounded-lg border border-amber-300/40 bg-amber-50 p-3 text-sm text-amber-900">
            Experimental in Pixoshot: the integration follows the official docs but has not been tested with a live key yet.
          </p>
        )}

        <h2 id="models" className="mt-10 scroll-mt-20 text-xl font-bold tracking-tight text-zinc-950">Models and prices</h2>
        <div className="mt-4 space-y-4">
          {provider.models.map((m) => {
            const registryModel = m.studioId ? MODEL_REGISTRY[m.studioId] : undefined;
            const availability = registryModel
              ? modelAvailability(registryModel.provider, registryModel.api_model_id)
              : null;
            return (
            <section key={m.name} className="rounded-xl border border-zinc-200 bg-white p-5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold text-zinc-950">
                  {modelSlug(m) ? <Link href={`/providers/${provider.id}/${modelSlug(m)}`} className="hover:underline">{m.name}</Link> : m.name}
                </h3>
                {availability && (
                  <span
                    title={`Provider model list checked ${availability.checkedAt}`}
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      availability.listed
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    {availability.listed ? 'Listed' : 'Not listed'}
                  </span>
                )}
              </div>
              <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-[8rem_1fr]">
                <dt className="text-zinc-500">List price</dt><dd className="text-zinc-700">{m.price}</dd>
                <dt className="text-zinc-500">References</dt><dd className="text-zinc-700">{m.refs}</dd>
                <dt className="text-zinc-500">Sizes</dt><dd className="text-zinc-700">{m.sizes}</dd>
                <dt className="text-zinc-500">Features</dt><dd className="text-zinc-700">{m.features.join(', ')}</dd>
              </dl>
              {m.note && <p className="mt-3 text-xs text-zinc-500">{m.note}</p>}
              {m.studioId && <p className="mt-3 text-xs text-zinc-500">Available in the studio as <code>{m.studioId}</code>.</p>}
            </section>
            );
          })}
        </div>

        <h2 id="choose" className="mt-10 scroll-mt-20 text-xl font-bold tracking-tight text-zinc-950">Which {provider.name} model should you pick?</h2>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-zinc-700">
          {provider.choose.map((line) => <li key={line}>{line}</li>)}
        </ul>

        <h2 id="key" className="mt-10 scroll-mt-20 text-xl font-bold tracking-tight text-zinc-950">How to get a {provider.name} API key</h2>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-zinc-700">
          {doc.steps.map((step) => <li key={step}>{step}</li>)}
        </ol>
        <p className="mt-3 text-sm text-zinc-700">
          <a href={doc.keyUrl} target="_blank" rel="noopener noreferrer" className="text-emerald-700 hover:underline">{doc.keyUrlLabel}</a>. Read the{' '}
          <Link href={provider.keyGuide} className="text-emerald-700 hover:underline">full key guide</Link>, then paste the key in Settings. It is stored encrypted in an httpOnly cookie, never in our database.
        </p>

        <h2 id="notes" className="mt-10 scroll-mt-20 text-xl font-bold tracking-tight text-zinc-950">Platform notes and limits</h2>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-zinc-700">
          {[...provider.platform, ...provider.limits].map((line) => <li key={line}>{line}</li>)}
        </ul>

        <h2 id="faq" className="mt-10 scroll-mt-20 text-xl font-bold tracking-tight text-zinc-950">Frequently asked questions</h2>
        <div className="mt-3 space-y-3">
          {faq.map((item) => (
            <details key={item.q} className="rounded-xl border border-zinc-200 bg-white p-4">
              <summary className="cursor-pointer text-sm font-semibold text-zinc-950">{item.q}</summary>
              <p className="mt-2 text-sm text-zinc-700">{item.a}</p>
            </details>
          ))}
        </div>

        <h2 id="sources" className="mt-10 scroll-mt-20 text-xl font-bold tracking-tight text-zinc-950">Sources</h2>
        <ul className="mt-3 space-y-1 text-sm">
          {provider.sources.map((s) => (
            <li key={s.url}><a href={s.url} rel="noopener noreferrer" target="_blank" className="text-emerald-700 hover:underline">{s.label}</a></li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-zinc-500">Checked {CATALOG_CHECKED}. Prices change often. Confirm in the provider console before large batches.</p>
        {availabilityChecked && (
          <p className="mt-1 text-xs text-zinc-500">
            Model availability badges were last synced from provider model-list APIs on {availabilityChecked}.
          </p>
        )}

        <h2 className="mt-10 text-xl font-bold tracking-tight text-zinc-950">Compare other providers</h2>
        <ul className="mt-3 flex flex-wrap gap-2 text-sm">
          {others.map((p) => (
            <li key={p.id}><Link href={`/providers/${p.id}`} className="inline-flex min-h-10 items-center rounded-lg border border-zinc-200 bg-white px-3 text-zinc-800 hover:border-zinc-400">{p.name}</Link></li>
          ))}
        </ul>
      </div>
      <MarketingFooter />
    </main>
  );
}

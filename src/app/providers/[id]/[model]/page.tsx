import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { MarketingFooter, MarketingHeader } from '../../../components/layout/MarketingChrome';
import { JsonLd, breadcrumbSchema, faqSchema } from '../../../components/seo/JsonLd';
import ModelCapabilities from '../../../components/models/ModelCapabilities';
import { CATALOG, CATALOG_CHECKED, getCatalogModel, modelSlug } from '../../../content/providerCatalog';
import { modelAvailability } from '../../../content/providerAvailability';
import { modelCapabilities } from '../../../lib/modelCapabilities';
import { MODEL_REGISTRY } from '../../../../server/adapters/registry';
import { absoluteUrl } from '../../../lib/site';

export function generateStaticParams() {
  return CATALOG.flatMap((p) => p.models.flatMap((m) => (modelSlug(m) ? [{ id: p.id, model: modelSlug(m)! }] : [])));
}

type Params = Promise<{ id: string; model: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id, model } = await params;
  const found = getCatalogModel(id, model);
  if (!found) return {};
  return {
    title: `${found.model.name}: Price, Limits and How to Use It for Product Photos`,
    description: `${found.model.name} from ${found.provider.name}: ${found.model.price} Reference images: ${found.model.refs}. Sizes: ${found.model.sizes}.`.slice(0, 300),
    alternates: { canonical: `/providers/${id}/${model}` },
  };
}

export default async function ModelPage({ params }: { params: Params }) {
  const { id, model: slug } = await params;
  const found = getCatalogModel(id, slug);
  if (!found) notFound();
  const { provider, model } = found;
  const registryModel = model.studioId ? MODEL_REGISTRY[model.studioId] : undefined;
  const capabilityLabels = registryModel
    ? modelCapabilities(registryModel).map((capability) => capability.label)
    : model.features;
  const availability = registryModel
    ? modelAvailability(registryModel.provider, registryModel.api_model_id)
    : null;
  const path = `/providers/${provider.id}/${slug}`;
  const faq = [
    { q: `How much does ${model.name} cost?`, a: `${model.price} Read from the provider on ${CATALOG_CHECKED}. Confirm in the provider console.` },
    { q: `How many reference images does ${model.name} take?`, a: `${model.refs}.` },
    { q: `Which sizes does ${model.name} support?`, a: `${model.sizes}.` },
    { q: `What can ${model.name} do?`, a: `${capabilityLabels.join(', ')}.` },
    { q: `How do I use ${model.name} in Pixoshot?`, a: `Add your ${provider.name} key in Settings, open the studio and choose ${model.name} in the model list. Pixoshot is free and open source and your key stays in an encrypted httpOnly cookie.` },
  ];
  const siblings = provider.models.filter((m) => m !== model && modelSlug(m));
  return (
    <main className="theme-dark min-h-screen bg-zinc-50 text-zinc-900">
      <JsonLd
        data={[
          breadcrumbSchema([
            { name: 'Pixoshot', path: '/' },
            { name: 'Providers', path: '/providers' },
            { name: provider.name, path: `/providers/${provider.id}` },
            { name: model.name, path },
          ]),
          faqSchema(faq),
          ...(model.fromUsd !== undefined
            ? [{
                '@type': 'Product',
                name: model.name,
                brand: { '@type': 'Organization', name: provider.name },
                description: `${model.name} image model. ${model.features.join(', ')}.`,
                offers: { '@type': 'Offer', price: String(model.fromUsd), priceCurrency: 'USD', description: 'Lowest published list price per image' },
              }]
            : []),
          { '@type': 'WebPage', '@id': absoluteUrl(path), url: absoluteUrl(path), name: `${model.name} for product photos`, description: model.price, dateModified: CATALOG_CHECKED },
        ]}
      />
      <MarketingHeader />
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <Link href={`/providers/${provider.id}`} className="text-sm text-emerald-700 hover:underline">{provider.name}</Link>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">{model.name} for product photos</h1>
        <p className="mt-2 text-xs text-zinc-500">By Pixoshot. Checked against official docs on {CATALOG_CHECKED}.</p>

        <section className="mt-8 rounded-xl border border-emerald-600/30 bg-white p-5">
          <h2 className="text-lg font-bold text-zinc-950">Short answer</h2>
          <p className="mt-2 text-base text-zinc-800">{model.name} costs {model.price} It accepts {model.refs.toLowerCase()} and outputs {model.sizes}.</p>
          <Link href="/generate" className="mt-4 inline-flex min-h-10 items-center rounded-lg bg-emerald-400 px-4 text-sm font-semibold text-zinc-950 hover:bg-emerald-300">
            Try it in the studio
          </Link>
        </section>
        {provider.experimental && (
          <p className="mt-4 rounded-lg border border-amber-300/40 bg-amber-50 p-3 text-sm text-amber-900">
            Experimental in Pixoshot: not yet tested with a live key.
          </p>
        )}

        <h2 className="mt-10 text-xl font-bold tracking-tight text-zinc-950">Specs</h2>
        <dl className="mt-3 grid gap-2 rounded-xl border border-zinc-200 bg-white p-5 text-sm sm:grid-cols-[8rem_1fr]">
          <dt className="text-zinc-500">List price</dt><dd className="text-zinc-700">{model.price}</dd>
          <dt className="text-zinc-500">References</dt><dd className="text-zinc-700">{model.refs}</dd>
          <dt className="text-zinc-500">Sizes</dt><dd className="text-zinc-700">{model.sizes}</dd>
          <dt className="text-zinc-500">Features</dt><dd className="text-zinc-700">{model.features.join(', ')}</dd>
          {availability && (
            <>
              <dt className="text-zinc-500">Provider listing</dt>
              <dd className={availability.listed ? 'text-emerald-700' : 'text-amber-700'}>
                {availability.listed
                  ? `Listed by the provider model list on ${availability.checkedAt}.`
                  : `Not returned by the provider model list on ${availability.checkedAt}. Check the provider console; the model may be renamed, gated or unavailable to your key.`}
              </dd>
            </>
          )}
          <dt className="text-zinc-500">Studio id</dt><dd className="text-zinc-700"><code>{model.studioId}</code></dd>
        </dl>
        {model.note && <p className="mt-2 text-xs text-zinc-500">{model.note}</p>}

        {registryModel ? (
          <ModelCapabilities model={registryModel} />
        ) : (
          <section className="mt-10 rounded-xl border border-amber-300/40 bg-amber-50 p-4 text-sm text-amber-900">
            This model is catalogued but not wired into the studio yet, so it has no in-app
            capability controls. The feature list above comes from the provider docs.
          </section>
        )}

        <h2 className="mt-10 text-xl font-bold tracking-tight text-zinc-950">FAQ</h2>
        <div className="mt-3 space-y-3">
          {faq.map((item) => (
            <details key={item.q} className="rounded-xl border border-zinc-200 bg-white p-4">
              <summary className="cursor-pointer text-sm font-semibold text-zinc-950">{item.q}</summary>
              <p className="mt-2 text-sm text-zinc-700">{item.a}</p>
            </details>
          ))}
        </div>

        <h2 className="mt-10 text-xl font-bold tracking-tight text-zinc-950">Get a key and compare</h2>
        <ul className="mt-3 space-y-1 text-sm">
          <li><Link href={provider.keyGuide} className="text-emerald-700 hover:underline">How to get a {provider.name} API key</Link></li>
          <li><Link href={`/providers/${provider.id}`} className="text-emerald-700 hover:underline">All {provider.name} models and which to pick</Link></li>
          <li><Link href="/guides/model-capabilities" className="text-emerald-700 hover:underline">What masking, transparency, layers and upscaling mean</Link></li>
          <li><Link href="/providers" className="text-emerald-700 hover:underline">Compare every provider</Link></li>
          {siblings.map((m) => (
            <li key={m.name}><Link href={`/providers/${provider.id}/${modelSlug(m)}`} className="text-emerald-700 hover:underline">{m.name}</Link></li>
          ))}
        </ul>
        <h2 className="mt-10 text-xl font-bold tracking-tight text-zinc-950">Sources</h2>
        <ul className="mt-3 space-y-1 text-sm">
          {provider.sources.map((s) => (
            <li key={s.url}><a href={s.url} rel="noopener noreferrer" target="_blank" className="text-emerald-700 hover:underline">{s.label}</a></li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-zinc-500">Prices change often. Confirm in the provider console before large batches.</p>
      </div>
      <MarketingFooter />
    </main>
  );
}

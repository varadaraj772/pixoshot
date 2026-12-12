import type { Metadata } from 'next';
import Link from 'next/link';
import { MarketingFooter, MarketingHeader } from '../components/layout/MarketingChrome';
import { JsonLd, breadcrumbSchema } from '../components/seo/JsonLd';
import { GUIDES, GUIDE_TOPICS, guidePath } from '../content/guides';

export const metadata: Metadata = {
  title: 'AI Image Model Capabilities, Nano Banana 3 and Product Image Guides',
  description:
    'AI image model capabilities explained, plus Nano Banana 3 prompts, pricing and features, Amazon, Shopify, eBay, Walmart, Etsy and social image requirements, and AI product photography guides by product type.',
  alternates: { canonical: '/guides' },
};

export default function GuidesIndexPage() {
  return (
    <main className="theme-dark min-h-screen bg-zinc-50 text-zinc-900">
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
          Nano Banana 3, marketplace image requirements and AI product photography, by product type.
        </p>
        {GUIDE_TOPICS.map((topic) => (
          <section key={topic} className="mt-10">
            <h2 className="text-xl font-bold tracking-tight text-zinc-950">{topic}</h2>
            <ul className="mt-3 space-y-3">
              {GUIDES.filter((guide) => guide.topic === topic).map((guide) => (
                <li key={guide.slug}>
                  <Link
                    href={guidePath(guide)}
                    className="block rounded-xl border border-zinc-200 bg-white p-5 hover:border-zinc-300"
                  >
                    <h3 className="text-base font-semibold text-zinc-950">{guide.title}</h3>
                    <p className="mt-1 text-sm text-zinc-600">{guide.description}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <MarketingFooter />
    </main>
  );
}

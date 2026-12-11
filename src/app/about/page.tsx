import type { Metadata } from 'next';
import Link from 'next/link';
import { MarketingFooter, MarketingHeader } from '../components/layout/MarketingChrome';
import { JsonLd, breadcrumbSchema, organizationSchema } from '../components/seo/JsonLd';
import { GITHUB_URL, SITE_NAME, SITE_URL, absoluteUrl } from '../lib/site';

export const metadata: Metadata = {
  title: 'About Pixoshot',
  description:
    'Pixoshot is a free, open-source AI product photography studio for Amazon and Shopify sellers. Learn how it works, what it stores, and how to contribute.',
  alternates: { canonical: '/about' },
};

export default function AboutPage() {
  return (
    <main className="theme-dark min-h-screen bg-zinc-50 text-zinc-900">
      <JsonLd
        data={[
          organizationSchema(),
          {
            '@type': 'AboutPage',
            url: absoluteUrl('/about'),
            name: 'About Pixoshot',
            about: { '@id': `${SITE_URL}/#organization` },
          },
          breadcrumbSchema([
            { name: SITE_NAME, path: '/' },
            { name: 'About', path: '/about' },
          ]),
        ]}
      />
      <MarketingHeader />
      <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">About Pixoshot</h1>
        <p className="mt-6 rounded-xl border border-zinc-200 bg-white p-5 text-base leading-relaxed text-zinc-800">
          Pixoshot is a free, open-source AI product photography studio. It turns a phone photo into an Amazon-ready
          2000x2000 main image, a 2048x2048 Shopify product shot, lifestyle scenes and infographics. It is MIT licensed
          and you bring your own model API key.
        </p>

        <h2 className="mt-10 text-xl font-bold tracking-tight text-zinc-950">How it works</h2>
        <p className="mt-3 text-base leading-relaxed text-zinc-700">
          You upload a product photo and pick a preset. Pixoshot sends it to the model provider you chose (Google Gemini,
          OpenAI, Black Forest Labs, xAI, ByteDance, Ideogram, Luma, Kling or fal.ai) using your own key, then post-processes the result to exact marketplace
          dimensions. There are no accounts, no database and no hosted credits.
        </p>

        <h2 className="mt-10 text-xl font-bold tracking-tight text-zinc-950">What is stored</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-base leading-relaxed text-zinc-700">
          <li>Your generated images stay in your browser until you download them.</li>
          <li>Your API keys are kept in an encrypted, httpOnly cookie.</li>
          <li>The free image checkers analyze your photo locally and never upload it.</li>
        </ul>

        <h2 className="mt-10 text-xl font-bold tracking-tight text-zinc-950">Contribute</h2>
        <p className="mt-3 text-base leading-relaxed text-zinc-700">
          The code is on{' '}
          <a href={GITHUB_URL} className="font-medium text-emerald-700 hover:underline" rel="noopener">
            GitHub
          </a>
          . Issues and pull requests are welcome. Read the{' '}
          <Link href="/guides" className="font-medium text-emerald-700 hover:underline">guides</Link> to see what the
          tool is built to do.
        </p>
      </article>
      <MarketingFooter />
    </main>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  Key,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { MarketingFooter, MarketingHeader } from './components/layout/MarketingChrome';
import BeforeAfterShowcase from './components/landing/BeforeAfterShowcase';
import {
  JsonLd,
  faqSchema,
  organizationSchema,
  softwareSchema,
  websiteSchema,
} from './components/seo/JsonLd';
import { SITE_DESCRIPTION } from './lib/site';

export const metadata: Metadata = {
  title: { absolute: 'Pixoshot - Open-Source AI Product Photography for Amazon and Shopify' },
  description: SITE_DESCRIPTION,
  alternates: { canonical: '/' },
};

const steps = [
  { n: '1', title: 'Upload a product photo', desc: 'A plain phone photo is enough. Add several to process a whole catalog.' },
  { n: '2', title: 'Click “Create listing pack”', desc: 'Pixoshot generates four images per photo with your own AI key.' },
  { n: '3', title: 'Download the ZIP', desc: 'Files are named per platform and grouped per product, ready to upload.' },
];

const outputs = [
  { title: 'Amazon Main', spec: '2000×2000, pure white', logo: '/brands/amazon.svg' },
  { title: 'Lifestyle', spec: 'Product in a real scene', logo: null },
  { title: 'Infographic', spec: 'Headline and callouts', logo: null },
  { title: 'Shopify Hero', spec: '2048×2048 studio shot', logo: '/brands/shopify.svg' },
];

const features = [
  {
    icon: ShieldCheck,
    title: 'Checked against marketplace specs',
    desc: 'Amazon Main and Shopify Hero are audited after generation: dimensions, file size, product fill and pure-white borders.',
  },
  {
    icon: Sparkles,
    title: 'Nano Banana 3 controls',
    desc: 'Thinking level, Google Search grounding, 14 aspect ratios and 2K, 4K or 8K upscaling for when you want more control.',
  },
  {
    icon: Key,
    title: 'Free, open source, bring your own key',
    desc: 'You pay only your AI provider. Works with Nano Banana 3, Gemini, FLUX.2 Pro and GPT Image 1.',
  },
  {
    icon: Download,
    title: 'Private by default',
    desc: 'No account. Images stay in your browser until you export them.',
  },
];

const faqs = [
  {
    q: 'Do Amazon Main outputs pass Amazon Seller Central image requirements?',
    a: 'Yes. The Amazon Main preset generates your product on white, cleans near-white borders to pure RGB(255,255,255), centers the product at ~85% fill, and exports a 2000x2000 JPEG under 10 MB.',
  },
  {
    q: 'What dimensions does the Shopify Hero preset use?',
    a: 'Shopify Hero exports a 2048x2048 (1:1) progressive JPEG optimized under 1.5 MB, matching Shopify recommended dimensions for collection grids and product zoom (>800x800).',
  },
  {
    q: 'Which AI image models are supported in Pixoshot?',
    a: 'Nano Banana 3 (Gemini) is the default and the only model with thinking, grounding and native upscale. Gemini 3.1 Flash Image, Gemini 3 Pro Image, Black Forest Labs FLUX.2 Pro and OpenAI GPT Image 1 are also supported.',
  },
  {
    q: 'What is the one-click listing pack?',
    a: 'It generates four images for each uploaded product photo: Amazon Main, Lifestyle, Infographic and Shopify Hero. Marketplace images are checked against the spec after generation, and you can download everything as a ZIP grouped by SKU.',
  },
  {
    q: 'Does Pixoshot cost anything?',
    a: 'No. Pixoshot is open source. You pay only your AI provider for the images you generate with your own API key.',
  },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-zinc-50 text-zinc-900">
      <JsonLd data={[organizationSchema(), websiteSchema(), softwareSchema(), faqSchema(faqs)]} />

      <MarketingHeader />

      {/* Hero with Interactive Before / After Comparison */}
      <section className="border-b border-zinc-200 bg-white">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-8 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="flex flex-wrap items-center gap-4 text-sm font-medium text-zinc-600">
              <span className="inline-flex items-center gap-2">
                <img src="/brands/amazon.svg" alt="Amazon" className="h-4 w-4 object-contain" />
                Amazon Seller Central
              </span>
              <span className="inline-flex items-center gap-2">
                <img src="/brands/shopify.svg" alt="Shopify" className="h-4 w-4 object-contain" />
                Shopify Storefronts
              </span>
            </div>

            <h1 className="mt-4 text-4xl font-bold tracking-tight text-zinc-950 sm:text-5xl">
              One photo in. A verified Amazon and Shopify listing pack out.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-zinc-600">
              Upload a phone photo, click once, and get your Amazon main image, lifestyle shot, infographic and Shopify hero.
            </p>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/generate?preset=amazon_main"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-6 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Create a listing pack
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/tools/amazon-image-checker"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-zinc-300 bg-white px-6 text-sm font-semibold text-zinc-800 hover:bg-zinc-50"
              >
                <Search className="h-4 w-4" />
                Free Amazon image checker
              </Link>
            </div>

            <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-zinc-600">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Free and open source
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Bring your own API key
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Browser-local storage
              </span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <BeforeAfterShowcase />
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-zinc-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <h2 className="text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl">How it works</h2>
          <ol className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
            {steps.map((step) => (
              <li key={step.n} className="rounded-xl border border-zinc-200 bg-zinc-50 p-6">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-900 text-sm font-bold text-white">{step.n}</span>
                <h3 className="mt-4 text-base font-semibold text-zinc-950">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-600">{step.desc}</p>
              </li>
            ))}
          </ol>

          <h3 className="mt-10 text-lg font-bold text-zinc-950">Every photo becomes four listing images</h3>
          <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {outputs.map((item) => (
              <div key={item.title} className="rounded-xl border border-zinc-200 bg-white p-5">
                <p className="flex items-center gap-2 text-sm font-semibold text-zinc-950">
                  {item.logo && <img src={item.logo} alt="" className="h-4 w-4 object-contain" />}
                  {item.title}
                </p>
                <p className="mt-1 text-sm text-zinc-600">{item.spec}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <h2 className="text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl">
          Why sellers use it
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="flex h-full flex-col rounded-xl border border-zinc-200 bg-white p-6">
              <Icon className="h-5 w-5 text-zinc-700" />
              <h3 className="mt-4 text-base font-semibold text-zinc-950">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Checker CTA */}
      <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-zinc-200 bg-white p-6 sm:flex-row sm:items-center sm:p-8">
          <div>
            <h2 className="text-xl font-bold text-zinc-950">Free Amazon and Shopify Image Checkers</h2>
            <p className="mt-1 text-sm text-zinc-600">
              Validate image dimensions, zoom eligibility, white background purity, and aspect ratio locally in your browser.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/tools/amazon-image-checker"
              className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg border border-zinc-300 bg-white px-4 text-sm font-semibold text-zinc-900 hover:bg-zinc-50"
            >
              Amazon checker
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/tools/shopify-image-checker"
              className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg border border-zinc-300 bg-white px-4 text-sm font-semibold text-zinc-900 hover:bg-zinc-50"
            >
              Shopify checker
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-zinc-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <h2 className="text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl">
            Frequently asked questions
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            {faqs.map((item) => (
              <div key={item.q} className="flex h-full flex-col rounded-xl border border-zinc-200 bg-zinc-50 p-6">
                <h3 className="text-base font-semibold text-zinc-950">{item.q}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-600">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <MarketingFooter />
    </main>
  );
}

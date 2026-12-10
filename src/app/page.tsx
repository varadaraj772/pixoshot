import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  Download,
  Key,
  Search,
  ShieldCheck,
  SlidersHorizontal,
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
  title: { absolute: 'Pixoshot: Free Nano Banana 3 Product Photography for Amazon, Shopify and More' },
  description: SITE_DESCRIPTION,
  alternates: { canonical: '/' },
};

const steps = [
  { n: '1', title: 'Upload a product photo', desc: 'A plain phone photo is enough. Add several to process a whole catalog.' },
  { n: '2', title: 'Click "Create listing pack"', desc: 'Pixoshot generates four images per photo with your own AI key.' },
  { n: '3', title: 'Download the ZIP', desc: 'Files are named per platform and grouped per product, ready to upload.' },
];

const outputs = [
  { title: 'Marketplace main image', spec: 'Pure white, 2000x2000 (Amazon spec)', src: '/showcase/ex1.jpg', alt: 'Product on a pure white background' },
  { title: 'Lifestyle scene', spec: 'Your product in a real setting', src: '/showcase/ex2.jpg', alt: 'Product on a reflective dark surface' },
  { title: 'Editorial shot', spec: 'Studio lighting and depth', src: '/showcase/ex3.jpg', alt: 'Product on a glass shelf with soft light' },
  { title: 'Studio hero', spec: 'Clean 2048x2048 square (Shopify spec)', src: '/showcase/ex4.png', alt: 'Product in a colourful studio backdrop' },
];

const features = [
  {
    icon: ShieldCheck,
    title: 'Marketplace-ready, and checked',
    desc: 'Selling on Amazon or Shopify? Those images are audited after generation for dimensions, file size, product fill and pure-white borders.',
  },
  {
    icon: SlidersHorizontal,
    title: 'Nano Banana 3 controls',
    desc: 'Thinking level, Google Search grounding, 14 aspect ratios and 2K, 4K or 8K upscaling when you want more control.',
  },
  {
    icon: Key,
    title: 'Free, open source, your key',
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
    q: 'Which platforms and sizes does Pixoshot support?',
    a: 'Marketplace presets for Amazon, Shopify, eBay, Walmart and Etsy, plus social and ad sizes: Instagram feed (1080x1350), Stories and Reels (1080x1920), Pinterest pins (1000x1500) and a 21:9 web banner. Each is cropped to its exact pixel size. Marketplace rules change, so confirm the current requirements in your seller dashboard.',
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

      {/* Hero */}
      <section className="relative overflow-hidden bg-zinc-950 text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_75%_30%,rgba(16,185,129,0.22),transparent_70%),radial-gradient(40%_40%_at_10%_90%,rgba(99,102,241,0.16),transparent_70%)]"
        />
        <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-14 sm:px-6 sm:pb-24 sm:pt-20">
          <div className="mx-auto max-w-3xl text-center">
            <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">
              Turn one phone photo into a full set of product photos.
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-zinc-300 sm:text-lg">
              Studio shots, lifestyle scenes, infographics and marketplace-ready images for any online store.
              Free, open source, and you bring your own AI key.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href="/generate"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-emerald-500 px-7 text-base font-semibold text-zinc-950 hover:bg-emerald-400"
              >
                Create product photos
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/tools/amazon-image-checker"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-white/20 px-7 text-base font-semibold text-white hover:bg-white/10"
              >
                <Search className="h-4 w-4" />
                Free image checker
              </Link>
            </div>
          </div>

          {/* Transformation: one raw photo in, four finished images out */}
          <div className="mx-auto mt-14 grid max-w-5xl grid-cols-1 items-center gap-6 md:grid-cols-12">
            <figure className="mx-auto w-full max-w-xs md:col-span-4 md:max-w-none">
              <div className="relative aspect-[3/4] overflow-hidden rounded-2xl border border-white/10 bg-zinc-900 shadow-2xl shadow-black/50">
                <Image
                  src="/showcase/original.jpeg"
                  alt="Unedited phone photo of earbuds on a patterned blanket"
                  fill
                  priority
                  sizes="(min-width: 768px) 33vw, 100vw"
                  className="object-cover"
                />
              </div>
              <figcaption className="mt-3 text-center text-sm font-medium text-zinc-400">Your phone photo</figcaption>
            </figure>

            <div className="hidden justify-center md:col-span-1 md:flex" aria-hidden="true">
              <ArrowRight className="h-8 w-8 text-emerald-400" />
            </div>

            <div className="grid grid-cols-2 gap-4 md:col-span-7">
              {outputs.map((item, index) => (
                <figure key={item.title}>
                  <div className="relative aspect-square overflow-hidden rounded-xl border border-white/10 bg-zinc-900 shadow-xl shadow-black/40">
                    <Image
                      src={item.src}
                      alt={item.alt}
                      fill
                      priority={index < 2}
                      sizes="(min-width: 768px) 28vw, 50vw"
                      className="object-cover"
                    />
                  </div>
                  <figcaption className="mt-2 text-sm font-medium text-zinc-300">{item.title}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">Three steps. No design skills.</h2>
          <ol className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {steps.map((step) => (
              <li key={step.n} className="rounded-2xl border border-zinc-200 bg-zinc-50 p-7">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-600 text-base font-bold text-white">
                  {step.n}
                </span>
                <h3 className="mt-5 text-lg font-semibold text-zinc-950">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-600">{step.desc}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Interactive compare */}
      <section className="border-y border-zinc-200 bg-zinc-50">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 className="text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">See the difference</h2>
            <p className="mt-4 text-base leading-relaxed text-zinc-600">
              Drag the slider to compare the original phone photo with each result. Same product, same shape and
              branding, a completely different scene.
            </p>
            <Link
              href="/generate"
              className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-lg bg-emerald-600 px-6 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              Try it with your product
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="lg:col-span-7">
            <BeforeAfterShowcase />
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="bg-zinc-950 text-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Why sellers use it</h2>
          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {features.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex h-full flex-col rounded-2xl border border-white/10 bg-white/5 p-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-5 text-base font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Checker CTA */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-zinc-200 bg-white p-8 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-2xl font-bold text-zinc-950">Already have product photos?</h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-zinc-600">
              Check dimensions, zoom eligibility, white-background purity and aspect ratio against Amazon or Shopify
              rules, privately in your browser.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/tools/amazon-image-checker"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-zinc-300 bg-white px-5 text-sm font-semibold text-zinc-900 hover:bg-zinc-50"
            >
              Amazon checker
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/tools/shopify-image-checker"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-zinc-300 bg-white px-5 text-sm font-semibold text-zinc-900 hover:bg-zinc-50"
            >
              Shopify checker
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-zinc-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">Frequently asked questions</h2>
          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
            {faqs.map((item) => (
              <div key={item.q} className="flex h-full flex-col rounded-2xl border border-zinc-200 bg-zinc-50 p-6">
                <h3 className="text-base font-semibold text-zinc-950">{item.q}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-600">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Nano Banana 3 */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">Built for Nano Banana 3</h2>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-zinc-600">
          Google launched Nano Banana 3 on December 8, 2026. Pixoshot is a free, open-source studio that puts it to
          work on product photos, with your own API key.
        </p>
        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            { href: '/nano-banana-3', title: 'What is new in Nano Banana 3', desc: 'Object-level editing, layers, transparency, hex colours and 8K, explained.' },
            { href: '/guides/nano-banana-3-pricing', title: 'Nano Banana 3 pricing', desc: 'Cost per image from 1K to 8K, and what a full product listing costs.' },
            { href: '/guides/nano-banana-3-prompts-product-photography', title: 'Prompts for product photos', desc: 'Ten copy-and-paste prompts and a simple formula that keeps the product unchanged.' },
          ].map((item) => (
            <Link key={item.href} href={item.href} className="flex h-full flex-col rounded-2xl border border-zinc-200 bg-white p-6 hover:border-zinc-300">
              <h3 className="text-base font-semibold text-zinc-950">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">{item.desc}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-emerald-700">
                Read more <ArrowRight className="h-4 w-4" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Final CTA */}
      <section className="bg-emerald-600">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-5 px-4 py-14 text-center sm:px-6">
          <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">Your first listing pack is a photo away.</h2>
          <Link
            href="/generate"
            className="inline-flex min-h-12 items-center gap-2 rounded-lg bg-white px-7 text-base font-semibold text-emerald-700 hover:bg-emerald-50"
          >
            Open the studio
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <MarketingFooter />
    </main>
  );
}

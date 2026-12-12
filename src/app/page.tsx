import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Check, GitBranch, Lock, Plus } from 'lucide-react';
import { MarketingFooter, MarketingHeader } from './components/layout/MarketingChrome';
import BeforeAfterShowcase from './components/landing/BeforeAfterShowcase';
import {
  JsonLd,
  faqSchema,
  organizationSchema,
  softwareSchema,
  websiteSchema,
} from './components/seo/JsonLd';
import { CATALOG } from './content/providerCatalog';
import { GITHUB_URL, SITE_DESCRIPTION } from './lib/site';

export const metadata: Metadata = {
  title: { absolute: 'Pixoshot: Free Nano Banana 3 Product Photography for Amazon, Shopify and More' },
  description: SITE_DESCRIPTION,
  alternates: { canonical: '/' },
};

const channels = ['Amazon', 'Shopify', 'eBay', 'Walmart', 'Etsy', 'Instagram', 'Pinterest', 'Google Shopping', 'Your own store'];

const steps = [
  { n: '01', title: 'Drop in a photo', desc: 'A plain phone shot on any background. Add a whole catalog if you like.' },
  { n: '02', title: 'Pick a pack', desc: 'Marketplace listing or social and ads. One click, four images per product.' },
  { n: '03', title: 'Download the ZIP', desc: 'Exact sizes, named per platform and grouped per product.' },
];

const ratios = [
  { label: '4:5', w: 40, h: 50 },
  { label: '9:16', w: 28, h: 50 },
  { label: '2:3', w: 33, h: 50 },
  { label: '1:1', w: 46, h: 46 },
  { label: '4:3', w: 52, h: 39 },
  { label: '21:9', w: 70, h: 30 },
];

const glass = 'rounded-3xl border border-white/10 bg-white/[0.04] backdrop-blur';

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
    a: 'Nano Banana 3 (Gemini) is the default and the only model with thinking, grounding and native upscale. You can also use Nano Banana 2.1 and Pro, OpenAI GPT Image 2.6 and 2.5, Black Forest Labs FLUX 3.1, FLUX 3 and FLUX.2, and, as experimental options, xAI Grok Imagine, ByteDance Seedream 5.5, Ideogram 4.6, Luma Uni-1, Kling Image 4.0 and the fal.ai models. Every model has its own page with prices, reference limits and a key guide.',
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
    q: 'Do I need an API key, and how do I get one?',
    a: 'Yes. Pixoshot uses your own key so you pay the model provider directly, from about three cents per image. For Nano Banana 3, create a Gemini API key in Google AI Studio (aistudio.google.com/apikey), enable billing, and paste it in Settings. Keys for OpenAI, Black Forest Labs, xAI, BytePlus, Ideogram, Luma, Kling and fal.ai work too. Each has a step-by-step guide.',
  },
  {
    q: 'Does Pixoshot cost anything?',
    a: 'No. Pixoshot is open source. You pay only your AI provider for the images you generate with your own API key.',
  },
];

export default function Home() {
  return (
    <main className="theme-native-dark min-h-screen overflow-x-clip bg-zinc-950 text-white">
      <JsonLd data={[organizationSchema(), websiteSchema(), softwareSchema(), faqSchema(faqs)]} />

      <MarketingHeader tone="dark" />

      {/* Hero */}
      <section className="relative">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_40%_at_70%_0%,rgba(16,185,129,0.25),transparent_70%),radial-gradient(40%_35%_at_0%_30%,rgba(99,102,241,0.18),transparent_70%)]"
        />
        <div className="relative mx-auto max-w-6xl px-4 pb-10 pt-16 text-center sm:px-6 sm:pt-24">
          <p className="text-sm font-medium text-emerald-300">Free, open source, powered by Nano Banana 3</p>
          <h1 className="mx-auto mt-5 max-w-4xl text-5xl font-bold leading-[1.05] tracking-tight sm:text-7xl">
            One phone photo.{' '}
            <span className="bg-gradient-to-r from-emerald-300 via-teal-200 to-indigo-300 bg-clip-text text-transparent">
              A full product shoot.
            </span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-zinc-300 sm:text-lg">
            Studio shots, lifestyle scenes, infographics and marketplace-ready images, cropped to the exact size each
            platform wants. No account. Bring your own AI key.
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/generate"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-400 px-8 text-base font-semibold text-zinc-950 shadow-lg shadow-emerald-500/20 hover:bg-emerald-300"
            >
              Create product photos
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-8 text-base font-semibold text-white hover:bg-white/10"
            >
              <GitBranch className="h-4 w-4" />
              Star on GitHub
            </a>
          </div>
          <p className="mt-4 text-sm text-zinc-400">
            Free and open source. You need an API key from your AI provider, about 2 minutes to create.{' '}
            <Link href="/guides/get-nano-banana-3-api-key" className="font-medium text-emerald-300 underline-offset-4 hover:underline">
              How to get one
            </Link>
          </p>
        </div>

        {/* Collage */}
        <div className="relative mx-auto mt-6 grid max-w-6xl grid-cols-1 items-center gap-6 px-4 pb-20 sm:px-6 md:grid-cols-12">
          <figure className="mx-auto w-full max-w-[260px] md:col-span-3 md:max-w-none">
            <div className="relative aspect-[3/4] -rotate-3 overflow-hidden rounded-3xl border border-white/15 shadow-2xl shadow-black/60">
              <Image
                src="/showcase/original.jpeg"
                alt="Unedited phone photo of earbuds on a patterned blanket"
                fill
                priority
                sizes="(min-width: 768px) 25vw, 260px"
                className="object-cover"
              />
              <span className="absolute left-3 top-3 rounded-lg bg-black/60 px-2.5 py-1 text-xs font-semibold backdrop-blur">Phone photo</span>
            </div>
          </figure>

          <div className="grid aspect-[2/1] grid-cols-4 grid-rows-2 gap-3 md:col-span-9">
            <div className="relative col-span-2 row-span-2 overflow-hidden rounded-3xl border border-white/10 shadow-2xl shadow-black/50">
              <Image src="/showcase/ex2.jpg" alt="Product on a reflective dark surface" fill priority sizes="(min-width: 768px) 38vw, 90vw" className="object-cover" />
              <span className="absolute bottom-3 left-3 rounded-lg bg-black/60 px-2.5 py-1 text-xs font-semibold backdrop-blur">Lifestyle</span>
            </div>
            <div className="relative overflow-hidden rounded-2xl border border-white/10">
              <Image src="/showcase/ex1.jpg" alt="Product on a pure white background" fill sizes="20vw" className="object-cover" />
              <span className="absolute bottom-2 left-2 rounded-md bg-black/60 px-2 py-0.5 text-[11px] font-semibold backdrop-blur">Amazon main</span>
            </div>
            <div className="relative overflow-hidden rounded-2xl border border-white/10">
              <Image src="/showcase/ex3.jpg" alt="Product on a glass shelf with soft light" fill sizes="20vw" className="object-cover" />
              <span className="absolute bottom-2 left-2 rounded-md bg-black/60 px-2 py-0.5 text-[11px] font-semibold backdrop-blur">Editorial</span>
            </div>
            <div className="relative overflow-hidden rounded-2xl border border-white/10">
              <Image src="/showcase/ex4.png" alt="Product in a colourful studio backdrop" fill sizes="20vw" className="object-cover" />
              <span className="absolute bottom-2 left-2 rounded-md bg-black/60 px-2 py-0.5 text-[11px] font-semibold backdrop-blur">Shopify hero</span>
            </div>
            <div className="flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-white p-3 text-zinc-900">
              <div>
                <p className="text-[11px] font-bold leading-tight sm:text-xs">Wireless earbuds</p>
                <ul className="mt-1.5 space-y-0.5 text-[10px] text-zinc-600">
                  <li>Noise cancelling</li>
                  <li>30 hour battery</li>
                  <li>Fast charging</li>
                </ul>
              </div>
              <span className="text-[11px] font-semibold text-zinc-500">Infographic</span>
            </div>
          </div>
        </div>
      </section>

      {/* Marquee */}
      <section aria-label="Sizes for" className="border-y border-white/10 bg-white/[0.02] py-5">
        <div className="overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]">
          <div className="marquee-track gap-12 whitespace-nowrap text-lg font-semibold text-zinc-400">
            {[...channels, ...channels].map((name, index) => (
              <span key={`${name}-${index}`} className="px-6">{name}</span>
            ))}
          </div>
        </div>
      </section>

      {/* Bento */}
      <section className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
        <h2 className="max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl">
          Everything a product shoot needs, in one free studio.
        </h2>
        <div className="mt-12 grid grid-cols-1 gap-4 lg:grid-cols-6">
          {/* One click */}
          <div className={`${glass} flex flex-col justify-between p-8 lg:col-span-4 lg:row-span-2`}>
            <div>
              <h3 className="text-2xl font-bold sm:text-3xl">One click. Four images.</h3>
              <p className="mt-3 max-w-md text-base leading-relaxed text-zinc-400">
                Amazon main, lifestyle, infographic and Shopify hero for every photo. Or switch to the social pack for
                Instagram, Stories, Pinterest and a web banner.
              </p>
            </div>
            <div className="mt-8 grid grid-cols-4 gap-3">
              {['/showcase/ex1.jpg', '/showcase/ex2.jpg', '/showcase/ex3.jpg', '/showcase/ex4.png'].map((src) => (
                <div key={src} className="relative aspect-square overflow-hidden rounded-2xl border border-white/10">
                  <Image src={src} alt="" fill sizes="(min-width: 1024px) 14vw, 25vw" className="object-cover" />
                </div>
              ))}
            </div>
          </div>

          {/* Verified */}
          <div className={`${glass} p-6 lg:col-span-2`}>
            <h3 className="text-lg font-bold">Checked, not guessed</h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">Every Amazon main is audited after generation.</p>
            <ul className="mt-5 space-y-2 text-sm">
              {[
                ['Exact dimensions', '2000x2000'],
                ['Pure white border', '100%'],
                ['Product fill', '85%'],
                ['File size', '1.4 MB'],
              ].map(([label, value]) => (
                <li key={label} className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2">
                  <span className="flex items-center gap-2 text-zinc-200">
                    <Check className="h-4 w-4 text-emerald-400" />
                    {label}
                  </span>
                  <span className="font-mono text-xs text-zinc-400">{value}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-zinc-400">Example report</p>
          </div>

          {/* Cost */}
          <div className={`${glass} flex flex-col justify-between p-6 lg:col-span-2`}>
            <h3 className="text-lg font-bold">You see the cost first</h3>
            <div>
              <p className="bg-gradient-to-r from-emerald-300 to-teal-200 bg-clip-text text-6xl font-bold tracking-tight text-transparent">$0.20</p>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                About what a four-image pack costs per product at 2K, at list price. No subscription, no credits.
              </p>
            </div>
          </div>

          {/* NB3 controls */}
          <div className={`${glass} p-6 lg:col-span-3`}>
            <h3 className="text-lg font-bold">Nano Banana 3 controls</h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">Thinking level, Google Search grounding and up to 8K output.</p>
            <div className="mt-5 space-y-3 text-sm">
              <div className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2">
                <span className="text-zinc-300">Thinking</span>
                <span className="flex gap-1">
                  {['Minimal', 'Medium', 'High'].map((item) => (
                    <span key={item} className={`rounded-lg px-2.5 py-1 text-xs font-medium ${item === 'Medium' ? 'bg-emerald-400 text-zinc-950' : 'text-zinc-400'}`}>{item}</span>
                  ))}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2">
                <span className="text-zinc-300">Google Search grounding</span>
                <span className="flex h-5 w-9 items-center rounded-full bg-emerald-400 p-0.5"><span className="ml-auto h-4 w-4 rounded-full bg-zinc-950" /></span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2">
                <span className="text-zinc-300">Resolution</span>
                <span className="flex gap-1">
                  {['1K', '2K', '4K', '8K'].map((item) => (
                    <span key={item} className={`rounded-lg px-2.5 py-1 font-mono text-xs ${item === '4K' ? 'bg-emerald-400 text-zinc-950' : 'text-zinc-400'}`}>{item}</span>
                  ))}
                </span>
              </div>
            </div>
          </div>

          {/* Sizes */}
          <div className={`${glass} p-6 lg:col-span-3`}>
            <h3 className="text-lg font-bold">Every size, cropped exactly</h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">14 aspect ratios, plus fixed-size presets for each platform.</p>
            <div className="mt-6 flex items-end justify-between gap-3">
              {ratios.map((ratio) => (
                <div key={ratio.label} className="flex flex-col items-center gap-2">
                  <div
                    className="rounded-md border border-emerald-300/60 bg-emerald-300/10"
                    style={{ width: ratio.w, height: ratio.h }}
                  />
                  <span className="font-mono text-[11px] text-zinc-400">{ratio.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Private */}
          <div className={`${glass} p-6 lg:col-span-2`}>
            <Lock className="h-6 w-6 text-emerald-300" />
            <h3 className="mt-4 text-lg font-bold">Your key stays yours</h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Stored in an encrypted cookie that page scripts cannot read. No account, no server-side image storage.
            </p>
          </div>

          {/* Upscale */}
          <div className={`${glass} p-6 lg:col-span-2`}>
            <p className="font-mono text-5xl font-bold text-white">8K</p>
            <h3 className="mt-3 text-lg font-bold">Upscale when it matters</h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">Native 2K, 4K and 8K upscaling for print and heavy zoom.</p>
          </div>

          {/* Open source */}
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={`${glass} group p-6 hover:border-white/25 lg:col-span-2`}
          >
            <GitBranch className="h-6 w-6 text-emerald-300" />
            <h3 className="mt-4 text-lg font-bold">Open source, MIT</h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">Read it, run it, change it. Plain TypeScript on Next.js.</p>
            <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-emerald-300">
              View the code <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
            </span>
          </a>
        </div>
      </section>

      {/* Compare */}
      <section className="border-y border-white/10 bg-white/[0.02]">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 py-24 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 className="text-4xl font-bold tracking-tight sm:text-5xl">Same product. Different world.</h2>
            <p className="mt-5 text-base leading-relaxed text-zinc-400">
              Drag the slider to compare your original phone photo with each result. The shape, label and branding stay
              put while the scene changes.
            </p>
            <Link
              href="/generate"
              className="mt-8 inline-flex min-h-12 items-center gap-2 rounded-xl bg-emerald-400 px-7 text-base font-semibold text-zinc-950 hover:bg-emerald-300"
            >
              Try it with your product
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="text-zinc-900 lg:col-span-7">
            <BeforeAfterShowcase />
          </div>
        </div>
      </section>

      {/* Steps */}
      <section className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
        <h2 className="text-4xl font-bold tracking-tight sm:text-5xl">Three steps. No design skills.</h2>
        <ol className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
          {steps.map((step) => (
            <li key={step.n} className="border-t border-white/15 pt-6">
              <span className="font-mono text-sm text-emerald-300">{step.n}</span>
              <h3 className="mt-3 text-xl font-semibold">{step.title}</h3>
              <p className="mt-2 text-base leading-relaxed text-zinc-400">{step.desc}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Nano Banana 3 */}
      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
        <div className="nb3-section relative overflow-hidden rounded-[2rem] border border-white/10 bg-gradient-to-br from-emerald-500/15 via-zinc-900 to-indigo-500/15 p-8 sm:p-12">
          <h2 className="max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">Built for Nano Banana 3, the day it launched.</h2>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-zinc-300">
            Google released Nano Banana 3 on December 8, 2026. Pixoshot is the free, open-source studio that puts it to
            work on product photos.
          </p>
          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              { href: '/nano-banana-3', title: 'What is new', desc: 'Object editing, layers, transparency and 8K, explained.' },
              { href: '/guides/nano-banana-3-pricing', title: 'Pricing', desc: 'Cost per image and per full product listing.' },
              { href: '/nano-banana-3-harness', title: 'The harness', desc: 'How the open-source studio wraps the model.' },
            ].map((item) => (
              <Link key={item.href} href={item.href} className="nb3-card group rounded-2xl border border-white/10 bg-black/30 p-5 backdrop-blur hover:border-white/25">
                <h3 className="text-base font-semibold">{item.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">{item.desc}</p>
                <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-emerald-300">
                  Read <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Providers */}
      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
        <h2 className="max-w-3xl text-3xl font-bold tracking-tight sm:text-4xl">One studio, every major image model.</h2>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-zinc-300">
          Switch between providers without changing your workflow. Compare prices, reference limits and sizes, then bring your own key.
          Nothing is routed through our servers except the request you send to the provider you picked.
        </p>
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CATALOG.map((provider) => (
            <Link key={provider.id} href={`/providers/${provider.id}`} className="group rounded-2xl border border-white/10 bg-white/5 p-5 hover:border-white/25">
              <h3 className="text-base font-semibold">{provider.name}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">{provider.bestFor}</p>
              <p className="mt-3 text-xs text-zinc-400">
                {provider.models.length} {provider.models.length === 1 ? 'model' : 'models'}{provider.experimental ? ', experimental' : ''}
              </p>
            </Link>
          ))}
        </div>
        <Link href="/providers" className="mt-6 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-emerald-300 hover:text-emerald-200">
          Compare all providers and prices <ArrowRight className="h-4 w-4" />
        </Link>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-3xl px-4 pb-24 sm:px-6">
        <h2 className="text-4xl font-bold tracking-tight sm:text-5xl">Questions</h2>
        <div className="mt-10 divide-y divide-white/10 border-y border-white/10">
          {faqs.map((item) => (
            <details key={item.q} className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-semibold sm:text-lg">
                {item.q}
                <Plus className="h-5 w-5 shrink-0 text-zinc-400 transition group-open:rotate-45" />
              </summary>
              <p className="mt-3 text-base leading-relaxed text-zinc-400">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Final CTA */}
      <section className="relative overflow-hidden border-t border-white/10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_80%_at_50%_100%,rgba(16,185,129,0.3),transparent_70%)]"
        />
        <div className="relative mx-auto flex max-w-4xl flex-col items-center gap-6 px-4 py-24 text-center sm:px-6">
          <h2 className="text-4xl font-bold tracking-tight sm:text-6xl">Your first listing pack is one photo away.</h2>
          <Link
            href="/generate"
            className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-white px-8 text-base font-semibold text-zinc-950 hover:bg-zinc-200"
          >
            Open the studio
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <MarketingFooter tone="dark" />
    </main>
  );
}

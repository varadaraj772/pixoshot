'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  Image as ImageIcon,
  Key,
  Layers,
  MoveHorizontal,
  Search,
  ShieldCheck,
} from 'lucide-react';

interface ShowcasePreset {
  id: string;
  label: string;
  src: string;
  spec: string;
  alt: string;
}

const showcasePresets: readonly [ShowcasePreset, ...ShowcasePreset[]] = [
  {
    id: 'lifestyle',
    label: 'Lifestyle',
    src: '/showcase/ex2.jpg',
    spec: 'Styled scene',
    alt: 'AI lifestyle product photography generated from a phone photo',
  },
  {
    id: 'main',
    label: 'Amazon Main',
    src: '/showcase/ex1.jpg',
    spec: '2000x2000 RGB(255,255,255)',
    alt: 'Amazon Seller Central 2000x2000 pure white background product image',
  },
  {
    id: 'editorial',
    label: 'Editorial',
    src: '/showcase/ex3.jpg',
    spec: 'Studio lighting',
    alt: 'Editorial studio lighting AI product shot',
  },
  {
    id: 'packshot',
    label: 'Shopify Hero',
    src: '/showcase/ex4.png',
    spec: '2048x2048 1:1',
    alt: 'Shopify 2048x2048 square product photo',
  },
];

const marketplaceSpecs = [
  {
    preset: 'Amazon Main',
    logo: '/brands/amazon.svg',
    dimensions: '2000 x 2000 px',
    ratio: '1:1 Square',
    background: 'Pure white RGB(255,255,255)',
    framing: '~85% product fill, zoom ready',
  },
  {
    preset: 'Shopify Hero',
    logo: '/brands/shopify.svg',
    dimensions: '2048 x 2048 px',
    ratio: '1:1 Square',
    background: 'Soft neutral studio backdrop',
    framing: '~75-80% fill, fast JPEG (<1.5 MB)',
  },
];

const features = [
  {
    icon: ImageIcon,
    title: 'Amazon white-background main image',
    desc: 'Outputs 2000x2000 JPEG on pure white RGB(255,255,255) with centered framing for Amazon Seller Central zoom.',
  },
  {
    icon: Layers,
    title: 'Shopify 2048x2048 product shots',
    desc: 'Consistent 1:1 square studio photography compressed for fast storefront Core Web Vitals and collection grids.',
  },
  {
    icon: ImageIcon,
    title: 'Lifestyle scenes and infographics',
    desc: 'Generate in-context lifestyle scenes or structured product infographics with headline and feature bullets.',
  },
  {
    icon: Download,
    title: 'Batch ZIP export for SKUs',
    desc: 'Download platform-named files (_amazon_main.jpg, _shopify_hero.jpg) with a ready-to-upload checklist.',
  },
  {
    icon: Key,
    title: 'Multi-model AI studio and BYOK',
    desc: 'Run Gemini 3.1 Flash, Gemini 3 Pro, FLUX.2 Pro, or GPT Image 1 with prepaid credits or your own API key.',
  },
  {
    icon: ShieldCheck,
    title: 'Browser-local privacy',
    desc: 'Your generated product images stay in your browser until exported. Zero third-party cloud drive sync.',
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
    a: 'You can generate with Gemini 3.1 Flash Image, Gemini 3 Pro Image, Black Forest Labs FLUX.2 Pro, and OpenAI GPT Image 1.',
  },
  {
    q: 'Do credits expire or require a monthly subscription?',
    a: 'No. Credits are prepaid one-time packs and never expire. Your first Amazon Main image is free after sign-up.',
  },
];

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'SoftwareApplication',
      name: 'Pixoshot',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      description:
        'AI product photography studio for Amazon and Shopify sellers. Generate 2000x2000 Amazon main images, 2048x2048 Shopify product photos, lifestyle scenes, and infographics.',
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
    },
    {
      '@type': 'FAQPage',
      mainEntity: faqs.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.a,
        },
      })),
    },
  ],
};

export default function Home() {
  const [activePreset, setActivePreset] = useState(showcasePresets[0]);
  const [splitPercent, setSplitPercent] = useState(55);

  return (
    <main className="min-h-screen bg-zinc-50 text-zinc-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="text-base font-bold tracking-tight text-zinc-950">
            Pixoshot
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-medium text-zinc-600 md:flex" aria-label="Primary">
            <Link href="/generate" className="hover:text-zinc-950">Studio</Link>
            <Link href="/tools/amazon-image-checker" className="hover:text-zinc-950">Amazon Checker</Link>
            <Link href="/tools/shopify-image-checker" className="hover:text-zinc-950">Shopify Checker</Link>
            <Link href="/settings" className="hover:text-zinc-950">API Keys</Link>
          </nav>
          <div className="flex items-center gap-2">
            <Link
              href="/tools/amazon-image-checker"
              className="hidden min-h-10 items-center rounded-lg border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-700 hover:bg-zinc-50 sm:inline-flex"
            >
              Check image
            </Link>
            <Link
              href="/generate"
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              Open Studio
            </Link>
          </div>
        </div>
      </header>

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
              AI product photography built for Amazon and Shopify listings.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-zinc-600">
              Convert a single phone photo into a 2000x2000 pure-white Amazon main image, 2048x2048 Shopify studio shots, lifestyle scenes, and infographics.
            </p>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/generate?preset=amazon_main"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-6 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Create first image free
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
                <CheckCircle2 className="h-4 w-4 text-emerald-600" /> First Amazon Main free
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" /> No subscription
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Browser-local storage
              </span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
              {/* Segmented Preset Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-50 p-2">
                <div className="grid w-full grid-cols-2 gap-1 rounded-lg border border-zinc-200 bg-white p-1 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
                  {showcasePresets.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setActivePreset(preset)}
                      className={`min-h-10 rounded-md px-3 text-sm font-medium transition ${
                        activePreset.id === preset.id
                          ? 'bg-zinc-900 text-white'
                          : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <span className="px-2 font-mono text-xs text-zinc-500">{activePreset.spec}</span>
              </div>

              {/* Comparison Stage */}
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-zinc-100 select-none">
                <img
                  src={activePreset.src}
                  alt={activePreset.alt}
                  className="h-full w-full object-cover"
                />
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - splitPercent}% 0 0)` }}
                >
                  <img
                    src="/showcase/original.jpeg"
                    alt="Original smartphone product photo before AI studio processing"
                    className="h-full w-full object-cover"
                  />
                </div>

                <div
                  className="pointer-events-none absolute inset-y-0 w-0.5 bg-zinc-950"
                  style={{ left: `${splitPercent}%` }}
                >
                  <div className="absolute left-1/2 top-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-lg border border-zinc-950 bg-white text-zinc-950">
                    <MoveHorizontal className="h-4 w-4" />
                  </div>
                </div>

                <span className="pointer-events-none absolute left-3 top-3 rounded-md border border-zinc-200 bg-white/95 px-2.5 py-1 text-xs font-semibold text-zinc-950">
                  Original
                </span>
                <span className="pointer-events-none absolute right-3 top-3 rounded-md border border-zinc-200 bg-white/95 px-2.5 py-1 text-xs font-semibold text-zinc-950">
                  {activePreset.label}
                </span>

                <input
                  type="range"
                  min={10}
                  max={90}
                  value={splitPercent}
                  onChange={(e) => setSplitPercent(Number(e.target.value))}
                  aria-label="Compare original and generated product photo"
                  className="absolute inset-0 h-full w-full cursor-ew-resize touch-pan-y opacity-0"
                />
              </div>

              {/* Spec Footer */}
              <div className="flex items-center justify-between border-t border-zinc-200 bg-zinc-50 px-4 py-3 text-xs text-zinc-600">
                <span>Drag slider to compare</span>
                <Link href="/generate" className="font-semibold text-zinc-950 hover:underline">
                  Open in Studio
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Marketplace Spec Table */}
      <section className="border-y border-zinc-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <h2 className="text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl">
            Built to marketplace image specifications
          </h2>
          <p className="mt-2 text-sm text-zinc-600">
            Deterministic post-processing enforces exact output dimensions, aspect ratios, and file weights.
          </p>

          <div className="mt-6 overflow-x-auto rounded-xl border border-zinc-200">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-zinc-700">
                <tr>
                  <th className="p-4 font-semibold">Preset</th>
                  <th className="p-4 font-semibold">Resolution</th>
                  <th className="p-4 font-semibold">Aspect Ratio</th>
                  <th className="p-4 font-semibold">Background</th>
                  <th className="p-4 font-semibold">Optimization</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 bg-white">
                {marketplaceSpecs.map((row) => (
                  <tr key={row.preset}>
                    <td className="p-4 font-semibold text-zinc-950">
                      <span className="inline-flex items-center gap-2">
                        <img src={row.logo} alt={row.preset} className="h-4 w-4 object-contain" />
                        {row.preset}
                      </span>
                    </td>
                    <td className="p-4 font-mono text-zinc-800">{row.dimensions}</td>
                    <td className="p-4 font-mono text-zinc-800">{row.ratio}</td>
                    <td className="p-4 text-zinc-700">{row.background}</td>
                    <td className="p-4 text-zinc-700">{row.framing}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <h2 className="text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl">
          Everything required for catalog photography
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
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

      <footer className="border-t border-zinc-200 bg-zinc-50">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-zinc-600 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>Pixoshot (2026) - AI product photography for Amazon and Shopify</span>
          <div className="flex flex-wrap gap-6">
            <Link href="/generate" className="hover:text-zinc-950">Studio</Link>
            <Link href="/gallery" className="hover:text-zinc-950">Gallery</Link>
            <Link href="/settings" className="hover:text-zinc-950">API Keys</Link>
            <Link href="/tools/amazon-image-checker" className="hover:text-zinc-950">Amazon Checker</Link>
            <Link href="/tools/shopify-image-checker" className="hover:text-zinc-950">Shopify Checker</Link>
            <Link href="/privacy" className="hover:text-zinc-950">Privacy</Link>
            <Link href="/terms" className="hover:text-zinc-950">Terms</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  Image as ImageIcon,
  Key,
  Layers,
  PackageCheck,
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
    icon: PackageCheck,
    title: 'One-click listing pack',
    desc: 'Amazon Main, Lifestyle, Infographic and Shopify Hero for every product photo, with a cost estimate before you run it and one ZIP folder per SKU.',
  },
  {
    icon: ShieldCheck,
    title: 'Verified against marketplace specs',
    desc: 'Every Amazon Main and Shopify Hero is audited after generation: exact dimensions, file size, product fill and pure-white borders, with pass or fail per check.',
  },
  {
    icon: Sparkles,
    title: 'Nano Banana 3 controls',
    desc: 'Thinking level, Google Search grounding, up to 14 reference images, 14 aspect ratios, and native 2K, 4K or 8K upscaling.',
  },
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
    desc: 'Run Nano Banana 3, Gemini image models, FLUX.2 Pro, or GPT Image 1 with your own API key.',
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
              A free, open-source Nano Banana 3 studio. Upload a phone photo and create the Amazon main image, lifestyle shot, infographic and Shopify hero in one click, each audited against marketplace specs and exportable as a ZIP.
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

      <MarketingFooter />
    </main>
  );
}

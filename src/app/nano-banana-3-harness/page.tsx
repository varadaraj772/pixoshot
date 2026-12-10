import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, Boxes, Code2, FileCode2, Gauge, GitBranch, Layers, Lock, ShieldCheck } from 'lucide-react';
import { MarketingFooter, MarketingHeader } from '../components/layout/MarketingChrome';
import { JsonLd, breadcrumbSchema, faqSchema, organizationSchema } from '../components/seo/JsonLd';
import { getGuide, guidePath } from '../content/guides';
import { DEFAULT_OG_IMAGE, GITHUB_URL, SITE_NAME, SITE_URL, absoluteUrl } from '../lib/site';

const guide = getGuide('nano-banana-3-harness');

export const metadata: Metadata = guide
  ? {
      title: { absolute: guide.title },
      description: guide.description,
      alternates: { canonical: guidePath(guide) },
      keywords: ['Nano Banana 3 harness', 'Nano Banana 3 API', 'Gemini Interactions API', 'Nano Banana 3 open source', 'Nano Banana 3 upscale', 'Nano Banana 3 layers'],
      openGraph: {
        type: 'article',
        url: absoluteUrl(guidePath(guide)),
        title: guide.title,
        description: guide.description,
        images: [DEFAULT_OG_IMAGE],
        modifiedTime: guide.updated,
      },
    }
  : {};

const source = (path: string) => `${GITHUB_URL}/blob/main/${path}`;

const flow = [
  { title: 'Your request', desc: 'A photo, a preset and a few options.' },
  { title: 'Validate', desc: 'Sizes, ratios, masks and limits are checked before any API spend.' },
  { title: 'Route', desc: 'The registry picks the endpoint, headers and capability flags for the model.' },
  { title: 'Post-process', desc: 'Exact dimensions, pure white, SVG sanitizing and layer alignment.' },
  { title: 'Verify', desc: 'Marketplace outputs are audited and shown with a pass or fail per check.' },
];

const modules = [
  { icon: Boxes, title: 'Model registry', path: 'src/server/adapters/registry.ts', desc: 'Resolutions 1K to 8K, 14 aspect-ratio presets and capability flags per model.' },
  { icon: Code2, title: 'Gemini adapter', path: 'src/server/adapters/gemini.ts', desc: 'Interactions API routing, API revision header, thinking level, grounding, masks, upscale and SVG layering.' },
  { icon: Gauge, title: 'Output verification', path: 'src/server/pipeline/qa.ts', desc: 'Audits dimensions, file size, product fill and pure-white borders per preset.' },
  { icon: Layers, title: 'Image pipeline', path: 'src/server/pipeline/marketplace.ts', desc: 'Deterministic cropping, white-background normalizing and JPEG weight targets.' },
  { icon: ShieldCheck, title: 'SVG sanitizer', path: 'src/server/svg/sanitize.ts', desc: 'Strips scripts and unsafe elements from model-generated SVG before it reaches the browser.' },
  { icon: Lock, title: 'Key handling', path: 'src/app/lib/byokCookie.ts', desc: 'Keys live in an AES-GCM encrypted httpOnly cookie and are never exposed to page scripts.' },
];

const requestShape = `POST https://generativelanguage.googleapis.com/v1beta/interactions
Api-Revision: 2026-05-20

{
  "model": "gemini-nano-banana-3",
  "input": [
    { "type": "text", "text": "Keep the product unchanged. Place it on ..." },
    { "type": "image", "mime_type": "image/jpeg", "data": "<base64>" }
  ],
  "response_format": { "type": "image", "aspect_ratio": "1:1", "image_size": "2K" },
  "generation_config": { "thinking_level": "medium" },
  "tools": [{ "type": "google_search" }],
  "previous_interaction_id": "<id from the last edit>",
  "store": true
}`;

const quickstart = `git clone ${GITHUB_URL}.git
cd pixoshot
npm install
cp .env.example .env.local
npm run dev`;

export default function HarnessPage() {
  if (!guide) notFound();
  const path = guidePath(guide);
  const table = guide.sections.find((section) => section.table)?.table;

  return (
    <main className="theme-native-dark min-h-screen overflow-x-clip bg-zinc-950 text-white">
      <JsonLd
        data={[
          organizationSchema(),
          {
            '@type': 'SoftwareSourceCode',
            name: 'Pixoshot Nano Banana 3 harness',
            description: guide.description,
            codeRepository: GITHUB_URL,
            programmingLanguage: 'TypeScript',
            runtimePlatform: 'Next.js',
            license: 'https://opensource.org/licenses/MIT',
            dateModified: guide.updated,
            url: absoluteUrl(path),
          },
          faqSchema(guide.faqs),
          breadcrumbSchema([
            { name: SITE_NAME, path: '/' },
            { name: 'Nano Banana 3', path: '/nano-banana-3' },
            { name: 'Harness', path },
          ]),
        ]}
      />
      <MarketingHeader tone="dark" />

      {/* Hero */}
      <section className="relative overflow-hidden bg-zinc-950 text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_80%_20%,rgba(16,185,129,0.2),transparent_70%),radial-gradient(40%_40%_at_5%_95%,rgba(99,102,241,0.16),transparent_70%)]"
        />
        <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
              The open-source Nano Banana 3 harness.
            </h1>
            <p data-speakable className="mt-5 text-base leading-relaxed text-zinc-300 sm:text-lg">
              {guide.answer}
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/generate"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-emerald-500 px-7 text-base font-semibold text-zinc-950 hover:bg-emerald-400"
              >
                Open the studio
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-white/20 px-7 text-base font-semibold text-white hover:bg-white/10"
              >
                <GitBranch className="h-4 w-4" />
                View on GitHub
              </a>
            </div>
            <p className="mt-4 text-sm text-zinc-400">MIT licensed. Bring your own Gemini API key.</p>
          </div>
          <div className="lg:col-span-6">
            <pre className="overflow-x-auto rounded-2xl border border-white/10 bg-black/40 p-5 text-xs leading-relaxed text-emerald-200 shadow-2xl shadow-black/50">
              <code>{requestShape}</code>
            </pre>
            <p className="mt-2 text-xs text-zinc-500">A simplified request as built by the Gemini adapter. See the source for the full shape.</p>
          </div>
        </div>
      </section>

      {/* Pipeline */}
      <section className="bg-zinc-950">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">What a harness does for you</h2>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-zinc-400">
            The model returns images. Everything around it is the harness: the checks before you spend money and the
            guarantees after the image comes back.
          </p>
          <ol className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-5">
            {flow.map((step, index) => (
              <li key={step.title} className="flex h-full flex-col rounded-2xl border border-white/10 bg-white/5 p-5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600 text-sm font-bold text-white">
                  {index + 1}
                </span>
                <h3 className="mt-4 text-base font-semibold text-white">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">{step.desc}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Capability table */}
      {table && (
        <section className="border-y border-white/10 bg-white/[0.02]">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">Capabilities</h2>
            <div className="mt-8 overflow-x-auto rounded-2xl border border-white/10 bg-white/[0.04]">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-white/10 bg-white/5 text-zinc-300">
                  <tr>
                    {table.headers.map((header) => (
                      <th key={header} className="p-4 font-semibold">{header}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {table.rows.map((row) => (
                    <tr key={row[0]}>
                      {row.map((cell, index) => (
                        <td key={`${row[0]}-${index}`} className={`p-4 ${index === 0 ? 'font-semibold text-white' : 'text-zinc-300'}`}>
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Source map */}
      <section className="bg-zinc-950 text-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Read the code</h2>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-zinc-400">
            Plain TypeScript on Next.js route handlers. No database, no accounts and no hidden service.
          </p>
          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {modules.map(({ icon: Icon, title, path: file, desc }) => (
              <a
                key={file}
                href={source(file)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-full flex-col rounded-2xl border border-white/10 bg-white/5 p-6 hover:border-white/25"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-5 text-base font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">{desc}</p>
                <span className="mt-4 inline-flex items-center gap-2 font-mono text-xs text-emerald-300">
                  <FileCode2 className="h-3.5 w-3.5" />
                  {file}
                </span>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* Quickstart */}
      <section className="bg-zinc-950">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">Run it yourself</h2>
            <p className="mt-4 text-base leading-relaxed text-zinc-400">
              Node 20 or newer. Add your Gemini API key in Settings, upload a product photo and try the thinking level,
              grounding and upscale controls. Set <span className="font-mono text-sm">BYOK_COOKIE_SECRET</span> before you deploy.
            </p>
          </div>
          <div className="lg:col-span-7">
            <pre className="overflow-x-auto rounded-2xl bg-black/50 border border-white/10 p-5 text-sm leading-relaxed text-emerald-200">
              <code>{quickstart}</code>
            </pre>
          </div>
        </div>
      </section>

      {/* Trust */}
      <section className="border-y border-white/10 bg-white/[0.02]">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">Quality and security</h2>
          <ul className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            {[
              'Your API key is stored in an encrypted httpOnly cookie, never in page storage, and is ignored if sent in a request body.',
              'App screens run under a strict nonce-based Content-Security-Policy and a cross-origin request guard.',
              'Model-generated SVG is sanitized before display.',
              'The adapters, pipeline and sanitizer are covered by automated tests that run against mocked provider responses. Real-key reports and pull requests are welcome.',
            ].map((item) => (
              <li key={item} className="rounded-2xl border border-white/10 bg-white/5 p-5 text-sm leading-relaxed text-zinc-300">{item}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* FAQ */}
      <section className="bg-zinc-950">
        <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">Frequently asked questions</h2>
          <div className="mt-8 space-y-4">
            {guide.faqs.map((item) => (
              <div key={item.q} className="rounded-2xl border border-white/10 bg-white/5 p-6">
                <h3 className="text-base font-semibold text-white">{item.q}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">{item.a}</p>
              </div>
            ))}
          </div>
          <p className="mt-8 text-sm text-zinc-400">
            New to the model? Read{' '}
            <Link href="/nano-banana-3" className="font-semibold text-emerald-300 hover:underline">Nano Banana 3: features, pricing and how to use it</Link>.
            Last updated <time dateTime={guide.updated}>{guide.updated}</time>.
          </p>
        </div>
      </section>

      <MarketingFooter tone="dark" />
    </main>
  );
}

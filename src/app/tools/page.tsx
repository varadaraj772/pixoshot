import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import { CHECKER_SPECS, EXTRA_PLATFORMS } from '../content/checkerSpecs';

export const metadata: Metadata = {
  title: 'Free Product Image Checkers',
  alternates: { canonical: '/tools' },
  description:
    'Free browser-based image checkers for Amazon, Shopify, eBay, Walmart, Etsy, Instagram and Pinterest. Test size, aspect ratio and file weight. Nothing is uploaded.',
};

const ALL = [
  { name: 'Amazon', path: '/tools/amazon-image-checker', logo: '/brands/amazon.svg', blurb: '2000x2000, pure white, product fill' },
  { name: 'Shopify', path: '/tools/shopify-image-checker', logo: '/brands/shopify.svg', blurb: '2048x2048, 1:1, under 1.5 MB' },
  ...EXTRA_PLATFORMS.map((key) => {
    const spec = CHECKER_SPECS[key];
    return { name: spec.name, path: spec.path, logo: spec.logo, blurb: `${spec.recW}x${spec.recH}, ${spec.ratioLabel}, under ${spec.maxBytesLabel}` };
  }),
];

export default function ToolsPage() {
  return (
    <AppShell>
      <section className="mx-auto max-w-5xl py-4 sm:py-8">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">Free image checkers</h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-zinc-600">
          Pick a platform and test your photo against its image guidance. Everything runs in your browser and your image is never uploaded.
        </p>
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ALL.map((tool) => (
            <Link key={tool.path} href={tool.path} className="group rounded-xl border border-zinc-200 bg-white p-5 transition hover:border-zinc-400">
              <div className="flex items-center gap-3">
                <img src={tool.logo} alt="" className="brand-chip h-8 w-8 rounded bg-white object-contain p-1" />
                <h2 className="text-base font-semibold text-zinc-950">{tool.name} image checker</h2>
              </div>
              <p className="mt-3 text-sm text-zinc-600">{tool.blurb}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-emerald-700">
                Open checker <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>
    </AppShell>
  );
}

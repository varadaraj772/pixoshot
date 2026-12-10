import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Key } from 'lucide-react';

const examples = [
  { label: 'Amazon main', src: '/showcase/ex1.jpg' },
  { label: 'Lifestyle', src: '/showcase/ex2.jpg' },
  { label: 'Editorial', src: '/showcase/ex3.jpg' },
  { label: 'Shopify hero', src: '/showcase/ex4.png' },
];

const steps = [
  'Drop a product photo in the left panel',
  'Pick Listing pack or Social and ads',
  'Click create, then export the ZIP',
];

interface StudioWelcomeProps {
  /** True once at least one provider key is saved. */
  hasKey: boolean;
  onUseSample: () => void;
}

/** Shown in the studio canvas before any photo is uploaded or image generated. */
export default function StudioWelcome({ hasKey, onUseSample }: StudioWelcomeProps) {
  return (
    <div className="relative flex h-full min-h-[520px] items-center justify-center overflow-hidden p-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(45%_45%_at_70%_20%,rgba(16,185,129,0.16),transparent_70%),radial-gradient(35%_35%_at_10%_90%,rgba(99,102,241,0.12),transparent_70%)]"
      />
      <div className="relative w-full max-w-3xl">
        <h2 className="text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">
          Start with one product photo.
        </h2>
        <p className="mt-3 max-w-xl text-base leading-relaxed text-zinc-600">
          Pixoshot turns it into a full set of product images, cropped to the exact size each platform wants.
        </p>

        {hasKey ? (
          <p className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-emerald-600">
            <CheckCircle2 className="h-4 w-4" /> API key saved. You are ready to generate.
          </p>
        ) : (
          <div className="mt-5 rounded-xl border border-zinc-200 bg-white p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-zinc-950">
              <Key className="h-4 w-4 text-emerald-600" /> First, add an API key (about 2 minutes)
            </p>
            <p className="mt-1 text-sm leading-relaxed text-zinc-600">
              Pixoshot is free. You pay your AI provider a few cents per image with your own key. Nothing is stored on a server.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link
                href="/guides/get-nano-banana-3-api-key"
                className="inline-flex min-h-10 items-center rounded-lg bg-emerald-400 px-4 text-sm font-semibold text-zinc-950 hover:bg-emerald-300"
              >
                How to get a key
              </Link>
              <Link
                href="/settings"
                className="inline-flex min-h-10 items-center rounded-lg border border-zinc-300 bg-white px-4 text-sm font-semibold text-zinc-800 hover:bg-zinc-50"
              >
                I have a key
              </Link>
            </div>
          </div>
        )}

        <ol className="mt-6 space-y-2">
          {steps.map((step, index) => (
            <li key={step} className="flex items-center gap-3 text-sm text-zinc-700">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-xs font-bold text-zinc-950">
                {index + 1}
              </span>
              {step}
              {index === 0 && <ArrowLeft className="hidden h-4 w-4 text-emerald-500 lg:block" />}
            </li>
          ))}
        </ol>

        <button
          type="button"
          onClick={onUseSample}
          className="mt-5 inline-flex min-h-10 items-center rounded-lg border border-zinc-300 bg-white px-4 text-sm font-semibold text-zinc-800 hover:bg-zinc-50"
        >
          No photo handy? Try a sample photo
        </button>

        <p className="mt-10 text-xs font-semibold uppercase tracking-widest text-zinc-500">What you will get</p>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {examples.map((item) => (
            <figure key={item.label}>
              <div className="relative aspect-square overflow-hidden rounded-2xl border border-zinc-200 shadow-lg shadow-black/30">
                <Image src={item.src} alt={`Example: ${item.label}`} fill sizes="(min-width: 640px) 180px, 45vw" className="object-cover" />
              </div>
              <figcaption className="mt-2 text-sm font-medium text-zinc-700">{item.label}</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </div>
  );
}

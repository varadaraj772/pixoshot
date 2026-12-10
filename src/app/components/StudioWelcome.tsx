import Image from 'next/image';
import { ArrowLeft } from 'lucide-react';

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

/** Shown in the studio canvas before any photo is uploaded or image generated. */
export default function StudioWelcome() {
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

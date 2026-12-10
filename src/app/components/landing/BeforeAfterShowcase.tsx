'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { MoveHorizontal } from 'lucide-react';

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

export default function BeforeAfterShowcase() {
  const [activePreset, setActivePreset] = useState(showcasePresets[0]);
  const [splitPercent, setSplitPercent] = useState(55);

  return (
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
          <Image
            src={activePreset.src}
            alt={activePreset.alt}
            fill
            priority
            sizes="(min-width: 1024px) 560px, 100vw"
            className="object-cover"
          />
          <div
            className="absolute inset-0 overflow-hidden"
            style={{ clipPath: `inset(0 ${100 - splitPercent}% 0 0)` }}
          >
            <Image
              src="/showcase/original.jpeg"
              alt="Original smartphone product photo before AI studio processing"
              fill
              sizes="(min-width: 1024px) 560px, 100vw"
              className="object-cover"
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
  );
}

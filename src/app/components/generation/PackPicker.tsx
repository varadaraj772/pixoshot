import React from 'react';
import type { AdvancedStudioOptions } from '../../../types/generation';

export type PackId = 'listing' | 'social';

interface PackCard {
  label: string;
  sub: string;
  src?: string;
  mock?: 'infographic';
  w?: number;
  h?: number;
}

const PACK_CARDS: Record<PackId, readonly PackCard[]> = {
  listing: [
    { label: 'Amazon Main', sub: '2000x2000, white', src: '/showcase/ex1.jpg' },
    { label: 'Lifestyle', sub: 'Real scene', src: '/showcase/ex2.jpg' },
    { label: 'Infographic', sub: 'Headline and callouts', mock: 'infographic' },
    { label: 'Shopify Hero', sub: '2048x2048', src: '/showcase/ex4.png' },
  ],
  social: [
    { label: 'Instagram Feed', sub: '1080x1350 (4:5)', w: 32, h: 40 },
    { label: 'Story / Reel', sub: '1080x1920 (9:16)', w: 23, h: 41 },
    { label: 'Pinterest Pin', sub: '1000x1500 (2:3)', w: 27, h: 40 },
    { label: 'Web Banner', sub: '2520x1080 (21:9)', w: 72, h: 31 },
  ],
};

export const PACK_INFO: Record<
  PackId,
  { name: string; title: string; items: readonly string[]; note: string; button: string }
> = {
  listing: {
    name: 'Marketplace listing',
    title: 'Each photo becomes 4 listing images',
    items: [
      'Amazon Main: pure white, 2000x2000',
      'Lifestyle: product in a real scene',
      'Infographic: headline and callouts',
      'Shopify Hero: 2048x2048 studio shot',
    ],
    note: 'Amazon Main and Shopify Hero are checked against the marketplace spec after generation.',
    button: 'Create listing pack',
  },
  social: {
    name: 'Social and ads',
    title: 'Each photo becomes 4 social images',
    items: [
      'Instagram Feed: 1080x1350 (4:5)',
      'Story or Reel: 1080x1920 (9:16)',
      'Pinterest Pin: 1000x1500 (2:3)',
      'Web Banner: 2520x1080 (21:9)',
    ],
    note: 'Needs Nano Banana 3, which supports all of these aspect ratios. Sizes are checked after generation.',
    button: 'Create social pack',
  },
};

interface PackPickerProps {
  pack: PackId;
  onPackChange: (pack: PackId) => void;
  advancedOptions: AdvancedStudioOptions;
  onOptionsChange: (partial: Partial<AdvancedStudioOptions>) => void;
}

const PackPicker = ({
  pack,
  onPackChange,
  advancedOptions,
  onOptionsChange,
}: PackPickerProps) => {
  const packInfo = PACK_INFO[pack];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Pack type">
        {(Object.keys(PACK_INFO) as PackId[]).map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={pack === id}
            onClick={() => onPackChange(id)}
            className={`min-h-10 rounded-lg border px-3 text-sm font-medium transition ${
              pack === id
                ? 'border-zinc-900 bg-zinc-900 text-white'
                : 'border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50'
            }`}
          >
            {PACK_INFO[id].name}
          </button>
        ))}
      </div>

      <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4">
        <p className="text-sm font-semibold text-zinc-950">{packInfo.title}</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {PACK_CARDS[pack].map((card) => (
            <div key={card.label} className="overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50">
              <div className="flex h-20 items-center justify-center overflow-hidden bg-zinc-100">
                {card.src ? (
                  <img src={card.src} alt="" className="h-full w-full object-cover" />
                ) : card.mock === 'infographic' ? (
                  <div className="flex h-full w-full flex-col justify-center gap-1 bg-white px-3">
                    <span className="h-1.5 w-2/3 rounded bg-zinc-800" />
                    <span className="h-1 w-1/2 rounded bg-zinc-400" />
                    <span className="h-1 w-3/5 rounded bg-zinc-400" />
                    <span className="h-1 w-2/5 rounded bg-zinc-400" />
                  </div>
                ) : (
                  <div
                    className="rounded border border-emerald-400/60 bg-emerald-400/10"
                    style={{ width: card.w, height: card.h }}
                  />
                )}
              </div>
              <div className="p-2">
                <p className="text-xs font-semibold text-zinc-950">{card.label}</p>
                <p className="text-[11px] text-zinc-500">{card.sub}</p>
              </div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-zinc-500">{packInfo.note}</p>
      </div>

      {pack === 'listing' && (
        <div>
          <label htmlFor="pack-product-name" className="mb-1.5 block text-sm font-semibold text-zinc-950">
            Product name <span className="font-normal text-zinc-500">(optional, used on the infographic)</span>
          </label>
          <input
            id="pack-product-name"
            value={advancedOptions.infographicHeadline || ''}
            onChange={(event) => onOptionsChange({ infographicHeadline: event.target.value })}
            placeholder="e.g. Hydrating Face Serum"
            className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-zinc-400"
          />
        </div>
      )}
    </div>
  );
};

export default PackPicker;

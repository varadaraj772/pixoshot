import React from 'react';
import { Image as ImageIcon, Layers, Megaphone, type LucideIcon } from 'lucide-react';
import type { AdvancedStudioOptions } from '../../../types/generation';
import type { GenerationPreset } from '../../../types/providers';
import { OUTPUT_PRESETS, getOutputPreset } from '../../lib/presets';

interface MainPresetItem {
  id: GenerationPreset;
  name: string;
  logo: string;
  alt: string;
}

interface OtherPresetItem {
  id: GenerationPreset;
  name: string;
  icon: LucideIcon;
}

const MAIN_PRESETS: readonly MainPresetItem[] = [
  { id: 'amazon_main', name: 'Amazon Main', logo: '/brands/amazon.svg', alt: 'Amazon' },
  { id: 'shopify_hero', name: 'Shopify Hero', logo: '/brands/shopify.svg', alt: 'Shopify' },
];

const PRESET_LOGO: Record<string, { src: string; alt: string }> = {
  ebay_main: { src: '/brands/ebay.svg', alt: 'eBay' },
  walmart_main: { src: '/brands/walmart.svg', alt: 'Walmart' },
  etsy_listing: { src: '/brands/etsy.svg', alt: 'Etsy' },
  social_feed: { src: '/brands/instagram.svg', alt: 'Instagram' },
  social_story: { src: '/brands/instagram.svg', alt: 'Instagram' },
  pinterest_pin: { src: '/brands/pinterest.svg', alt: 'Pinterest' },
};

const MARKETPLACE_EXTRA = OUTPUT_PRESETS.filter((preset) => preset.group === 'marketplace');
const SOCIAL_PRESET_ITEMS = OUTPUT_PRESETS.filter((preset) => preset.group === 'social');

const OTHER_PRESETS: readonly OtherPresetItem[] = [
  { id: 'amazon_lifestyle', name: 'Lifestyle', icon: ImageIcon },
  { id: 'infographic', name: 'Infographic', icon: Megaphone },
  { id: 'studio', name: 'Studio', icon: Layers },
];

const presetButtonClass = (active: boolean): string =>
  `flex min-h-10 items-center justify-center gap-2 rounded-lg border px-2 py-2 text-center text-sm font-medium transition ${
    active
      ? 'border-zinc-900 bg-zinc-900 text-white'
      : 'border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50'
  }`;

const brandMark = (logo: { src: string; alt: string }) => (
  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded brand-chip bg-white p-0.5">
    <img src={logo.src} alt={logo.alt} className="h-4 w-4 object-contain" />
  </span>
);

interface PresetPickerProps {
  preset: GenerationPreset;
  onPresetChange: (preset: GenerationPreset) => void;
  advancedOptions: AdvancedStudioOptions;
  onOptionsChange: (partial: Partial<AdvancedStudioOptions>) => void;
}

const PresetPicker = ({
  preset,
  onPresetChange,
  advancedOptions,
  onOptionsChange,
}: PresetPickerProps) => {
  const outputPreset = getOutputPreset(preset);

  return (
    <>
      <div className="space-y-3">
        <div>
          <label className="mb-2 block text-sm font-semibold text-zinc-950">Marketplaces</label>
          <div className="grid grid-cols-2 gap-2">
            {MAIN_PRESETS.map((item) => {
              const active = preset === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onPresetChange(item.id)}
                  className={`flex min-h-10 items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm font-medium transition ${
                    active
                      ? 'border-zinc-900 bg-zinc-900 text-white'
                      : 'border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50'
                  }`}
                >
                  {brandMark({ src: item.logo, alt: item.alt })}
                  <span className="truncate">{item.name}</span>
                </button>
              );
            })}
            {MARKETPLACE_EXTRA.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onPresetChange(item.id as GenerationPreset)}
                className={presetButtonClass(preset === item.id)}
              >
                {PRESET_LOGO[item.id] && brandMark({ ...PRESET_LOGO[item.id]!, alt: '' })}
                <span className="truncate">{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-2 block text-sm font-semibold text-zinc-950">Social and ads</label>
          <div className="grid grid-cols-2 gap-2">
            {SOCIAL_PRESET_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onPresetChange(item.id as GenerationPreset)}
                className={presetButtonClass(preset === item.id)}
              >
                {PRESET_LOGO[item.id] && brandMark({ ...PRESET_LOGO[item.id]!, alt: '' })}
                <span className="truncate">{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-2 block text-xs font-semibold text-zinc-500">Creative</label>
          <div className="grid grid-cols-3 gap-2">
            {OTHER_PRESETS.map((item) => {
              const Icon = item.icon;
              const active = preset === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onPresetChange(item.id)}
                  className={`flex min-h-10 items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-medium transition ${
                    active
                      ? 'border-zinc-900 bg-zinc-900 text-white'
                      : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-white' : 'text-zinc-500'}`} />
                  <span className="truncate">{item.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {outputPreset && (
        <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-sm text-zinc-600">
          {outputPreset.label}: {outputPreset.summary}.
          {outputPreset.group === 'social' || outputPreset.id === 'etsy_listing'
            ? ' Needs a model that supports this aspect ratio, such as Nano Banana 3.'
            : ''}
        </div>
      )}

      {preset === 'amazon_main' && (
        <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-sm text-zinc-600">
          Creates a 2000x2000 pure-white background image with your product centered (~85% fill) for Amazon.
        </div>
      )}

      {preset === 'shopify_hero' && (
        <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-sm text-zinc-600">
          Creates a 2048x2048 square (1:1) studio product image optimized for Shopify collection grids and zoom.
        </div>
      )}

      {preset === 'infographic' && (
        <div className="space-y-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3">
          <p className="text-sm font-semibold text-zinc-950">Infographic text</p>
          <input
            value={advancedOptions.infographicHeadline || ''}
            onChange={(event) => onOptionsChange({ infographicHeadline: event.target.value })}
            placeholder="Headline (e.g. Hydrating Face Serum)"
            className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-zinc-400"
          />
          <input
            value={advancedOptions.infographicSubheadline || ''}
            onChange={(event) => onOptionsChange({ infographicSubheadline: event.target.value })}
            placeholder="Subheadline (optional)"
            className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-zinc-400"
          />
          <input
            value={advancedOptions.infographicBullets || ''}
            onChange={(event) => onOptionsChange({ infographicBullets: event.target.value })}
            placeholder="Key features, comma separated"
            className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-zinc-400"
          />
          <div className="flex items-center gap-3">
            <input
              type="color"
              value={advancedOptions.infographicAccent || '#0f172a'}
              onChange={(event) => onOptionsChange({ infographicAccent: event.target.value })}
              className="h-10 w-10 cursor-pointer rounded-lg border border-zinc-300 bg-white p-1"
            />
            <span className="text-sm text-zinc-600">Accent color</span>
          </div>
        </div>
      )}
    </>
  );
};

export default PresetPicker;

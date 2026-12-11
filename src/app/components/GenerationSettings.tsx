import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  Image as ImageIcon,
  Layers,
  Loader2,
  Megaphone,
  Package,
  Plus,
  Wand2,
  type LucideIcon,
} from 'lucide-react';
import type {
  AdvancedStudioOptions,
  TemplateItem,
} from '../../types/generation';
import type {
  AspectRatio,
  AspectRatioOption,
  GenerationPreset,
  ImageModelId,
  ModelDefinition,
  ResolutionTier,
  ThinkingLevel,
} from '../../types/providers';
import { formatUsd } from '../lib/pricing';
import { OUTPUT_PRESETS, getOutputPreset } from '../lib/presets';

export type PackId = 'listing' | 'social';

export interface PackEstimate {
  cost: number | null;
  images: number;
}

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

const PACK_INFO: Record<PackId, { name: string; title: string; items: readonly string[]; note: string; button: string }> = {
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

const MARKETPLACE_EXTRA = OUTPUT_PRESETS.filter((p) => p.group === 'marketplace');
const SOCIAL_PRESET_ITEMS = OUTPUT_PRESETS.filter((p) => p.group === 'social');

const OTHER_PRESETS: readonly OtherPresetItem[] = [
  { id: 'amazon_lifestyle', name: 'Lifestyle', icon: ImageIcon },
  { id: 'infographic', name: 'Infographic', icon: Megaphone },
  { id: 'studio', name: 'Studio', icon: Layers },
];

const ASPECT_RATIOS: readonly AspectRatioOption[] = [
  { id: '1:1', name: '1:1 Square' },
  { id: '4:5', name: '4:5 Portrait' },
  { id: '9:16', name: '9:16 Vertical' },
  { id: '3:4', name: '3:4 Portrait' },
  { id: '2:3', name: '2:3 Portrait' },
  { id: '16:9', name: '16:9 Landscape' },
  { id: '3:2', name: '3:2 Landscape' },
  { id: '4:3', name: '4:3 Standard' },
  { id: '5:4', name: '5:4 Landscape' },
  { id: '21:9', name: '21:9 Ultrawide' },
  { id: '1:4', name: '1:4 Tall banner' },
  { id: '4:1', name: '4:1 Wide banner' },
  { id: '1:8', name: '1:8 Extra tall' },
  { id: '8:1', name: '8:1 Extra wide' },
];

const THINKING_LEVELS: readonly { id: ThinkingLevel | ''; name: string }[] = [
  { id: '', name: 'Model default' },
  { id: 'minimal', name: 'Minimal (fastest)' },
  { id: 'medium', name: 'Medium' },
  { id: 'high', name: 'High (best for dense scenes)' },
];

interface GenerationSettingsProps {
  advancedOptions: AdvancedStudioOptions;
  onOptionsChange: (partial: Partial<AdvancedStudioOptions>) => void;
  onGenerate: () => void | Promise<void>;
  isGenerating: boolean;
  improvePrompt: (prompt: string) => Promise<string>;
  hasSelectedImages: boolean;
  selectedTemplate: string;
  templates?: TemplateItem[];
  onSelectTemplate?: (templateId: string) => void;
  models?: ModelDefinition[];
  modelsLoading?: boolean;
  modelsError?: string | null;
  /** Estimated list-price cost of the current single-preset run, if known. */
  estimatedCostUsd?: number | null;
  /** Estimated cost of the full listing pack, and how many images it creates. */
  packEstimates?: Partial<Record<PackId, PackEstimate>>;
  onGeneratePack?: (pack: PackId) => void | Promise<void>;
}

const GenerationSettings = ({
  advancedOptions,
  onOptionsChange,
  onGenerate,
  isGenerating,
  improvePrompt,
  hasSelectedImages,
  selectedTemplate,
  templates = [],
  onSelectTemplate,
  models = [],
  modelsLoading = false,
  modelsError = null,
  estimatedCostUsd = null,
  packEstimates = {},
  onGeneratePack,
}: GenerationSettingsProps) => {
  const [isImprovingPrompt, setIsImprovingPrompt] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showModelControls, setShowModelControls] = useState(false);

  const preset = advancedOptions.preset || 'studio';
  const outputPreset = getOutputPreset(preset);
  const isDeterministic =
    preset === 'amazon_main' || preset === 'infographic' || preset === 'shopify_hero' || Boolean(outputPreset);

  const selectableModels = useMemo(
    () => models.filter((m) => m.status !== 'unavailable'),
    [models]
  );

  const activeModel = useMemo(
    () =>
      selectableModels.find(
        (m) => m.id === advancedOptions.model || m.api_model_id === advancedOptions.model
      ) ?? selectableModels[0],
    [advancedOptions.model, selectableModels]
  );

  const model: ImageModelId = activeModel?.id || advancedOptions.model || 'nano-banana-3';

  const availableAspectRatios = useMemo(() => {
    const allowed = activeModel?.supported_aspect_ratios ?? ['1:1'];
    return ASPECT_RATIOS.filter((ratio) => allowed.includes(ratio.id));
  }, [activeModel]);

  const availableResolutions = useMemo(
    () => activeModel?.supported_resolutions ?? ['1K'],
    [activeModel]
  );

  useEffect(() => {
    if (!activeModel) return;
    const updates: Partial<AdvancedStudioOptions> = {};
    if (advancedOptions.model !== activeModel.id && advancedOptions.model !== activeModel.api_model_id) {
      updates.model = activeModel.id;
    }
    if (
      advancedOptions.aspectRatio &&
      availableAspectRatios.length > 0 &&
      !availableAspectRatios.some((ratio) => ratio.id === advancedOptions.aspectRatio)
    ) {
      updates.aspectRatio = availableAspectRatios[0]?.id || '1:1';
    }
    if (
      advancedOptions.resolution &&
      availableResolutions.length > 0 &&
      !availableResolutions.includes(advancedOptions.resolution)
    ) {
      updates.resolution = (availableResolutions[0] as ResolutionTier) || '1K';
    }
    if (Object.keys(updates).length > 0) {
      onOptionsChange(updates);
    }
  }, [
    activeModel,
    advancedOptions.aspectRatio,
    advancedOptions.model,
    advancedOptions.resolution,
    availableAspectRatios,
    availableResolutions,
    onOptionsChange,
  ]);

  const handlePresetChange = (nextPreset: GenerationPreset) => {
    const updates: Partial<AdvancedStudioOptions> = { preset: nextPreset };
    if (nextPreset === 'amazon_main' || nextPreset === 'infographic' || nextPreset === 'shopify_hero') {
      const supportedResolutions = availableResolutions;
      updates.outputCount = 1;
      updates.aspectRatio = '1:1';
      updates.useCustomPrompt = false;
      updates.resolution = supportedResolutions.includes('2K')
        ? '2K'
        : ((supportedResolutions[0] as ResolutionTier) || '1K');
      updates.imageQuality = 'high';
    }
    onOptionsChange(updates);
  };

  const handleImprovePrompt = async () => {
    if (!advancedOptions.customPrompt?.trim()) return;
    try {
      setIsImprovingPrompt(true);
      const improved = await improvePrompt(advancedOptions.customPrompt);
      onOptionsChange({ customPrompt: improved, useCustomPrompt: true });
    } catch (error) {
      console.error('Failed to improve prompt:', error);
    } finally {
      setIsImprovingPrompt(false);
    }
  };

  const supportsModelControls = Boolean(activeModel?.provider === 'gemini' && activeModel?.supports_multi_turn);
  const activeModelLabel = activeModel?.name || model;
  const activeCount = Number.parseInt(String(advancedOptions.outputCount), 10) || 1;
  const [mode, setMode] = React.useState<'pack' | 'single'>(onGeneratePack ? 'pack' : 'single');
  const isPackMode = Boolean(onGeneratePack) && mode === 'pack';
  const [pack, setPack] = React.useState<PackId>('listing');
  const packInfo = PACK_INFO[pack];
  const packEstimate = packEstimates[pack];

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {onGeneratePack && (
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-zinc-100 p-1" role="tablist" aria-label="Generation mode">
            {([
              ['pack', 'Listing pack'],
              ['single', 'Single image'],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={mode === id}
                onClick={() => setMode(id)}
                className={`min-h-9 rounded-md text-sm font-semibold transition ${
                  mode === id ? 'bg-white text-zinc-950 shadow-sm' : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {isPackMode && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Pack type">
              {(Object.keys(PACK_INFO) as PackId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={pack === id}
                  onClick={() => setPack(id)}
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
        )}

        {!isPackMode && (<>
        <div className="space-y-3">
          <div>
            <label className="mb-2 block text-sm font-semibold text-zinc-950">
              Marketplaces
            </label>
            <div className="grid grid-cols-2 gap-2">
              {MAIN_PRESETS.map((item) => {
                const active = preset === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handlePresetChange(item.id)}
                    className={`flex min-h-10 items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm font-medium transition ${
                      active
                        ? 'border-zinc-900 bg-zinc-900 text-white'
                        : 'border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50'
                    }`}
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded brand-chip bg-white p-0.5">
                      <img src={item.logo} alt={item.alt} className="h-4 w-4 object-contain" />
                    </span>
                    <span className="truncate">{item.name}</span>
                  </button>
                );
              })}
              {MARKETPLACE_EXTRA.map((item) => {
                const active = preset === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handlePresetChange(item.id as GenerationPreset)}
                    className={`flex min-h-10 items-center justify-center gap-2 rounded-lg border px-2 py-2 text-center text-sm font-medium transition ${
                      active
                        ? 'border-zinc-900 bg-zinc-900 text-white'
                        : 'border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50'
                    }`}
                  >
                    {PRESET_LOGO[item.id] && (
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded brand-chip bg-white p-0.5">
                        <img src={PRESET_LOGO[item.id]!.src} alt="" className="h-4 w-4 object-contain" />
                      </span>
                    )}
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-zinc-950">
              Social and ads
            </label>
            <div className="grid grid-cols-2 gap-2">
              {SOCIAL_PRESET_ITEMS.map((item) => {
                const active = preset === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handlePresetChange(item.id as GenerationPreset)}
                    className={`flex min-h-10 items-center justify-center gap-2 rounded-lg border px-2 py-2 text-center text-sm font-medium transition ${
                      active
                        ? 'border-zinc-900 bg-zinc-900 text-white'
                        : 'border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50'
                    }`}
                  >
                    {PRESET_LOGO[item.id] && (
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded brand-chip bg-white p-0.5">
                        <img src={PRESET_LOGO[item.id]!.src} alt="" className="h-4 w-4 object-contain" />
                      </span>
                    )}
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold text-zinc-500">
              Creative
            </label>
            <div className="grid grid-cols-3 gap-2">
              {OTHER_PRESETS.map((item) => {
                const Icon = item.icon;
                const active = preset === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handlePresetChange(item.id)}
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

        {!isDeterministic && (
          <div className="space-y-3">
            {templates.length > 0 && onSelectTemplate && (
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-zinc-950">
                  Scene style
                </label>
                <select
                  value={selectedTemplate || ''}
                  onChange={(event) => onSelectTemplate(event.target.value)}
                  className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-zinc-400"
                >
                  {templates.map((template) => (
                    <option key={template.id} value={template.id}>
                      {template.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-zinc-950">
                Custom description (optional)
              </label>
              <textarea
                value={advancedOptions.customPrompt || ''}
                onChange={(event) =>
                  onOptionsChange({
                    customPrompt: event.target.value,
                    useCustomPrompt: Boolean(event.target.value.trim()),
                  })
                }
                placeholder="Describe the background or lighting you want, or leave blank to use the scene style above."
                className="w-full rounded-lg border border-zinc-200 bg-white p-3 text-sm text-zinc-900 outline-none focus:border-zinc-400"
                rows={3}
              />
              {Boolean(advancedOptions.customPrompt?.trim()) && (
                <button
                  type="button"
                  onClick={handleImprovePrompt}
                  disabled={isImprovingPrompt}
                  className="mt-2 flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-orange-300 bg-orange-50 px-3 text-sm font-semibold text-orange-700 transition hover:bg-orange-100 disabled:opacity-50"
                >
                  {isImprovingPrompt ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Polishing prompt...
                    </>
                  ) : (
                    <>
                      <Wand2 className="h-4 w-4" />
                      Polish prompt
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        )}

        {supportsModelControls && (
          <div className="rounded-lg border border-zinc-200 bg-white">
            <button
              type="button"
              onClick={() => setShowModelControls((prev) => !prev)}
              className="flex min-h-10 w-full items-center justify-between px-3 py-2 text-left text-sm font-medium text-zinc-800 hover:bg-zinc-50"
            >
              <span>
                Model controls
                <span className="ml-2 font-mono text-xs text-zinc-500">
                  {advancedOptions.thinkingLevel || 'default'} thinking{advancedOptions.grounding ? ', search' : ''}
                </span>
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-zinc-500 transition-transform ${
                  showModelControls ? 'rotate-180' : ''
                }`}
              />
            </button>
            {showModelControls && (
              <div className="space-y-3 border-t border-zinc-200 p-3">
                <div>
                  <label htmlFor="thinking-level" className="mb-1 block text-xs font-semibold text-zinc-600">
                    Thinking level
                  </label>
                  <select
                    id="thinking-level"
                    value={advancedOptions.thinkingLevel || ''}
                    onChange={(event) =>
                      onOptionsChange({ thinkingLevel: event.target.value as ThinkingLevel | '' })
                    }
                    className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900"
                  >
                    {THINKING_LEVELS.map((level) => (
                      <option key={level.id} value={level.id}>{level.name}</option>
                    ))}
                  </select>
                  <p className="mt-1 text-xs text-zinc-500">
                    Higher thinking plans layout and text better but takes longer.
                  </p>
                </div>
                <label className="flex min-h-10 cursor-pointer items-start gap-3 rounded-lg border border-zinc-200 p-3">
                  <input
                    type="checkbox"
                    checked={Boolean(advancedOptions.grounding)}
                    onChange={(event) => onOptionsChange({ grounding: event.target.checked })}
                    className="mt-0.5 h-4 w-4 rounded border-zinc-300"
                  />
                  <span>
                    <span className="block text-sm font-medium text-zinc-900">Google Search grounding</span>
                    <span className="block text-xs text-zinc-500">
                      Lets the model look up real-world references for the product or scene.
                    </span>
                  </span>
                </label>
              </div>
            )}
          </div>
        )}

        {activeModel?.options && activeModel.options.length > 0 && (
          <div className="rounded-lg border border-zinc-200 bg-white p-3">
            <p className="text-sm font-medium text-zinc-800">
              {activeModel.name} options
              {activeModel.status === 'experimental' && (
                <span className="ml-2 font-mono text-xs text-amber-600">experimental</span>
              )}
            </p>
            <div className="mt-3 space-y-3">
              {activeModel.options.map((option) => {
                const current = advancedOptions.modelOptions?.[option.id] ?? option.default;
                const set = (value: string | number | boolean) =>
                  onOptionsChange({ modelOptions: { ...(advancedOptions.modelOptions || {}), [option.id]: value } });
                const id = `model-option-${option.id}`;
                if (option.type === 'toggle') {
                  return (
                    <label key={option.id} htmlFor={id} className="flex min-h-10 cursor-pointer items-start gap-3 rounded-lg border border-zinc-200 p-3">
                      <input id={id} type="checkbox" checked={Boolean(current)} onChange={(event) => set(event.target.checked)} className="mt-0.5 h-4 w-4 rounded border-zinc-300" />
                      <span>
                        <span className="block text-sm font-medium text-zinc-900">{option.label}</span>
                        {option.help && <span className="block text-xs text-zinc-500">{option.help}</span>}
                      </span>
                    </label>
                  );
                }
                return (
                  <div key={option.id}>
                    <label htmlFor={id} className="mb-1 block text-xs font-semibold text-zinc-600">{option.label}</label>
                    {option.type === 'select' ? (
                      <select id={id} value={String(current ?? '')} onChange={(event) => set(event.target.value)} className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900">
                        {option.default === undefined && <option value="">Model default</option>}
                        {option.choices?.map((choice) => (
                          <option key={choice.value} value={choice.value}>{choice.label}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        id={id}
                        type={option.type === 'number' ? 'number' : 'text'}
                        value={current === undefined ? '' : String(current)}
                        min={option.min}
                        max={option.max}
                        step={option.step}
                        onChange={(event) => set(option.type === 'number' ? Number(event.target.value) : event.target.value)}
                        className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900"
                      />
                    )}
                    {option.help && <p className="mt-1 text-xs text-zinc-500">{option.help}</p>}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {!isDeterministic && (
          <div className="rounded-lg border border-zinc-200 bg-white">
            <button
              type="button"
              onClick={() => setShowAdvanced((prev) => !prev)}
              className="flex min-h-10 w-full items-center justify-between px-3 py-2 text-left text-sm font-medium text-zinc-800 hover:bg-zinc-50"
            >
              <span>
                Output options
                <span className="ml-2 font-mono text-xs text-zinc-500">
                  {activeModelLabel}, {advancedOptions.aspectRatio || '1:1'}, {advancedOptions.resolution || '1K'}, {activeCount}x
                </span>
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-zinc-500 transition-transform ${
                  showAdvanced ? 'rotate-180' : ''
                }`}
              />
            </button>

            {showAdvanced && (
              <div className="space-y-3 border-t border-zinc-200 p-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-zinc-600">Model</label>
                  {modelsError ? (
                    <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600">
                      {modelsError}
                    </p>
                  ) : (
                    <select
                      value={model}
                      disabled={modelsLoading || selectableModels.length === 0}
                      onChange={(event) => onOptionsChange({ model: event.target.value as ImageModelId, modelOptions: {} })}
                      className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 disabled:bg-zinc-50 disabled:text-zinc-500"
                    >
                      {selectableModels.length === 0 ? (
                        <option value={model}>
                          {modelsLoading ? 'Loading models...' : model}
                        </option>
                      ) : (
                        selectableModels.map((option) => (
                          <option key={option.id} value={option.id}>
                            {option.name} ({option.description})
                            {option.status === 'deprecated' ? ' — Legacy' : ''}
                          </option>
                        ))
                      )}
                    </select>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-zinc-600">Aspect ratio</label>
                    <select
                      value={advancedOptions.aspectRatio || '1:1'}
                      onChange={(event) => onOptionsChange({ aspectRatio: event.target.value as AspectRatio })}
                      className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900"
                    >
                      {availableAspectRatios.map((ratio) => (
                        <option key={ratio.id} value={ratio.id}>
                          {ratio.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-zinc-600">Resolution</label>
                    <select
                      value={advancedOptions.resolution || '1K'}
                      onChange={(event) => onOptionsChange({ resolution: event.target.value as ResolutionTier })}
                      className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900"
                    >
                      {availableResolutions.map((resolution) => (
                        <option key={resolution} value={resolution}>{resolution}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-zinc-600">Images per upload</label>
                  <select
                    value={String(activeCount)}
                    onChange={(event) => onOptionsChange({ outputCount: Number.parseInt(event.target.value, 10) })}
                    className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900"
                  >
                    {[1, 2, 3].map((count) => (
                      <option key={count} value={count}>{count} image{count > 1 ? 's' : ''}</option>
                    ))}
                  </select>
                </div>

                {selectedTemplate === 'ecommerce' && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-zinc-600">Background</label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { value: 'white', label: 'White' },
                        { value: 'black', label: 'Black' },
                        { value: 'custom', label: 'Custom' },
                      ].map((option) => {
                        const active = option.value === 'custom'
                          ? advancedOptions.backgroundColor !== 'white' && advancedOptions.backgroundColor !== 'black'
                          : (advancedOptions.backgroundColor || 'white') === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => {
                              if (option.value === 'custom') {
                                onOptionsChange({ backgroundColor: '#f3f4f6' });
                              } else {
                                onOptionsChange({ backgroundColor: option.value });
                              }
                            }}
                            className={`min-h-10 rounded-lg border text-sm font-medium transition ${
                              active
                                ? 'border-zinc-900 bg-zinc-900 text-white'
                                : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                            }`}
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
        </>)}
      </div>

      <div className="border-t border-zinc-200 bg-white p-4">
        {isPackMode && !hasSelectedImages && (
          <p className="mb-3 text-xs text-zinc-500">Upload a product photo to start.</p>
        )}
        <div className="mb-3 flex items-center justify-between text-xs text-zinc-500">
          <span>Model</span>
          <span className="font-mono font-medium text-zinc-700">
            {activeModelLabel}{isPackMode || isDeterministic ? '' : ` • ${advancedOptions.resolution || '1K'} × ${activeCount}`}
          </span>
        </div>
        {!isPackMode && estimatedCostUsd !== null && hasSelectedImages && (
          <p className="mb-3 text-xs text-zinc-500" title="List price estimate from Google AI Studio; check your provider for exact billing.">
            Estimated cost <span className="font-mono font-medium text-zinc-700">{formatUsd(estimatedCostUsd)}</span> at list price
          </p>
        )}
        {!isPackMode && (
        <button
          type="button"
          onClick={onGenerate}
          disabled={!hasSelectedImages || isGenerating}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-400 text-sm font-semibold text-zinc-950 shadow-lg shadow-emerald-500/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isGenerating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Generating...</span>
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
              <span>
                {preset === 'amazon_main'
                  ? 'Create Amazon Main'
                  : preset === 'shopify_hero'
                    ? 'Create Shopify Hero'
                    : preset === 'infographic'
                      ? 'Create Infographic'
                      : outputPreset
                        ? `Create ${outputPreset.label}`
                        : 'Create image set'}
              </span>
            </>
          )}
        </button>
        )}
        {isPackMode && (
          <button
            type="button"
            onClick={() => void onGeneratePack?.(pack)}
            disabled={!hasSelectedImages || isGenerating}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-400 text-sm font-semibold text-zinc-950 shadow-lg shadow-emerald-500/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Package className="h-4 w-4" />
            <span>
              {packInfo.button}
              {packEstimate && packEstimate.images > 0 ? ` (${packEstimate.images} images` : ''}
              {packEstimate && packEstimate.images > 0 && packEstimate.cost !== null ? `, ~${formatUsd(packEstimate.cost)})` : packEstimate && packEstimate.images > 0 ? ')' : ''}
            </span>
          </button>
        )}
      </div>
    </div>
  );
};

export default GenerationSettings;

import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  Image as ImageIcon,
  Layers,
  Loader2,
  Megaphone,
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
  ModelOption,
  ResolutionTier,
} from '../../types/providers';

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

const OTHER_PRESETS: readonly OtherPresetItem[] = [
  { id: 'amazon_lifestyle', name: 'Lifestyle', icon: ImageIcon },
  { id: 'infographic', name: 'Infographic', icon: Megaphone },
  { id: 'studio', name: 'Studio', icon: Layers },
];

const MODEL_OPTIONS: readonly ModelOption[] = [
  { id: 'gemini-3.1-flash-image-preview', name: 'Nano Banana 2', desc: 'Fast, up to 4K' },
  { id: 'gemini-3-pro-image-preview', name: 'Nano Banana Pro', desc: 'High detail, up to 4K' },
  { id: 'flux-2-pro', name: 'FLUX.2 Pro', desc: 'Photorealism, 1K/2K' },
  { id: 'gpt-image-1', name: 'GPT Image 1', desc: 'OpenAI, 1K' },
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
];

const MODEL_ASPECT_RATIO_SUPPORT: Record<ImageModelId, readonly AspectRatio[]> = {
  'gemini-3.1-flash-image-preview': ['1:1', '4:5', '9:16', '3:4', '2:3', '16:9', '3:2', '4:3'],
  'gemini-3-pro-image-preview': ['1:1', '4:5', '9:16', '3:4', '2:3', '16:9', '3:2', '4:3'],
  'flux-2-pro': ['1:1', '4:5', '9:16', '3:4', '2:3', '16:9', '3:2', '4:3'],
  'gpt-image-1': ['1:1', '3:2', '2:3'],
};

const MODEL_RESOLUTION_SUPPORT: Record<ImageModelId, readonly ResolutionTier[]> = {
  'gemini-3.1-flash-image-preview': ['512', '1K', '2K', '4K'],
  'gemini-3-pro-image-preview': ['1K', '2K', '4K'],
  'flux-2-pro': ['1K', '2K'],
  'gpt-image-1': ['1K'],
};

interface GenerationSettingsProps {
  advancedOptions: AdvancedStudioOptions;
  onOptionsChange: (partial: Partial<AdvancedStudioOptions>) => void;
  onGenerate: () => void | Promise<void>;
  isGenerating: boolean;
  improvePrompt: (prompt: string, apiKey?: string) => Promise<string>;
  customApiKey?: string;
  hasSelectedImages: boolean;
  selectedTemplate: string;
  templates?: TemplateItem[];
  onSelectTemplate?: (templateId: string) => void;
}

const GenerationSettings = ({
  advancedOptions,
  onOptionsChange,
  onGenerate,
  isGenerating,
  improvePrompt,
  customApiKey,
  hasSelectedImages,
  selectedTemplate,
  templates = [],
  onSelectTemplate,
}: GenerationSettingsProps) => {
  const [isImprovingPrompt, setIsImprovingPrompt] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const preset = advancedOptions.preset || 'studio';
  const isDeterministic =
    preset === 'amazon_main' || preset === 'infographic' || preset === 'shopify_hero';
  const model: ImageModelId = advancedOptions.model || 'gemini-3.1-flash-image-preview';

  const availableAspectRatios = useMemo(() => {
    const allowed = MODEL_ASPECT_RATIO_SUPPORT[model] || ['1:1'];
    return ASPECT_RATIOS.filter((ratio) => allowed.includes(ratio.id));
  }, [model]);

  const availableResolutions = useMemo(
    () => MODEL_RESOLUTION_SUPPORT[model] || (['1K'] as const),
    [model]
  );

  useEffect(() => {
    const updates: Partial<AdvancedStudioOptions> = {};
    if (
      advancedOptions.aspectRatio &&
      !availableAspectRatios.some((ratio) => ratio.id === advancedOptions.aspectRatio)
    ) {
      updates.aspectRatio = availableAspectRatios[0]?.id || '1:1';
    }
    if (
      advancedOptions.resolution &&
      !availableResolutions.includes(advancedOptions.resolution)
    ) {
      updates.resolution = availableResolutions[0] || '1K';
    }
    if (Object.keys(updates).length > 0) {
      onOptionsChange(updates);
    }
  }, [
    advancedOptions.aspectRatio,
    advancedOptions.resolution,
    availableAspectRatios,
    availableResolutions,
    onOptionsChange,
  ]);

  const handlePresetChange = (nextPreset: GenerationPreset) => {
    const updates: Partial<AdvancedStudioOptions> = { preset: nextPreset };
    if (nextPreset === 'amazon_main' || nextPreset === 'infographic' || nextPreset === 'shopify_hero') {
      const supportedResolutions = MODEL_RESOLUTION_SUPPORT[model] || (['1K'] as const);
      updates.outputCount = 1;
      updates.aspectRatio = '1:1';
      updates.useCustomPrompt = false;
      updates.resolution = supportedResolutions.includes('2K') ? '2K' : supportedResolutions[0] || '1K';
      updates.imageQuality = 'high';
    }
    onOptionsChange(updates);
  };

  const handleImprovePrompt = async () => {
    if (!advancedOptions.customPrompt?.trim()) return;
    try {
      setIsImprovingPrompt(true);
      const improved = await improvePrompt(advancedOptions.customPrompt, customApiKey);
      onOptionsChange({ customPrompt: improved, useCustomPrompt: true });
    } catch (error) {
      console.error('Failed to improve prompt:', error);
    } finally {
      setIsImprovingPrompt(false);
    }
  };

  const activeModelLabel = MODEL_OPTIONS.find((m) => m.id === model)?.name || model;
  const activeCount = Number.parseInt(String(advancedOptions.outputCount), 10) || 1;

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        <div className="space-y-3">
          <div>
            <label className="mb-2 block text-sm font-semibold text-zinc-950">
              Main presets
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
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-white p-0.5">
                      <img src={item.logo} alt={item.alt} className="h-4 w-4 object-contain" />
                    </span>
                    <span className="truncate">{item.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold text-zinc-500">
              Other formats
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
                  <select
                    value={model}
                    onChange={(event) => onOptionsChange({ model: event.target.value as ImageModelId })}
                    className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900"
                  >
                    {MODEL_OPTIONS.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.name} ({option.desc})
                      </option>
                    ))}
                  </select>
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
      </div>

      <div className="border-t border-zinc-200 bg-white p-4">
        <div className="mb-3 flex items-center justify-between text-xs text-zinc-500">
          <span>BYOK Mode</span>
          <span className="font-mono font-medium text-zinc-700">
            {activeModelLabel} • {isDeterministic ? 'Marketplace' : `${advancedOptions.resolution || '1K'} × ${activeCount}`}
          </span>
        </div>
        <button
          type="button"
          onClick={onGenerate}
          disabled={!hasSelectedImages || isGenerating}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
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
                      : 'Create image set'}
              </span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default GenerationSettings;

import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles, Loader2, Wand2, Settings2, Image as ImageIcon, BadgeCheck, Megaphone } from 'lucide-react';

const PRESETS = [
  {
    id: 'amazon_main',
    name: 'Amazon Main',
    description: 'Pure white, 2000×2000, ~85% fill. First one free.',
    icon: BadgeCheck,
  },
  {
    id: 'amazon_lifestyle',
    name: 'Lifestyle',
    description: 'In-context scene for secondary listing images.',
    icon: ImageIcon,
  },
  {
    id: 'infographic',
    name: 'Infographic',
    description: 'Product + headline + benefit bullets. 2000×2000.',
    icon: Megaphone,
  },
  {
    id: 'studio',
    name: 'Studio Scene',
    description: 'Templates, custom prompts, creative lighting.',
    icon: Sparkles,
  },
];

const MODEL_OPTIONS = [
  { id: 'gemini-2.5-flash-image', name: 'Nano Banana', desc: 'Fastest • 1K only' },
  { id: 'gemini-3.1-flash-image-preview', name: 'Nano Banana 2', desc: 'Balanced • up to 4K' },
  { id: 'gemini-3-pro-image-preview', name: 'Nano Banana Pro', desc: 'Best text • up to 4K' },
];

const ASPECT_RATIOS = [
  { id: '1:1', name: '1:1 Square' },
  { id: '4:5', name: '4:5 Portrait' },
  { id: '9:16', name: '9:16 Vertical' },
  { id: '3:4', name: '3:4 Portrait' },
  { id: '2:3', name: '2:3 Portrait' },
  { id: '16:9', name: '16:9 Landscape' },
  { id: '3:2', name: '3:2 Landscape' },
  { id: '4:3', name: '4:3 Standard' },
];

const MODEL_ASPECT_RATIO_SUPPORT = {
  'gemini-2.5-flash-image': ['1:1'],
  'gemini-3.1-flash-image-preview': ['1:1', '4:5', '9:16', '3:4', '2:3', '16:9', '3:2', '4:3'],
  'gemini-3-pro-image-preview': ['1:1', '4:5', '9:16', '3:4', '2:3', '16:9', '3:2', '4:3'],
};

const MODEL_RESOLUTION_SUPPORT = {
  'gemini-2.5-flash-image': ['1K'],
  'gemini-3.1-flash-image-preview': ['512', '1K', '2K', '4K'],
  'gemini-3-pro-image-preview': ['1K', '2K', '4K'],
};

const CREDIT_TABLE = {
  'gemini-2.5-flash-image': { '1K': 1 },
  'gemini-3.1-flash-image-preview': { '512': 1, '1K': 2, '2K': 3, '4K': 4 },
  'gemini-3-pro-image-preview': { '1K': 4, '2K': 6, '4K': 8 },
};

const GenerationSettings = ({
  advancedOptions,
  onOptionsChange,
  onGenerate,
  isGenerating,
  improvePrompt,
  customApiKey,
  hasSelectedImages,
  selectedTemplate,
}) => {
  const [isImprovingPrompt, setIsImprovingPrompt] = useState(false);
  const preset = advancedOptions.preset || 'studio';
  const isDeterministic = preset === 'amazon_main' || preset === 'infographic';
  const model = advancedOptions.model || 'gemini-3.1-flash-image-preview';

  const availableAspectRatios = useMemo(() => {
    const allowed = MODEL_ASPECT_RATIO_SUPPORT[model] || ['1:1'];
    return ASPECT_RATIOS.filter((ratio) => allowed.includes(ratio.id));
  }, [model]);

  const availableResolutions = useMemo(
    () => MODEL_RESOLUTION_SUPPORT[model] || ['1K'],
    [model]
  );

  useEffect(() => {
    const updates = {};
    if (advancedOptions.aspectRatio && !availableAspectRatios.some((ratio) => ratio.id === advancedOptions.aspectRatio)) {
      updates.aspectRatio = availableAspectRatios[0]?.id || '1:1';
    }
    if (advancedOptions.resolution && !availableResolutions.includes(advancedOptions.resolution)) {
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

  const estimatedCredits = useMemo(() => {
    const effectiveResolution = isDeterministic
      ? ((MODEL_RESOLUTION_SUPPORT[model] || []).includes('2K') ? '2K' : '1K')
      : (advancedOptions.resolution || '1K');
    const base = CREDIT_TABLE[model]?.[effectiveResolution] || 1;
    const qualityMultiplier = { low: 0.9, medium: 1, high: 1.1 }[advancedOptions.imageQuality || 'high'] || 1;
    const perImage = Math.max(1, Math.round(base * qualityMultiplier));
    const count = isDeterministic
      ? 1
      : Math.max(1, Math.min(Number.parseInt(advancedOptions.outputCount, 10) || 1, 3));
    return perImage * count;
  }, [isDeterministic, model, advancedOptions.imageQuality, advancedOptions.outputCount, advancedOptions.resolution]);

  const handlePresetChange = (nextPreset) => {
    const updates = { preset: nextPreset };
    if (nextPreset === 'amazon_main' || nextPreset === 'infographic') {
      const supportedResolutions = MODEL_RESOLUTION_SUPPORT[model] || ['1K'];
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
      onOptionsChange({ customPrompt: improved });
    } catch (error) {
      console.error('Failed to improve prompt:', error);
    } finally {
      setIsImprovingPrompt(false);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-slate-200 p-4">
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-800">
          <Settings2 className="h-4 w-4" />
          Create an image set
        </h2>
        <p className="mt-1 text-[11px] text-slate-500">
          Start with a compliant Amazon main image, then add context.
        </p>
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto p-4">
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Preset
          </label>
          <div className="grid grid-cols-1 gap-2">
            {PRESETS.map((item) => {
              const Icon = item.icon;
              const active = preset === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handlePresetChange(item.id)}
                  className={`flex items-start gap-3 rounded-xl border p-3 text-left transition ${
                    active
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${active ? 'text-white' : 'text-slate-500'}`} />
                  <span>
                    <span className="block text-xs font-bold">{item.name}</span>
                    <span className={`mt-0.5 block text-[10px] leading-relaxed ${active ? 'text-white/70' : 'text-slate-500'}`}>
                      {item.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {preset === 'infographic' && (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Infographic copy
            </p>
            <input
              value={advancedOptions.infographicHeadline || ''}
              onChange={(event) => onOptionsChange({ infographicHeadline: event.target.value })}
              placeholder="Headline (e.g. Hydrating Face Serum)"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-slate-400"
            />
            <input
              value={advancedOptions.infographicSubheadline || ''}
              onChange={(event) => onOptionsChange({ infographicSubheadline: event.target.value })}
              placeholder="Subheadline"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-slate-400"
            />
            <input
              value={advancedOptions.infographicBullets || ''}
              onChange={(event) => onOptionsChange({ infographicBullets: event.target.value })}
              placeholder="Bullets, comma separated"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-slate-400"
            />
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={advancedOptions.infographicAccent || '#0f172a'}
                onChange={(event) => onOptionsChange({ infographicAccent: event.target.value })}
                className="h-8 w-8 cursor-pointer rounded border border-slate-300 bg-transparent"
              />
              <span className="text-[10px] font-medium text-slate-500">Accent colour</span>
            </div>
          </div>
        )}

        {!isDeterministic && (
          <div className="space-y-3">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={advancedOptions.useCustomPrompt}
                onChange={(event) => onOptionsChange({ useCustomPrompt: event.target.checked })}
                className="rounded border-slate-300 text-slate-900 focus:ring-slate-500"
              />
              <span className="text-sm font-bold text-slate-700">Custom scenario</span>
            </label>

            {advancedOptions.useCustomPrompt && (
              <div className="space-y-2">
                <textarea
                  value={advancedOptions.customPrompt}
                  onChange={(event) => onOptionsChange({ customPrompt: event.target.value })}
                  placeholder="Describe the scene (e.g. 'Product on a stone podium with soft morning light…')"
                  className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 focus:ring-2 focus:ring-slate-200"
                  rows={4}
                />
                <button
                  type="button"
                  onClick={handleImprovePrompt}
                  disabled={!advancedOptions.customPrompt?.trim() || isImprovingPrompt}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-200 disabled:opacity-50"
                >
                  {isImprovingPrompt ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Improving…
                    </>
                  ) : (
                    <>
                      <Wand2 className="h-3.5 w-3.5" />
                      Polish prompt
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        )}

        {!isDeterministic && (
          <>
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Aspect ratio
              </label>
              <div className="grid grid-cols-2 gap-2">
                {availableAspectRatios.map((ratio) => (
                  <button
                    key={ratio.id}
                    type="button"
                    onClick={() => onOptionsChange({ aspectRatio: ratio.id })}
                    className={`rounded-lg border p-2 text-xs font-medium transition ${
                      advancedOptions.aspectRatio === ratio.id
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    {ratio.name}
                  </button>
                ))}
              </div>
            </div>

            {selectedTemplate === 'ecommerce' && (
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Background
                </label>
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
                        className={`rounded-lg border p-2 text-xs font-medium transition ${
                          active
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
                {advancedOptions.backgroundColor !== 'white' && advancedOptions.backgroundColor !== 'black' && (
                  <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2">
                    <input
                      type="color"
                      value={advancedOptions.backgroundColor || '#f3f4f6'}
                      onChange={(event) => onOptionsChange({ backgroundColor: event.target.value })}
                      className="h-8 w-8 cursor-pointer rounded border border-slate-300 bg-transparent"
                    />
                    <span className="text-[10px] font-medium uppercase text-slate-500">
                      {advancedOptions.backgroundColor}
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Model
              </label>
              <select
                value={model}
                onChange={(event) => onOptionsChange({ model: event.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-sm text-slate-900"
              >
                {MODEL_OPTIONS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name} — {option.desc}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Resolution
                </label>
                <select
                  value={advancedOptions.resolution || '1K'}
                  onChange={(event) => onOptionsChange({ resolution: event.target.value })}
                  className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs text-slate-900"
                >
                  {availableResolutions.map((resolution) => (
                    <option key={resolution} value={resolution}>{resolution}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Variants
                </label>
                <select
                  value={String(advancedOptions.outputCount || 1)}
                  onChange={(event) => onOptionsChange({ outputCount: Number.parseInt(event.target.value, 10) })}
                  className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs text-slate-900"
                >
                  {[1, 2, 3].map((count) => (
                    <option key={count} value={count}>{count} image{count > 1 ? 's' : ''}</option>
                  ))}
                </select>
              </div>
            </div>
          </>
        )}

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-700">Estimated cost</span>
            <span className="font-black text-slate-900">
              {estimatedCredits === 0 ? 'Free' : `${estimatedCredits} credit${estimatedCredits === 1 ? '' : 's'}`}
            </span>
          </div>
          <p className="mt-1 text-[10px] leading-relaxed text-slate-500">
            {preset === 'amazon_main'
              ? 'Amazon main uses Gemini plus classic white-background cleanup.'
              : 'Cost is per uploaded product. Final cost is confirmed at generation.'}
          </p>
        </div>
      </div>

      <div className="border-t border-slate-200 bg-slate-50/50 p-4">
        <button
          type="button"
          onClick={onGenerate}
          disabled={!hasSelectedImages || isGenerating}
          className="brand-button flex w-full items-center justify-center gap-3 rounded-2xl py-4 font-bold transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isGenerating ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>Generating…</span>
            </>
          ) : (
            <>
              <Sparkles className="h-5 w-5" />
              <span>Generate image set</span>
            </>
          )}
        </button>
        {!hasSelectedImages && (
          <p className="mt-2 text-center text-[10px] font-medium italic text-slate-400">
            Upload a product image to start
          </p>
        )}
      </div>
    </div>
  );
};

export default GenerationSettings;

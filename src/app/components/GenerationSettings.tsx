import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, Package, Plus, Wand2 } from 'lucide-react';
import type { AdvancedStudioOptions, TemplateItem } from '../../types/generation';
import type {
  GenerationPreset,
  ImageModelId,
  ModelDefinition,
  ResolutionTier,
} from '../../types/providers';
import { formatUsd } from '../lib/pricing';
import { getOutputPreset } from '../lib/presets';
import PresetPicker from './generation/PresetPicker';
import PackPicker, { PACK_INFO, type PackId } from './generation/PackPicker';
import ModelOptionsPanel from './generation/ModelOptionsPanel';
import OutputOptionsPanel from './generation/OutputOptionsPanel';

export type { PackId };

export interface PackEstimate {
  cost: number | null;
  images: number;
}

interface GenerationSettingsProps {
  advancedOptions: AdvancedStudioOptions;
  onOptionsChange: (partial: Partial<AdvancedStudioOptions>) => void;
  onGenerate: () => void | Promise<void>;
  isGenerating: boolean;
  improvePrompt: (prompt: string) => Promise<string>;
  /** Prompt polishing needs a Gemini key; hide the dead end when it is not configured. */
  improvePromptAvailable?: boolean;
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
  improvePromptAvailable = false,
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
  const [promptError, setPromptError] = useState<string | null>(null);
  const [mode, setMode] = useState<'pack' | 'single'>(onGeneratePack ? 'pack' : 'single');
  const [pack, setPack] = useState<PackId>('listing');

  const preset = advancedOptions.preset || 'studio';
  const outputPreset = getOutputPreset(preset);
  const isDeterministic =
    preset === 'amazon_main' || preset === 'infographic' || preset === 'shopify_hero' || Boolean(outputPreset);

  const selectableModels = useMemo(
    () => models.filter((model) => model.status !== 'unavailable'),
    [models]
  );

  const activeModel = useMemo(
    () =>
      selectableModels.find(
        (model) => model.id === advancedOptions.model || model.api_model_id === advancedOptions.model
      ) ?? selectableModels[0],
    [advancedOptions.model, selectableModels]
  );

  const model: ImageModelId = activeModel?.id || advancedOptions.model || 'nano-banana-3';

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
    const supportsCurrentRatio =
      !advancedOptions.aspectRatio ||
      activeModel.supported_aspect_ratios.includes(advancedOptions.aspectRatio);
    if (!supportsCurrentRatio) {
      updates.aspectRatio = activeModel.supported_aspect_ratios[0] as AdvancedStudioOptions['aspectRatio'];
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
  }, [activeModel, advancedOptions.aspectRatio, advancedOptions.model, advancedOptions.resolution, availableResolutions, onOptionsChange]);

  const handlePresetChange = (nextPreset: GenerationPreset) => {
    const updates: Partial<AdvancedStudioOptions> = { preset: nextPreset };
    if (nextPreset === 'amazon_main' || nextPreset === 'infographic' || nextPreset === 'shopify_hero') {
      updates.outputCount = 1;
      updates.aspectRatio = '1:1';
      updates.useCustomPrompt = false;
      updates.resolution = availableResolutions.includes('2K')
        ? '2K'
        : ((availableResolutions[0] as ResolutionTier) || '1K');
      updates.imageQuality = 'high';
    }
    onOptionsChange(updates);
  };

  const handleImprovePrompt = async () => {
    if (!advancedOptions.customPrompt?.trim()) return;
    try {
      setPromptError(null);
      setIsImprovingPrompt(true);
      const improved = await improvePrompt(advancedOptions.customPrompt);
      onOptionsChange({ customPrompt: improved, useCustomPrompt: true });
    } catch (error) {
      setPromptError(error instanceof Error ? error.message : 'Prompt polishing failed.');
    } finally {
      setIsImprovingPrompt(false);
    }
  };

  const activeModelLabel = activeModel?.name || model;
  const activeCount = Number.parseInt(String(advancedOptions.outputCount), 10) || 1;
  const isPackMode = Boolean(onGeneratePack) && mode === 'pack';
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

        {isPackMode ? (
          <PackPicker
            pack={pack}
            onPackChange={setPack}
            advancedOptions={advancedOptions}
            onOptionsChange={onOptionsChange}
          />
        ) : (
          <>
            <PresetPicker
              preset={preset}
              onPresetChange={handlePresetChange}
              advancedOptions={advancedOptions}
              onOptionsChange={onOptionsChange}
            />

            {!isDeterministic && (
              <div className="space-y-3">
                {templates.length > 0 && onSelectTemplate && (
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-zinc-950">Scene style</label>
                    <select
                      value={selectedTemplate || ''}
                      onChange={(event) => onSelectTemplate(event.target.value)}
                      className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-zinc-400"
                    >
                      {templates.map((template) => (
                        <option key={template.id} value={template.id}>{template.name}</option>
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
                    <>
                      <button
                        type="button"
                        onClick={handleImprovePrompt}
                        disabled={isImprovingPrompt || !improvePromptAvailable}
                        title={
                          improvePromptAvailable
                            ? 'Rewrite this prompt with Gemini'
                            : 'Add a Gemini key in Settings to polish prompts. Image generation still works with your other keys.'
                        }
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
                      {!improvePromptAvailable && (
                        <p className="mt-1 text-xs text-zinc-500">
                          Prompt polishing uses Gemini. Add a Gemini key in Settings to enable it.
                        </p>
                      )}
                      {promptError && <p className="mt-1 text-xs text-red-600">{promptError}</p>}
                    </>
                  )}
                </div>
              </div>
            )}

            {activeModel && (
              <ModelOptionsPanel
                activeModel={activeModel}
                advancedOptions={advancedOptions}
                onOptionsChange={onOptionsChange}
              />
            )}

            {!isDeterministic && activeModel && (
              <OutputOptionsPanel
                activeModel={activeModel}
                model={model}
                selectableModels={selectableModels}
                modelsLoading={modelsLoading}
                modelsError={modelsError}
                availableResolutions={availableResolutions}
                activeCount={activeCount}
                selectedTemplate={selectedTemplate}
                advancedOptions={advancedOptions}
                onOptionsChange={onOptionsChange}
              />
            )}
          </>
        )}
      </div>

      <div className="border-t border-zinc-200 bg-white p-4">
        {isPackMode && !hasSelectedImages && (
          <p className="mb-3 text-xs text-zinc-500">Upload a product photo to start.</p>
        )}
        <div className="mb-3 flex items-center justify-between text-xs text-zinc-500">
          <span>Model</span>
          <span className="font-mono font-medium text-zinc-700">
            {activeModelLabel}
            {isPackMode || isDeterministic ? '' : ` • ${advancedOptions.resolution || '1K'} × ${activeCount}`}
          </span>
        </div>
        {!isPackMode && estimatedCostUsd !== null && hasSelectedImages && (
          <p
            className="mb-3 text-xs text-zinc-500"
            title="List price estimate from Google AI Studio; check your provider for exact billing."
          >
            Estimated cost <span className="font-mono font-medium text-zinc-700">{formatUsd(estimatedCostUsd)}</span> at list price
          </p>
        )}
        {!isPackMode ? (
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
        ) : (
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
              {packEstimate && packEstimate.images > 0 && packEstimate.cost !== null
                ? `, ~${formatUsd(packEstimate.cost)})`
                : packEstimate && packEstimate.images > 0
                  ? ')'
                  : ''}
            </span>
          </button>
        )}
      </div>
    </div>
  );
};

export default GenerationSettings;

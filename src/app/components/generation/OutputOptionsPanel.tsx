import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { AdvancedStudioOptions } from '../../../types/generation';
import type {
  AspectRatio,
  AspectRatioOption,
  ImageModelId,
  ModelDefinition,
  ResolutionTier,
} from '../../../types/providers';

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

interface OutputOptionsPanelProps {
  activeModel: ModelDefinition;
  model: ImageModelId;
  selectableModels: ModelDefinition[];
  modelsLoading: boolean;
  modelsError: string | null;
  availableResolutions: string[];
  activeCount: number;
  selectedTemplate: string;
  advancedOptions: AdvancedStudioOptions;
  onOptionsChange: (partial: Partial<AdvancedStudioOptions>) => void;
}

/** Model picker, aspect ratio, resolution, output count and background. */
const OutputOptionsPanel = ({
  activeModel,
  model,
  selectableModels,
  modelsLoading,
  modelsError,
  availableResolutions,
  activeCount,
  selectedTemplate,
  advancedOptions,
  onOptionsChange,
}: OutputOptionsPanelProps) => {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const availableAspectRatios = ASPECT_RATIOS.filter((ratio) =>
    (activeModel.supported_aspect_ratios ?? ['1:1']).includes(ratio.id)
  );
  const activeModelLabel = activeModel.name || model;

  return (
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
                onChange={(event) =>
                  onOptionsChange({ model: event.target.value as ImageModelId, modelOptions: {} })
                }
                className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 disabled:bg-zinc-50 disabled:text-zinc-500"
              >
                {selectableModels.length === 0 ? (
                  <option value={model}>{modelsLoading ? 'Loading models...' : model}</option>
                ) : (
                  selectableModels.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.name} ({option.description})
                      {option.status === 'deprecated' ? ' - Legacy' : ''}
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
                  <option key={ratio.id} value={ratio.id}>{ratio.name}</option>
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
  );
};

export default OutputOptionsPanel;

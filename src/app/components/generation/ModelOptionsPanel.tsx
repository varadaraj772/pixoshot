import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import ModelCapabilities from '../models/ModelCapabilities';
import type { AdvancedStudioOptions } from '../../../types/generation';
import type { ModelDefinition, ThinkingLevel } from '../../../types/providers';

const THINKING_LEVELS: readonly { id: ThinkingLevel | ''; name: string }[] = [
  { id: '', name: 'Model default' },
  { id: 'minimal', name: 'Minimal (fastest)' },
  { id: 'medium', name: 'Medium' },
  { id: 'high', name: 'High (best for dense scenes)' },
];

interface ModelOptionsPanelProps {
  activeModel: ModelDefinition;
  advancedOptions: AdvancedStudioOptions;
  onOptionsChange: (partial: Partial<AdvancedStudioOptions>) => void;
}

/** Thinking level, grounding and model-specific option controls. */
const ModelOptionsPanel = ({ activeModel, advancedOptions, onOptionsChange }: ModelOptionsPanelProps) => {
  const [showModelControls, setShowModelControls] = useState(false);
  const supportsModelControls = Boolean(activeModel.provider === 'gemini' && activeModel.supports_multi_turn);

  return (
    <>
      <ModelCapabilities model={activeModel} variant="compact" />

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

      {activeModel.options && activeModel.options.length > 0 && (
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
                onOptionsChange({
                  modelOptions: { ...(advancedOptions.modelOptions || {}), [option.id]: value },
                });
              const id = `model-option-${option.id}`;
              if (option.type === 'toggle') {
                return (
                  <label
                    key={option.id}
                    htmlFor={id}
                    className="flex min-h-10 cursor-pointer items-start gap-3 rounded-lg border border-zinc-200 p-3"
                  >
                    <input
                      id={id}
                      type="checkbox"
                      checked={Boolean(current)}
                      onChange={(event) => set(event.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-zinc-300"
                    />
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
                    <select
                      id={id}
                      value={String(current ?? '')}
                      onChange={(event) => set(event.target.value)}
                      className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900"
                    >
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
                      onChange={(event) =>
                        set(option.type === 'number' ? Number(event.target.value) : event.target.value)
                      }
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
    </>
  );
};

export default ModelOptionsPanel;

'use client';

import React, { useCallback, useMemo, useState } from 'react';
import {
  AlertTriangle,
  History,
  Layers,
  Loader2,
  Paintbrush,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react';
import BeforeAfterSlider from './BeforeAfterSlider';
import MaskCanvasEditor from './MaskCanvasEditor';
import LayerDecompositionPanel from '../layers/LayerDecompositionPanel';
import SvgLayerEditor from '../layers/SvgLayerEditor';
import ReferenceManager from '../references/ReferenceManager';
import { useEditingSession } from '../../hooks/useEditingSession';
import type { ModelDefinition } from '../../../types/providers';
import type { ReferenceImage } from '../../../types/productProfiles';
import type { MaskMode, TurnSettings } from '../../../types/sessions';

interface EditingSessionPanelProps {
  activeModel: ModelDefinition | undefined;
  settings: TurnSettings;
  initialFile?: File | null;
}

const LIFECYCLE_LABELS: Record<string, string> = {
  idle: 'Ready',
  preparing: 'Preparing request...',
  uploading_references: 'Attaching reference images...',
  generating: 'Generating turn...',
  processing_response: 'Saving locally...',
  completed: 'Turn saved locally',
  failed: 'Turn failed',
  recoverable: 'Provider context expired - ready to recover locally',
};

const EditingSessionPanel = ({
  activeModel,
  settings,
  initialFile = null,
}: EditingSessionPanelProps) => {
  const {
    sessions,
    activeSession,
    turns,
    images,
    lifecycle,
    error,
    lastInstruction,
    selectSession,
    startSession,
    submitTurn,
    cancelActiveTurn,
    removeSession,
  } = useEditingSession();

  const [instruction, setInstruction] = useState('');
  const [references, setReferences] = useState<ReferenceImage[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  const [compareTurnId, setCompareTurnId] = useState<string | null>(null);
  const [maskMode, setMaskMode] = useState<MaskMode | null>(null);
  const [maskBlob, setMaskBlob] = useState<Blob | null>(null);
  const [hasMaskSelection, setHasMaskSelection] = useState(false);
  const [transparentBackground, setTransparentBackground] = useState(false);

  const isBusy =
    lifecycle === 'preparing' ||
    lifecycle === 'uploading_references' ||
    lifecycle === 'generating' ||
    lifecycle === 'processing_response';

  const originalImage = useMemo(
    () => images.find((img) => img.id === activeSession?.originalImageId) ?? null,
    [activeSession?.originalImageId, images]
  );

  const activeEditableImage = useMemo(
    () =>
      images.find((img) => img.id === activeSession?.activeImageId) ??
      originalImage,
    [activeSession?.activeImageId, images, originalImage]
  );

  const handleMaskChange = useCallback((blob: Blob | null, selected: boolean) => {
    setMaskBlob(blob);
    setHasMaskSelection(selected);
  }, []);

  const latestGeneratedImage = useMemo(() => {
    if (compareTurnId) {
      const turn = turns.find((t) => t.id === compareTurnId);
      if (turn?.generatedImageId) {
        return images.find((img) => img.id === turn.generatedImageId) ?? null;
      }
    }
    return images.find((img) => img.id === activeSession?.activeImageId && img.role === 'generated') ?? null;
  }, [activeSession?.activeImageId, compareTurnId, images, turns]);

  const handleStartSession = async () => {
    if (!activeModel || !activeModel.supports_multi_turn) return;
    await startSession({
      title: initialFile?.name ? `Edit: ${initialFile.name}` : `Session ${sessions.length + 1}`,
      model: activeModel,
      profileId: selectedProfileId,
      originalFile: initialFile,
    });
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!instruction.trim() || isBusy) return;
    if (maskMode && !hasMaskSelection) return;
    const text = instruction;
    setInstruction('');
    await submitTurn({
      instruction: text,
      settings: {
        ...settings,
        maskMode,
        transparentBackground: activeModel?.supports_transparency
          ? transparentBackground
          : false,
      },
      references,
      maskBlob: maskMode ? maskBlob : null,
      maskMode,
    });
  };

  const handleRecover = async () => {
    const promptToRun = instruction.trim() || lastInstruction;
    if (!promptToRun || isBusy) return;
    await submitTurn({
      instruction: promptToRun,
      settings: {
        ...settings,
        maskMode,
        transparentBackground: activeModel?.supports_transparency
          ? transparentBackground
          : false,
      },
      references,
      maskBlob: maskMode ? maskBlob : null,
      maskMode,
      forceNewInteraction: true,
    });
  };

  if (activeModel && !activeModel.supports_multi_turn) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        <strong>{activeModel.name}</strong> ({activeModel.provider}) only supports single-turn generation.
        Switch to a multi-turn capable model (such as <strong>Nano Banana 3</strong>) to use persistent editing sessions.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-white p-4">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-zinc-700" />
          <h2 className="text-sm font-semibold text-zinc-950">Multi-turn Editing Sessions</h2>
          <span className="font-mono text-xs text-zinc-500">({sessions.length})</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {sessions.length > 0 && (
            <select
              value={activeSession?.id || ''}
              onChange={(e) => void selectSession(e.target.value)}
              className="h-9 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-xs font-medium text-zinc-800"
              aria-label="Select editing session"
            >
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title} ({s.status})
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => void handleStartSession()}
            disabled={!activeModel}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-zinc-900 px-3 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" /> New session
          </button>

          {activeSession && (
            <button
              type="button"
              onClick={() => void removeSession(activeSession.id)}
              className="inline-flex min-h-9 items-center rounded-lg border border-red-200 px-2.5 text-xs text-red-600 hover:bg-red-50"
              title="Delete session"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <ReferenceManager
        references={references}
        onChange={setReferences}
        maxReferences={activeModel?.max_reference_images ?? 14}
        selectedProfileId={selectedProfileId}
        onSelectProfile={setSelectedProfileId}
      />

      {activeSession ? (
        <div className="space-y-4 rounded-xl border border-zinc-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3 text-xs">
            <span className="font-medium text-zinc-700">
              {LIFECYCLE_LABELS[lifecycle] || lifecycle}
            </span>
            <span className="font-mono text-zinc-500">
              {activeSession.currentInteractionId
                ? `Interaction: ${activeSession.currentInteractionId.slice(0, 14)}…`
                : 'Local context (new provider interaction on next turn)'}
            </span>
          </div>

          {originalImage && latestGeneratedImage && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-zinc-700">Before / After Comparison</p>
                {turns.filter((t) => t.generatedImageId).length > 1 && (
                  <select
                    value={compareTurnId || ''}
                    onChange={(e) => setCompareTurnId(e.target.value || null)}
                    className="h-8 rounded border border-zinc-200 bg-zinc-50 px-2 text-xs text-zinc-700"
                  >
                    <option value="">Latest turn</option>
                    {turns
                      .filter((t) => t.generatedImageId)
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          Turn #{t.sequenceNumber}: {t.instruction.slice(0, 30)}
                        </option>
                      ))}
                  </select>
                )}
              </div>
              <BeforeAfterSlider
                beforeBlob={originalImage.blob}
                afterBlob={latestGeneratedImage.blob}
                beforeLabel="Original"
                afterLabel="Edited"
              />
            </div>
          )}

          {turns.length > 0 && (
            <div className="max-h-56 space-y-2 overflow-y-auto rounded-lg border border-zinc-100 bg-zinc-50 p-3">
              {turns.map((turn) => (
                <div
                  key={turn.id}
                  className={`rounded-lg border p-2.5 text-xs ${
                    turn.error ? 'border-red-200 bg-red-50' : 'border-zinc-200 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] text-zinc-500">
                    <span className="font-mono font-semibold">Turn #{turn.sequenceNumber}</span>
                    <span>{new Date(turn.timestamp).toLocaleTimeString()}</span>
                  </div>
                  <p className="mt-1 font-medium text-zinc-900">{turn.instruction}</p>
                  {turn.error && <p className="mt-1 text-red-600">{turn.error}</p>}
                </div>
              ))}
            </div>
          )}

          {error && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>{error}</span>
              </div>
              {lifecycle === 'recoverable' && (
                <button
                  type="button"
                  onClick={() => void handleRecover()}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-700 px-3 py-1.5 font-semibold text-white hover:bg-amber-800"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Continue with new context
                </button>
              )}
            </div>
          )}

          {activeEditableImage && (activeModel?.supports_binary_mask || activeModel?.supports_soft_mask || activeModel?.supports_transparency) && (
            <div className="space-y-3 rounded-lg border border-zinc-200 bg-zinc-50/70 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-700">
                    <Paintbrush className="h-3.5 w-3.5" /> Region Masking:
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setMaskMode(null);
                      setMaskBlob(null);
                      setHasMaskSelection(false);
                    }}
                    className={`h-7 rounded-md px-2.5 text-xs font-medium ${
                      maskMode === null
                        ? 'bg-zinc-900 text-white'
                        : 'border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100'
                    }`}
                  >
                    None
                  </button>
                  {activeModel?.supports_binary_mask && (
                    <button
                      type="button"
                      onClick={() => setMaskMode('binary')}
                      className={`h-7 rounded-md px-2.5 text-xs font-medium ${
                        maskMode === 'binary'
                          ? 'bg-zinc-900 text-white'
                          : 'border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100'
                      }`}
                    >
                      Binary Mask
                    </button>
                  )}
                  {activeModel?.supports_soft_mask && (
                    <button
                      type="button"
                      onClick={() => setMaskMode('visual_annotation')}
                      className={`h-7 rounded-md px-2.5 text-xs font-medium ${
                        maskMode === 'visual_annotation'
                          ? 'bg-zinc-900 text-white'
                          : 'border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100'
                      }`}
                    >
                      Visual Annotation
                    </button>
                  )}
                </div>

                {activeModel?.supports_transparency && (
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-zinc-700">
                    <input
                      type="checkbox"
                      checked={transparentBackground}
                      onChange={(e) => setTransparentBackground(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-zinc-300 accent-zinc-900"
                    />
                    <Layers className="h-3.5 w-3.5 text-zinc-500" />
                    Transparent PNG
                  </label>
                )}
              </div>

              {maskMode && (
                <MaskCanvasEditor
                  imageBlob={activeEditableImage.blob}
                  imageName={activeEditableImage.name}
                  mode={maskMode}
                  maxMaskPixels={activeModel?.max_mask_pixels}
                  onMaskChange={handleMaskChange}
                  disabled={isBusy}
                />
              )}
            </div>
          )}

          <LayerDecompositionPanel
            session={activeSession}
            sourceImage={activeEditableImage}
            settings={settings}
            supportsDecomposition={Boolean(activeModel?.supports_layer_decomposition)}
          />

          <SvgLayerEditor
            session={activeSession}
            sourceImage={activeEditableImage}
            settings={settings}
            supportsSvgLayering={Boolean(activeModel?.supports_svg_layering)}
          />

          <form onSubmit={(e) => void handleSubmit(e)} className="flex gap-2">
            <input
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              placeholder="Describe the edit for this turn (e.g. 'Place on warm marble counter with soft shadows')..."
              disabled={isBusy}
              className="h-10 flex-1 rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-zinc-900 disabled:bg-zinc-50"
            />
            {isBusy ? (
              <button
                type="button"
                onClick={cancelActiveTurn}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-4 text-sm font-semibold text-red-600 hover:bg-red-50"
              >
                <XCircle className="h-4 w-4" /> Cancel
              </button>
            ) : (
              <button
                type="submit"
                disabled={!instruction.trim() || (maskMode !== null && !hasMaskSelection)}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <Send className="h-4 w-4" /> Send turn
              </button>
            )}
          </form>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-6 text-center text-sm text-zinc-600">
          Click <strong>New session</strong> above to start a persistent multi-turn editing session.
        </div>
      )}
    </div>
  );
};

export default EditingSessionPanel;

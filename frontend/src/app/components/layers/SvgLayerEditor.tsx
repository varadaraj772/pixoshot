'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  Eye,
  EyeOff,
  FileCode2,
  Loader2,
  Pencil,
  Redo2,
  Sparkles,
  Type,
  Undo2,
} from 'lucide-react';
import {
  applySvgLayerRename,
  applySvgLayerReorder,
  applySvgLayerTransform,
  applySvgLayerVisibility,
  applySvgTextUpdate,
  generateSvgLayers,
  getSvgProjectForSession,
  parseSvgDocument,
  renderSvgToPngBlob,
  saveEditedSvgText,
} from '../../services/svgService';
import type { EditingSession, SessionImage, TurnSettings } from '../../../types/sessions';
import type {
  SvgEditableTextNode,
  SvgLayerNode,
  SvgProjectRecord,
} from '../../../types/svg';

export interface SvgLayerEditorProps {
  session: EditingSession;
  sourceImage: SessionImage | null;
  settings: TurnSettings;
  supportsSvgLayering: boolean;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

const SvgLayerEditor = ({
  session,
  sourceImage,
  settings,
  supportsSvgLayering,
}: SvgLayerEditorProps) => {
  const [project, setProject] = useState<SvgProjectRecord | null>(null);
  const [svgText, setSvgText] = useState<string>('');
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);
  const [previewTab, setPreviewTab] = useState<'svg' | 'png'>('svg');
  const [svgUrl, setSvgUrl] = useState<string>('');
  const [pngUrl, setPngUrl] = useState<string>('');
  const [prompt, setPrompt] = useState('');
  const [resolution, setResolution] = useState<'1K' | '2K'>(
    settings.resolution === '1K' ? '1K' : '2K'
  );
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [renamingLayerId, setRenamingLayerId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadStoredProject = useCallback(async () => {
    setError(null);
    setSelectedLayerId(null);
    setRenamingLayerId(null);
    setPreviewTab('svg');
    const stored = await getSvgProjectForSession(session.id);
    if (!stored) {
      setProject(null);
      setSvgText('');
      setUndoStack([]);
      setRedoStack([]);
      return;
    }
    const text = await stored.editedSvgBlob.text();
    setProject(stored);
    setSvgText(text);
    setUndoStack([]);
    setRedoStack([]);
  }, [session.id]);

  useEffect(() => {
    void loadStoredProject();
  }, [loadStoredProject]);

  useEffect(() => {
    if (!svgText) {
      setSvgUrl('');
      return;
    }
    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    setSvgUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [svgText]);

  useEffect(() => {
    if (!project?.pngPreviewBlob) {
      setPngUrl('');
      return;
    }
    const url = URL.createObjectURL(project.pngPreviewBlob);
    setPngUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [project?.pngPreviewBlob]);

  const parsed = useMemo(() => {
    if (!svgText) {
      return { layers: [] as SvgLayerNode[], textNodes: [] as SvgEditableTextNode[], parseError: null as string | null };
    }
    try {
      const res = parseSvgDocument(svgText);
      return { ...res, parseError: null as string | null };
    } catch (err) {
      return {
        layers: [] as SvgLayerNode[],
        textNodes: [] as SvgEditableTextNode[],
        parseError: err instanceof Error ? err.message : 'Failed to parse SVG.',
      };
    }
  }, [svgText]);

  const selectedLayer = useMemo(
    () => parsed.layers.find((l) => l.id === selectedLayerId) ?? parsed.layers[0] ?? null,
    [parsed.layers, selectedLayerId]
  );

  if (!supportsSvgLayering && !project) {
    return null;
  }

  const commitSvgEdit = async (nextSvg: string) => {
    if (nextSvg === svgText) return;
    setUndoStack((prev) => [...prev, svgText]);
    setRedoStack([]);
    setSvgText(nextSvg);
    setError(null);
    if (project) {
      try {
        await saveEditedSvgText(project.id, nextSvg);
      } catch (err) {
        // Never discard local edits on save failure; surface error clearly
        setError(err instanceof Error ? err.message : 'Failed to persist SVG edits locally.');
      }
    }
  };

  const handleUndo = async () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    if (prev === undefined) return;
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s, svgText]);
    setSvgText(prev);
    if (project) {
      try {
        await saveEditedSvgText(project.id, prev);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to persist SVG undo.');
      }
    }
  };

  const handleRedo = async () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    if (next === undefined) return;
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s, svgText]);
    setSvgText(next);
    if (project) {
      try {
        await saveEditedSvgText(project.id, next);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to persist SVG redo.');
      }
    }
  };

  const handleGenerate = async () => {
    if (!supportsSvgLayering || loading) return;
    if (!sourceImage && !prompt.trim()) {
      setError('Enter an SVG prompt or load a source image first.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const created = await generateSvgLayers({
        sessionId: session.id,
        modelId: session.modelId,
        providerId: session.providerId,
        resolution,
        aspectRatio: settings.aspectRatio,
        prompt: prompt.trim() || undefined,
        sourceImageId: sourceImage?.id ?? null,
        sourceBlob: sourceImage?.blob ?? null,
        sourceName: sourceImage?.name,
      });
      const text = await created.editedSvgBlob.text();
      setProject(created);
      setSvgText(text);
      setUndoStack([]);
      setRedoStack([]);
      setPreviewTab('svg');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'SVG layering generation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleExportSvg = () => {
    if (!svgText) return;
    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    triggerBlobDownload(blob, `pixoshot-layered-${session.id}.svg`);
  };

  const handleExportPng = async () => {
    if (!svgText) return;
    setExportingPng(true);
    setError(null);
    try {
      const pngBlob = await renderSvgToPngBlob(
        svgText,
        project?.width ?? 1024,
        project?.height ?? 1024
      );
      triggerBlobDownload(pngBlob, `pixoshot-svg-${session.id}.png`);
    } catch (err) {
      if (project?.pngPreviewBlob) {
        triggerBlobDownload(project.pngPreviewBlob, `pixoshot-svg-preview-${session.id}.png`);
      } else {
        setError(err instanceof Error ? err.message : 'Failed to export PNG.');
      }
    } finally {
      setExportingPng(false);
    }
  };

  return (
    <div className="space-y-3 rounded-lg border border-zinc-200 bg-zinc-50/70 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900">
            <FileCode2 className="h-4 w-4" />
            <span>Editable SVG Layering (Single-Turn)</span>
          </div>
          <p className="text-[11px] text-zinc-500">
            Generates a self-contained SVG with live &lt;text&gt; and &lt;g&gt; layers (separate from multi-turn chat and raster decomposition).
          </p>
        </div>

        {svgText && (
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => void handleUndo()}
              disabled={undoStack.length === 0}
              aria-label="Undo SVG edit"
              className="inline-flex h-7 items-center rounded border border-zinc-200 bg-white px-2 text-xs text-zinc-700 hover:bg-zinc-100 disabled:opacity-40"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void handleRedo()}
              disabled={redoStack.length === 0}
              aria-label="Redo SVG edit"
              className="inline-flex h-7 items-center rounded border border-zinc-200 bg-white px-2 text-xs text-zinc-700 hover:bg-zinc-100 disabled:opacity-40"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleExportSvg}
              className="inline-flex h-7 items-center gap-1 rounded border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100"
            >
              <Download className="h-3.5 w-3.5" /> Export SVG
            </button>
            <button
              type="button"
              onClick={() => void handleExportPng()}
              disabled={exportingPng}
              className="inline-flex h-7 items-center gap-1 rounded border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" /> Export PNG
            </button>
          </div>
        )}
      </div>

      {supportsSvgLayering && (
        <div className="flex flex-wrap gap-2">
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={
              sourceImage
                ? 'Optional SVG instructions (or convert active image to SVG)...'
                : 'Describe an SVG graphic to generate (e.g. Minimalist coffee badge)...'
            }
            disabled={loading}
            className="h-8 min-w-[200px] flex-1 rounded-md border border-zinc-300 bg-white px-2.5 text-xs text-zinc-900"
          />
          <select
            value={resolution}
            onChange={(e) => setResolution(e.target.value === '1K' ? '1K' : '2K')}
            aria-label="SVG resolution"
            disabled={loading}
            className="h-8 rounded-md border border-zinc-300 bg-white px-2 text-xs text-zinc-800"
          >
            <option value="2K">2K (Default)</option>
            <option value="1K">1K</option>
          </select>
          <button
            type="button"
            onClick={() => void handleGenerate()}
            disabled={loading}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-zinc-900 px-3 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Generating SVG...
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" /> Generate Editable SVG
              </>
            )}
          </button>
        </div>
      )}

      {(error || parsed.parseError) && (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error || parsed.parseError}
        </div>
      )}

      {project && project.warnings.length > 0 && (
        <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div className="space-y-0.5">
            {project.warnings.map((w, i) => (
              <p key={i}>{w}</p>
            ))}
          </div>
        </div>
      )}

      {svgText && (
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPreviewTab('svg')}
                className={`h-7 rounded px-2.5 text-xs font-medium ${
                  previewTab === 'svg'
                    ? 'bg-zinc-900 text-white'
                    : 'border border-zinc-200 bg-white text-zinc-700'
                }`}
              >
                Live SVG
              </button>
              {pngUrl && (
                <button
                  type="button"
                  onClick={() => setPreviewTab('png')}
                  className={`h-7 rounded px-2.5 text-xs font-medium ${
                    previewTab === 'png'
                      ? 'bg-zinc-900 text-white'
                      : 'border border-zinc-200 bg-white text-zinc-700'
                  }`}
                >
                  PNG Preview
                </button>
              )}
            </div>

            <div className="flex min-h-[220px] items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-white p-2">
              {previewTab === 'png' && pngUrl ? (
                <img
                  src={pngUrl}
                  alt="Flattened PNG preview"
                  className="max-h-80 w-auto object-contain"
                />
              ) : svgUrl ? (
                <img
                  src={svgUrl}
                  alt="Sanitized SVG preview"
                  data-testid="sanitized-svg-preview"
                  className="max-h-80 w-auto object-contain"
                />
              ) : null}
            </div>
          </div>

          <div className="space-y-3">
            <div className="space-y-1.5" aria-label="SVG layers">
              <p className="text-xs font-semibold text-zinc-700">
                SVG Layers ({parsed.layers.length})
              </p>
              {parsed.layers.map((layer, index) => (
                <div
                  key={layer.id}
                  onClick={() => setSelectedLayerId(layer.id)}
                  data-testid={`svg-layer-row-${layer.id}`}
                  className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs ${
                    selectedLayer?.id === layer.id
                      ? 'border-zinc-900 bg-zinc-100'
                      : 'border-zinc-200 bg-white'
                  }`}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void commitSvgEdit(
                        applySvgLayerVisibility(svgText, layer.id, !layer.visible)
                      );
                    }}
                    aria-label={layer.visible ? `Hide ${layer.name}` : `Show ${layer.name}`}
                    className="inline-flex h-6 w-6 items-center justify-center rounded border border-zinc-200 bg-white text-zinc-700"
                  >
                    {layer.visible ? (
                      <Eye className="h-3 w-3" />
                    ) : (
                      <EyeOff className="h-3 w-3 text-zinc-400" />
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    {renamingLayerId === layer.id ? (
                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        <input
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          aria-label={`Rename SVG layer ${layer.name}`}
                          className="h-6 w-full rounded border border-zinc-300 px-1.5 text-xs"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => {
                            void commitSvgEdit(
                              applySvgLayerRename(svgText, layer.id, renameDraft)
                            );
                            setRenamingLayerId(null);
                          }}
                          aria-label="Save SVG layer name"
                          className="inline-flex h-6 w-6 items-center justify-center rounded bg-zinc-900 text-white"
                        >
                          <Check className="h-3 w-3" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 truncate">
                        <span className="truncate font-medium text-zinc-900">{layer.name}</span>
                        <span className="font-mono text-[10px] text-zinc-400">
                          &lt;{layer.tag}&gt;
                        </span>
                        {layer.hasRaster && (
                          <span className="rounded bg-amber-100 px-1 text-[10px] text-amber-800">
                            Raster
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setRenameDraft(layer.name);
                      setRenamingLayerId(layer.id);
                    }}
                    aria-label={`Edit name of ${layer.name}`}
                    className="inline-flex h-6 w-6 items-center justify-center rounded border border-zinc-200 bg-white text-zinc-600"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void commitSvgEdit(applySvgLayerReorder(svgText, index, index - 1));
                    }}
                    disabled={index === 0}
                    aria-label={`Move ${layer.name} down`}
                    className="inline-flex h-6 w-6 items-center justify-center rounded border border-zinc-200 bg-white text-zinc-600 disabled:opacity-40"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void commitSvgEdit(applySvgLayerReorder(svgText, index, index + 1));
                    }}
                    disabled={index === parsed.layers.length - 1}
                    aria-label={`Move ${layer.name} up`}
                    className="inline-flex h-6 w-6 items-center justify-center rounded border border-zinc-200 bg-white text-zinc-600 disabled:opacity-40"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>

            {selectedLayer && (
              <div className="space-y-1.5 rounded-lg border border-zinc-200 bg-white p-2.5 text-xs">
                <p className="font-semibold text-zinc-800">
                  Transform ({selectedLayer.name})
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <label className="text-[11px] text-zinc-600">
                    X
                    <input
                      type="number"
                      value={selectedLayer.translateX}
                      onChange={(e) =>
                        void commitSvgEdit(
                          applySvgLayerTransform(
                            svgText,
                            selectedLayer.id,
                            Number(e.target.value) || 0,
                            selectedLayer.translateY,
                            selectedLayer.scale
                          )
                        )
                      }
                      aria-label="Layer translate X"
                      className="mt-0.5 h-7 w-full rounded border border-zinc-200 px-1.5 text-xs"
                    />
                  </label>
                  <label className="text-[11px] text-zinc-600">
                    Y
                    <input
                      type="number"
                      value={selectedLayer.translateY}
                      onChange={(e) =>
                        void commitSvgEdit(
                          applySvgLayerTransform(
                            svgText,
                            selectedLayer.id,
                            selectedLayer.translateX,
                            Number(e.target.value) || 0,
                            selectedLayer.scale
                          )
                        )
                      }
                      aria-label="Layer translate Y"
                      className="mt-0.5 h-7 w-full rounded border border-zinc-200 px-1.5 text-xs"
                    />
                  </label>
                  <label className="text-[11px] text-zinc-600">
                    Scale
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      value={selectedLayer.scale}
                      onChange={(e) =>
                        void commitSvgEdit(
                          applySvgLayerTransform(
                            svgText,
                            selectedLayer.id,
                            selectedLayer.translateX,
                            selectedLayer.translateY,
                            Math.max(0.1, Number(e.target.value) || 1)
                          )
                        )
                      }
                      aria-label="Layer scale"
                      className="mt-0.5 h-7 w-full rounded border border-zinc-200 px-1.5 text-xs"
                    />
                  </label>
                </div>
              </div>
            )}

            {parsed.textNodes.length > 0 && (
              <div className="space-y-2 rounded-lg border border-zinc-200 bg-white p-2.5 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-zinc-800">
                  <Type className="h-3.5 w-3.5" />
                  <span>Editable Text Elements ({parsed.textNodes.length})</span>
                </div>
                {parsed.textNodes.map((tn) => (
                  <div key={tn.id} className="space-y-1.5 rounded border border-zinc-100 bg-zinc-50 p-2">
                    <input
                      value={tn.text}
                      onChange={(e) =>
                        void commitSvgEdit(
                          applySvgTextUpdate(svgText, tn.id, { text: e.target.value })
                        )
                      }
                      aria-label={`Text content for ${tn.id}`}
                      className="h-7 w-full rounded border border-zinc-200 bg-white px-2 text-xs text-zinc-900"
                    />
                    <div className="grid grid-cols-3 gap-1.5">
                      <input
                        value={tn.fontSize}
                        onChange={(e) =>
                          void commitSvgEdit(
                            applySvgTextUpdate(svgText, tn.id, { fontSize: e.target.value })
                          )
                        }
                        aria-label={`Font size for ${tn.id}`}
                        className="h-7 rounded border border-zinc-200 bg-white px-1.5 text-xs"
                      />
                      <input
                        type="color"
                        value={tn.fill.startsWith('#') ? tn.fill : '#18181b'}
                        onChange={(e) =>
                          void commitSvgEdit(
                            applySvgTextUpdate(svgText, tn.id, { fill: e.target.value })
                          )
                        }
                        aria-label={`Color for ${tn.id}`}
                        className="h-7 w-full rounded border border-zinc-200 bg-white p-0.5"
                      />
                      <select
                        value={tn.textAnchor}
                        onChange={(e) => {
                          const v = e.target.value;
                          const anchor: 'start' | 'middle' | 'end' =
                            v === 'middle' || v === 'end' ? v : 'start';
                          void commitSvgEdit(
                            applySvgTextUpdate(svgText, tn.id, { textAnchor: anchor })
                          );
                        }}
                        aria-label={`Alignment for ${tn.id}`}
                        className="h-7 rounded border border-zinc-200 bg-white px-1 text-xs"
                      >
                        <option value="start">Left</option>
                        <option value="middle">Center</option>
                        <option value="end">Right</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default SvgLayerEditor;

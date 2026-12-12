'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  FileCode2,
  Loader2,
  Redo2,
  PenTool,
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
import SvgLayersPanel from './SvgLayersPanel';
import { stampBlobProvenance } from '../../lib/provenance';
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
  const [prompt, setPrompt] = useState('');
  const [resolution, setResolution] = useState<'1K' | '2K'>(
    settings.resolution === '1K' ? '1K' : '2K'
  );
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadStoredProject = useCallback(async () => {
    const stored = await getSvgProjectForSession(session.id);
    setError(null);
    setSelectedLayerId(null);
    setPreviewTab('svg');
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
    queueMicrotask(() => {
      void loadStoredProject();
    });
  }, [loadStoredProject]);

  const svgUrl = useMemo(() => {
    if (!svgText) return '';
    return URL.createObjectURL(new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' }));
  }, [svgText]);

  useEffect(() => {
    if (!svgUrl) return undefined;
    return () => URL.revokeObjectURL(svgUrl);
  }, [svgUrl]);

  const pngPreviewBlob = project?.pngPreviewBlob;
  const pngUrl = useMemo(
    () => (pngPreviewBlob ? URL.createObjectURL(pngPreviewBlob) : ''),
    [pngPreviewBlob]
  );

  useEffect(() => {
    if (!pngUrl) return undefined;
    return () => URL.revokeObjectURL(pngUrl);
  }, [pngUrl]);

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
      const stamped = await stampBlobProvenance(pngBlob, { creatorTool: 'Pixoshot' });
      triggerBlobDownload(stamped, `pixoshot-svg-${session.id}.png`);
    } catch (err) {
      if (project?.pngPreviewBlob) {
        const stamped = await stampBlobProvenance(project.pngPreviewBlob, { creatorTool: 'Pixoshot' });
        triggerBlobDownload(stamped, `pixoshot-svg-preview-${session.id}.png`);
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
                <PenTool className="h-3.5 w-3.5" /> Generate Editable SVG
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

          <SvgLayersPanel
            layers={parsed.layers}
            textNodes={parsed.textNodes}
            selectedLayerId={selectedLayer?.id ?? null}
            onSelectLayer={setSelectedLayerId}
            onToggleVisibility={(layer) =>
              void commitSvgEdit(applySvgLayerVisibility(svgText, layer.id, !layer.visible))
            }
            onRename={(layer, name) => void commitSvgEdit(applySvgLayerRename(svgText, layer.id, name))}
            onReorder={(from, to) => void commitSvgEdit(applySvgLayerReorder(svgText, from, to))}
            onTransform={(layer, x, y, scale) =>
              void commitSvgEdit(applySvgLayerTransform(svgText, layer.id, x, y, scale))
            }
            onTextUpdate={(id, updates) => void commitSvgEdit(applySvgTextUpdate(svgText, id, updates))}
          />
        </div>
      )}
    </div>
  );
};

export default SvgLayerEditor;

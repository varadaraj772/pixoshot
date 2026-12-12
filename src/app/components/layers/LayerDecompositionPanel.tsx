'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Download, Layers, Loader2, Scissors } from 'lucide-react';
import LayerCanvas from './LayerCanvas';
import LayerPanel from './LayerPanel';
import LayerPropertiesPanel from './LayerPropertiesPanel';
import LayerExportDialog from './LayerExportDialog';
import {
  compositeLayersToPng,
  decomposeSessionImage,
  deleteSessionLayer,
  exportLayerProjectZip,
  getSessionLayers,
  renameSessionLayer,
  reorderSessionLayers,
  updateLayerVisibility,
} from '../../services/layerService';
import { stampBlobProvenance } from '../../lib/provenance';
import type { SessionLayer } from '../../../types/layers';
import type { EditingSession, SessionImage, TurnSettings } from '../../../types/sessions';

export interface LayerDecompositionPanelProps {
  session: EditingSession;
  sourceImage: SessionImage | null;
  settings: TurnSettings;
  supportsDecomposition: boolean;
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

const LayerDecompositionPanel = ({
  session,
  sourceImage,
  settings,
  supportsDecomposition,
}: LayerDecompositionPanelProps) => {
  const [layers, setLayers] = useState<SessionLayer[]>([]);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<'composite' | 'single'>('composite');
  const [instructions, setInstructions] = useState('');
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getSessionLayers(session.id)
      .then((stored) => {
        if (!active) return;
        setLayers(stored);
        setSelectedLayerId((prev) =>
          prev && stored.some((layer) => layer.id === prev) ? prev : (stored[0]?.id ?? null)
        );
      })
      .catch((error) => {
        if (active) setError(error instanceof Error ? error.message : 'Could not load layers.');
      });
    return () => {
      active = false;
    };
  }, [session.id]);

  const selectedLayer = useMemo(
    () => layers.find((l) => l.id === selectedLayerId) ?? null,
    [layers, selectedLayerId]
  );

  const canvasWidth = layers[0]?.canvasWidth ?? sourceImage?.width ?? 512;
  const canvasHeight = layers[0]?.canvasHeight ?? sourceImage?.height ?? 512;
  const alignmentGuaranteed = layers[0]?.alignmentGuaranteed ?? true;
  const alignmentNote = layers[0]?.alignmentNote ?? '';

  if (!supportsDecomposition && layers.length === 0) {
    return null;
  }

  const handleDecompose = async () => {
    if (!sourceImage || !supportsDecomposition || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await decomposeSessionImage({
        session,
        sourceImageId: sourceImage.id,
        sourceBlob: sourceImage.blob,
        sourceName: sourceImage.name,
        instructions,
        aspectRatio: settings.aspectRatio,
        resolution: settings.resolution,
      });
      setLayers(res.layers);
      setSelectedLayerId(res.layers[0]?.id ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Layer decomposition failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleVisibility = async (id: string, visible: boolean) => {
    setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, visible } : l)));
    await updateLayerVisibility(id, visible);
  };

  const handleRename = async (id: string, name: string) => {
    setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, name } : l)));
    await renameSessionLayer(id, name);
  };

  const handleReorder = async (fromIndex: number, toIndex: number) => {
    const ordered = [...layers].sort((a, b) => a.order - b.order);
    if (
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= ordered.length ||
      toIndex >= ordered.length ||
      fromIndex === toIndex
    ) {
      return;
    }
    const [moved] = ordered.splice(fromIndex, 1);
    if (!moved) return;
    ordered.splice(toIndex, 0, moved);
    const updated = ordered.map((l, idx) => ({ ...l, order: idx }));
    setLayers(updated);
    await reorderSessionLayers(updated.map((l) => l.id));
  };

  const handleDelete = async (id: string) => {
    const remaining = layers
      .filter((l) => l.id !== id)
      .sort((a, b) => a.order - b.order)
      .map((l, idx) => ({ ...l, order: idx }));
    setLayers(remaining);
    if (selectedLayerId === id) {
      setSelectedLayerId(remaining[0]?.id ?? null);
    }
    await deleteSessionLayer(id);
    if (remaining.length > 0) {
      await reorderSessionLayers(remaining.map((l) => l.id));
    }
  };

  const handleExportSingleLayer = async (layer: SessionLayer) => {
    const safeName = layer.name.toLowerCase().replace(/[^a-z0-9_-]+/g, '-') || 'layer';
    const stamped = await stampBlobProvenance(layer.blob, { creatorTool: 'Pixoshot' });
    triggerBlobDownload(stamped, `${safeName}.png`);
  };

  const handleExportComposition = async () => {
    if (layers.length === 0) return;
    setExporting(true);
    try {
      const blob = await compositeLayersToPng(layers, canvasWidth, canvasHeight);
      const stamped = await stampBlobProvenance(blob, { creatorTool: 'Pixoshot' });
      triggerBlobDownload(stamped, 'composition.png');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export composition.');
    } finally {
      setExporting(false);
    }
  };

  const handleExportProjectZip = async () => {
    if (layers.length === 0) return;
    setExporting(true);
    try {
      let compBlob: Blob | null = null;
      try {
        compBlob = await compositeLayersToPng(layers, canvasWidth, canvasHeight);
      } catch {
        compBlob = null;
      }
      const zipBlob = await exportLayerProjectZip({
        sessionId: session.id,
        layers,
        sourceBlob: sourceImage?.blob ?? null,
        compositionBlob: compBlob,
        canvasWidth,
        canvasHeight,
      });
      triggerBlobDownload(zipBlob, `pixoshot-layers-${session.id}.zip`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export project ZIP.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-3 rounded-lg border border-zinc-200 bg-zinc-50/70 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-800">
          <Layers className="h-4 w-4" />
          <span>Layer Studio (Native Decomposition)</span>
          {layers.length > 0 && (
            <span className="font-mono text-[11px] text-zinc-500">({layers.length})</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {layers.length > 0 && (
            <>
              <button
                type="button"
                onClick={() =>
                  setPreviewMode((m) => (m === 'composite' ? 'single' : 'composite'))
                }
                className="h-7 rounded-md border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
              >
                {previewMode === 'composite' ? 'Preview Selected' : 'Preview Composite'}
              </button>
              <button
                type="button"
                onClick={() => setExportOpen(true)}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100"
              >
                <Download className="h-3.5 w-3.5" /> Export
              </button>
            </>
          )}
        </div>
      </div>

      {supportsDecomposition && sourceImage && (
        <div className="flex flex-wrap gap-2">
          <input
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder="Optional decomposition hints (e.g. 'Separate bottle, cap, and backdrop')..."
            disabled={loading}
            className="h-8 min-w-[200px] flex-1 rounded-md border border-zinc-300 bg-white px-2.5 text-xs text-zinc-900"
          />
          <button
            type="button"
            onClick={() => void handleDecompose()}
            disabled={loading}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-zinc-900 px-3 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Decomposing...
              </>
            ) : (
              <>
                <Scissors className="h-3.5 w-3.5" /> Decompose Layers
              </>
            )}
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </div>
      )}

      {layers.length > 0 && (
        <div className="grid gap-3 md:grid-cols-2">
          <LayerCanvas
            layers={layers}
            selectedLayerId={selectedLayerId}
            previewMode={previewMode}
            canvasWidth={canvasWidth}
            canvasHeight={canvasHeight}
            alignmentGuaranteed={alignmentGuaranteed}
            alignmentNote={alignmentNote}
          />
          <div className="space-y-2.5">
            <LayerPanel
              layers={layers}
              selectedLayerId={selectedLayerId}
              onSelectLayer={setSelectedLayerId}
              onToggleVisibility={(id, vis) => void handleToggleVisibility(id, vis)}
              onRenameLayer={(id, name) => void handleRename(id, name)}
              onReorderLayers={(from, to) => void handleReorder(from, to)}
              onDeleteLayer={(id) => void handleDelete(id)}
              onExportLayer={handleExportSingleLayer}
            />
            <LayerPropertiesPanel layer={selectedLayer} />
          </div>
        </div>
      )}

      <LayerExportDialog
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        selectedLayer={selectedLayer}
        exporting={exporting}
        onExportSelectedLayer={() => {
          if (selectedLayer) handleExportSingleLayer(selectedLayer);
        }}
        onExportComposition={() => void handleExportComposition()}
        onExportProjectZip={() => void handleExportProjectZip()}
      />
    </div>
  );
};

export default LayerDecompositionPanel;

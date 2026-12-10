'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Eye } from 'lucide-react';
import type { SessionLayer } from '../../../types/layers';

export interface LayerCanvasProps {
  layers: SessionLayer[];
  selectedLayerId: string | null;
  previewMode: 'composite' | 'single';
  canvasWidth: number;
  canvasHeight: number;
  alignmentGuaranteed: boolean;
  alignmentNote: string;
}

interface LayerUrlEntry {
  id: string;
  url: string;
  layer: SessionLayer;
}

const LayerCanvas = ({
  layers,
  selectedLayerId,
  previewMode,
  canvasWidth,
  canvasHeight,
  alignmentGuaranteed,
  alignmentNote,
}: LayerCanvasProps) => {
  const activeLayers = useMemo(() => {
    const ordered = [...layers].sort((a, b) => a.order - b.order);
    if (previewMode === 'single' && selectedLayerId) {
      return ordered.filter((l) => l.id === selectedLayerId);
    }
    // Only create object URLs for visible layers so hidden layers are not decoded
    return ordered.filter((l) => l.visible);
  }, [layers, previewMode, selectedLayerId]);

  const [urlEntries, setUrlEntries] = useState<LayerUrlEntry[]>([]);

  useEffect(() => {
    const created = activeLayers.map((layer) => ({
      id: layer.id,
      url: URL.createObjectURL(layer.blob),
      layer,
    }));
    setUrlEntries(created);
    return () => {
      for (const entry of created) {
        URL.revokeObjectURL(entry.url);
      }
    };
  }, [activeLayers]);

  const aspectRatio = canvasWidth > 0 && canvasHeight > 0 ? `${canvasWidth} / ${canvasHeight}` : '1 / 1';

  return (
    <div className="space-y-2">
      {!alignmentGuaranteed && alignmentNote && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>{alignmentNote}</span>
        </div>
      )}

      <div
        data-testid="layer-composite-canvas"
        className="relative mx-auto max-h-96 w-full overflow-hidden rounded-lg border border-zinc-200"
        style={{
          aspectRatio,
          maxWidth: '420px',
          backgroundImage:
            'linear-gradient(45deg, #f4f4f5 25%, transparent 25%), linear-gradient(-45deg, #f4f4f5 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #f4f4f5 75%), linear-gradient(-45deg, transparent 75%, #f4f4f5 75%)',
          backgroundSize: '16px 16px',
          backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
        }}
      >
        {urlEntries.length === 0 ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-xs text-zinc-500">
            <Eye className="h-5 w-5 text-zinc-400" />
            <span>No visible layers</span>
          </div>
        ) : (
          urlEntries.map(({ id, url, layer }) => {
            const leftPct =
              canvasWidth > 0 && layer.metadata.offsetX
                ? `${(layer.metadata.offsetX / canvasWidth) * 100}%`
                : '0%';
            const topPct =
              canvasHeight > 0 && layer.metadata.offsetY
                ? `${(layer.metadata.offsetY / canvasHeight) * 100}%`
                : '0%';
            const widthPct =
              canvasWidth > 0 ? `${(layer.metadata.width / canvasWidth) * 100}%` : '100%';
            const heightPct =
              canvasHeight > 0 ? `${(layer.metadata.height / canvasHeight) * 100}%` : '100%';

            return (
              <img
                key={id}
                src={url}
                alt={layer.name}
                data-layer-id={id}
                data-layer-order={layer.order}
                className="pointer-events-none absolute select-none"
                style={{
                  left: leftPct,
                  top: topPct,
                  width: widthPct,
                  height: heightPct,
                  objectFit: 'none',
                }}
              />
            );
          })
        )}
      </div>

      <div className="flex items-center justify-between text-[11px] text-zinc-500">
        <span>
          {previewMode === 'single' ? 'Single-layer preview' : 'Composite preview'} ({urlEntries.length} rendered)
        </span>
        <span>
          {canvasWidth} × {canvasHeight} px
        </span>
      </div>
    </div>
  );
};

export default LayerCanvas;

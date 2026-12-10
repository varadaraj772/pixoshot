'use client';

import React from 'react';
import type { SessionLayer } from '../../../types/layers';

export interface LayerPropertiesPanelProps {
  layer: SessionLayer | null;
}

const LayerPropertiesPanel = ({ layer }: LayerPropertiesPanelProps) => {
  if (!layer) {
    return (
      <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-500">
        Select a layer to inspect its dimensions and alignment metadata.
      </div>
    );
  }

  return (
    <div className="space-y-1.5 rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs">
      <div className="flex items-center justify-between">
        <span className="font-semibold text-zinc-900">{layer.name}</span>
        <span className="font-mono text-[11px] text-zinc-500">Order #{layer.order}</span>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-zinc-600">
        <span>
          Dimensions: <strong>{layer.metadata.width} × {layer.metadata.height}</strong>
        </span>
        <span>
          Alpha: <strong>{layer.metadata.hasAlpha ? 'RGBA Transparent' : 'Opaque'}</strong>
        </span>
        <span>
          Offset: <strong>{layer.metadata.offsetX ?? 0}, {layer.metadata.offsetY ?? 0}</strong>
        </span>
        <span>
          Alignment: <strong>{layer.metadata.alignmentMode}</strong>
        </span>
      </div>
    </div>
  );
};

export default LayerPropertiesPanel;

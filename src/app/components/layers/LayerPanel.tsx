'use client';

import React from 'react';
import LayerRow from './LayerRow';
import type { SessionLayer } from '../../../types/layers';

export interface LayerPanelProps {
  layers: SessionLayer[];
  selectedLayerId: string | null;
  onSelectLayer: (id: string) => void;
  onToggleVisibility: (id: string, visible: boolean) => void;
  onRenameLayer: (id: string, name: string) => void;
  onReorderLayers: (fromIndex: number, toIndex: number) => void;
  onDeleteLayer: (id: string) => void;
  onExportLayer: (layer: SessionLayer) => void;
}

const LayerPanel = ({
  layers,
  selectedLayerId,
  onSelectLayer,
  onToggleVisibility,
  onRenameLayer,
  onReorderLayers,
  onDeleteLayer,
  onExportLayer,
}: LayerPanelProps) => {
  const ordered = [...layers].sort((a, b) => a.order - b.order);

  return (
    <div className="space-y-1.5" aria-label="Layer stack">
      {ordered.map((layer, index) => (
        <LayerRow
          key={layer.id}
          layer={layer}
          index={index}
          total={ordered.length}
          selected={layer.id === selectedLayerId}
          onSelect={onSelectLayer}
          onToggleVisibility={onToggleVisibility}
          onRename={onRenameLayer}
          onMove={onReorderLayers}
          onDelete={onDeleteLayer}
          onExportLayer={onExportLayer}
        />
      ))}
    </div>
  );
};

export default LayerPanel;

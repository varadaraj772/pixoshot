'use client';

import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  Eye,
  EyeOff,
  GripVertical,
  Pencil,
  Trash2,
} from 'lucide-react';
import type { SessionLayer } from '../../../types/layers';

export interface LayerRowProps {
  layer: SessionLayer;
  index: number;
  total: number;
  selected: boolean;
  onSelect: (id: string) => void;
  onToggleVisibility: (id: string, visible: boolean) => void;
  onRename: (id: string, name: string) => void;
  onMove: (fromIndex: number, toIndex: number) => void;
  onDelete: (id: string) => void;
  onExportLayer: (layer: SessionLayer) => void;
}

const LayerRow = ({
  layer,
  index,
  total,
  selected,
  onSelect,
  onToggleVisibility,
  onRename,
  onMove,
  onDelete,
  onExportLayer,
}: LayerRowProps) => {
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(layer.name);

  const commitRename = () => {
    const trimmed = draftName.trim();
    if (trimmed && trimmed !== layer.name) {
      onRename(layer.id, trimmed);
    } else {
      setDraftName(layer.name);
    }
    setEditing(false);
  };

  return (
    <div
      draggable={!editing}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', String(index));
        e.dataTransfer.effectAllowed = 'move';
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
      }}
      onDrop={(e) => {
        e.preventDefault();
        const fromIdx = Number(e.dataTransfer.getData('text/plain'));
        if (!Number.isNaN(fromIdx) && fromIdx !== index) {
          onMove(fromIdx, index);
        }
      }}
      onClick={() => onSelect(layer.id)}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onSelect(layer.id);
        }
      }}
      tabIndex={0}
      aria-selected={selected}
      data-testid={`layer-row-${layer.id}`}
      className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs transition ${
        selected
          ? 'border-zinc-900 bg-zinc-100'
          : 'border-zinc-200 bg-white hover:bg-zinc-50'
      }`}
    >
      <GripVertical className="h-3.5 w-3.5 shrink-0 cursor-grab text-zinc-400" aria-hidden="true" />

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleVisibility(layer.id, !layer.visible);
        }}
        aria-label={layer.visible ? `Hide ${layer.name}` : `Show ${layer.name}`}
        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100"
      >
        {layer.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5 text-zinc-400" />}
      </button>

      <div className="min-w-0 flex-1">
        {editing ? (
          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
            <input
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitRename();
                if (e.key === 'Escape') {
                  setDraftName(layer.name);
                  setEditing(false);
                }
              }}
              aria-label={`Layer name for ${layer.name}`}
              className="h-7 w-full rounded border border-zinc-300 bg-white px-2 text-xs text-zinc-900"
              autoFocus
            />
            <button
              type="button"
              onClick={commitRename}
              aria-label="Save layer name"
              className="inline-flex h-7 w-7 items-center justify-center rounded bg-zinc-900 text-white"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            <span className="truncate font-medium text-zinc-900">{layer.name}</span>
            <span className="font-mono text-[10px] text-zinc-400">
              {layer.metadata.width}×{layer.metadata.height}
            </span>
          </div>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={() => {
            setDraftName(layer.name);
            setEditing(true);
          }}
          aria-label={`Rename ${layer.name}`}
          className="inline-flex h-7 w-7 items-center justify-center rounded border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100"
        >
          <Pencil className="h-3 w-3" />
        </button>

        <button
          type="button"
          onClick={() => onMove(index, index - 1)}
          disabled={index === 0}
          aria-label={`Move ${layer.name} down`}
          className="inline-flex h-7 w-7 items-center justify-center rounded border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 disabled:opacity-40"
        >
          <ArrowDown className="h-3 w-3" />
        </button>

        <button
          type="button"
          onClick={() => onMove(index, index + 1)}
          disabled={index === total - 1}
          aria-label={`Move ${layer.name} up`}
          className="inline-flex h-7 w-7 items-center justify-center rounded border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 disabled:opacity-40"
        >
          <ArrowUp className="h-3 w-3" />
        </button>

        <button
          type="button"
          onClick={() => onExportLayer(layer)}
          aria-label={`Export ${layer.name} PNG`}
          className="inline-flex h-7 w-7 items-center justify-center rounded border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100"
        >
          <Download className="h-3 w-3" />
        </button>

        <button
          type="button"
          onClick={() => onDelete(layer.id)}
          aria-label={`Delete ${layer.name}`}
          className="inline-flex h-7 w-7 items-center justify-center rounded border border-red-200 bg-white text-red-600 hover:bg-red-50"
        >
          <Trash2 className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
};

export default LayerRow;

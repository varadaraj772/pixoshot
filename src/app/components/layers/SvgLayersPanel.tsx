'use client';

import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  Pencil,
  Type,
} from 'lucide-react';
import type { SvgEditableTextNode, SvgLayerNode } from '../../../types/svg';

interface SvgLayersPanelProps {
  layers: SvgLayerNode[];
  textNodes: SvgEditableTextNode[];
  selectedLayerId: string | null;
  onSelectLayer: (id: string) => void;
  onToggleVisibility: (layer: SvgLayerNode) => void;
  onRename: (layer: SvgLayerNode, name: string) => void;
  onReorder: (from: number, to: number) => void;
  onTransform: (
    layer: SvgLayerNode,
    translateX: number,
    translateY: number,
    scale: number
  ) => void;
  onTextUpdate: (
    id: string,
    updates: Partial<Pick<SvgEditableTextNode, 'text' | 'fontSize' | 'fill' | 'textAnchor'>>
  ) => void;
}

/** Layer list, transform controls and editable text elements for the SVG editor. */
const SvgLayersPanel = ({
  layers,
  textNodes,
  selectedLayerId,
  onSelectLayer,
  onToggleVisibility,
  onRename,
  onReorder,
  onTransform,
  onTextUpdate,
}: SvgLayersPanelProps) => {
  const [renamingLayerId, setRenamingLayerId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const selectedLayer = layers.find((layer) => layer.id === selectedLayerId) ?? layers[0] ?? null;

  return (
    <div className="space-y-3">
      <div className="space-y-1.5" aria-label="SVG layers">
        <p className="text-xs font-semibold text-zinc-700">SVG Layers ({layers.length})</p>
        {layers.map((layer, index) => (
          <div
            key={layer.id}
            onClick={() => onSelectLayer(layer.id)}
            data-testid={`svg-layer-row-${layer.id}`}
            className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs ${
              selectedLayer?.id === layer.id ? 'border-zinc-900 bg-zinc-100' : 'border-zinc-200 bg-white'
            }`}
          >
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onToggleVisibility(layer);
              }}
              aria-label={layer.visible ? `Hide ${layer.name}` : `Show ${layer.name}`}
              className="inline-flex h-6 w-6 items-center justify-center rounded border border-zinc-200 bg-white text-zinc-700"
            >
              {layer.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3 text-zinc-400" />}
            </button>

            <div className="min-w-0 flex-1">
              {renamingLayerId === layer.id ? (
                <div className="flex items-center gap-1" onClick={(event) => event.stopPropagation()}>
                  <input
                    value={renameDraft}
                    onChange={(event) => setRenameDraft(event.target.value)}
                    aria-label={`Rename SVG layer ${layer.name}`}
                    className="h-6 w-full rounded border border-zinc-300 px-1.5 text-xs"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onRename(layer, renameDraft);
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
                  <span className="font-mono text-[10px] text-zinc-400">&lt;{layer.tag}&gt;</span>
                  {layer.hasRaster && (
                    <span className="rounded bg-amber-100 px-1 text-[10px] text-amber-800">Raster</span>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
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
              onClick={(event) => {
                event.stopPropagation();
                onReorder(index, index - 1);
              }}
              disabled={index === 0}
              aria-label={`Move ${layer.name} down`}
              className="inline-flex h-6 w-6 items-center justify-center rounded border border-zinc-200 bg-white text-zinc-600 disabled:opacity-40"
            >
              <ArrowDown className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onReorder(index, index + 1);
              }}
              disabled={index === layers.length - 1}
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
          <p className="font-semibold text-zinc-800">Transform ({selectedLayer.name})</p>
          <div className="grid grid-cols-3 gap-2">
            <label className="text-[11px] text-zinc-600">
              X
              <input
                type="number"
                value={selectedLayer.translateX}
                onChange={(event) =>
                  onTransform(
                    selectedLayer,
                    Number(event.target.value) || 0,
                    selectedLayer.translateY,
                    selectedLayer.scale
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
                onChange={(event) =>
                  onTransform(
                    selectedLayer,
                    selectedLayer.translateX,
                    Number(event.target.value) || 0,
                    selectedLayer.scale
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
                onChange={(event) =>
                  onTransform(
                    selectedLayer,
                    selectedLayer.translateX,
                    selectedLayer.translateY,
                    Math.max(0.1, Number(event.target.value) || 1)
                  )
                }
                aria-label="Layer scale"
                className="mt-0.5 h-7 w-full rounded border border-zinc-200 px-1.5 text-xs"
              />
            </label>
          </div>
        </div>
      )}

      {textNodes.length > 0 && (
        <div className="space-y-2 rounded-lg border border-zinc-200 bg-white p-2.5 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-zinc-800">
            <Type className="h-3.5 w-3.5" />
            <span>Editable Text Elements ({textNodes.length})</span>
          </div>
          {textNodes.map((node) => (
            <div key={node.id} className="space-y-1.5 rounded border border-zinc-100 bg-zinc-50 p-2">
              <input
                value={node.text}
                onChange={(event) => onTextUpdate(node.id, { text: event.target.value })}
                aria-label={`Text content for ${node.id}`}
                className="h-7 w-full rounded border border-zinc-200 bg-white px-2 text-xs text-zinc-900"
              />
              <div className="grid grid-cols-3 gap-1.5">
                <input
                  value={node.fontSize}
                  onChange={(event) => onTextUpdate(node.id, { fontSize: event.target.value })}
                  aria-label={`Font size for ${node.id}`}
                  className="h-7 rounded border border-zinc-200 bg-white px-1.5 text-xs"
                />
                <input
                  type="color"
                  value={node.fill.startsWith('#') ? node.fill : '#18181b'}
                  onChange={(event) => onTextUpdate(node.id, { fill: event.target.value })}
                  aria-label={`Color for ${node.id}`}
                  className="h-7 w-full rounded border border-zinc-200 bg-white p-0.5"
                />
                <select
                  value={node.textAnchor}
                  onChange={(event) => {
                    const value = event.target.value;
                    const anchor: 'start' | 'middle' | 'end' =
                      value === 'middle' || value === 'end' ? value : 'start';
                    onTextUpdate(node.id, { textAnchor: anchor });
                  }}
                  aria-label={`Alignment for ${node.id}`}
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
  );
};

export default SvgLayersPanel;

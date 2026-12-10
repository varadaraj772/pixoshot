'use client';

import React from 'react';
import { Archive, Download, Layers, X } from 'lucide-react';
import type { SessionLayer } from '../../../types/layers';

export interface LayerExportDialogProps {
  open: boolean;
  onClose: () => void;
  selectedLayer: SessionLayer | null;
  exporting: boolean;
  onExportSelectedLayer: () => void;
  onExportComposition: () => void;
  onExportProjectZip: () => void;
}

const LayerExportDialog = ({
  open,
  onClose,
  selectedLayer,
  exporting,
  onExportSelectedLayer,
  onExportComposition,
  onExportProjectZip,
}: LayerExportDialogProps) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Export layers"
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    >
      <div className="w-full max-w-md space-y-4 rounded-xl border border-zinc-200 bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-zinc-950">Export Layers</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export dialog"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            disabled={!selectedLayer || exporting}
            onClick={onExportSelectedLayer}
            className="flex w-full items-center justify-between rounded-lg border border-zinc-200 px-3 py-2.5 text-left text-xs hover:bg-zinc-50 disabled:opacity-50"
          >
            <div>
              <p className="font-semibold text-zinc-900">Export Selected Layer PNG</p>
              <p className="text-zinc-500">
                {selectedLayer
                  ? `${selectedLayer.name} (${selectedLayer.metadata.width}×${selectedLayer.metadata.height})`
                  : 'Select a layer first'}
              </p>
            </div>
            <Download className="h-4 w-4 text-zinc-700" />
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={onExportComposition}
            className="flex w-full items-center justify-between rounded-lg border border-zinc-200 px-3 py-2.5 text-left text-xs hover:bg-zinc-50 disabled:opacity-50"
          >
            <div>
              <p className="font-semibold text-zinc-900">Export Visible Composition PNG</p>
              <p className="text-zinc-500">Composites visible layers in order with alpha preserved.</p>
            </div>
            <Layers className="h-4 w-4 text-zinc-700" />
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={onExportProjectZip}
            className="flex w-full items-center justify-between rounded-lg border border-zinc-200 px-3 py-2.5 text-left text-xs hover:bg-zinc-50 disabled:opacity-50"
          >
            <div>
              <p className="font-semibold text-zinc-900">Export Project ZIP</p>
              <p className="text-zinc-500">
                Includes individual PNG layers, manifest.json, original image, and composition preview.
              </p>
            </div>
            <Archive className="h-4 w-4 text-zinc-700" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default LayerExportDialog;

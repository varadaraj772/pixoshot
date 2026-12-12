import React, { useCallback, useEffect } from 'react';
import { ZoomIn, ZoomOut, Download, X, CheckCircle2, AlertTriangle, ArrowUpFromLine } from 'lucide-react';
import { useObjectUrl } from '../hooks/useObjectUrl';
import { imageRecordToStampedBlob } from '../lib/imageDownload';
import type { UpscaleTarget } from '../services/upscaleService';
import type { GeneratedImageRecord } from '../../types/images';

interface PreviewModalProps {
  image: GeneratedImageRecord | null;
  onClose: () => void;
  canUpscale?: boolean;
  isUpscaling?: boolean;
  onUpscale?: (image: GeneratedImageRecord, target: UpscaleTarget) => void | Promise<void>;
  /** Persist disclosure choices so downloads and ZIP exports carry them. */
  onUpdate?: (updates: Partial<GeneratedImageRecord>) => void | Promise<unknown>;
}

const PreviewModal = ({ image, onClose, canUpscale, isUpscaling, onUpscale, onUpdate }: PreviewModalProps) => {
  const [zoomLevel, setZoomLevel] = React.useState(1);
  const [upscaleTarget, setUpscaleTarget] = React.useState<UpscaleTarget>('4K');
  const blobUrl = useObjectUrl(image?.blob);
  const imageSrc = blobUrl || image?.url || image?.thumbUrl || '';

  const handleDownload = useCallback(async () => {
    if (!image) return;
    const downloadName =
      image.exportName || `${image.originalImageName || `pixoshot-${image.id}`}.jpg`;
    try {
      const blob = await imageRecordToStampedBlob(image);
      const href = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = href;
      link.download = downloadName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(href), 1000);
    } catch {
      const href = blobUrl || image.url || image.thumbUrl;
      if (!href) return;
      const link = document.createElement('a');
      link.href = href;
      link.download = downloadName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  }, [blobUrl, image]);

  useEffect(() => {
    if (!image) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      const element = event.target instanceof Element ? event.target : null;
      if (element?.closest('input, select, textarea')) return;
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      if (
        (event.key === 'd' || event.key === 'D') &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey
      ) {
        event.preventDefault();
        void handleDownload();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDownload, image, onClose]);

  if (!image) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${image.originalImageName || image.template}`}
      className="fixed inset-0 bg-black/95 flex items-center justify-center z-[100] backdrop-blur-sm"
    >
      <div className="max-w-7xl max-h-full w-full h-full p-4 md:p-8 flex flex-col">
        <div className="flex items-center justify-between mb-6">
          <div className="text-white">
            <h3 className="text-lg font-bold tracking-tight">{image.originalImageName || image.template}</h3>
            <p className="text-xs font-medium text-white/50 uppercase tracking-widest mt-0.5">
              {image.aspectRatio || '1:1'} • {image.resolution || '1K'}
              {image.model ? ` • ${image.model}` : ''}
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <div className="flex items-center bg-white/10 rounded-2xl p-1 border border-white/10">
              <button
                type="button"
                onClick={() => setZoomLevel(Math.max(0.5, zoomLevel - 0.25))}
                className={`p-2 rounded-xl transition-all duration-200 cursor-pointer ${
                  zoomLevel <= 0.5
                    ? 'text-white/20 cursor-not-allowed'
                    : 'text-white hover:bg-white/10'
                }`}
                disabled={zoomLevel <= 0.5}
                title="Zoom Out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>

              <span className="text-white text-[10px] font-black min-w-[3.5rem] text-center uppercase tracking-tighter">
                {Math.round(zoomLevel * 100)}%
              </span>

              <button
                type="button"
                onClick={() => setZoomLevel(Math.min(3, zoomLevel + 0.25))}
                className={`p-2 rounded-xl transition-all duration-200 cursor-pointer ${
                  zoomLevel >= 3
                    ? 'text-white/20 cursor-not-allowed'
                    : 'text-white hover:bg-white/10'
                }`}
                disabled={zoomLevel >= 3}
                title="Zoom In"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>

            <div className="w-px h-6 bg-white/10 mx-1" />

            {canUpscale && onUpscale && (
              <>
                <select
                  value={upscaleTarget}
                  onChange={(e) => setUpscaleTarget(e.target.value as UpscaleTarget)}
                  disabled={isUpscaling}
                  aria-label="Upscale target"
                  className="bg-white/10 text-white text-xs font-bold rounded-xl px-2 py-2 border border-white/10"
                >
                  <option value="2K" className="text-slate-900">2K</option>
                  <option value="4K" className="text-slate-900">4K</option>
                  <option value="8K" className="text-slate-900">8K</option>
                </select>
                <button
                  type="button"
                  disabled={isUpscaling}
                  onClick={() => void onUpscale(image, upscaleTarget)}
                  className="px-3 py-2 bg-white/10 text-white rounded-2xl hover:bg-white/20 transition-all border border-white/10 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                  title="Upscale with Nano Banana 3"
                >
                  <ArrowUpFromLine className="w-4 h-4" />
                  {isUpscaling ? 'Upscaling…' : 'Upscale'}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => void handleDownload()}
              className="p-2.5 bg-white text-slate-900 rounded-2xl hover:bg-slate-100 transition-all font-bold"
              title="Download"
            >
              <Download className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2.5 bg-white/10 text-white rounded-2xl hover:bg-white/20 transition-all border border-white/10"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 flex items-center justify-center overflow-hidden">
          <div
            className="transition-transform duration-300 ease-out"
            style={{
              transform: `scale(${zoomLevel})`,
              cursor: zoomLevel > 1 ? 'move' : 'default',
            }}
          >
            <img
              src={imageSrc}
              alt={`Preview ${image.template}`}
              className="max-w-full max-h-full object-contain rounded-2xl shadow-2xl shadow-black/50"
              style={{ maxHeight: 'calc(100vh - 200px)' }}
            />
          </div>
        </div>

        {image.qa && (
          <div className="mt-4 rounded-2xl bg-white/5 border border-white/10 p-3">
            <p className={`flex items-center gap-2 text-xs font-black uppercase tracking-widest ${image.qa.passed ? 'text-emerald-300' : 'text-amber-300'}`}>
              {image.qa.passed ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
              {image.qa.passed ? 'Marketplace checks passed' : 'Needs review'}
            </p>
            <ul className="mt-2 grid gap-1 sm:grid-cols-2 text-[11px] text-white/70">
              {image.qa.checks.map((check) => (
                <li key={check.id} className="flex gap-1.5">
                  <span className={check.passed ? 'text-emerald-300' : 'text-amber-300'}>{check.passed ? '✓' : '✗'}</span>
                  <span>{check.label}{check.detail ? `: ${check.detail}` : ''}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-3 rounded-2xl border border-white/10 bg-white/5 p-3">
          <p className="text-xs font-black uppercase tracking-widest text-white/70">AI disclosure</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <label className="text-[11px] text-white/60">
              Source type
              <select
                value={image.provenanceKind ?? 'trainedAlgorithmicMedia'}
                onChange={(event) =>
                  void onUpdate?.({
                    provenanceKind: event.target.value as GeneratedImageRecord['provenanceKind'],
                  })
                }
                disabled={!onUpdate}
                className="mt-1 h-9 w-full rounded-lg border border-white/10 bg-white/10 px-2 text-xs text-white disabled:opacity-50"
              >
                <option value="trainedAlgorithmicMedia" className="text-slate-900">AI-generated</option>
                <option value="compositeSynthetic" className="text-slate-900">Composite (photo + AI)</option>
                <option value="algorithmicMedia" className="text-slate-900">Algorithmic</option>
              </select>
            </label>
            <label className="flex min-h-9 cursor-pointer items-center gap-2 self-end rounded-lg border border-white/10 bg-white/5 px-2 text-[11px] text-white/70">
              <input
                type="checkbox"
                checked={Boolean(image.containsSyntheticPerformer)}
                onChange={(event) =>
                  void onUpdate?.({ containsSyntheticPerformer: event.target.checked })
                }
                disabled={!onUpdate}
                className="h-4 w-4 rounded border-white/30"
              />
              Contains an AI-generated person
            </label>
          </div>
          <p className="mt-2 text-[11px] text-white/40">
            Written into the downloaded file as IPTC DigitalSourceType. The person tag adds the
            Amazon contains-synthetic-performer keyword.
          </p>
        </div>

        {image.fidelity && (
          <div className="mt-3 rounded-2xl border border-white/10 bg-white/5 p-3">
            <p
              className={`flex items-center gap-2 text-xs font-black uppercase tracking-widest ${
                image.fidelity.passed ? 'text-emerald-300' : image.fidelity.score >= 50 ? 'text-amber-300' : 'text-red-300'
              }`}
            >
              {image.fidelity.passed ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
              Product fidelity {image.fidelity.score}/100
            </p>
            <ul className="mt-2 grid gap-1 text-[11px] text-white/70 sm:grid-cols-3">
              {image.fidelity.checks.map((check) => (
                <li key={check.id} className="flex gap-1.5">
                  <span
                    className={
                      check.status === 'pass'
                        ? 'text-emerald-300'
                        : check.status === 'warn'
                          ? 'text-amber-300'
                          : 'text-red-300'
                    }
                  >
                    {check.status === 'pass' ? '✓' : check.status === 'warn' ? '!' : '✗'}
                  </span>
                  <span>
                    {check.label}: {check.detail}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[11px] text-white/40">{image.fidelity.note}</p>
          </div>
        )}

        <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4">
          <p className="text-white/40 text-[10px] font-bold uppercase tracking-widest">
            Generated on {new Date(image.timestamp).toLocaleString()}
          </p>
          <div className="flex gap-4 text-white/30 text-[10px] font-black uppercase">
            <span className="flex items-center gap-1.5"><kbd className="bg-white/10 px-1 rounded">ESC</kbd> Close</span>
            <span className="flex items-center gap-1.5"><kbd className="bg-white/10 px-1 rounded">D</kbd> Download</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PreviewModal;

import React from 'react';
import { ZoomIn, ZoomOut, Download, X } from 'lucide-react';
import type { GeneratedImageRecord } from '../../types/images';

interface PreviewModalProps {
  image: GeneratedImageRecord | null;
  onClose: () => void;
}

const PreviewModal = ({ image, onClose }: PreviewModalProps) => {
  const [zoomLevel, setZoomLevel] = React.useState(1);

  if (!image) return null;

  return (
    <div className="fixed inset-0 bg-black/95 flex items-center justify-center z-[100] backdrop-blur-sm">
      <div className="max-w-7xl max-h-full w-full h-full p-4 md:p-8 flex flex-col">
        <div className="flex items-center justify-between mb-6">
          <div className="text-white">
            <h3 className="text-lg font-bold tracking-tight">{image.originalImageName || image.template}</h3>
            <p className="text-xs font-medium text-white/50 uppercase tracking-widest mt-0.5">
              {image.aspectRatio || image.aspect_ratio || '1:1'} • {image.resolution || '1K'}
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

            <button
              type="button"
              onClick={() => {
                const link = document.createElement('a');
                link.href = image.url;
                link.download = image.exportName || `${image.originalImageName || `pixoshot-${image.id}`}.jpg`;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
              }}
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
              src={image.url}
              alt={`Preview ${image.template}`}
              className="max-w-full max-h-full object-contain rounded-2xl shadow-2xl shadow-black/50"
              style={{ maxHeight: 'calc(100vh - 200px)' }}
            />
          </div>
        </div>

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

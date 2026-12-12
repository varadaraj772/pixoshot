import React, { useState } from 'react';
import {
  Image as ImageIcon,
  Download,
  Trash2,
  ZoomIn,
  Maximize2,
  Loader2,
  Star,
} from 'lucide-react';
import type { ToastVariant, ViewMode } from '../../types/common';
import type { GeneratedImageRecord } from '../../types/images';

interface ImageGalleryProps {
  images?: GeneratedImageRecord[];
  viewMode?: ViewMode;
  selectedImages?: Set<string>;
  onImageSelect?: (selected: Set<string>) => void;
  onImagePreview?: (image: GeneratedImageRecord) => void;
  isGenerating?: boolean;
  onDownloadImage?: (image: GeneratedImageRecord) => void | Promise<void>;
  onDeleteImage?: (image: GeneratedImageRecord) => void | Promise<void>;
  onToggleFavorite?: (imageId: string) => void | Promise<void>;
  onNotify?: (message: string, variant?: ToastVariant) => void;
  isGalleryLoading?: boolean;
  showFavorite?: boolean;
  showPreview?: boolean;
  showName?: boolean;
}

const ImageGallery = ({
  images = [],
  viewMode = 'grid',
  selectedImages = new Set<string>(),
  onImageSelect,
  onImagePreview,
  isGenerating = false,
  onDownloadImage,
  onDeleteImage,
  onToggleFavorite,
  onNotify,
  isGalleryLoading = false,
  showFavorite = true,
  showPreview = true,
  showName = true,
}: ImageGalleryProps) => {
  const [hoveredImage, setHoveredImage] = useState<string | null>(null);

  const handleImageClick = (image: GeneratedImageRecord, isCtrlClick = false) => {
    if (isCtrlClick && onImageSelect) {
      const next = new Set(selectedImages);
      if (next.has(image.id)) next.delete(image.id);
      else next.add(image.id);
      onImageSelect(next);
      return;
    }
    if (onImagePreview) onImagePreview(image);
  };

  const handleFavoriteToggle = async (
    image: GeneratedImageRecord,
    event: React.MouseEvent<HTMLButtonElement>
  ) => {
    event.stopPropagation();
    if (!onToggleFavorite) return;
    await onToggleFavorite(image.id);
  };

  const handleDownload = (
    image: GeneratedImageRecord,
    event?: React.MouseEvent<HTMLButtonElement>
  ) => {
    event?.stopPropagation();
    if (!onDownloadImage) {
      onNotify?.('Download is not available yet.', 'warning');
      return;
    }
    void onDownloadImage(image);
  };

  const handleDelete = (
    image: GeneratedImageRecord,
    event: React.MouseEvent<HTMLButtonElement>
  ) => {
    event.stopPropagation();
    if (onDeleteImage) void onDeleteImage(image);
  };

  if (isGenerating) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="text-center">
          <Loader2 className="mx-auto mb-4 h-8 w-8 animate-spin text-slate-900" />
          <p className="text-sm font-bold uppercase tracking-widest text-slate-700">
            Building your image set
          </p>
          <p className="mt-1 text-xs text-slate-400">
            This usually takes 10–40 seconds.
          </p>
        </div>
      </div>
    );
  }

  if (isGalleryLoading && images.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-slate-500" />
        <p className="text-sm text-slate-500">Loading your images…</p>
      </div>
    );
  }

  if (images.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <div className="max-w-sm text-center">
          <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-slate-100">
            <ImageIcon className="h-9 w-9 text-slate-400" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">No images yet</h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">
            Create product photos in the Studio and they will appear here.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-hidden">
      {viewMode === 'grid' ? (
        <div className="h-full overflow-y-auto p-3 md:p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 md:gap-4">
            {images.map((image) => (
              <div
                key={image.id}
                className={`group relative aspect-[4/3] cursor-pointer overflow-hidden rounded-xl transition-all ${
                  selectedImages.has(image.id)
                    ? 'ring-2 ring-slate-900 ring-offset-2'
                    : 'border border-slate-100'
                }`}
                onMouseEnter={() => setHoveredImage(image.id)}
                onMouseLeave={() => setHoveredImage(null)}
                onClick={(event) => handleImageClick(image, event.ctrlKey || event.metaKey)}
              >
                <img
                  src={image.thumbUrl || image.url || ''}
                  alt={image.originalImageName || image.name || `Generated ${image.template || 'image'}`}
                  className="h-full w-full object-cover"
                  loading="lazy"
                  decoding="async"
                />

                <div
                  className={`absolute inset-0 bg-linear-to-t from-black/85 via-black/20 to-transparent transition-opacity ${
                    hoveredImage === image.id ? 'opacity-100' : 'opacity-100 md:opacity-0'
                  }`}
                >
                  <div className="absolute right-2 top-2 flex items-center gap-1.5">
                    {showFavorite && (
                      <button
                        type="button"
                        onClick={(event) => handleFavoriteToggle(image, event)}
                        className="rounded-full bg-black/60 p-2 text-white backdrop-blur-sm transition hover:bg-black/80"
                        title={image.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                      >
                        <Star className={`h-3.5 w-3.5 ${image.isFavorite ? 'fill-current text-amber-300' : ''}`} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(event) => handleDownload(image, event)}
                      className="rounded-full bg-black/60 p-2 text-white backdrop-blur-sm transition hover:bg-black/80"
                      title="Download"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    {showPreview && (
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          onImagePreview?.(image);
                        }}
                        className="rounded-full bg-black/60 p-2 text-white backdrop-blur-sm transition hover:bg-black/80"
                        title="Preview"
                      >
                        <Maximize2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(event) => handleDelete(image, event)}
                      className="rounded-full bg-black/60 p-2 text-rose-300 backdrop-blur-sm transition hover:bg-black/80"
                      title="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="absolute inset-x-0 bottom-0 p-3">
                    {showName && (
                      <p className="truncate text-xs font-bold text-white">
                        {image.originalImageName || image.name || image.template}
                      </p>
                    )}
                    <p className="mt-0.5 text-[10px] font-medium text-white/70">
                      {image.preset === 'amazon_main'
                        ? 'Amazon main • 2000×2000'
                        : image.preset === 'infographic'
                          ? 'Infographic • 2000×2000'
                          : `${image.aspectRatio || '1:1'} • ${image.resolution || '1K'}`}
                      {image.qa ? (image.qa.passed ? ' • ✓ Verified' : ' • ⚠ Check') : ''}
                      {image.fidelity ? ` • Fidelity ${image.fidelity.score}` : ''}
                    </p>
                  </div>
                </div>

                {selectedImages.has(image.id) && (
                  <div className="absolute left-2 top-2 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-slate-900 shadow">
                    <span className="text-[10px] font-bold text-white">✓</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="h-full overflow-y-auto">
          <div className="divide-y divide-slate-100">
            {images.map((image) => (
              <div
                key={image.id}
                className={`flex items-center gap-3 p-3 transition-colors hover:bg-slate-50 ${
                  selectedImages.has(image.id) ? 'bg-slate-50' : ''
                }`}
              >
                <img
                  src={image.thumbUrl || image.url || ''}
                  alt={image.originalImageName || image.template || 'Generated image'}
                  className="h-16 w-16 shrink-0 cursor-pointer rounded-lg object-cover"
                  loading="lazy"
                  decoding="async"
                  onClick={() => onImagePreview?.(image)}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {image.originalImageName || image.name || image.template}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {image.preset === 'amazon_main'
                      ? 'Amazon main • 2000×2000'
                      : image.preset === 'infographic'
                        ? 'Infographic • 2000×2000'
                        : `${image.aspectRatio || '1:1'} • ${image.resolution || '1K'}`}
                    {image.qa ? (image.qa.passed ? ' • ✓ Verified' : ' • ⚠ Check') : ''}
                    {image.fidelity ? ` • Fidelity ${image.fidelity.score}` : ''}
                    {image.timestamp ? ` • ${new Date(image.timestamp).toLocaleDateString()}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  {showFavorite && (
                    <button
                      type="button"
                      onClick={(event) => handleFavoriteToggle(image, event)}
                      className={`rounded p-1.5 hover:bg-slate-200 ${
                        image.isFavorite ? 'text-amber-500' : 'text-slate-500'
                      }`}
                      title={image.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                    >
                      <Star className={`h-4 w-4 ${image.isFavorite ? 'fill-current' : ''}`} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onImagePreview?.(image)}
                    className="rounded p-1.5 text-slate-500 hover:bg-slate-200"
                    title="Preview"
                  >
                    <ZoomIn className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={(event) => handleDownload(image, event)}
                    className="rounded p-1.5 text-slate-500 hover:bg-slate-200"
                    title="Download"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={(event) => handleDelete(image, event)}
                    className="rounded p-1.5 text-rose-500 hover:bg-rose-50"
                    title="Delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default ImageGallery;

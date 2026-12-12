'use client';

import { OUTPUT_PRESETS } from '../../lib/presets';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Grid, List, Search } from 'lucide-react';
import JSZip from 'jszip';

import ImageGallery from '../../components/ImageGallery';
import PreviewModal from '../../components/PreviewModal';
import ConfirmDialog from '../../components/ConfirmDialog';
import { useStudio } from '../../contexts/StudioContext';
import { imageRecordToStampedBlob } from '../../lib/imageDownload';
import type { SortOrder, ToastMessage, ToastVariant, ViewMode } from '../../../types/common';
import type { GeneratedImageRecord } from '../../../types/images';

const PRESET_OPTIONS = [
  { value: 'amazon_main', label: 'Amazon Main' },
  { value: 'shopify_hero', label: 'Shopify Hero' },
  ...OUTPUT_PRESETS.map((preset) => ({ value: preset.id, label: preset.label })),
  { value: 'amazon_lifestyle', label: 'Lifestyle' },
  { value: 'infographic', label: 'Infographic' },
  { value: 'studio', label: 'Studio' },
] as const;

const PAGE_SIZE = 12;

const GalleryPageClient = () => {
  const { generatedImages, removeGeneratedImage, updateGeneratedImage, toggleImageFavorite } = useStudio();
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOrder>('date_desc');
  const [filterPreset, setFilterPreset] = useState('all');
  const [page, setPage] = useState(0);
  const [selectedImages, setSelectedImages] = useState<Set<string>>(new Set());
  const [showPreview, setShowPreview] = useState(false);
  const [previewImage, setPreviewImage] = useState<GeneratedImageRecord | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string, variant: ToastVariant = 'info') => {
    setToast({ message, variant });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3000);
  }, []);

  const filteredImages = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const filtered = generatedImages.filter((image) => {
      if (favoritesOnly && !image.isFavorite) return false;
      if (filterPreset !== 'all' && (image.preset || image.template_id || 'studio') !== filterPreset) return false;
      if (!query) return true;
      return `${image.template || ''} ${image.originalImageName || ''} ${image.preset || ''}`
        .toLowerCase()
        .includes(query);
    });

    const sorted = [...filtered];
    if (sortBy === 'date_asc' || sortBy === 'date_desc') {
      sorted.sort((a, b) => {
        const left = new Date(a.timestamp || a.createdAt || 0).getTime();
        const right = new Date(b.timestamp || b.createdAt || 0).getTime();
        return sortBy === 'date_asc' ? left - right : right - left;
      });
    }
    return sorted;
  }, [favoritesOnly, filterPreset, generatedImages, searchQuery, sortBy]);

  const livePreviewImage = previewImage
    ? generatedImages.find((image) => image.id === previewImage.id) ?? previewImage
    : null;

  const pageCount = Math.max(1, Math.ceil(filteredImages.length / PAGE_SIZE));
  // Clamp during render instead of in an effect: filtering can shrink the page count.
  const safePage = Math.min(page, pageCount - 1);

  const pagedImages = useMemo(
    () => filteredImages.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE),
    [filteredImages, safePage]
  );

  const handleDownloadImage = useCallback(
    async (image: GeneratedImageRecord) => {
      try {
        const blob = await imageRecordToStampedBlob(image);
        const url = window.URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        const extension = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
        const baseName = (image?.originalImageName || image?.name || `pixoshot-${image?.preset || 'image'}`).trim();
        anchor.download = image?.exportName || `${baseName}.${extension}`;
        document.body.appendChild(anchor);
        anchor.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(anchor);
      } catch {
        showToast('Failed to download image', 'error');
      }
    },
    [showToast]
  );

  const handleDeleteImage = useCallback(
    async (imageOrId: GeneratedImageRecord | string, options: { skipConfirm?: boolean } = {}) => {
      const image =
        typeof imageOrId === 'string'
          ? generatedImages.find((item) => item.id === imageOrId)
          : imageOrId;
      const imageId = image?.id || (typeof imageOrId === 'string' ? imageOrId : undefined);
      if (!imageId) return;
      if (!options.skipConfirm) {
        setPendingDeleteId(imageId);
        return;
      }
      await removeGeneratedImage(imageId);
      showToast('Image removed', 'success');
    },
    [generatedImages, removeGeneratedImage, showToast]
  );

  const confirmDelete = useCallback(async () => {
    if (!pendingDeleteId) return;
    await removeGeneratedImage(pendingDeleteId);
    setPendingDeleteId(null);
    showToast('Image removed', 'success');
  }, [pendingDeleteId, removeGeneratedImage, showToast]);

  const handleToggleFavorite = useCallback(
    async (imageId: string) => {
      const success = await toggleImageFavorite(imageId);
      if (!success) showToast('Failed to update favorite', 'error');
    },
    [showToast, toggleImageFavorite]
  );

  const downloadImagesAsZip = useCallback(
    async (images: GeneratedImageRecord[]) => {
      if (images.length === 0) return;
      try {
        showToast('Preparing ZIP archive...', 'info');
        const zip = new JSZip();
        const folder = zip.folder('pixoshot_export');
        if (!folder) throw new Error('Could not create ZIP folder');
        const manifest = [
          'Pixoshot export',
          `Created: ${new Date().toISOString()}`,
          'All raster images include IPTC DigitalSourceType metadata identifying them as AI-generated.',
          'Keep this metadata when uploading to Google Merchant Center or a marketplace.',
          '',
        ];
        await Promise.all(
          images.map(async (image, index) => {
            const blob = await imageRecordToStampedBlob(image);
            const extension = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
            const fileName =
              image.exportName || `${image.originalImageName || `pixoshot_${index + 1}`}.${extension}`;
            folder.file(fileName, blob);
            const qa = image.qa ? (image.qa.passed ? ' [verified]' : ' [needs review]') : ' [not checked]';
            manifest.push(`${fileName} - ${image.preset || image.template || 'image'}${qa}`);
          })
        );
        folder.file('README.txt', manifest.join('\n'));
        const content = await zip.generateAsync({ type: 'blob' });
        const url = window.URL.createObjectURL(content);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `pixoshot_export_${Date.now()}.zip`;
        document.body.appendChild(anchor);
        anchor.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(anchor);
        showToast('ZIP download started', 'success');
      } catch (error) {
        console.error('ZIP failed:', error);
        showToast('Failed to create ZIP archive', 'error');
      }
    },
    [showToast]
  );

  const handleDownloadAllAsZip = useCallback(
    () => downloadImagesAsZip(filteredImages),
    [downloadImagesAsZip, filteredImages]
  );

  const selectedImageRecords = useMemo(
    () => filteredImages.filter((image) => selectedImages.has(image.id)),
    [filteredImages, selectedImages]
  );

  const allPageSelected =
    pagedImages.length > 0 && pagedImages.every((image) => selectedImages.has(image.id));

  const toggleSelectPage = useCallback(() => {
    setSelectedImages((current) => {
      const next = new Set(current);
      if (pagedImages.every((image) => next.has(image.id))) {
        for (const image of pagedImages) next.delete(image.id);
      } else {
        for (const image of pagedImages) next.add(image.id);
      }
      return next;
    });
  }, [pagedImages]);

  const confirmBulkDelete = useCallback(async () => {
    const ids = [...selectedImages];
    await Promise.all(ids.map((id) => removeGeneratedImage(id)));
    setSelectedImages(new Set());
    setBulkDeleteOpen(false);
    showToast(`${ids.length} image${ids.length === 1 ? '' : 's'} removed`, 'success');
  }, [removeGeneratedImage, selectedImages, showToast]);

  const toastStyles: Record<ToastVariant, string> = {
    success: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    error: 'bg-rose-50 border-rose-200 text-rose-900',
    warning: 'bg-amber-50 border-amber-200 text-amber-900',
    info: 'bg-slate-50 border-slate-200 text-slate-900',
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 md:px-6">
      {toast && (
        <div className="fixed right-4 top-16 z-[120]">
          <div
            role={toast.variant === 'error' ? 'alert' : 'status'}
            aria-atomic="true"
            className={`max-w-xs rounded-xl border px-4 py-3 text-sm font-medium ${toastStyles[toast.variant] || toastStyles.info}`}
          >
            {toast.message}
          </div>
        </div>
      )}

      <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
        <div className="border-b border-zinc-200 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-bold text-zinc-950">Gallery</h1>
            <span className="font-mono text-xs font-semibold text-zinc-500">
              ({filteredImages.length})
            </span>
            <span className="text-xs text-zinc-500">
              Stored in this browser only
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                value={searchQuery}
                onChange={(event) => {
                  setSearchQuery(event.target.value);
                  setPage(0);
                  setSelectedImages(new Set());
                }}
                placeholder="Search by product name or preset"
                className="h-10 w-full rounded-lg border border-zinc-200 bg-zinc-50 pl-9 pr-3 text-sm text-zinc-900 outline-none focus:border-zinc-400 focus:bg-white"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setFavoritesOnly((value) => !value);
                setPage(0);
                setSelectedImages(new Set());
              }}
              className={`min-h-10 rounded-lg border px-3 text-sm font-medium ${
                favoritesOnly ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
              }`}
            >
              Favorites
            </button>

            <select
              value={filterPreset}
              aria-label="Filter by preset"
              onChange={(event) => {
                setFilterPreset(event.target.value);
                setPage(0);
                setSelectedImages(new Set());
              }}
              className="h-10 rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-700"
            >
              <option value="all">All presets</option>
              {PRESET_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>

            <select
              value={sortBy}
              aria-label="Sort images"
              onChange={(event) => {
                setSortBy(event.target.value as SortOrder);
                setPage(0);
                setSelectedImages(new Set());
              }}
              className="h-10 rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-700"
            >
              <option value="date_desc">Newest first</option>
              <option value="date_asc">Oldest first</option>
            </select>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Grid view"
                className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border ${
                  viewMode === 'grid' ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-200 bg-white text-zinc-600'
                }`}
              >
                <Grid className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-label="List view"
                className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border ${
                  viewMode === 'list' ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-200 bg-white text-zinc-600'
                }`}
              >
                <List className="h-4 w-4" />
              </button>
            </div>

            {filteredImages.length > 0 && (
              <button
                type="button"
                onClick={() => void handleDownloadAllAsZip()}
                className="flex items-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white"
              >
                <Download className="h-3.5 w-3.5" />
                ZIP
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-zinc-200 px-4 py-2">
          <button
            type="button"
            onClick={toggleSelectPage}
            disabled={pagedImages.length === 0}
            className="min-h-10 rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
          >
            {allPageSelected ? 'Deselect page' : 'Select page'}
          </button>
          {selectedImages.size > 0 && (
            <>
              <span className="text-xs font-medium text-zinc-600">
                {selectedImages.size} selected
              </span>
              <button
                type="button"
                onClick={() => void downloadImagesAsZip(selectedImageRecords)}
                className="min-h-10 rounded-lg bg-emerald-600 px-3 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Export selected
              </button>
              <button
                type="button"
                onClick={() => setBulkDeleteOpen(true)}
                className="min-h-10 rounded-lg border border-red-200 bg-white px-3 text-sm font-semibold text-red-600 hover:bg-red-50"
              >
                Delete selected
              </button>
              <button
                type="button"
                onClick={() => setSelectedImages(new Set())}
                className="min-h-10 rounded-lg px-3 text-sm font-medium text-zinc-600 hover:bg-zinc-50"
              >
                Clear
              </button>
            </>
          )}
        </div>

        <div className="min-h-[420px]">
          <ImageGallery
            images={pagedImages}
            viewMode={viewMode}
            selectedImages={selectedImages}
            onImageSelect={setSelectedImages}
            onImagePreview={(image) => {
              setPreviewImage(image);
              setShowPreview(true);
            }}
            onDownloadImage={handleDownloadImage}
            onDeleteImage={handleDeleteImage}
            onToggleFavorite={handleToggleFavorite}
            onNotify={showToast}
            isGalleryLoading={false}
          />
        </div>

        {pageCount > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 px-4 py-3">
            <p className="text-xs text-zinc-500">
              {safePage * PAGE_SIZE + 1}-{Math.min((safePage + 1) * PAGE_SIZE, filteredImages.length)} of{' '}
              {filteredImages.length}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage(Math.max(0, safePage - 1))}
                disabled={safePage === 0}
                className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </button>
              <span className="text-xs font-medium text-zinc-600">
                Page {safePage + 1} of {pageCount}
              </span>
              <button
                type="button"
                onClick={() => setPage(Math.min(pageCount - 1, safePage + 1))}
                disabled={safePage >= pageCount - 1}
                className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </section>

      {showPreview && (
        <PreviewModal
          image={livePreviewImage}
          onClose={() => setShowPreview(false)}
          onUpdate={(updates) =>
            livePreviewImage ? updateGeneratedImage(livePreviewImage.id, updates) : Promise.resolve(false)
          }
        />
      )}

      {bulkDeleteOpen && (
        <ConfirmDialog
          title={`Delete ${selectedImages.size} image${selectedImages.size === 1 ? '' : 's'}?`}
          description="They will be removed from this browser. Download them first if you want to keep a copy."
          confirmLabel="Delete selected"
          destructive
          onConfirm={() => void confirmBulkDelete()}
          onCancel={() => setBulkDeleteOpen(false)}
        />
      )}

      {pendingDeleteId && (
        <ConfirmDialog
          title="Delete this image?"
          description="It will be removed from this browser. Download it first if you want to keep a copy."
          confirmLabel="Delete image"
          destructive
          onConfirm={() => void confirmDelete()}
          onCancel={() => setPendingDeleteId(null)}
        />
      )}
    </div>
  );
};

export default GalleryPageClient;

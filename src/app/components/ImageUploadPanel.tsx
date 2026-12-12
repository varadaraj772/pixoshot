import React, { useRef, useState, useCallback, useMemo } from 'react';
import { Upload, Image as ImageIcon, X } from 'lucide-react';
import type { UploadedImageItem } from '../../types/images';

interface ImageUploadPanelProps {
  selectedImage?: UploadedImageItem | null;
  selectedImages?: UploadedImageItem[];
  onImageSelect: (images: UploadedImageItem[]) => void;
}

const ImageUploadPanel = ({
  selectedImage,
  selectedImages,
  onImageSelect,
}: ImageUploadPanelProps) => {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragCounter = useRef(0);

  const selectedImageList = useMemo<UploadedImageItem[]>(() => {
    if (Array.isArray(selectedImages)) return selectedImages;
    return selectedImage ? [selectedImage] : [];
  }, [selectedImage, selectedImages]);

  const clearSelectedImages = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation();
      onImageSelect([]);
    },
    [onImageSelect]
  );

  const removeSelectedImageAt = useCallback(
    (index: number, event: React.MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation();
      const next = selectedImageList.filter((_, itemIndex) => itemIndex !== index);
      onImageSelect(next);
    },
    [onImageSelect, selectedImageList]
  );

  const handleDragEnter = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current++;
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current--;
    if (dragCounter.current <= 0) {
      setIsDragging(false);
    }
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleFiles = useCallback(
    (incomingFiles: FileList | File[]) => {
      const files = Array.from(incomingFiles || []).filter(
        (file) => Boolean(file && file.type && file.type.startsWith('image/'))
      );
      if (files.length === 0) return;

      const readers = files.map(
        (file) =>
          new Promise<UploadedImageItem | null>((resolve) => {
            const reader = new FileReader();
            reader.onload = (event) => {
              const result = event.target?.result;
              if (typeof result !== 'string') {
                resolve(null);
                return;
              }
              resolve({
                file,
                preview: result,
                name: file.name,
                size: file.size,
              });
            };
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(file);
          })
      );

      void Promise.all(readers).then((loaded) => {
        const validLoaded = loaded.filter((item): item is UploadedImageItem => item !== null);
        if (validLoaded.length > 0) {
          const seen = new Set<string>();
          const nextImages = validLoaded
            .filter((item) => {
              const key = `${item.name || ''}:${item.size || 0}`;
              if (seen.has(key)) return false;
              seen.add(key);
              return true;
            })
            .slice(0, 20);
          onImageSelect(nextImages);
        }
      });
    },
    [onImageSelect]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
      dragCounter.current = 0;

      const files = e.dataTransfer.files;
      if (files && files.length > 0) {
        handleFiles(files);
      }
    },
    [handleFiles]
  );

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files && files.length > 0) {
      handleFiles(files);
    }
    event.target.value = '';
  };

  return (
    <div className="flex flex-col p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Upload className="h-4 w-4 text-zinc-700" />
          <h2 className="text-sm font-semibold text-zinc-950">Product photos</h2>
          {selectedImageList.length > 0 && (
            <span className="font-mono text-xs text-zinc-500">
              ({selectedImageList.length}/20)
            </span>
          )}
        </div>
        {selectedImageList.length > 0 && (
          <button
            type="button"
            onClick={clearSelectedImages}
            className="min-h-10 rounded-lg px-3 text-sm font-medium text-red-600 hover:bg-red-50"
          >
            Clear
          </button>
        )}
      </div>

      <div>
        <div
          className={`relative flex cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-dashed transition ${
            isDragging
              ? 'border-zinc-900 bg-zinc-100'
              : selectedImageList.length > 0
                ? 'border-zinc-200 bg-zinc-50'
                : 'min-h-[104px] border-zinc-300 bg-zinc-50 hover:border-zinc-400 hover:bg-zinc-100'
          }`}
          onClick={() => fileInputRef.current?.click()}
          onDragEnter={handleDragEnter}
          onDragLeave={handleDragLeave}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
        >
          {selectedImageList.length > 0 ? (
            <div className="w-full p-3">
              <div className="grid grid-cols-5 gap-2">
                {selectedImageList.map((image, index) => (
                  <div key={`${image.name}-${image.size}-${index}`} className="group/item relative aspect-square">
                    <img
                      src={image.preview}
                      alt={image.name || 'Selected product'}
                      className="h-full w-full rounded-lg object-cover ring-1 ring-zinc-200"
                    />
                    <button
                      type="button"
                      onClick={(event) => removeSelectedImageAt(index, event)}
                      className="absolute -right-1 -top-1 rounded-full border border-white bg-red-600 p-1 text-white opacity-0 transition-opacity group-hover/item:opacity-100"
                      title="Remove image"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                {selectedImageList.length < 20 && (
                  <div className="flex aspect-square items-center justify-center rounded-lg border border-dashed border-zinc-300 hover:border-zinc-500 hover:bg-white">
                    <Upload className="h-4 w-4 text-zinc-500" />
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white">
                <ImageIcon className="h-4 w-4 text-zinc-700" aria-hidden="true" />
              </div>
              <div className="text-left">
                <p className="text-sm font-medium text-zinc-900">
                  Drop product photo or browse
                </p>
                <p className="text-xs text-zinc-500">
                  PNG, JPG, WebP - up to 20 files
                </p>
              </div>
            </div>
          )}

          {isDragging && (
            <div className="absolute inset-0 flex items-center justify-center bg-zinc-950/80">
              <div className="text-center text-white">
                <Upload className="mx-auto mb-1 h-6 w-6" />
                <p className="text-sm font-medium">Drop to add</p>
              </div>
            </div>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleImageUpload}
          className="hidden"
        />
      </div>
    </div>
  );
};

export default ImageUploadPanel;

import React, { useRef, useState, useCallback, useMemo, useEffect } from 'react';
import { Upload, Image, Check, Sparkles, Loader2, Wand2, Cloud, X } from 'lucide-react';

const ImageUploadPanel = ({ 
  selectedImage,
  selectedImages,
  onImageSelect, 
  advancedOptions, 
  onOptionsChange, 
  onGenerate, 
  isGenerating, 
  improvePrompt,
  customApiKey
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isImprovingPrompt, setIsImprovingPrompt] = useState(false);
  const fileInputRef = useRef(null);
  const dragCounter = useRef(0);
  const selectedImageList = useMemo(() => {
    if (Array.isArray(selectedImages)) return selectedImages;
    return selectedImage ? [selectedImage] : [];
  }, [selectedImage, selectedImages]);
  const isLegacySingleMode = !Array.isArray(selectedImages) && selectedImage !== undefined;
  const clearSelectedImages = useCallback((event) => {
    event.stopPropagation();
    if (isLegacySingleMode) {
      onImageSelect(null);
      return;
    }
    onImageSelect([]);
  }, [isLegacySingleMode, onImageSelect]);
  const removeSelectedImageAt = useCallback((index, event) => {
    event.stopPropagation();
    if (isLegacySingleMode) {
      onImageSelect(null);
      return;
    }
    const current = Array.isArray(selectedImageList) ? selectedImageList : [];
    const next = current.filter((_, itemIndex) => itemIndex !== index);
    onImageSelect(next);
  }, [isLegacySingleMode, onImageSelect, selectedImageList]);

  const handleDragEnter = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current++;
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current--;
    if (dragCounter.current <= 0) {
      setIsDragging(false);
    }
  }, []);

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleFiles = useCallback((incomingFiles) => {
    const files = Array.from(incomingFiles || []).filter(
      (file) => file && file.type && file.type.startsWith('image/')
    );
    if (files.length === 0) return;

    const readers = files.map(
      (file) =>
        new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = (event) => {
            resolve({
              file,
              preview: event.target.result,
              name: file.name,
              size: file.size
            });
          };
          reader.onerror = () => resolve(null);
          reader.readAsDataURL(file);
        })
    );

    Promise.all(readers).then((loaded) => {
      const validLoaded = loaded.filter(Boolean);
      if (validLoaded.length > 0) {
        const seen = new Set();
        const nextImages = validLoaded.filter((item) => {
          const key = `${item?.name || ''}:${item?.size || 0}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        }).slice(0, 20);
        if (isLegacySingleMode) {
          onImageSelect(nextImages[0] || null);
          return;
        }
        onImageSelect(nextImages);
      }
    });
  }, [isLegacySingleMode, onImageSelect]);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    dragCounter.current = 0;

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      handleFiles(files);
    }
  }, [handleFiles]);

  const handleImageUpload = (event) => {
    const files = event.target.files;
    if (files && files.length > 0) {
      handleFiles(files);
    }
    event.target.value = '';
  };

  const handleImprovePrompt = async () => {
    if (!advancedOptions.customPrompt || !advancedOptions.customPrompt.trim()) {
      return;
    }

    try {
      setIsImprovingPrompt(true);
      const improvedPrompt = await improvePrompt(advancedOptions.customPrompt, customApiKey);
      onOptionsChange({ customPrompt: improvedPrompt });
    } catch (error) {
      console.error('Failed to improve prompt:', error);
      // You could add a toast notification here
    } finally {
      setIsImprovingPrompt(false);
    }
  };

  return (
    <div className="h-full flex flex-col">
      <div className="p-4 border-b border-slate-200 flex items-center justify-between">
        <h2 className="text-sm font-bold flex items-center text-slate-900">
          <div className="p-1.5 rounded-lg bg-slate-100 mr-2">
            <Upload className="w-3.5 h-3.5 text-slate-700" />
          </div>
          Input Images
        </h2>
        {selectedImageList.length > 0 && (
          <button
            type="button"
            onClick={clearSelectedImages}
            className="rounded-lg border px-2.5 py-1 text-[10px] font-bold transition-colors border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          >
            Clear All
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Image Upload Area */}
        <div 
          className={`border-2 border-dashed rounded-2xl transition-all duration-200 cursor-pointer relative overflow-hidden group min-h-[160px] flex items-center justify-center ${
            isDragging 
              ? 'border-gray-400 bg-gray-100'
              : selectedImageList.length > 0
                ? 'border-slate-200 bg-slate-50/50'
                : 'border-slate-200 hover:border-slate-300 bg-slate-50 hover:bg-slate-100'
          }`}
          onClick={() => fileInputRef.current?.click()}
          onDragEnter={handleDragEnter}
          onDragLeave={handleDragLeave}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
        >
          {selectedImageList.length > 0 ? (
            <div className="p-4 w-full">
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-4 xl:grid-cols-5">
                {selectedImageList.map((image, index) => (
                  <div key={`${image.name}-${image.size}-${index}`} className="relative group/item aspect-square">
                    <img
                      src={image.preview}
                      alt={image.name || 'Selected product'}
                      className="w-full h-full rounded-lg object-cover ring-1 ring-slate-200"
                    />
                    <button
                      type="button"
                      onClick={(event) => removeSelectedImageAt(index, event)}
                      className="absolute -right-1.5 -top-1.5 rounded-full bg-slate-900 border border-white text-white p-0.5 opacity-0 group-hover/item:opacity-100 transition-opacity shadow-sm"
                      title="Remove image"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                {selectedImageList.length < 20 && (
                  <div className="aspect-square flex items-center justify-center rounded-lg border-2 border-dashed border-slate-200 hover:border-slate-400 hover:bg-slate-100 transition-colors">
                    <Upload className="w-5 min-w-5 h-5 text-slate-400" />
                  </div>
                )}
              </div>
              <div className="mt-4 text-center">
                <p className="text-[11px] font-bold text-slate-500">
                  {selectedImageList.length} of 20 images selected • {(selectedImageList.reduce((total, item) => total + (item.size || 0), 0) / (1024 * 1024)).toFixed(1)} MB
                </p>
              </div>
            </div>
          ) : (
            <div className="text-center p-6">
              <div className="w-12 h-12 mx-auto rounded-xl flex items-center justify-center mb-3 bg-slate-100">
                <Image className="w-6 h-6 text-slate-400" />
              </div>
              <p className="text-sm font-bold text-slate-700">
                Drop Product Images
              </p>
              <p className="text-[11px] mt-1 text-slate-500">
                PNG, JPG or WebP (Max 20)
              </p>
            </div>
          )}

          {isDragging && (
            <div className="absolute inset-0 bg-slate-900/60 flex items-center justify-center">
              <div className="text-center text-white">
                <Upload className="w-8 h-8 mx-auto mb-2 animate-bounce" />
                <p className="font-bold text-sm">Release to Add</p>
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

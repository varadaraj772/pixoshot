'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Coins, Download, Grid, List, LogIn, PanelLeftClose, PanelLeftOpen, RotateCcw, Search, X } from 'lucide-react';
import Link from 'next/link';
import JSZip from 'jszip';

import ImageUploadPanel from '../../components/ImageUploadPanel';
import GenerationSettings from '../../components/GenerationSettings';
import ImageGallery from '../../components/ImageGallery';
import PreviewModal from '../../components/PreviewModal';
import DailyLimitModal from '../../components/DailyLimitModal';

import { useApi } from '../../hooks/useApi';
import { useAuth } from '../../contexts/AuthContext';
import { useStudio } from '../../contexts/StudioContext';
import apiService from '../../services/apiService';
import { fetchConfiguredProviders, getProviderForModel } from '../../lib/providerKeys';
import { track } from '../../lib/telemetry';

const RESOLUTION_OPTIONS = ['512', '1K', '2K', '4K'];
const MODEL_OPTIONS = [
  { value: 'gemini-3.1-flash-image-preview', label: 'Nano Banana 2' },
  { value: 'gemini-3-pro-image-preview', label: 'Nano Banana Pro' },
  { value: 'flux-2-pro', label: 'FLUX.2 Pro' },
  { value: 'gpt-image-1', label: 'GPT Image 1' }
];
const ASPECT_RATIO_OPTIONS = [
  { value: '1:1', label: '1:1 Square' },
  { value: '4:5', label: '4:5 Portrait' },
  { value: '9:16', label: '9:16 Vertical' },
  { value: '3:4', label: '3:4 Portrait' },
  { value: '2:3', label: '2:3 Portrait' },
  { value: '16:9', label: '16:9 Landscape' },
  { value: '3:2', label: '3:2 Landscape' },
  { value: '4:3', label: '4:3 Standard' }
];

const PRESET_LABELS = {
  amazon_main: 'Amazon main image',
  infographic: 'infographic',
  amazon_lifestyle: 'lifestyle image',
  shopify_hero: 'Shopify hero image',
  studio: 'studio image',
};

const classifyGenerationError = (raw) => {
  const message = String(raw || '').trim();
  const lower = message.toLowerCase();
  if (lower.includes('insufficient credits') || lower.includes('top up')) {
    return { title: 'Out of credits', message, action: 'credits' };
  }
  if (lower.includes('authentication required') || lower.includes('sign in')) {
    return { title: 'Sign in to continue', message, action: 'signin' };
  }
  if (lower.includes('api key')) {
    return { title: 'API key needed', message, action: 'key' };
  }
  if (lower.includes('too large') || lower.includes('file size')) {
    return { title: 'Image is too large', message, action: 'input' };
  }
  return { title: 'Generation didn’t finish', message, action: 'retry' };
};

const GeneratePageClient = () => {
  const { isAuthenticated } = useAuth();
  const { generatedImages, addGeneratedImages, removeGeneratedImage, toggleImageFavorite, selectedTemplate, setSelectedTemplate, advancedOptions, setAdvancedOptions } = useStudio();
  const { isLoading, error, fetchTemplates, generateImages, improvePrompt } = useApi();

  const [templates, setTemplates] = useState([]);
  const [selectedInputImages, setSelectedInputImages] = useState([]);
  const [showPreview, setShowPreview] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);
  const [showDailyLimitModal, setShowDailyLimitModal] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(true);
  const [configuredProviders, setConfiguredProviders] = useState({ gemini: false, bfl: false, openai: false });
  const [viewMode, setViewMode] = useState('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [sortBy, setSortBy] = useState('date_desc');
  const [filterResolution, setFilterResolution] = useState('all');
  const [filterModel, setFilterModel] = useState('all');
  const [filterAspectRatio, setFilterAspectRatio] = useState('all');
  const [selectedImages, setSelectedImages] = useState(new Set());
  const [toast, setToast] = useState(null);
  const [generationError, setGenerationError] = useState(null);
  const [batchProgress, setBatchProgress] = useState({ current: 0, total: 0, isProcessing: false });
  const [userTemplates, setUserTemplates] = useState([]);
  const toastTimerRef = useRef(null);

  const getResolutionScore = useCallback((resolution) => {
    const value = String(resolution || '').toUpperCase();
    if (value === '512') return 512;
    if (value === '1K') return 1024;
    if (value === '2K') return 2048;
    if (value === '4K') return 4096;
    const numeric = parseInt(value, 10);
    return Number.isFinite(numeric) ? numeric : 0;
  }, []);

  const goToSignup = useCallback(() => {
    const next = `${window.location.pathname}${window.location.search}`;
    window.location.assign(`/signup?next=${encodeURIComponent(next)}`);
  }, []);

  const showToast = useCallback((message, variant = 'info') => {
    setToast({ message, variant });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  useEffect(() => {
    if (!batchProgress.isProcessing) {
      setElapsedSeconds(0);
      return undefined;
    }
    const timer = window.setInterval(() => {
      setElapsedSeconds((value) => value + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [batchProgress.isProcessing]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.innerWidth < 1024) {
      setControlsOpen(false);
    }
    fetchConfiguredProviders()
      .then((configured) => setConfiguredProviders(configured))
      .catch(() => {});
    const params = new URLSearchParams(window.location.search);
    const requestedPreset = params.get('preset');
    if (requestedPreset && ['studio', 'amazon_main', 'amazon_lifestyle', 'infographic', 'shopify_hero'].includes(requestedPreset)) {
      setAdvancedOptions({ preset: requestedPreset });
      if (params.get('from') === 'checker') {
        showToast('Upload the photo you checked - we will make it Amazon-ready.', 'info');
        track('checker_to_studio', {});
      }
    }
  }, [setAdvancedOptions, showToast]);

  useEffect(() => {
    let active = true;
    const loadTemplates = async () => {
      try {
        const defaultTemplates = await fetchTemplates();
        let combined = [...defaultTemplates];
        
        if (isAuthenticated) {
          const userTemps = await apiService.getUserTemplates();
          const userTempsArr = Array.isArray(userTemps) ? userTemps : [];
          setUserTemplates(userTempsArr);
          combined = [...combined, ...userTempsArr];
        }
        
        if (active) setTemplates(combined);
      } catch (_err) {
        showToast('Failed to load templates', 'error');
      }
    };
    loadTemplates();
    return () => {
      active = false;
    };
  }, [fetchTemplates, showToast, isAuthenticated]);

  const resolutionOptions = RESOLUTION_OPTIONS;
  const modelOptions = MODEL_OPTIONS;
  const aspectRatioOptions = ASPECT_RATIO_OPTIONS;

  const filteredImages = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const filtered = generatedImages.filter((image) => {
      if (favoritesOnly && !image.isFavorite) return false;
      if (filterResolution !== 'all' && (image.resolution || '') !== filterResolution) return false;
      if (filterModel !== 'all' && (image.model || '') !== filterModel) return false;
      if (filterAspectRatio !== 'all' && (image.aspectRatio || image.aspect_ratio || '') !== filterAspectRatio) return false;
      if (!query) return true;
      return `${image.template || ''} ${image.originalImageName || ''}`.toLowerCase().includes(query);
    });
    const sorted = [...filtered];
    if (sortBy === 'date_asc' || sortBy === 'date_desc') {
      sorted.sort((a, b) => {
        const left = new Date(a.timestamp || a.createdAt || 0).getTime();
        const right = new Date(b.timestamp || b.createdAt || 0).getTime();
        return sortBy === 'date_asc' ? left - right : right - left;
      });
    } else if (sortBy === 'resolution_asc' || sortBy === 'resolution_desc') {
      sorted.sort((a, b) => {
        const left = getResolutionScore(a.resolution);
        const right = getResolutionScore(b.resolution);
        return sortBy === 'resolution_asc' ? left - right : right - left;
      });
    }
    return sorted;
  }, [
    favoritesOnly,
    filterAspectRatio,
    filterModel,
    filterResolution,
    generatedImages,
    getResolutionScore,
    searchQuery,
    sortBy
  ]);

  const handleGenerate = useCallback(async () => {
    if (batchProgress.isProcessing) return;
    if (!selectedInputImages.length) {
      showToast('Please upload at least one product image first', 'warning');
      return;
    }

    const provider = getProviderForModel(advancedOptions.model);
    const hasProviderKey = Boolean(configuredProviders[provider]);
    const presetRequiresAccount = advancedOptions.preset === 'amazon_main' || advancedOptions.preset === 'infographic';
    if (!isAuthenticated && (presetRequiresAccount || !hasProviderKey)) {
      goToSignup();
      return;
    }

    try {
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        setControlsOpen(false);
      }
      const preset = advancedOptions.preset || 'studio';
      setGenerationError(null);
      track('generation_started', {
        preset,
        model: advancedOptions.model,
        inputs: selectedInputImages.length,
      });
      setBatchProgress({ current: 0, total: selectedInputImages.length, isProcessing: true });
      const isDeterministic = preset === 'amazon_main' || preset === 'infographic';
      const outputCount = isDeterministic
        ? 1
        : Math.max(1, Math.min(Number.parseInt(advancedOptions.outputCount, 10) || 1, 3));

      // Batch processing: chunk inputs into groups of 3 to avoid timeouts.
      const CHUNK_SIZE = 3;
      const chunks = [];
      for (let i = 0; i < selectedInputImages.length; i += CHUNK_SIZE) {
        chunks.push(selectedInputImages.slice(i, i + CHUNK_SIZE));
      }

      const allNormalizedImages = [];
      let processedCount = 0;

      for (const chunk of chunks) {
        const options = {
          template_id: selectedTemplate,
          preset,
          use_custom_prompt: advancedOptions.useCustomPrompt,
          custom_prompt: advancedOptions.customPrompt,
          image_count: outputCount,
          aspect_ratio: preset === 'amazon_main' ? '1:1' : advancedOptions.aspectRatio,
          resolution: preset === 'amazon_main' ? '1K' : (advancedOptions.resolution || '1K'),
          image_quality: advancedOptions.imageQuality,
          model: advancedOptions.model,
          background_color: advancedOptions.backgroundColor || 'white',
          infographic_headline: advancedOptions.infographicHeadline,
          infographic_subheadline: advancedOptions.infographicSubheadline,
          infographic_bullets: advancedOptions.infographicBullets,
          infographic_accent: advancedOptions.infographicAccent,
        };

        const inputFiles = chunk.map((item) => item?.file).filter(Boolean);
        const newImages = await generateImages(inputFiles, options);

        if (newImages && newImages.length > 0) {
          const timestamp = new Date().toISOString();
          const generationIdBase = Date.now();

          const normalized = newImages.map((img, index) => {
            const sourceInputIndex = Number.isFinite(img?.source_input_index) ? img.source_input_index : 0;
            const sourceImage = chunk[sourceInputIndex] || chunk[0];
            const sourceBaseName = (sourceImage?.name || `input-${processedCount + sourceInputIndex + 1}`).replace(/\.[^/.]+$/, '');
            const imagePreset = img.preset || preset;
            const suffix = imagePreset === 'amazon_main'
              ? 'amazon_main'
              : imagePreset === 'infographic'
                ? 'infographic'
                : imagePreset === 'amazon_lifestyle'
                  ? `lifestyle_${index + 1}`
                  : imagePreset === 'shopify_hero'
                    ? `shopify_hero_${index + 1}`
                    : `${selectedTemplate}_${index + 1}`;
            const imageName = `${sourceBaseName}_${suffix}`;
            const extension = String(img.url || '').startsWith('data:image/jpeg') ? 'jpg' : 'png';

            return {
              id: `img_${generationIdBase}_${processedCount}_${index}`,
              url: img.url,
              template: img.template || selectedTemplate,
              template_id: img.template_id || selectedTemplate,
              preset: imagePreset,
              aspectRatio: img.aspect_ratio || advancedOptions.aspectRatio,
              aspect_ratio: img.aspect_ratio || advancedOptions.aspectRatio,
              resolution: img.resolution || advancedOptions.resolution || '1K',
              quality: advancedOptions.imageQuality,
              model: img.model || advancedOptions.model,
              width: img.width || null,
              height: img.height || null,
              bytes: img.bytes || null,
              isFavorite: false,
              timestamp,
              name: imageName,
              exportName: img.export_name || `${imageName}.${extension}`,
              originalImageName: imageName,
              sourceImageName: sourceImage?.name || 'uploaded_image.jpg'
            };
          });

          allNormalizedImages.push(...normalized);

          // Save incrementally so the gallery updates while a batch runs.
          await addGeneratedImages(normalized);
        }

        processedCount += chunk.length;
        setBatchProgress(prev => ({ ...prev, current: processedCount }));
      }

      if (allNormalizedImages.length === 0) {
        throw new Error('No images were generated');
      }

      showToast(`Batch complete: Generated ${allNormalizedImages.length} image(s)`, 'success');
      track('generation_succeeded', {
        preset,
        outputs: allNormalizedImages.length,
      });
    } catch (err) {
      const message = err?.message || '';
      const classified = classifyGenerationError(message);
      track('generation_failed', { action: classified.action, title: classified.title });
      if (message.includes('Insufficient credits') || message.includes('Daily generation limit reached')) {
        setShowDailyLimitModal(true);
      } else {
        setGenerationError(classified);
      }
    } finally {
      setBatchProgress({ current: 0, total: 0, isProcessing: false });
    }
  }, [addGeneratedImages, advancedOptions, batchProgress.isProcessing, generateImages, goToSignup, isAuthenticated, selectedInputImages, selectedTemplate, showToast]);

  const handleToggleFavorite = useCallback(async (imageId) => {
    const success = await toggleImageFavorite(imageId);
    if (!success) {
      showToast('Failed to update favorite. Please try again.', 'error');
    }
  }, [showToast, toggleImageFavorite]);

  const handleDownloadImage = useCallback(async (image) => {
    try {
      const response = await fetch(image.url);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const baseName = (image?.originalImageName || image?.name || `pixoshot-${image?.template || 'image'}`).trim();
      const extension = blob.type === 'image/png'
        ? 'png'
        : blob.type === 'image/webp'
          ? 'webp'
          : 'jpg';
      a.download = image?.exportName || `${baseName}.${extension}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (_err) {
      showToast('Failed to download image', 'error');
    }
  }, [showToast]);

  const handleDownloadAllAsZip = useCallback(async () => {
    if (filteredImages.length === 0) return;
    
    try {
      showToast('Preparing ZIP archive...', 'info');
      const zip = new JSZip();
      const folder = zip.folder('pixoshot_export');
      const manifest = ['Pixoshot export', `Created: ${new Date().toISOString()}`, ''];

      const downloadPromises = filteredImages.map(async (image, index) => {
        const response = await fetch(image.url);
        const blob = await response.blob();
        const extension = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
        const fileName = image.exportName || `${image.originalImageName || `pixoshot_${index + 1}`}.${extension}`;
        folder.file(fileName, blob);
        manifest.push(`${fileName} - ${image.preset || image.template || 'image'}`);
      });

      await Promise.all(downloadPromises);
      folder.file('README.txt', manifest.join('\n'));
      const content = await zip.generateAsync({ type: 'blob' });
      const url = window.URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pixoshot_export_${new Date().getTime()}.zip`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      showToast('ZIP download started', 'success');
    } catch (err) {
      console.error('ZIP failed:', err);
      showToast('Failed to create ZIP archive', 'error');
    }
  }, [filteredImages, showToast]);

  const handleDeleteImage = useCallback(async (imageOrId, options = {}) => {
    const { skipConfirm = false } = options;
    const image = typeof imageOrId === 'string'
      ? generatedImages.find((img) => img.id === imageOrId)
      : imageOrId;
    const imageId = image?.id || imageOrId;
    if (!imageId) return;

    if (!skipConfirm && !confirm('Are you sure you want to delete this image?')) return;
    removeGeneratedImage(imageId);
  }, [generatedImages, removeGeneratedImage]);

  const activeTemplate = useMemo(
    () => templates.find((item) => item.id === selectedTemplate),
    [selectedTemplate, templates]
  );


  const toastStyles = {
    success: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    error: 'bg-rose-50 border-rose-200 text-rose-900',
    warning: 'bg-amber-50 border-amber-200 text-amber-900',
    info: 'bg-slate-50 border-slate-200 text-slate-900'
  };

  return (
    <div className="h-full">
      {toast && (
        <div className="fixed right-4 top-20 z-[120]">
          <div className={`max-w-xs rounded-xl border px-4 py-3 text-sm font-medium ${toastStyles[toast.variant] || toastStyles.info}`}>
            {toast.message}
          </div>
        </div>
      )}

      {/* Full-bleed Studio Workspace */}
      <div className="relative flex flex-col lg:h-[calc(100vh-3rem)] lg:flex-row">
        
        {/* Collapsible Side Toolbar / Drawer */}
        <button
          type="button"
          onClick={() => setControlsOpen(false)}
          tabIndex={controlsOpen ? 0 : -1}
          className={`fixed inset-0 z-40 bg-zinc-950/35 transition-opacity duration-200 ease-out lg:hidden ${
            controlsOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
          }`}
          aria-label="Close controls drawer"
        />
        <aside
          aria-hidden={!controlsOpen}
          className={`fixed inset-y-0 left-0 z-50 shrink-0 overflow-hidden bg-white transition-all duration-200 ease-out lg:static lg:z-auto lg:h-full ${
            controlsOpen
              ? 'pointer-events-auto w-[340px] max-w-[90vw] translate-x-0 border-r border-zinc-200 opacity-100 lg:w-[372px]'
              : 'pointer-events-none w-[340px] max-w-[90vw] -translate-x-full border-r-0 opacity-0 lg:w-0 lg:translate-x-0'
          }`}
        >
          <div className="flex h-full w-[340px] max-w-[90vw] flex-col lg:w-[372px]">
            <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-2 lg:hidden">
              <span className="text-sm font-semibold text-zinc-950">Controls</span>
              <button
                type="button"
                onClick={() => setControlsOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 text-zinc-700"
                aria-label="Close controls"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="shrink-0 border-b border-zinc-200">
              <ImageUploadPanel
                selectedImages={selectedInputImages}
                onImageSelect={setSelectedInputImages}
              />
            </div>

            <div className="flex-1 min-h-0 overflow-hidden">
              <GenerationSettings
                advancedOptions={advancedOptions}
                onOptionsChange={setAdvancedOptions}
                onGenerate={handleGenerate}
                isGenerating={isLoading || batchProgress.isProcessing}
                improvePrompt={improvePrompt}
                customApiKey=""
                hasSelectedImages={selectedInputImages.length > 0}
                selectedTemplate={selectedTemplate}
                templates={templates}
                onSelectTemplate={setSelectedTemplate}
              />
            </div>
          </div>
        </aside>

        {/* Right Main Studio Canvas */}
        <main className="flex min-h-[calc(100vh-3rem)] min-w-0 flex-1 flex-col overflow-hidden bg-zinc-50 lg:h-full">
          {/* Canvas Toolbar */}
          <div className="flex shrink-0 flex-col gap-3 border-b border-zinc-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-start sm:gap-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setControlsOpen((prev) => !prev)}
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                  aria-label={controlsOpen ? 'Hide controls' : 'Show controls'}
                >
                  {controlsOpen ? (
                    <PanelLeftClose className="h-4 w-4" />
                  ) : (
                    <PanelLeftOpen className="h-4 w-4" />
                  )}
                  <span>Controls</span>
                </button>
                <h1 className="text-sm font-semibold text-zinc-950">Canvas</h1>
                <span className="font-mono text-xs font-medium text-zinc-500">
                  ({filteredImages.length})
                </span>
              </div>
              {filteredImages.length > 0 && (
                <button
                  onClick={handleDownloadAllAsZip}
                  className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-600 px-3 text-sm font-semibold text-white transition hover:bg-emerald-700 sm:hidden"
                  title="Download all as ZIP"
                >
                  <Download className="h-4 w-4" />
                  ZIP
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[160px] flex-1 sm:w-52 sm:flex-initial">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter outputs..."
                  className="h-10 w-full rounded-lg border border-zinc-200 bg-zinc-50 pl-9 pr-3 text-sm text-zinc-900 outline-none focus:border-zinc-400 focus:bg-white"
                />
              </div>

              <button
                onClick={() => setFavoritesOnly(!favoritesOnly)}
                className={`min-h-10 rounded-lg border px-3 text-sm font-medium transition-colors ${
                  favoritesOnly
                    ? 'border-zinc-900 bg-zinc-900 text-white'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                }`}
              >
                Favorites
              </button>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="h-10 rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-700 outline-none focus:border-zinc-400"
              >
                <option value="date_desc">Newest First</option>
                <option value="date_asc">Oldest First</option>
              </select>

              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Grid view"
                className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border transition-colors ${
                  viewMode === 'grid' ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                }`}
              >
                <Grid className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-label="List view"
                className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border transition-colors ${
                  viewMode === 'list' ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                }`}
              >
                <List className="h-4 w-4" />
              </button>

              {filteredImages.length > 0 && (
                <button
                  onClick={handleDownloadAllAsZip}
                  className="hidden min-h-10 items-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700 sm:inline-flex"
                  title="Download all as ZIP"
                >
                  <Download className="h-4 w-4" />
                  Export ZIP
                </button>
              )}
            </div>
          </div>

          {/* Studio Stage */}
          <div className="relative flex-1 overflow-hidden bg-zinc-50">
            {filteredImages.length === 0 && !isLoading && !batchProgress.isProcessing && !generationError && selectedInputImages.length > 0 ? (
              <div className="flex h-full flex-col items-center justify-center p-6 text-center">
                <div className="w-full max-w-lg rounded-xl border border-zinc-200 bg-white p-6">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {selectedInputImages.slice(0, 6).map((item, idx) => (
                      <div key={`${item.name}-${idx}`} className="aspect-square overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50">
                        <img src={item.preview} alt={item.name || 'Uploaded product'} className="h-full w-full object-cover" />
                      </div>
                    ))}
                  </div>
                  <h2 className="mt-4 text-base font-semibold text-zinc-950">
                    {selectedInputImages.length} product photo{selectedInputImages.length > 1 ? 's' : ''} ready
                  </h2>
                  <p className="mt-1 text-sm text-zinc-600">
                    Preset: {PRESET_LABELS[advancedOptions.preset] || 'Studio'}
                  </p>
                  <button
                    type="button"
                    onClick={handleGenerate}
                    className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-6 text-sm font-semibold text-white hover:bg-emerald-700"
                  >
                    Create {PRESET_LABELS[advancedOptions.preset] || 'image'}
                  </button>
                </div>
              </div>
            ) : (
              <ImageGallery
                images={filteredImages}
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
                isGenerating={isLoading}
                showFavorite={false}
                showPreview={false}
                showName={false}
              />
            )}
              
              {batchProgress.isProcessing && (
                <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/95 p-6 text-center">
                  <div className="w-full max-w-sm">
                    <div className="mb-6">
                      <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-zinc-200 border-t-zinc-900" />
                    </div>
                    <div className="mb-4 space-y-1">
                      <h3 className="text-base font-semibold text-zinc-950">
                        Generating {PRESET_LABELS[advancedOptions.preset] || 'studio image'}
                      </h3>
                      <p className="font-mono text-xs text-zinc-500">
                        {batchProgress.current === 0
                          ? 'Preparing your image...'
                          : `${batchProgress.current} of ${batchProgress.total} complete`}
                      </p>
                    </div>
                    <p className="text-sm leading-relaxed text-zinc-600">
                      This usually takes 20-60 seconds.
                      {elapsedSeconds > 0 ? ` Elapsed: ${elapsedSeconds}s.` : ''}
                    </p>
                    <div className="mt-6 h-2 w-full overflow-hidden rounded-full bg-zinc-200">
                      <div
                        className="h-full bg-emerald-600 transition-all duration-700 ease-out"
                        style={{
                          width: `${batchProgress.current === 0 ? 8 : (batchProgress.current / Math.max(1, batchProgress.total)) * 100}%`,
                        }}
                      />
                    </div>
                    <p className="mt-4 text-xs text-zinc-500">
                      Credits are only used after an image is created.
                    </p>
                  </div>
                </div>
              )}

              {generationError && !batchProgress.isProcessing && (
                <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/95 p-6 text-center">
                  <div className="relative w-full max-w-sm rounded-xl border border-red-200 bg-white p-6">
                    <button
                      type="button"
                      onClick={() => setGenerationError(null)}
                      className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                      aria-label="Dismiss error"
                    >
                      <X className="h-4 w-4" />
                    </button>
                    <div className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-red-50">
                      <AlertCircle className="h-5 w-5 text-red-600" />
                    </div>
                    <h3 className="text-base font-semibold text-zinc-950">
                      {generationError.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                      {generationError.message}
                    </p>
                    <p className="mt-3 text-xs font-semibold text-emerald-700">
                      You were not charged for this attempt.
                    </p>
                    <div className="mt-5 flex flex-col gap-2">
                      {generationError.action === 'signin' ? (
                        <button
                          type="button"
                          onClick={goToSignup}
                          className="flex min-h-10 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700"
                        >
                          <LogIn className="h-4 w-4" /> Sign in to continue
                        </button>
                      ) : generationError.action === 'key' ? (
                        <button
                          type="button"
                          onClick={() => {
                            setGenerationError(null);
                            goToSignup();
                          }}
                          className="flex min-h-10 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700"
                        >
                          <LogIn className="h-4 w-4" /> Add your API key
                        </button>
                      ) : generationError.action === 'credits' ? (
                        <Link
                          href="/pricing"
                          className="flex min-h-10 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700"
                        >
                          <Coins className="h-4 w-4" /> Buy credits
                        </Link>
                      ) : null}
                      <button
                        type="button"
                        onClick={handleGenerate}
                        className="flex min-h-10 items-center justify-center gap-2 rounded-lg border border-zinc-300 bg-white px-4 text-sm font-semibold text-zinc-800 hover:bg-zinc-50"
                      >
                        <RotateCcw className="h-4 w-4" /> Try again
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
        </main>

      </div>

      {showPreview && (
        <PreviewModal image={previewImage} onClose={() => setShowPreview(false)} />
      )}

      <DailyLimitModal
        isOpen={showDailyLimitModal}
        onClose={() => setShowDailyLimitModal(false)}
        onGoToSettings={() => {
          setShowDailyLimitModal(false);
          window.location.href = '/pricing';
        }}
      />
    </div>
  );
};

export default GeneratePageClient;

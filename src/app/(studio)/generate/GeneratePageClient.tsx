'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Download,
  Grid,
  Key,
  List,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import Link from 'next/link';
import JSZip from 'jszip';

import ImageUploadPanel from '../../components/ImageUploadPanel';
import GenerationSettings from '../../components/GenerationSettings';
import ImageGallery from '../../components/ImageGallery';
import StudioWelcome from '../../components/StudioWelcome';
import PreviewModal from '../../components/PreviewModal';
import EditingSessionPanel from '../../components/editor/EditingSessionPanel';

import { useApi } from '../../hooks/useApi';
import { useStudio } from '../../contexts/StudioContext';
import { EMPTY_CONFIGURED, fetchConfiguredProviders } from '../../lib/providerKeys';
import { estimateImageCostUsd } from '../../lib/pricing';
import { LISTING_PACK, OUTPUT_PRESETS, SOCIAL_PACK, getOutputPreset } from '../../lib/presets';
import type { PackId } from '../../components/GenerationSettings';
import { track } from '../../lib/telemetry';
import { upscaleImage, type UpscaleTarget } from '../../services/upscaleService';
import type { SortOrder, ToastMessage, ToastVariant, ViewMode } from '../../../types/common';
import type {
  BatchProgressState,
  ClassifiedGenerationError,
  GenerateImagesOptions,
  TemplateItem,
} from '../../../types/generation';
import type { GeneratedImageRecord, UploadedImageItem } from '../../../types/images';
import type {
  AspectRatio,
  ConfiguredProvidersMap,
  GenerationPreset,
  ModelDefinition,
  ResolutionTier,
} from '../../../types/providers';

const PRESET_LABELS: Record<GenerationPreset, string> = {
  amazon_main: 'Amazon main image',
  infographic: 'infographic',
  amazon_lifestyle: 'lifestyle image',
  shopify_hero: 'Shopify hero image',
  studio: 'studio image',
  ebay_main: 'eBay main image',
  walmart_main: 'Walmart main image',
  etsy_listing: 'Etsy listing image',
  social_feed: 'Instagram feed image',
  social_story: 'story image',
  pinterest_pin: 'Pinterest pin',
  web_banner: 'web banner',
};

const VALID_PRESETS = new Set<string>([
  'studio',
  'amazon_main',
  'amazon_lifestyle',
  'infographic',
  'shopify_hero',
  ...OUTPUT_PRESETS.map((preset) => preset.id),
]);

/** One-click listing pack: the standard image set for a marketplace listing. */
const PACKS: Record<PackId, readonly GenerationPreset[]> = {
  listing: LISTING_PACK,
  social: SOCIAL_PACK,
};

/** Presets the server post-processes to an exact size, so the UI does not send ratio or resolution. */
const MARKETPLACE_PRESETS = new Set<string>([
  'amazon_main',
  'infographic',
  'shopify_hero',
  ...OUTPUT_PRESETS.map((preset) => preset.id),
]);

/** Model resolution a preset is generated at. */
/** Only send options the selected model declares, so stale values from another model are dropped. */
const modelOptionValues = (
  model: { options?: { id: string }[] } | undefined,
  values: Record<string, string | number | boolean> | undefined,
): Record<string, string | number | boolean> | undefined => {
  if (!model?.options?.length || !values) return undefined;
  const allowed = new Set(model.options.map((option) => option.id));
  const picked = Object.fromEntries(Object.entries(values).filter(([key]) => allowed.has(key)));
  return Object.keys(picked).length > 0 ? picked : undefined;
};

const presetResolution = (preset: string, supported: readonly string[]): string => {
  const wanted = getOutputPreset(preset)?.resolution ?? '2K';
  return supported.includes(wanted) ? wanted : supported.includes('2K') ? '2K' : '1K';
};

const classifyGenerationError = (raw: unknown): ClassifiedGenerationError => {
  const message = String(raw || '').trim();
  const lower = message.toLowerCase();
  if (lower.includes('api key')) {
    return { title: 'API key needed', message, action: 'key' };
  }
  if (lower.includes('too large') || lower.includes('file size')) {
    return { title: 'Image is too large', message, action: 'input' };
  }
  return { title: 'Generation didn’t finish', message, action: 'retry' };
};

const GeneratePageClient = () => {
  const {
    generatedImages,
    addGeneratedImages,
    removeGeneratedImage,
    toggleImageFavorite,
    selectedTemplate,
    setSelectedTemplate,
    advancedOptions,
    setAdvancedOptions,
  } = useStudio();
  const { isLoading, fetchModels, fetchTemplates, generateImages, improvePrompt } = useApi();

  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [models, setModels] = useState<ModelDefinition[]>([]);
  const [modelsLoading, setModelsLoading] = useState(true);
  const [modelsError, setModelsError] = useState<string | null>(null);
  const [studioMode, setStudioMode] = useState<'batch' | 'session'>('batch');
  const [selectedInputImages, setSelectedInputImages] = useState<UploadedImageItem[]>([]);
  const [showPreview, setShowPreview] = useState(false);
  const [previewImage, setPreviewImage] = useState<GeneratedImageRecord | null>(null);
  const [controlsOpen, setControlsOpen] = useState(true);
  const [configuredProviders, setConfiguredProviders] = useState<ConfiguredProvidersMap>({ ...EMPTY_CONFIGURED });
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOrder>('date_desc');
  const [selectedImages, setSelectedImages] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [generationError, setGenerationError] = useState<ClassifiedGenerationError | null>(null);
  const [batchProgress, setBatchProgress] = useState<BatchProgressState>({
    current: 0,
    total: 0,
    isProcessing: false,
  });
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const getResolutionScore = useCallback((resolution: string | undefined): number => {
    const value = String(resolution || '').toUpperCase();
    if (value === '512') return 512;
    if (value === '1K') return 1024;
    if (value === '2K') return 2048;
    if (value === '4K') return 4096;
    if (value === '8K') return 8192;
    const numeric = Number.parseInt(value, 10);
    return Number.isFinite(numeric) ? numeric : 0;
  }, []);

  const showToast = useCallback((message: string, variant: ToastVariant = 'info') => {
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
    if (requestedPreset && VALID_PRESETS.has(requestedPreset)) {
      setAdvancedOptions({ preset: requestedPreset as GenerationPreset });
      if (params.get('from') === 'checker') {
        showToast('Upload the photo you checked - we will make it Amazon-ready.', 'info');
        track('checker_to_studio', {});
      }
    }
  }, [setAdvancedOptions, showToast]);

  useEffect(() => {
    let active = true;
    const loadRegistry = async () => {
      try {
        setModelsLoading(true);
        setModelsError(null);
        const registry = await fetchModels();
        if (active) {
          setModels(registry.models);
        }
      } catch (err) {
        if (active) {
          const message = err instanceof Error ? err.message : 'Failed to load model registry';
          setModelsError(message);
        }
      } finally {
        if (active) setModelsLoading(false);
      }
    };
    void loadRegistry();
    return () => {
      active = false;
    };
  }, [fetchModels]);

  useEffect(() => {
    let active = true;
    const loadTemplates = async () => {
      try {
        const defaultTemplates = await fetchTemplates();
        if (active) setTemplates(defaultTemplates);
      } catch {
        showToast('Failed to load templates', 'error');
      }
    };
    void loadTemplates();
    return () => {
      active = false;
    };
  }, [fetchTemplates, showToast]);

  const filteredImages = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const filtered = generatedImages.filter((image) => {
      if (favoritesOnly && !image.isFavorite) return false;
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
  }, [favoritesOnly, generatedImages, getResolutionScore, searchQuery, sortBy]);

  const runPresets = useCallback(
    async (presets: readonly GenerationPreset[]) => {
      if (batchProgress.isProcessing) return;
      if (!selectedInputImages.length) {
        showToast('Please upload at least one product image first', 'warning');
        return;
      }

      try {
        if (typeof window !== 'undefined' && window.innerWidth < 1024) {
          setControlsOpen(false);
        }
        const isPack = presets.length > 1;
        setGenerationError(null);
        track('generation_started', {
          preset: isPack ? 'listing_pack' : presets[0] ?? 'studio',
          model: advancedOptions.model,
          inputs: selectedInputImages.length,
        });
        setBatchProgress({
          current: 0,
          total: selectedInputImages.length * presets.length,
          isProcessing: true,
        });

        const activeModel = models.find(
          (m) => m.id === advancedOptions.model || m.api_model_id === advancedOptions.model
        );
        const supportsControls = Boolean(
          activeModel?.provider === 'gemini' && activeModel?.supports_multi_turn
        );
        const CHUNK_SIZE = 3;
        const chunks: UploadedImageItem[][] = [];
        for (let i = 0; i < selectedInputImages.length; i += CHUNK_SIZE) {
          chunks.push(selectedInputImages.slice(i, i + CHUNK_SIZE));
        }

        const allNormalizedImages: GeneratedImageRecord[] = [];
        let processedCount = 0;
        const failedPresets: string[] = [];

        for (const preset of presets) {
          const isMarketplace = MARKETPLACE_PRESETS.has(preset);
          const outputCount = isMarketplace || isPack
            ? 1
            : Math.max(1, Math.min(Number.parseInt(String(advancedOptions.outputCount), 10) || 1, 3));
          let presetCount = 0;

          for (const chunk of chunks) {
            const options: GenerateImagesOptions = {
              template_id: selectedTemplate,
              preset,
              use_custom_prompt: isPack ? false : advancedOptions.useCustomPrompt,
              custom_prompt: advancedOptions.customPrompt,
              image_count: outputCount,
              aspect_ratio: isMarketplace || isPack ? ((getOutputPreset(preset)?.ratio ?? '1:1') as AspectRatio) : advancedOptions.aspectRatio,
              resolution: isMarketplace || isPack ? (presetResolution(preset, activeModel?.supported_resolutions ?? ['1K']) as ResolutionTier) : advancedOptions.resolution || '1K',
              image_quality: advancedOptions.imageQuality,
              model: advancedOptions.model,
              background_color: advancedOptions.backgroundColor || 'white',
              infographic_headline: advancedOptions.infographicHeadline,
              infographic_subheadline: advancedOptions.infographicSubheadline,
              infographic_bullets: advancedOptions.infographicBullets,
              infographic_accent: advancedOptions.infographicAccent,
              ...(supportsControls && advancedOptions.thinkingLevel
                ? { thinking_level: advancedOptions.thinkingLevel }
                : {}),
              ...(supportsControls && advancedOptions.grounding ? { grounding: true } : {}),
              ...(modelOptionValues(activeModel, advancedOptions.modelOptions) ? { model_options: modelOptionValues(activeModel, advancedOptions.modelOptions) } : {}),
            };

            const inputFiles = chunk.map((item) => item.file);
            let newImages: GeneratedImageRecord[] = [];
            try {
              newImages = await generateImages(inputFiles, options);
            } catch (err) {
              // In a pack, one failing preset should not discard the images already made.
              if (!isPack || allNormalizedImages.length === 0 && presets.indexOf(preset) === 0) throw err;
              failedPresets.push(PRESET_LABELS[preset] || preset);
            }

            if (newImages && newImages.length > 0) {
              const timestamp = new Date().toISOString();
              const generationIdBase = Date.now();

              const normalized: GeneratedImageRecord[] = newImages.map((img, index) => {
                const sourceInputIndex = Number.isFinite(img?.source_input_index)
                  ? (img.source_input_index as number)
                  : 0;
                const sourceImage = chunk[sourceInputIndex] ?? chunk[0];
                const sourceBaseName = (
                  sourceImage?.name || `input-${presetCount + sourceInputIndex + 1}`
                ).replace(/\.[^/.]+$/, '');
                const imagePreset = img.preset || preset;
                const suffix =
                  getOutputPreset(String(imagePreset))
                    ? String(imagePreset)
                    : imagePreset === 'amazon_main'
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
                  id: `img_${generationIdBase}_${preset}_${presetCount}_${index}`,
                  url: img.url,
                  template: img.template || selectedTemplate,
                  template_id: img.template_id || selectedTemplate,
                  preset: imagePreset,
                  aspectRatio: img.aspect_ratio || advancedOptions.aspectRatio,
                  aspect_ratio: img.aspect_ratio || advancedOptions.aspectRatio,
                  resolution: img.resolution || advancedOptions.resolution || '1K',
                  quality: advancedOptions.imageQuality,
                  model: img.model || advancedOptions.model,
                  width: img.width ?? null,
                  height: img.height ?? null,
                  bytes: img.bytes ?? null,
                  isFavorite: false,
                  timestamp,
                  name: imageName,
                  exportName: img.export_name || `${imageName}.${extension}`,
                  originalImageName: imageName,
                  sourceImageName: sourceImage?.name || 'uploaded_image.jpg',
                  ...(img.qa ? { qa: img.qa } : {}),
                };
              });

              allNormalizedImages.push(...normalized);
              await addGeneratedImages(normalized);
            }

            presetCount += chunk.length;
            processedCount += chunk.length;
            setBatchProgress((prev) => ({ ...prev, current: processedCount }));
          }
        }

        if (allNormalizedImages.length === 0) {
          throw new Error('No images were generated');
        }

        const failedNote = failedPresets.length ? ` (${failedPresets.join(', ')} did not finish)` : '';
        showToast(
          `${isPack ? 'Listing pack' : 'Batch'} complete: ${allNormalizedImages.length} image(s)${failedNote}`,
          failedPresets.length ? 'warning' : 'success'
        );
        track('generation_succeeded', {
          preset: isPack ? 'listing_pack' : presets[0] ?? 'studio',
          outputs: allNormalizedImages.length,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : '';
        const classified = classifyGenerationError(message);
        track('generation_failed', { action: classified.action, title: classified.title });
        setGenerationError(classified);
      } finally {
        setBatchProgress({ current: 0, total: 0, isProcessing: false });
      }
    },
    [
      addGeneratedImages,
      advancedOptions,
      batchProgress.isProcessing,
      generateImages,
      models,
      selectedInputImages,
      selectedTemplate,
      showToast,
    ]
  );

  const handleGenerate = useCallback(
    () => runPresets([advancedOptions.preset || 'studio']),
    [advancedOptions.preset, runPresets]
  );

  const handleUseSample = useCallback(async () => {
    try {
      const response = await fetch('/showcase/original.jpeg');
      const blob = await response.blob();
      const file = new File([blob], 'sample-product.jpeg', { type: blob.type || 'image/jpeg' });
      const preview = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('read failed'));
        reader.readAsDataURL(file);
      });
      setSelectedInputImages([{ file, preview, name: file.name, size: file.size }]);
    } catch {
      showToast('Could not load the sample photo.', 'error');
    }
  }, [showToast]);

  const handleGeneratePack = useCallback((pack: PackId) => runPresets(PACKS[pack]), [runPresets]);

  const [upscalingId, setUpscalingId] = useState<string | null>(null);
  const handleUpscale = useCallback(
    async (image: GeneratedImageRecord, target: UpscaleTarget) => {
      if (upscalingId) return;
      try {
        setUpscalingId(image.id);
        showToast(`Upscaling to ${target}...`, 'info');
        const asset = await upscaleImage(image.url, target, String(image.model || advancedOptions.model));
        const base = image.originalImageName || image.name || 'pixoshot';
        const extension = asset.mime_type === 'image/jpeg' ? 'jpg' : 'png';
        const name = `${base}_${target.toLowerCase()}`;
        await addGeneratedImages([
          {
            ...image,
            id: `img_${Date.now()}_up_${target}`,
            url: asset.url,
            width: asset.width,
            height: asset.height,
            resolution: asset.width && asset.height ? `${asset.width}x${asset.height}` : target,
            template: `${image.template} (${target})`,
            isFavorite: false,
            timestamp: new Date().toISOString(),
            name,
            exportName: `${name}.${extension}`,
            originalImageName: name,
            qa: undefined,
          },
        ]);
        showToast(`Upscaled to ${target}`, 'success');
        track('upscale_succeeded', { target });
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Upscale failed', 'error');
      } finally {
        setUpscalingId(null);
      }
    },
    [addGeneratedImages, advancedOptions.model, showToast, upscalingId]
  );

  const activeModelDef = useMemo(
    () =>
      models.find((m) => m.id === advancedOptions.model || m.api_model_id === advancedOptions.model) ??
      models[0],
    [advancedOptions.model, models]
  );

  const costEstimates = useMemo(() => {
    const inputs = selectedInputImages.length;
    const modelId = activeModelDef?.id || advancedOptions.model;
    const supported = activeModelDef?.supported_resolutions ?? ['1K'];
    const preset = advancedOptions.preset || 'studio';
    const single = MARKETPLACE_PRESETS.has(preset)
      ? estimateImageCostUsd(modelId, presetResolution(preset, supported), inputs)
      : estimateImageCostUsd(
          modelId,
          advancedOptions.resolution || '1K',
          inputs * Math.max(1, Math.min(Number(advancedOptions.outputCount) || 1, 3))
        );
    const packs = {} as Record<PackId, { cost: number | null; images: number }>;
    for (const id of Object.keys(PACKS) as PackId[]) {
      let total: number | null = 0;
      for (const item of PACKS[id]) {
        const part = estimateImageCostUsd(modelId, presetResolution(item, supported), inputs);
        total = total === null || part === null ? null : total + part;
      }
      packs[id] = { cost: total, images: inputs * PACKS[id].length };
    }
    return { single, packs };
  }, [activeModelDef, advancedOptions.model, advancedOptions.outputCount, advancedOptions.preset, advancedOptions.resolution, selectedInputImages.length]);

  const handleToggleFavorite = useCallback(
    async (imageId: string) => {
      const success = await toggleImageFavorite(imageId);
      if (!success) {
        showToast('Failed to update favorite. Please try again.', 'error');
      }
    },
    [showToast, toggleImageFavorite]
  );

  const handleDownloadImage = useCallback(
    async (image: GeneratedImageRecord) => {
      try {
        const response = await fetch(image.url);
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const baseName = (
          image?.originalImageName ||
          image?.name ||
          `pixoshot-${image?.template || 'image'}`
        ).trim();
        const extension =
          blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
        a.download = image?.exportName || `${baseName}.${extension}`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      } catch {
        showToast('Failed to download image', 'error');
      }
    },
    [showToast]
  );

  const handleDownloadAllAsZip = useCallback(async () => {
    if (filteredImages.length === 0) return;

    try {
      showToast('Preparing ZIP archive...', 'info');
      const zip = new JSZip();
      const folder = zip.folder('pixoshot_export');
      if (!folder) throw new Error('Could not create ZIP folder');
      const manifest = ['Pixoshot export', `Created: ${new Date().toISOString()}`, ''];

      // One sub-folder per source photo (SKU) when exporting more than one.
      const sources = new Set(filteredImages.map((image) => image.sourceImageName || 'product'));
      const downloadPromises = filteredImages.map(async (image, index) => {
        const response = await fetch(image.url);
        const blob = await response.blob();
        const extension =
          blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
        const fileName =
          image.exportName || `${image.originalImageName || `pixoshot_${index + 1}`}.${extension}`;
        const skuFolder =
          sources.size > 1
            ? folder.folder((image.sourceImageName || 'product').replace(/\.[^/.]+$/, '').replace(/[^\w.-]+/g, '_'))
            : folder;
        (skuFolder ?? folder).file(fileName, blob);
        const qa = image.qa ? (image.qa.passed ? ' [verified]' : ' [needs review]') : ' [not checked]';
        manifest.push(`${fileName} - ${image.preset || image.template || 'image'}${qa}`);
      });

      await Promise.all(downloadPromises);
      const needsReview = filteredImages.filter((image) => image.qa && !image.qa.passed).length;
      if (needsReview > 0) showToast(`${needsReview} image${needsReview === 1 ? '' : 's'} failed marketplace checks. See README.txt in the ZIP.`, 'info');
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

  const handleDeleteImage = useCallback(
    async (imageOrId: GeneratedImageRecord | string, options: { skipConfirm?: boolean } = {}) => {
      const { skipConfirm = false } = options;
      const image =
        typeof imageOrId === 'string'
          ? generatedImages.find((img) => img.id === imageOrId)
          : imageOrId;
      const imageId = image?.id || (typeof imageOrId === 'string' ? imageOrId : undefined);
      if (!imageId) return;

      if (!skipConfirm && !confirm('Are you sure you want to delete this image?')) return;
      await removeGeneratedImage(imageId);
    },
    [generatedImages, removeGeneratedImage]
  );

  const toastStyles: Record<ToastVariant, string> = {
    success: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    error: 'bg-rose-50 border-rose-200 text-rose-900',
    warning: 'bg-amber-50 border-amber-200 text-amber-900',
    info: 'bg-slate-50 border-slate-200 text-slate-900',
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

      <div className="relative flex flex-col lg:h-[calc(100vh-3rem)] lg:flex-row">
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
                hasSelectedImages={selectedInputImages.length > 0}
                selectedTemplate={selectedTemplate}
                templates={templates}
                onSelectTemplate={setSelectedTemplate}
                models={models}
                modelsLoading={modelsLoading}
                modelsError={modelsError}
                estimatedCostUsd={costEstimates.single}
                packEstimates={costEstimates.packs}
                onGeneratePack={handleGeneratePack}
              />
            </div>
          </div>
        </aside>

        <main className="flex min-w-0 flex-1 flex-col bg-zinc-50">
          <div className="flex flex-col gap-2 border-b border-zinc-200 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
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
                <div className="ml-2 inline-flex rounded-lg border border-zinc-200 bg-zinc-50 p-0.5">
                  <button
                    type="button"
                    onClick={() => setStudioMode('batch')}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                      studioMode === 'batch' ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:text-zinc-950'
                    }`}
                  >
                    Batch
                  </button>
                  <button
                    type="button"
                    onClick={() => setStudioMode('session')}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                      studioMode === 'session' ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:text-zinc-950'
                    }`}
                  >
                    Multi-turn
                  </button>
                </div>
              </div>
              {filteredImages.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleDownloadAllAsZip()}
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
                type="button"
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
                onChange={(e) => setSortBy(e.target.value as SortOrder)}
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
                  type="button"
                  onClick={() => void handleDownloadAllAsZip()}
                  className="hidden min-h-10 items-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700 sm:inline-flex"
                  title="Download all as ZIP"
                >
                  <Download className="h-4 w-4" />
                  Export ZIP
                </button>
              )}
            </div>
          </div>

          <div className="relative flex-1 overflow-y-auto bg-zinc-50">
            {studioMode === 'session' ? (
              <div className="mx-auto max-w-4xl p-4 md:p-6">
                <EditingSessionPanel
                  activeModel={
                    models.find(
                      (m) => m.id === advancedOptions.model || m.api_model_id === advancedOptions.model
                    ) ?? models[0]
                  }
                  settings={{
                    aspectRatio: advancedOptions.aspectRatio,
                    resolution: advancedOptions.resolution,
                    outputMimeType: 'image/png',
                  }}
                  initialFile={selectedInputImages[0]?.file ?? null}
                />
              </div>
            ) : filteredImages.length === 0 && !isLoading && !batchProgress.isProcessing && !generationError && selectedInputImages.length > 0 ? (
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
                    onClick={() => void handleGenerate()}
                    className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-6 text-sm font-semibold text-white hover:bg-emerald-700"
                  >
                    Create {PRESET_LABELS[advancedOptions.preset] || 'image'}
                  </button>
                </div>
              </div>
            ) : generatedImages.length === 0 && !isLoading && !batchProgress.isProcessing && !generationError ? (
              <StudioWelcome hasKey={Object.values(configuredProviders).some(Boolean)} onUseSample={() => void handleUseSample()} />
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
                  <div className="mt-5 flex flex-col gap-2">
                    {generationError.action === 'key' ? (
                      <Link
                        href="/settings"
                        className="flex min-h-10 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700"
                      >
                        <Key className="h-4 w-4" /> Add your API key
                      </Link>
                    ) : null}
                    {generationError.action === 'key' ? (
                      <Link
                        href="/guides/ai-image-api-keys-explained"
                        className="flex min-h-10 items-center justify-center rounded-lg border border-zinc-300 bg-white px-4 text-sm font-semibold text-zinc-800 hover:bg-zinc-50"
                      >
                        How to get a key
                      </Link>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => void handleGenerate()}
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
        <PreviewModal
          image={previewImage}
          onClose={() => setShowPreview(false)}
          canUpscale={Boolean(activeModelDef?.supports_upscale) && previewImage?.model === activeModelDef?.id}
          isUpscaling={upscalingId === previewImage?.id}
          onUpscale={handleUpscale}
        />
      )}
    </div>
  );
};

export default GeneratePageClient;

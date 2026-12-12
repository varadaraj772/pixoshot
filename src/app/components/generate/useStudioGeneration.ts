import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AddImagesResult, GeneratedImageRecord, GeneratedImageResponse, UploadedImageItem } from '../../../types/images';
import type {
  AdvancedStudioOptions,
  BatchProgressState,
  ClassifiedGenerationError,
  GenerateImagesOptions,
} from '../../../types/generation';
import type {
  AspectRatio,
  GenerationPreset,
  ModelDefinition,
  ResolutionTier,
} from '../../../types/providers';
import type { ToastVariant } from '../../../types/common';
import { ApiError } from '../../hooks/useApi';
import {
  getProviderForModel,
  isProviderId,
  markProviderKeyRejected,
} from '../../lib/providerKeys';
import { LISTING_PACK, OUTPUT_PRESETS, SOCIAL_PACK, getOutputPreset } from '../../lib/presets';
import { track } from '../../lib/telemetry';
import { upscaleImage, type UpscaleTarget } from '../../services/upscaleService';
import type { PackId } from '../../components/GenerationSettings';

export const PRESET_LABELS: Record<GenerationPreset, string> = {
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

export const isValidPreset = (value: string): value is GenerationPreset => VALID_PRESETS.has(value);

/** One-click listing pack: the standard image set for a marketplace listing. */
export const PACKS: Record<PackId, readonly GenerationPreset[]> = {
  listing: LISTING_PACK,
  social: SOCIAL_PACK,
};

/** Presets the server post-processes to an exact size, so the UI does not send ratio or resolution. */
export const MARKETPLACE_PRESETS = new Set<string>([
  'amazon_main',
  'infographic',
  'shopify_hero',
  ...OUTPUT_PRESETS.map((preset) => preset.id),
]);

/** Only send options the selected model declares, so stale values from another model are dropped. */
export const modelOptionValues = (
  model: { options?: { id: string }[] } | undefined,
  values: Record<string, string | number | boolean> | undefined,
): Record<string, string | number | boolean> | undefined => {
  if (!model?.options?.length || !values) return undefined;
  const allowed = new Set(model.options.map((option) => option.id));
  const picked = Object.fromEntries(Object.entries(values).filter(([key]) => allowed.has(key)));
  return Object.keys(picked).length > 0 ? picked : undefined;
};

export const presetResolution = (preset: string, supported: readonly string[]): string => {
  const wanted = getOutputPreset(preset)?.resolution ?? '2K';
  return supported.includes(wanted) ? wanted : supported.includes('2K') ? '2K' : '1K';
};

export const classifyGenerationError = (raw: unknown, status?: number): ClassifiedGenerationError => {
  const message = String(raw || '').trim();
  const lower = message.toLowerCase();
  if (status === 401 || status === 403 || lower.includes('api key')) {
    return { title: 'API key rejected', message, action: 'key' };
  }
  if (lower.includes('too large') || lower.includes('file size')) {
    return { title: 'Image is too large', message, action: 'input' };
  }
  return { title: 'Generation didn’t finish', message, action: 'retry' };
};

/**
 * Turn a storage result into a user-facing warning. Saving is best effort: the API call
 * succeeded, but the browser may have run out of room or trimmed old images.
 */
export const storageWarningFrom = (result: AddImagesResult | undefined): string | null => {
  if (!result) return null;
  if (result.failedCount && result.failedCount > 0) {
    return `Browser storage is full, so ${result.failedCount} image${result.failedCount === 1 ? '' : 's'} were not saved. Download the images you have, then delete some in the Gallery.`;
  }
  if (result.trimmedCount > 0) {
    return `${result.trimmedCount} older image${result.trimmedCount === 1 ? ' was' : 's were'} removed to stay within the 50-image limit. Download anything you want to keep.`;
  }
  return null;
};

interface UseStudioGenerationArgs {
  advancedOptions: AdvancedStudioOptions;
  models: ModelDefinition[];
  selectedInputImages: UploadedImageItem[];
  selectedTemplate: string;
  addGeneratedImages: (images: GeneratedImageRecord[]) => Promise<AddImagesResult | undefined>;
  generateImages: (
    files: File[],
    options: GenerateImagesOptions
  ) => Promise<GeneratedImageResponse[]>;
  showToast: (message: string, variant?: ToastVariant) => void;
  /** Called when a run starts, e.g. to collapse the mobile controls drawer. */
  onRunStart?: () => void;
}

export interface StudioGenerationState {
  generationError: ClassifiedGenerationError | null;
  setGenerationError: (error: ClassifiedGenerationError | null) => void;
  batchProgress: BatchProgressState;
  elapsedSeconds: number;
  upscalingId: string | null;
  runPresets: (presets: readonly GenerationPreset[]) => Promise<void>;
  handleGenerate: () => Promise<void>;
  handleGeneratePack: (pack: PackId) => Promise<void>;
  handleUpscale: (image: GeneratedImageRecord, target: UpscaleTarget) => Promise<void>;
}

/** Generation orchestration for the studio: presets, packs, progress, storage warnings and upscaling. */
export const useStudioGeneration = ({
  advancedOptions,
  models,
  selectedInputImages,
  selectedTemplate,
  addGeneratedImages,
  generateImages,
  showToast,
  onRunStart,
}: UseStudioGenerationArgs): StudioGenerationState => {
  const [generationError, setGenerationError] = useState<ClassifiedGenerationError | null>(null);
  const [batchProgress, setBatchProgress] = useState<BatchProgressState>({
    current: 0,
    total: 0,
    isProcessing: false,
  });
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [upscalingId, setUpscalingId] = useState<string | null>(null);

  useEffect(() => {
    if (!batchProgress.isProcessing) return undefined;
    const timer = window.setInterval(() => setElapsedSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [batchProgress.isProcessing]);

  const runPresets = useCallback(
    async (presets: readonly GenerationPreset[]) => {
      if (batchProgress.isProcessing) return;
      if (!selectedInputImages.length) {
        showToast('Please upload at least one product image first', 'warning');
        return;
      }

      try {
        onRunStart?.();
        const isPack = presets.length > 1;
        setGenerationError(null);
        setElapsedSeconds(0);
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
          (model) => model.id === advancedOptions.model || model.api_model_id === advancedOptions.model
        );
        const supportsControls = Boolean(
          activeModel?.provider === 'gemini' && activeModel?.supports_multi_turn
        );
        const CHUNK_SIZE = 3;
        const chunks: UploadedImageItem[][] = [];
        for (let index = 0; index < selectedInputImages.length; index += CHUNK_SIZE) {
          chunks.push(selectedInputImages.slice(index, index + CHUNK_SIZE));
        }

        const allNormalizedImages: GeneratedImageRecord[] = [];
        const storageWarnings: string[] = [];
        let storedCount = 0;
        let processedCount = 0;
        const failedPresets: string[] = [];

        for (const preset of presets) {
          const isMarketplace = MARKETPLACE_PRESETS.has(preset);
          const outputCount =
            isMarketplace || isPack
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
              aspect_ratio:
                isMarketplace || isPack
                  ? ((getOutputPreset(preset)?.ratio ?? '1:1') as AspectRatio)
                  : advancedOptions.aspectRatio,
              resolution:
                isMarketplace || isPack
                  ? (presetResolution(preset, activeModel?.supported_resolutions ?? ['1K']) as ResolutionTier)
                  : advancedOptions.resolution || '1K',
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
              ...(modelOptionValues(activeModel, advancedOptions.modelOptions)
                ? { model_options: modelOptionValues(activeModel, advancedOptions.modelOptions) }
                : {}),
            };

            const inputFiles = chunk.map((item) => item.file);
            let newImages: GeneratedImageResponse[] = [];
            try {
              newImages = await generateImages(inputFiles, options);
            } catch (error) {
              // In a pack, one failing preset should not discard the images already made.
              if (!isPack || (allNormalizedImages.length === 0 && presets.indexOf(preset) === 0)) throw error;
              failedPresets.push(PRESET_LABELS[preset] || preset);
            }

            if (newImages.length > 0) {
              const timestamp = new Date().toISOString();
              const generationIdBase = Date.now();

              const normalized: GeneratedImageRecord[] = newImages.map((img, index) => {
                const sourceInputIndex = Number.isFinite(img.source_input_index)
                  ? img.source_input_index
                  : 0;
                const sourceImage = chunk[sourceInputIndex] ?? chunk[0];
                const sourceBaseName = (
                  sourceImage?.name || `input-${presetCount + sourceInputIndex + 1}`
                ).replace(/\.[^/.]+$/, '');
                const imagePreset = img.preset || preset;
                const suffix = getOutputPreset(String(imagePreset))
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
                  sourceInputIndex,
                  provenanceKind: img.provenance_kind ?? 'trainedAlgorithmicMedia',
                  containsSyntheticPerformer: img.contains_synthetic_performer ?? false,
                  ...(img.qa ? { qa: img.qa } : {}),
                  ...(img.fidelity ? { fidelity: img.fidelity } : {}),
                };
              });

              allNormalizedImages.push(...normalized);
              const stored = await addGeneratedImages(normalized);
              storedCount += stored?.insertedCount ?? normalized.length;
              const storageWarning = storageWarningFrom(stored);
              if (storageWarning && !storageWarnings.includes(storageWarning)) {
                storageWarnings.push(storageWarning);
              }
            }

            presetCount += chunk.length;
            processedCount += chunk.length;
            setBatchProgress((prev) => ({ ...prev, current: processedCount }));
          }
        }

        if (allNormalizedImages.length === 0) throw new Error('No images were generated');

        const failedNote = failedPresets.length ? ` (${failedPresets.join(', ')} did not finish)` : '';
        const storageNote = storageWarnings.length ? ` ${storageWarnings.join(' ')}` : '';
        showToast(
          `${isPack ? 'Listing pack' : 'Batch'} complete: ${storedCount} image(s) saved${failedNote}.${storageNote}`,
          storageWarnings.length || failedPresets.length ? 'warning' : 'success'
        );
        track('generation_succeeded', {
          preset: isPack ? 'listing_pack' : presets[0] ?? 'studio',
          outputs: allNormalizedImages.length,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : '';
        const status = error instanceof ApiError ? error.status : undefined;
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
          // A missing key is not a rejected key; only flag a key the provider actually refused.
          const missingKey = /api key is required/i.test(message);
          if (!missingKey) {
            const provider =
              error.provider && isProviderId(error.provider)
                ? error.provider
                : getProviderForModel(advancedOptions.model, models);
            markProviderKeyRejected(provider);
          }
        }
        const classified = classifyGenerationError(message, status);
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
      onRunStart,
      selectedInputImages,
      selectedTemplate,
      showToast,
    ]
  );

  const handleGenerate = useCallback(
    () => runPresets([advancedOptions.preset || 'studio']),
    [advancedOptions.preset, runPresets]
  );

  const handleGeneratePack = useCallback(
    (pack: PackId) => runPresets(PACKS[pack]),
    [runPresets]
  );

  const handleUpscale = useCallback(
    async (image: GeneratedImageRecord, target: UpscaleTarget) => {
      if (upscalingId) return;
      try {
        setUpscalingId(image.id);
        showToast(`Upscaling to ${target}...`, 'info');
        const source = image.blob ?? image.url;
        if (!source) throw new Error('Image data is unavailable.');
        const asset = await upscaleImage(source, target, String(image.model || advancedOptions.model));
        const base = image.originalImageName || image.name || 'pixoshot';
        const extension = asset.mime_type === 'image/jpeg' ? 'jpg' : 'png';
        const name = `${base}_${target.toLowerCase()}`;
        const stored = await addGeneratedImages([
          {
            ...image,
            id: `img_${Date.now()}_up_${target}`,
            blob: undefined,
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
        const storageWarning = storageWarningFrom(stored);
        showToast(storageWarning || `Upscaled to ${target}`, storageWarning ? 'warning' : 'success');
        track('upscale_succeeded', { target });
      } catch (error) {
        showToast(error instanceof Error ? error.message : 'Upscale failed', 'error');
      } finally {
        setUpscalingId(null);
      }
    },
    [addGeneratedImages, advancedOptions.model, showToast, upscalingId]
  );

  return useMemo(
    () => ({
      generationError,
      setGenerationError,
      batchProgress,
      elapsedSeconds,
      upscalingId,
      runPresets,
      handleGenerate,
      handleGeneratePack,
      handleUpscale,
    }),
    [batchProgress, elapsedSeconds, generationError, handleGenerate, handleGeneratePack, handleUpscale, runPresets, upscalingId]
  );
};

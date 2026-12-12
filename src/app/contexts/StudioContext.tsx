'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import { db, addImages, deleteImage, clearAllImages, updateImage, MAX_IMAGES } from '../lib/dexie';
import { useLiveQuery } from 'dexie-react-hooks';
import { useIsHydrated } from '../hooks/useIsHydrated';
import type { AdvancedStudioOptions } from '../../types/generation';
import type { AddImagesResult, GeneratedImageRecord } from '../../types/images';

const TEMPLATE_KEY = 'pixoshot_selected_template';
const ADVANCED_OPTIONS_KEY = 'pixoshot_advanced_options';

const defaultAdvancedOptions: AdvancedStudioOptions = {
  preset: 'studio',
  useCustomPrompt: false,
  customPrompt: '',
  outputCount: 1,
  aspectRatio: '1:1',
  resolution: '1K',
  imageQuality: 'high',
  model: 'nano-banana-3',
  backgroundColor: 'white',
  infographicHeadline: '',
  infographicSubheadline: '',
  infographicBullets: 'Premium quality, Fast shipping, 100% authentic',
  infographicAccent: '#0f172a',
  thinkingLevel: '',
  grounding: false,
  modelOptions: {},
};

const DEFAULT_TEMPLATE = 'ecommerce';

const readStoredTemplate = (): string => {
  if (typeof window === 'undefined') return DEFAULT_TEMPLATE;
  try {
    return localStorage.getItem(TEMPLATE_KEY) || DEFAULT_TEMPLATE;
  } catch {
    return DEFAULT_TEMPLATE;
  }
};

const readStoredOptions = (): AdvancedStudioOptions => {
  if (typeof window === 'undefined') return defaultAdvancedOptions;
  try {
    const storedOptions = localStorage.getItem(ADVANCED_OPTIONS_KEY);
    if (!storedOptions) return defaultAdvancedOptions;
    const parsed: unknown = JSON.parse(storedOptions);
    if (!parsed || typeof parsed !== 'object') return defaultAdvancedOptions;
    return { ...defaultAdvancedOptions, ...(parsed as Partial<AdvancedStudioOptions>) };
  } catch {
    return defaultAdvancedOptions;
  }
};

export interface StudioContextValue {
  generatedImages: GeneratedImageRecord[];
  addGeneratedImages: (images: GeneratedImageRecord[]) => Promise<AddImagesResult | undefined>;
  removeGeneratedImage: (id: string) => Promise<void>;
  updateGeneratedImage: (id: string, updates: Partial<GeneratedImageRecord>) => Promise<boolean>;
  toggleImageFavorite: (id: string) => Promise<boolean>;
  clearGeneratedImages: () => Promise<void>;
  selectedTemplate: string;
  setSelectedTemplate: (templateId: string) => void;
  advancedOptions: AdvancedStudioOptions;
  setAdvancedOptions: (partial: Partial<AdvancedStudioOptions>) => void;
}

const StudioContext = createContext<StudioContextValue | null>(null);

export const StudioProvider = ({ children }: { children: React.ReactNode }) => {
  const liveImages = useLiveQuery(
    () => db.images.orderBy('createdAt').reverse().limit(MAX_IMAGES).toArray(),
    [],
    [] as GeneratedImageRecord[]
  );

  const generatedImages = useMemo(() => liveImages ?? [], [liveImages]);

  const hydrated = useIsHydrated();
  const [selectedTemplate, setSelectedTemplate] = useState<string>(readStoredTemplate);
  const [advancedOptions, setAdvancedOptionsState] = useState<AdvancedStudioOptions>(
    readStoredOptions
  );

  // Render defaults until hydration so the server and first client render match.
  const visibleTemplate = hydrated ? selectedTemplate : DEFAULT_TEMPLATE;
  const visibleOptions = hydrated ? advancedOptions : defaultAdvancedOptions;

  const onSetSelectedTemplate = useCallback((templateId: string) => {
    setSelectedTemplate(templateId);
    localStorage.setItem(TEMPLATE_KEY, templateId);
  }, []);

  const setAdvancedOptions = useCallback((partial: Partial<AdvancedStudioOptions>) => {
    setAdvancedOptionsState((prev) => {
      const next = { ...prev, ...partial };
      localStorage.setItem(ADVANCED_OPTIONS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const addGeneratedImages = useCallback(async (images: GeneratedImageRecord[]) => {
    if (!images || images.length === 0) return undefined;
    return addImages(images);
  }, []);

  const removeGeneratedImage = useCallback(async (id: string) => {
    await deleteImage(id);
  }, []);

  const updateGeneratedImage = useCallback(
    async (id: string, updates: Partial<GeneratedImageRecord>) => updateImage(id, updates),
    []
  );

  const toggleImageFavorite = useCallback(
    async (id: string): Promise<boolean> => {
      const image = generatedImages.find((img) => img.id === id);
      if (!image) return false;
      return updateImage(id, { isFavorite: !image.isFavorite });
    },
    [generatedImages]
  );

  const clearGeneratedImages = useCallback(async () => {
    await clearAllImages();
  }, []);

  const value = useMemo<StudioContextValue>(
    () => ({
      generatedImages,
      addGeneratedImages,
      removeGeneratedImage,
      updateGeneratedImage,
      toggleImageFavorite,
      clearGeneratedImages,
      selectedTemplate: visibleTemplate,
      setSelectedTemplate: onSetSelectedTemplate,
      advancedOptions: visibleOptions,
      setAdvancedOptions,
    }),
    [
      generatedImages,
      visibleTemplate,
      visibleOptions,
      addGeneratedImages,
      removeGeneratedImage,
      updateGeneratedImage,
      toggleImageFavorite,
      clearGeneratedImages,
      onSetSelectedTemplate,
      setAdvancedOptions,
    ]
  );

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>;
};

export const useStudio = (): StudioContextValue => {
  const context = useContext(StudioContext);
  if (!context) {
    throw new Error('useStudio must be used within a StudioProvider');
  }
  return context;
};

"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { db, addImages, deleteImage, clearAllImages, updateImage } from "../lib/dexie";
import { useLiveQuery } from "dexie-react-hooks";

const TEMPLATE_KEY = "pixoshot_selected_template";
const ADVANCED_OPTIONS_KEY = "pixoshot_advanced_options";

const defaultAdvancedOptions = {
  preset: "studio",
  useCustomPrompt: false,
  customPrompt: "",
  outputCount: 1,
  aspectRatio: "1:1",
  resolution: "1K",
  imageQuality: "high",
  model: "gemini-3.1-flash-image-preview",
  backgroundColor: "white",
  infographicHeadline: "",
  infographicSubheadline: "",
  infographicBullets: "Premium quality, Fast shipping, 100% authentic",
  infographicAccent: "#0f172a",
};

const StudioContext = createContext(null);

export const StudioProvider = ({ children }) => {
  const liveImages = useLiveQuery(
    () => db.images.orderBy("createdAt").reverse().toArray(),
    [],
    [],
  );

  const generatedImages = useMemo(() => liveImages ?? [], [liveImages]);

  const [selectedTemplate, setSelectedTemplate] = useState("ecommerce");
  const [advancedOptions, setAdvancedOptionsState] = useState(
    defaultAdvancedOptions,
  );

  useEffect(() => {
    try {
      const storedTemplate = localStorage.getItem(TEMPLATE_KEY);
      if (storedTemplate) {
        setSelectedTemplate(storedTemplate);
      }

      const storedOptions = localStorage.getItem(ADVANCED_OPTIONS_KEY);
      if (storedOptions) {
        const parsed = JSON.parse(storedOptions);
        if (parsed && typeof parsed === "object") {
          setAdvancedOptionsState({
            ...defaultAdvancedOptions,
            ...parsed,
          });
        }
      }
    } catch (err) {
      console.error("Hydration failed:", err);
    }
  }, []);

  const onSetSelectedTemplate = useCallback((templateId) => {
    setSelectedTemplate(templateId);
    localStorage.setItem(TEMPLATE_KEY, templateId);
  }, []);

  const setAdvancedOptions = useCallback((partial) => {
    setAdvancedOptionsState((prev) => {
      const next = { ...prev, ...partial };
      localStorage.setItem(ADVANCED_OPTIONS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const addGeneratedImages = useCallback(
    async (images) => {
      if (!images || images.length === 0) return;
      return addImages(images);
    },
    [],
  );

  const removeGeneratedImage = useCallback(async (id) => {
    await deleteImage(id);
  }, []);

  const toggleImageFavorite = useCallback(async (id) => {
    const image = generatedImages.find((img) => img.id === id);
    if (!image) return false;
    return updateImage(id, { isFavorite: !image.isFavorite });
  }, [generatedImages]);

  const clearGeneratedImages = useCallback(async () => {
    await clearAllImages();
  }, []);

  const value = useMemo(
    () => ({
      generatedImages,
      addGeneratedImages,
      removeGeneratedImage,
      toggleImageFavorite,
      clearGeneratedImages,
      selectedTemplate,
      setSelectedTemplate: onSetSelectedTemplate,
      advancedOptions,
      setAdvancedOptions,
    }),
    [
      generatedImages,
      selectedTemplate,
      advancedOptions,
      addGeneratedImages,
      removeGeneratedImage,
      toggleImageFavorite,
      clearGeneratedImages,
    ],
  );

  return (
    <StudioContext.Provider value={value}>{children}</StudioContext.Provider>
  );
};

export const useStudio = () => {
  const context = useContext(StudioContext);
  if (!context) {
    throw new Error("useStudio must be used within a StudioProvider");
  }
  return context;
};

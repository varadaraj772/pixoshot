import { OUTPUT_PRESETS, getOutputPreset } from '../app/lib/presets';
import { TEMPLATES, getColorName } from './templates';

/** Presets whose output is post-processed to an exact size by the pipeline. */
export const MARKETPLACE_PRESETS = new Set([
  'amazon_main',
  'infographic',
  'shopify_hero',
  ...OUTPUT_PRESETS.map((preset) => preset.id),
]);
export const ALLOWED_PRESETS = new Set([
  'studio',
  'amazon_main',
  'amazon_lifestyle',
  'infographic',
  'shopify_hero',
  ...OUTPUT_PRESETS.map((preset) => preset.id),
]);

export interface PromptInput {
  preset: string;
  templateId: string;
  useCustomPrompt: boolean;
  customPrompt?: string;
  backgroundColor: string;
  aspectRatio: string;
  resolution: string;
  quality: string;
}

export interface BuiltPrompt {
  prompt: string;
  templateName: string;
}

export function buildGenerationPrompt(input: PromptInput): BuiltPrompt {
  const { preset, templateId } = input;
  const isMarketplace = MARKETPLACE_PRESETS.has(preset);
  let basePrompt = '';
  let templateName = 'Professional Product Photography';

  const outputPreset = getOutputPreset(preset);
  if (outputPreset?.background === 'white') {
    templateName = outputPreset.label;
    basePrompt =
      'Use the provided product image. Create a marketplace listing image on a pure white ' +
      'background (RGB 255, 255, 255). Preserve the product exactly: shape, proportions, ' +
      'label text, logo, colors, materials, reflections, and packaging. Do not add props, ' +
      'text, watermarks, borders, or extra objects. Show the entire product, centered, with ' +
      'clean white space around it.';
  } else if (outputPreset?.scenePrompt) {
    templateName = outputPreset.label;
    basePrompt =
      'Use the provided product image. ' +
      outputPreset.scenePrompt +
      " Preserve the product's exact shape, label text, logo, colors, and materials. Do not add text or watermarks.";
  } else if (preset === 'amazon_main' || preset === 'infographic') {
    templateName = preset === 'amazon_main' ? 'Amazon Main' : 'Infographic Base';
    basePrompt =
      'Use the provided product image. Create a marketplace listing image on a pure white ' +
      'background (RGB 255, 255, 255). Preserve the product exactly: shape, proportions, ' +
      'label text, logo, colors, materials, reflections, and packaging. Do not add props, ' +
      'text, watermarks, borders, or extra objects. Do not restyle the product. Show the ' +
      'entire product, centered, with clean white space around it. This image must be ' +
      'suitable for an Amazon or Shopify product listing.';
  } else if (input.useCustomPrompt && input.customPrompt) {
    basePrompt = input.customPrompt;
    templateName = 'Custom Prompt';
  } else {
    const template = TEMPLATES.find((t) => t.id === templateId);
    if (template) {
      basePrompt = template.prompt || 'Professional product photography';
      templateName = template.name || templateName;
    } else {
      basePrompt = 'Professional product photography';
    }
  }

  if (preset === 'amazon_lifestyle') {
    templateName = 'Amazon Lifestyle';
    basePrompt =
      'Create a premium lifestyle scene for this product, not a plain white-background packshot. ' +
      'Place the product in a natural, aspirational setting with realistic lighting, ' +
      'clear product visibility, and generous negative space for listing text. ' +
      basePrompt;
  } else if (preset === 'shopify_hero') {
    templateName = 'Shopify Hero';
    basePrompt =
      'Use the provided product image. Create a clean, high-converting Shopify product ' +
      'photo on a soft neutral studio backdrop (subtle light grey or warm off-white ' +
      'surface) with softbox lighting and a natural contact shadow. Center the entire ' +
      'product with clean margins (~75-80% frame fill) so it aligns cleanly in 1:1 ' +
      "collection grids and supports product zoom. Preserve the product's exact shape, " +
      'label text, logo, colors, and materials.';
  }

  const bg = (input.backgroundColor || 'white').trim().toLowerCase();
  if (!isMarketplace && bg !== 'white') {
    const colorName = getColorName(bg);
    const pattern = /pristine white background|white background/i;
    if (pattern.test(basePrompt)) {
      basePrompt = basePrompt.replace(new RegExp(pattern.source, 'gi'), `solid ${colorName} background`);
    } else {
      basePrompt += ` The background is solid ${colorName}.`;
    }
  }

  const prompt = isMarketplace
    ? `${basePrompt} Output a ${input.aspectRatio} image at ${input.resolution} resolution.`
    : `Using the provided product image, create a professional product photoshoot: ${basePrompt}. ` +
      `Maintain the original product's appearance, colors, and proportions exactly. ` +
      `Generate a ${input.quality}-quality, commercial-grade photograph in ${input.aspectRatio} ` +
      `aspect ratio at ${input.resolution} resolution suitable for marketing and e-commerce use.`;

  return { prompt, templateName };
}

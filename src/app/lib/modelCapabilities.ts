/**
 * Structural subset of a model definition. Both the server registry type and the client
 * API type satisfy it, so the same capability logic powers pages and the studio.
 */
export interface CapabilityModelInput {
  id: string;
  name: string;
  provider: string;
  status: 'available' | 'experimental' | 'deprecated' | 'unavailable';
  supported_resolutions: string[];
  supported_aspect_ratios: string[];
  max_reference_images?: number | null;
  options?: { label: string }[];
  supports_transparency: boolean;
  supports_image_editing: boolean;
  supports_multi_turn: boolean;
  supports_binary_mask?: boolean;
  supports_soft_mask?: boolean;
  supports_layer_decomposition?: boolean;
  supports_svg_layering?: boolean;
  supports_upscale?: boolean;
  max_mask_resolution?: string | null;
  max_mask_pixels?: number | null;
}

export type CapabilityId =
  | 'generation'
  | 'editing'
  | 'multi_turn'
  | 'references'
  | 'transparency'
  | 'binary_mask'
  | 'visual_annotation'
  | 'layers'
  | 'svg'
  | 'upscale'
  | 'grounding'
  | 'sizes'
  | 'options';

export interface ModelCapability {
  id: CapabilityId;
  label: string;
  /** Short value shown next to the label, for example "Up to 14" or "1K, 2K, 4K". */
  detail?: string;
  description: string;
  /** Where to find the control in the studio. */
  access?: string;
}

export const CAPABILITY_GUIDE_PATH = '/guides/model-capabilities';

const formatPixels = (pixels: number | null | undefined): string | null => {
  if (!pixels || pixels <= 0) return null;
  const megapixels = pixels / 1_000_000;
  return Number.isInteger(megapixels) ? `${megapixels} MP` : `${megapixels.toFixed(1)} MP`;
};

/**
 * The single source of truth for what a model can do. Derived only from the registry
 * flags that are sent to the browser by `GET /api/v2/models`, so the studio, the provider
 * pages and the docs cannot drift apart.
 */
export function modelCapabilities(model: CapabilityModelInput): ModelCapability[] {
  const capabilities: ModelCapability[] = [
    {
      id: 'generation',
      label: 'Image generation',
      description: 'Creates a new image from a text prompt and an optional product photo.',
      access: 'Upload a photo, pick a preset and choose this model.',
    },
  ];

  if (model.supports_image_editing) {
    capabilities.push({
      id: 'editing',
      label: 'Image editing',
      description: 'Changes an existing image while keeping the product itself consistent.',
      access: 'Use the Multi-turn tab or send the image as an input.',
    });
  }

  if (model.supports_multi_turn) {
    capabilities.push({
      id: 'multi_turn',
      label: 'Multi-turn editing',
      description: 'Keeps context between instructions so you can refine the same image step by step.',
      access: 'Multi-turn tab in the studio.',
    });
  }

  if (model.max_reference_images && model.max_reference_images > 0) {
    capabilities.push({
      id: 'references',
      label: 'Reference images',
      detail: `Up to ${model.max_reference_images}`,
      description: 'Accepts extra photos for product identity, logos, props and style.',
      access: 'Reference images panel in the studio.',
    });
  }

  if (model.supports_transparency) {
    capabilities.push({
      id: 'transparency',
      label: 'Transparent background',
      description: 'Can return a cut-out image with an alpha channel.',
      access: 'Transparent PNG in the Multi-turn panel.',
    });
  }

  if (model.supports_binary_mask) {
    const maskLimit = model.max_mask_resolution
      ? `${model.max_mask_resolution} masks`
      : 'Binary masks';
    const pixels = formatPixels(model.max_mask_pixels);
    capabilities.push({
      id: 'binary_mask',
      label: 'Binary mask editing',
      detail: pixels ? `${maskLimit}, ${pixels}` : maskLimit,
      description: 'Edits only the region you paint, leaving the rest of the image untouched.',
      access: 'Multi-turn panel > Mask > Binary.',
    });
  }

  if (model.supports_soft_mask) {
    capabilities.push({
      id: 'visual_annotation',
      label: 'Visual annotation editing',
      description: 'Uses a marked-up image to show the model which area or object to change.',
      access: 'Multi-turn panel > Mask > Visual annotation.',
    });
  }

  if (model.supports_layer_decomposition) {
    capabilities.push({
      id: 'layers',
      label: 'Layer decomposition',
      description: 'Splits a flat image into aligned RGBA layers you can reorder, hide or export separately.',
      access: 'Multi-turn panel > Layers.',
    });
  }

  if (model.supports_svg_layering) {
    capabilities.push({
      id: 'svg',
      label: 'Editable SVG layers',
      description: 'Returns editable text and vector layers as SVG, sanitized before it reaches the browser.',
      access: 'Multi-turn panel > Editable SVG Layering.',
    });
  }

  if (model.supports_upscale) {
    capabilities.push({
      id: 'upscale',
      label: 'Native upscaling',
      detail: '2K, 4K or 8K',
      description: 'Upscales a generated image natively instead of resampling it in the browser.',
      access: 'Open an image preview and choose Upscale.',
    });
  }

  if (model.provider === 'gemini' && model.supports_multi_turn) {
    capabilities.push({
      id: 'grounding',
      label: 'Google Search grounding',
      description: 'Can look up real-world references for the product, brand or scene before drawing.',
      access: 'Model controls > Google Search grounding.',
    });
  }

  capabilities.push({
    id: 'sizes',
    label: 'Sizes and ratios',
    detail: `${model.supported_resolutions.join(', ')} · ${model.supported_aspect_ratios.length} ratios`,
    description: `Outputs ${model.supported_resolutions.join(', ')} images in ${model.supported_aspect_ratios.length} aspect ratios.`,
  });

  if (model.options && model.options.length > 0) {
    capabilities.push({
      id: 'options',
      label: 'Model options',
      detail: model.options.map((option) => option.label).join(', '),
      description: 'Provider-specific controls exposed in the studio for this model.',
      access: 'Model options panel in the studio.',
    });
  }

  return capabilities;
}

/** True when the model exposes a capability. */
export const supportsCapability = (model: CapabilityModelInput, id: CapabilityId): boolean =>
  modelCapabilities(model).some((capability) => capability.id === id);

/** Authoritative model registry and adapter resolver. */
import { BFLAdapter } from './bfl';
import { IdeogramAdapter } from './ideogram';
import { LumaAdapter } from './luma';
import { KlingAdapter } from './kling';
import { FoundryAdapter } from './foundry';
import { QwenAdapter } from './qwen';
import { GeminiAdapter } from './gemini';
import { OpenAIAdapter } from './openai';
import { XAIAdapter } from './xai';
import { ByteDanceAdapter } from './bytedance';
import { FalAdapter } from './fal';
import type {
  ModelAdapter,
  ModelOption,
  ModelDefinition,
  ProviderId,
  PublicModelDefinition,
} from './types';

type Dims = Record<string, Record<string, number[]>>;

const OPENAI_OPTIONS: ModelOption[] = [
  {
    id: 'quality',
    label: 'Quality',
    type: 'select',
    default: 'high',
    choices: [
      { value: 'auto', label: 'Auto' },
      { value: 'low', label: 'Low (fastest)' },
      { value: 'medium', label: 'Medium' },
      { value: 'high', label: 'High' },
      { value: 'xhigh', label: 'Extra high' },
      { value: 'max', label: 'Max' },
    ],
    help: 'Higher quality costs more tokens and takes longer. The same label can differ between models.',
  },
  {
    id: 'output_format',
    label: 'Output format',
    type: 'select',
    default: 'png',
    choices: [
      { value: 'png', label: 'PNG' },
      { value: 'jpeg', label: 'JPEG' },
      { value: 'webp', label: 'WebP' },
    ],
  },
  {
    id: 'output_compression',
    label: 'JPEG/WebP compression',
    type: 'number',
    min: 0,
    max: 100,
    step: 5,
    help: 'Only used for JPEG and WebP. 100 is least compressed.',
  },
  {
    id: 'moderation',
    label: 'Moderation',
    type: 'select',
    default: 'auto',
    choices: [
      { value: 'auto', label: 'Auto' },
      { value: 'low', label: 'Low (less restrictive)' },
    ],
  },
];

// OpenAI's guide lists xhigh and max for 2.6, but the API reference lists them for 2.5 only.
// Keep them off 2.6 until verified against the live API.
const OPENAI_26_OPTIONS: ModelOption[] = [
  ...OPENAI_OPTIONS.map((option) =>
    option.id === 'quality'
      ? { ...option, choices: option.choices?.filter((choice) => !['xhigh', 'max'].includes(choice.value)) }
      : option,
  ),
  {
    id: 'complexity',
    label: 'Complexity',
    type: 'select',
    choices: [
      { value: 'low', label: 'Low' },
      { value: 'medium', label: 'Medium' },
      { value: 'high', label: 'High' },
    ],
    help: 'GPT Image 2.6 only. How much work the model spends on a detailed scene. Separate from quality.',
  },
];

// OpenAI GPT Image 2+ accepts ratios between 1:3 and 3:1.
const BFL_FORMAT = (withWebp: boolean): ModelOption => ({
  id: 'output_format',
  label: 'Output format',
  type: 'select',
  default: 'png',
  choices: [
    { value: 'png', label: 'PNG' },
    { value: 'jpeg', label: 'JPEG' },
    ...(withWebp ? [{ value: 'webp', label: 'WebP' }] : []),
  ],
});
const BFL_SEED: ModelOption = { id: 'seed', label: 'Seed', type: 'number', min: 0, max: 4294967295, step: 1, help: 'Repeat a result by reusing the same seed. Leave empty for random.' };
const BFL_PUP: ModelOption = { id: 'prompt_upsampling', label: 'Prompt upsampling', type: 'toggle', default: true, help: 'Lets the model rewrite your prompt. Turn off for literal prompts.' };
const bflSafety = (max: number): ModelOption => ({ id: 'safety_tolerance', label: 'Safety tolerance', type: 'number', min: 0, max, step: 1, help: `0 is strictest, ${max} is most permissive.` });
const BFL_FLUX2_OPTIONS: ModelOption[] = [BFL_SEED, BFL_FORMAT(true), bflSafety(5), BFL_PUP];
const BFL_FLEX_OPTIONS: ModelOption[] = [
  ...BFL_FLUX2_OPTIONS,
  { id: 'steps', label: 'Steps', type: 'number', min: 1, max: 50, step: 1 },
  { id: 'guidance', label: 'Guidance', type: 'number', min: 1.5, max: 10, step: 0.5 },
];
const BFL_KLEIN2_OPTIONS: ModelOption[] = [BFL_SEED, BFL_FORMAT(true), bflSafety(5)];
const BFL_31_OPTIONS: ModelOption[] = [
  { id: 'mode', label: 'Mode', type: 'select', default: 'quality', choices: [{ value: 'quality', label: 'Quality' }, { value: 'fast', label: 'Fast (about half price)' }] },
  { id: 'grounding', label: 'Web grounding', type: 'select', default: 'off', choices: [{ value: 'off', label: 'Off' }, { value: 'auto', label: 'Auto' }, { value: 'force', label: 'Always' }], help: 'Lets the model look up real products or places before drawing.' },
  BFL_FORMAT(false),
  bflSafety(4),
];
const BFL_3_OPTIONS: ModelOption[] = [
  { id: 'grounding', label: 'Web grounding', type: 'toggle', default: true },
  bflSafety(4),
];
const BFL_3_KLEIN_OPTIONS: ModelOption[] = [
  BFL_SEED,
  { id: 'steps', label: 'Steps', type: 'number', min: 1, max: 16, step: 1 },
  BFL_FORMAT(true),
];
const BFL_3_RATIOS = ['1:1', '4:5', '5:4', '3:4', '4:3', '2:3', '3:2', '9:16', '16:9', '21:9'];

const bflModel = (
  id: string,
  name: string,
  description: string,
  extra: Partial<Parameters<typeof defineModel>[0]>,
) =>
  defineModel({
    id,
    provider: 'bfl',
    api_model_id: id,
    name,
    description,
    capabilities: ['image_generation', 'image_editing'],
    supported_resolutions: ['1K', '2K'],
    supported_aspect_ratios: GEMINI_STANDARD_RATIOS,
    ...extra,
  } as Parameters<typeof defineModel>[0]);

const OPENAI_RATIOS = ['1:1', '4:5', '5:4', '3:4', '4:3', '2:3', '3:2', '9:16', '16:9', '21:9'];

const XAI_RATIOS = ['1:1', '4:5', '3:4', '2:3', '9:16', '16:9', '3:2', '4:3', '21:9', '2:1', '1:2', '5:2'];
const XAI_OPTIONS: ModelOption[] = [
  {
    id: 'quality',
    label: 'Quality',
    type: 'select',
    default: 'auto',
    choices: [
      { value: 'auto', label: 'Auto (low for new images, medium for edits)' },
      { value: 'low', label: 'Low' },
      { value: 'medium', label: 'Medium' },
    ],
    help: 'You are billed at the quality actually served.',
  },
];
const SEEDREAM_OPTIONS: ModelOption[] = [
  {
    id: 'output_format',
    label: 'Output format',
    type: 'select',
    default: 'png',
    choices: [
      { value: 'png', label: 'PNG' },
      { value: 'jpeg', label: 'JPEG (no transparency)' },
    ],
  },
];
const SEEDREAM_RATIOS = ['1:1', '4:5', '5:4', '3:4', '4:3', '2:3', '3:2', '9:16', '16:9', '21:9'];
const FAL_RATIOS = ['1:1', '4:5', '5:4', '3:4', '4:3', '2:3', '3:2', '9:16', '16:9'];

const GEMINI_STANDARD_RATIOS = ['1:1', '4:5', '9:16', '3:4', '2:3', '16:9', '3:2', '4:3'];

// Nano Banana 3 documents 14 aspect-ratio presets (1:8 to 8:1).
const NANO_BANANA_3_RATIOS = [
  '1:1', '3:2', '2:3', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9', '1:4', '4:1', '1:8', '8:1',
];

const GEMINI_FLASH_DIMENSIONS: Dims = {
  '512': {
    '1:1': [512, 512],
    '2:3': [424, 632],
    '3:2': [632, 424],
    '3:4': [448, 600],
    '4:3': [600, 448],
    '4:5': [464, 576],
    '9:16': [384, 688],
    '16:9': [688, 384],
  },
  '1K': {
    '1:1': [1024, 1024],
    '2:3': [848, 1264],
    '3:2': [1264, 848],
    '3:4': [896, 1200],
    '4:3': [1200, 896],
    '4:5': [928, 1152],
    '9:16': [768, 1376],
    '16:9': [1376, 768],
  },
  '2K': {
    '1:1': [2048, 2048],
    '2:3': [1696, 2528],
    '3:2': [2528, 1696],
    '3:4': [1792, 2400],
    '4:3': [2400, 1792],
    '4:5': [1856, 2304],
    '9:16': [1536, 2752],
    '16:9': [2752, 1536],
  },
  '4K': {
    '1:1': [4096, 4096],
    '2:3': [3392, 5056],
    '3:2': [5056, 3392],
    '3:4': [3584, 4800],
    '4:3': [4800, 3584],
    '4:5': [3712, 4608],
    '9:16': [3072, 5504],
    '16:9': [5504, 3072],
  },
};

const GEMINI_PRO_DIMENSIONS: Dims = {
  '1K': GEMINI_FLASH_DIMENSIONS['1K']!,
  '2K': GEMINI_FLASH_DIMENSIONS['2K']!,
  '4K': GEMINI_FLASH_DIMENSIONS['4K']!,
};

function defineModel(
  partial: Pick<
    ModelDefinition,
    'id' | 'provider' | 'api_model_id' | 'name' | 'description' | 'supported_resolutions' | 'supported_aspect_ratios'
  > &
    Partial<ModelDefinition>,
): ModelDefinition {
  return {
    capabilities: [],
    max_reference_images: null,
    options: [],
    supports_transparency: false,
    supports_image_editing: true,
    supports_multi_turn: false,
    supports_binary_mask: false,
    supports_soft_mask: false,
    supports_layer_decomposition: false,
    supports_svg_layering: false,
    supports_upscale: false,
    max_mask_resolution: null,
    max_mask_pixels: null,
    status: 'available',
    dimensions_by_resolution: {},
    ...partial,
  };
}

export const MODEL_REGISTRY: Record<string, ModelDefinition> = {
  'nano-banana-3': defineModel({
    id: 'nano-banana-3',
    provider: 'gemini',
    api_model_id: 'gemini-nano-banana-3',
    name: 'Nano Banana 3',
    description: 'Flagship Gemini image model: up to 8K, masks, layers, SVG, upscale, grounding',
    capabilities: [
      'image_generation',
      'image_editing',
      'transparency',
      'binary_mask',
      'soft_mask',
      'layer_decomposition',
      'svg_layering',
    ],
    supported_resolutions: ['1K', '2K', '4K', '8K'],
    supported_aspect_ratios: NANO_BANANA_3_RATIOS,
    max_reference_images: 14,
    supports_transparency: true,
    supports_upscale: true,
    supports_image_editing: true,
    supports_multi_turn: true,
    supports_binary_mask: true,
    supports_soft_mask: true,
    supports_layer_decomposition: true,
    supports_svg_layering: true,
    max_mask_resolution: '2K',
    max_mask_pixels: 4_200_000,
    status: 'available',
    dimensions_by_resolution: GEMINI_PRO_DIMENSIONS,
  }),
  'nano-banana-2.1': defineModel({
    id: 'nano-banana-2.1',
    provider: 'gemini',
    api_model_id: 'gemini-nano-banana-2.1',
    name: 'Nano Banana 2.1',
    description: 'Stable Gemini image model, 1K to 4K, strong text and character consistency, same price as NB3',
    capabilities: ['image_generation', 'image_editing'],
    supported_resolutions: ['1K', '2K', '4K'],
    supported_aspect_ratios: NANO_BANANA_3_RATIOS,
    max_reference_images: 14,
  }),
  'nano-banana-2-lite': defineModel({
    id: 'nano-banana-2-lite',
    provider: 'gemini',
    api_model_id: 'gemini-3.1-flash-lite-image',
    name: 'Nano Banana 2 Lite',
    description: 'Fastest and cheapest Gemini image model, single-image edits',
    capabilities: ['image_generation', 'image_editing'],
    supported_resolutions: ['1K'],
    supported_aspect_ratios: GEMINI_STANDARD_RATIOS,
    max_reference_images: 3,
    status: 'experimental',
  }),
  'gemini-3.1-flash-image-preview': defineModel({
    id: 'gemini-3.1-flash-image-preview',
    provider: 'gemini',
    api_model_id: 'gemini-3.1-flash-image',
    name: 'Nano Banana 2 (Legacy)',
    description: 'Fast Gemini Flash image preview, up to 4K',
    capabilities: ['image_generation', 'image_editing'],
    supported_resolutions: ['512', '1K', '2K', '4K'],
    supported_aspect_ratios: GEMINI_STANDARD_RATIOS,
    status: 'deprecated',
    dimensions_by_resolution: GEMINI_FLASH_DIMENSIONS,
  }),
  'gemini-3-pro-image-preview': defineModel({
    id: 'gemini-3-pro-image-preview',
    provider: 'gemini',
    api_model_id: 'gemini-3-pro-image',
    name: 'Nano Banana Pro',
    description: 'High detail Gemini Pro image model, up to 4K',
    capabilities: ['image_generation', 'image_editing'],
    supported_resolutions: ['1K', '2K', '4K'],
    supported_aspect_ratios: GEMINI_STANDARD_RATIOS,
    status: 'available',
    dimensions_by_resolution: GEMINI_PRO_DIMENSIONS,
  }),
  'flux-2-pro': bflModel('flux-2-pro', 'FLUX.2 Pro', 'Photorealism, up to 8 reference images, 1K/2K', { max_reference_images: 7, options: BFL_FLUX2_OPTIONS }),
  'flux-2-max': bflModel('flux-2-max', 'FLUX.2 Max', 'Highest FLUX.2 quality, 1K/2K', { max_reference_images: 7, options: BFL_FLUX2_OPTIONS }),
  'flux-2-flex': bflModel('flux-2-flex', 'FLUX.2 Flex', 'Tunable steps and guidance, good for text, 1K/2K', { max_reference_images: 7, options: BFL_FLEX_OPTIONS }),
  'flux-2-klein-9b': bflModel('flux-2-klein-9b', 'FLUX.2 Klein 9B', 'Fast and cheap FLUX.2, 4 reference images', { max_reference_images: 3, options: BFL_KLEIN2_OPTIONS }),
  'flux-2-klein-4b': bflModel('flux-2-klein-4b', 'FLUX.2 Klein 4B', 'Cheapest FLUX.2, 4 reference images', { max_reference_images: 3, options: BFL_KLEIN2_OPTIONS }),
  'flux-3.1-image': bflModel('flux-3.1-image', 'FLUX 3.1 Image', 'Newest BFL model, up to 10 images, 1K to 4K, fast or quality mode', {
    supported_resolutions: ['1K', '2K', '4K'],
    supported_aspect_ratios: BFL_3_RATIOS,
    max_reference_images: 9,
    options: BFL_31_OPTIONS,
  }),
  'flux-3-image': bflModel('flux-3-image', 'FLUX 3 Image', 'FLUX 3 with web grounding, up to 10 images, 1K to 4K', {
    supported_resolutions: ['1K', '2K', '4K'],
    supported_aspect_ratios: BFL_3_RATIOS,
    max_reference_images: 9,
    options: BFL_3_OPTIONS,
  }),
  'flux-3-image-klein': bflModel('flux-3-image-klein', 'FLUX 3 Image Klein', 'Fastest and cheapest FLUX 3, 1K to 4K', {
    supported_resolutions: ['1K', '2K', '4K'],
    supported_aspect_ratios: BFL_3_RATIOS,
    max_reference_images: 9,
    options: BFL_3_KLEIN_OPTIONS,
  }),
  'gpt-image-2.6-sunburst': defineModel({
    id: 'gpt-image-2.6-sunburst',
    provider: 'openai',
    api_model_id: 'gpt-image-2.6-sunburst',
    name: 'GPT Image 2.6 Sunburst',
    description: 'OpenAI latest, best for detailed edits, 1K/2K',
    capabilities: ['image_generation', 'image_editing', 'transparency'],
    supported_resolutions: ['1K', '2K'],
    supported_aspect_ratios: OPENAI_RATIOS,
    max_reference_images: 15,
    options: OPENAI_26_OPTIONS,
    supports_transparency: true,
  }),
  'gpt-image-2.6-flare': defineModel({
    id: 'gpt-image-2.6-flare',
    provider: 'openai',
    api_model_id: 'gpt-image-2.6-flare',
    name: 'GPT Image 2.6 Flare',
    description: 'OpenAI latest, fastest, 1K/2K',
    capabilities: ['image_generation', 'image_editing', 'transparency'],
    supported_resolutions: ['1K', '2K'],
    supported_aspect_ratios: OPENAI_RATIOS,
    max_reference_images: 15,
    options: OPENAI_26_OPTIONS,
    supports_transparency: true,
  }),
  'gpt-image-2.5-sunburst': defineModel({
    id: 'gpt-image-2.5-sunburst',
    provider: 'openai',
    api_model_id: 'gpt-image-2.5-sunburst',
    name: 'GPT Image 2.5 Sunburst',
    description: 'OpenAI, highest quality of the 2.5 family, 1K/2K',
    capabilities: ['image_generation', 'image_editing'],
    supported_resolutions: ['1K', '2K'],
    supported_aspect_ratios: OPENAI_RATIOS,
    max_reference_images: 15,
    options: OPENAI_OPTIONS,
  }),
  'gpt-image-2.5-flare': defineModel({
    id: 'gpt-image-2.5-flare',
    provider: 'openai',
    api_model_id: 'gpt-image-2.5-flare',
    name: 'GPT Image 2.5 Flare',
    description: 'OpenAI, fast, 1K/2K',
    capabilities: ['image_generation', 'image_editing'],
    supported_resolutions: ['1K', '2K'],
    supported_aspect_ratios: OPENAI_RATIOS,
    max_reference_images: 15,
    options: OPENAI_OPTIONS,
  }),
  'gpt-image-2': defineModel({
    id: 'gpt-image-2',
    provider: 'openai',
    api_model_id: 'gpt-image-2',
    name: 'GPT Image 2 (Deprecated)',
    description: 'Deprecated by OpenAI. Use GPT Image 2.6.',
    capabilities: ['image_generation', 'image_editing'],
    supported_resolutions: ['1K', '2K'],
    supported_aspect_ratios: OPENAI_RATIOS,
    max_reference_images: 15,
    status: 'deprecated',
  }),
  'grok-imagine-image-2': defineModel({
    id: 'grok-imagine-image-2',
    provider: 'xai',
    api_model_id: 'grok-imagine-image-2.0',
    name: 'Grok Imagine 2.0',
    description: 'xAI, up to 5 images (experimental)',
    capabilities: ['image_generation', 'image_editing'],
    supported_resolutions: ['1K', '2K'],
    supported_aspect_ratios: XAI_RATIOS,
    max_reference_images: 4,
    options: XAI_OPTIONS,
    status: 'experimental',
  }),
  'seedream-5.5': defineModel({
    id: 'seedream-5.5',
    provider: 'bytedance',
    api_model_id: 'dola-seedream-5-5-261028',
    name: 'Seedream 5.5',
    description: 'ByteDance, 10 references, 1K/2K (experimental)',
    capabilities: ['image_generation', 'image_editing', 'transparency'],
    supported_resolutions: ['1K', '2K'],
    supported_aspect_ratios: SEEDREAM_RATIOS,
    max_reference_images: 9,
    options: SEEDREAM_OPTIONS,
    supports_transparency: true,
    supports_layer_decomposition: true,
    status: 'experimental',
  }),
  'ideogram-4.6-edit': defineModel({
    id: 'ideogram-4.6-edit',
    provider: 'ideogram',
    api_model_id: 'ideogram-4-6',
    name: 'Ideogram 4.6 Precise Edit',
    description: 'Ideogram direct API, up to 4 references, output keeps source size up to 4.19MP (experimental)',
    capabilities: ['image_generation', 'image_editing'],
    supported_resolutions: ['1K'],
    supported_aspect_ratios: ['1:1'],
    max_reference_images: 4,
    options: [
      {
        id: 'quality',
        label: 'Quality',
        type: 'select',
        default: 'medium',
        choices: [
          { value: 'very_low', label: 'Very low' },
          { value: 'low', label: 'Low' },
          { value: 'medium', label: 'Medium' },
          { value: 'high', label: 'High' },
        ],
        help: 'Direct pricing is not published for edits. Check the Ideogram dashboard.',
      },
    ],
    status: 'experimental',
  }),
  'luma-uni-1': defineModel({
    id: 'luma-uni-1',
    provider: 'luma',
    api_model_id: 'uni-1',
    name: 'Luma Uni-1',
    description: 'Luma direct API, up to 8 references, 2K output follows the source (experimental)',
    capabilities: ['image_generation', 'image_editing'],
    supported_resolutions: ['2K'],
    supported_aspect_ratios: ['1:1'],
    max_reference_images: 8,
    status: 'experimental',
  }),
  'luma-uni-1-max': defineModel({
    id: 'luma-uni-1-max',
    provider: 'luma',
    api_model_id: 'uni-1-max',
    name: 'Luma Uni-1 Max',
    description: 'Luma direct API, higher quality tier (experimental)',
    capabilities: ['image_generation', 'image_editing'],
    supported_resolutions: ['2K'],
    supported_aspect_ratios: ['1:1'],
    max_reference_images: 8,
    status: 'experimental',
  }),
  'kling-4': defineModel({
    id: 'kling-4',
    provider: 'kling',
    api_model_id: 'kling-4.0',
    name: 'Kling Image 4.0',
    description: 'Kling direct API, up to 10 images, 2K and 4K (experimental)',
    capabilities: ['image_generation', 'image_editing'],
    supported_resolutions: ['2K', '4K'],
    supported_aspect_ratios: ['1:1', '4:3', '3:4', '3:2', '2:3', '16:9', '9:16', '21:9'],
    max_reference_images: 9,
    status: 'experimental',
  }),
  'mai-image-2.7-foundry': defineModel({
    id: 'mai-image-2.7-foundry',
    provider: 'foundry',
    api_model_id: 'MAI-Image-2.7',
    name: 'MAI-Image 2.7 (Foundry)',
    description: 'Microsoft on your Azure resource, up to 5 images (experimental)',
    capabilities: ['image_generation', 'image_editing'],
    supported_resolutions: ['1K'],
    supported_aspect_ratios: ['1:1'],
    max_reference_images: 4,
    status: 'experimental',
  }),
  'mai-image-2.7-flash-foundry': defineModel({
    id: 'mai-image-2.7-flash-foundry',
    provider: 'foundry',
    api_model_id: 'MAI-Image-2.7-Flash',
    name: 'MAI-Image 2.7 Flash (Foundry)',
    description: 'Microsoft on your Azure resource, fast (experimental)',
    capabilities: ['image_generation', 'image_editing'],
    supported_resolutions: ['1K'],
    supported_aspect_ratios: ['1:1'],
    max_reference_images: 4,
    status: 'experimental',
  }),
  'qwen-image-2.0': defineModel({
    id: 'qwen-image-2.0',
    provider: 'qwen',
    api_model_id: 'qwen-image-2.0',
    name: 'Qwen-Image 2.0',
    description: 'Alibaba, up to 3 images, output follows the last image (experimental)',
    capabilities: ['image_generation', 'image_editing'],
    supported_resolutions: ['1K'],
    supported_aspect_ratios: ['1:1'],
    max_reference_images: 2,
    status: 'experimental',
  }),
  'qwen-image-2.0-pro': defineModel({
    id: 'qwen-image-2.0-pro',
    provider: 'qwen',
    api_model_id: 'qwen-image-2.0-pro',
    name: 'Qwen-Image 2.0 Pro',
    description: 'Alibaba higher quality tier (experimental)',
    capabilities: ['image_generation', 'image_editing'],
    supported_resolutions: ['1K'],
    supported_aspect_ratios: ['1:1'],
    max_reference_images: 2,
    status: 'experimental',
  }),
  'fal-mai-image-2.7': defineModel({
    id: 'fal-mai-image-2.7',
    provider: 'fal',
    api_model_id: 'microsoft/mai-image-2.7/edit',
    name: 'MAI-Image 2.7 (via fal)',
    description: 'Microsoft, top-ranked editor, up to 5 images (experimental)',
    capabilities: ['image_generation', 'image_editing'],
    supported_resolutions: ['1K', '2K'],
    supported_aspect_ratios: FAL_RATIOS,
    max_reference_images: 4,
    status: 'experimental',
  }),
  'fal-mai-image-2.7-flash': defineModel({
    id: 'fal-mai-image-2.7-flash',
    provider: 'fal',
    api_model_id: 'microsoft/mai-image-2.7/flash/edit',
    name: 'MAI-Image 2.7 Flash (via fal)',
    description: 'Microsoft, fast and cheap (experimental)',
    capabilities: ['image_generation', 'image_editing'],
    supported_resolutions: ['1K', '2K'],
    supported_aspect_ratios: FAL_RATIOS,
    max_reference_images: 4,
    status: 'experimental',
  }),
  'fal-flux-3.1': defineModel({
    id: 'fal-flux-3.1',
    provider: 'fal',
    api_model_id: 'blackforestlabs/flux-3.1/edit-image',
    name: 'FLUX 3.1 (via fal)',
    description: 'Black Forest Labs, up to 10 references (experimental)',
    capabilities: ['image_generation', 'image_editing'],
    supported_resolutions: ['1K', '2K'],
    supported_aspect_ratios: FAL_RATIOS,
    max_reference_images: 9,
    status: 'experimental',
  }),
  'fal-ideogram-4.6': defineModel({
    id: 'fal-ideogram-4.6',
    provider: 'fal',
    api_model_id: 'ideogram/v4.6/edit',
    name: 'Ideogram 4.6 (via fal)',
    description: 'Best for packaging text (experimental)',
    capabilities: ['image_generation', 'image_editing'],
    supported_resolutions: ['1K', '2K'],
    supported_aspect_ratios: FAL_RATIOS,
    max_reference_images: 3,
    options: [
      {
        id: 'quality',
        label: 'Quality',
        type: 'select',
        default: 'medium',
        choices: [
          { value: 'very_low', label: 'Very low ($0.008)' },
          { value: 'low', label: 'Low ($0.03)' },
          { value: 'medium', label: 'Medium ($0.06)' },
          { value: 'high', label: 'High ($0.22)' },
        ],
        help: 'Prices are per image at 2K or below, from fal. Check fal.ai for current rates.',
      },
    ],
    status: 'experimental',
  }),
  'fal-kling-4': defineModel({
    id: 'fal-kling-4',
    provider: 'fal',
    api_model_id: 'kling/v4/image-to-image',
    name: 'Kling Image 4.0 (via fal)',
    description: 'Kuaishou, up to 10 references (experimental)',
    capabilities: ['image_generation', 'image_editing'],
    supported_resolutions: ['2K', '4K'],
    supported_aspect_ratios: FAL_RATIOS,
    max_reference_images: 9,
    status: 'experimental',
  }),
  'fal-luma-uni-1': defineModel({
    id: 'fal-luma-uni-1',
    provider: 'fal',
    api_model_id: 'luma/agent/uni-1/v1/edit',
    name: 'Luma Uni-1 (via fal)',
    description: 'Luma, reference-based edits (experimental)',
    capabilities: ['image_generation', 'image_editing'],
    supported_resolutions: ['1K', '2K'],
    supported_aspect_ratios: FAL_RATIOS,
    max_reference_images: 7,
    status: 'experimental',
  }),
};

export const MODEL_ALIASES: Record<string, string> = {
  'gemini-nano-banana-3': 'nano-banana-3',
  // OpenAI shut down gpt-image-1 on 2026-10-23. Saved settings that still name it use the current default.
  'gpt-image-1': 'gpt-image-2.6-sunburst',
};

export const DEFAULT_MODEL_ID = 'nano-banana-3';

const ADAPTERS: Record<ProviderId, ModelAdapter> = {
  gemini: new GeminiAdapter(),
  openai: new OpenAIAdapter(),
  bfl: new BFLAdapter(),
  ideogram: new IdeogramAdapter(),
  luma: new LumaAdapter(),
  kling: new KlingAdapter(),
  foundry: new FoundryAdapter(),
  qwen: new QwenAdapter(),
  xai: new XAIAdapter(),
  bytedance: new ByteDanceAdapter(),
  fal: new FalAdapter(),
};

/** Resolve an internal model ID or alias to its authoritative ModelDefinition. Throws Error on failure. */
export function resolveModel(modelId: string): ModelDefinition {
  const key = String(modelId ?? '').trim();
  const canonicalId = Object.hasOwn(MODEL_ALIASES, key) ? MODEL_ALIASES[key]! : key;
  const definition = Object.hasOwn(MODEL_REGISTRY, canonicalId)
    ? MODEL_REGISTRY[canonicalId]
    : undefined;
  if (!definition) {
    throw new Error(
      `Unsupported model '${modelId}'. Allowed values: ${Object.keys(MODEL_REGISTRY).sort().join(', ')}`,
    );
  }
  if (definition.status === 'unavailable') {
    throw new Error(`Model '${definition.id}' is currently unavailable.`);
  }
  return definition;
}

export function getAdapterForProvider(provider: ProviderId): ModelAdapter {
  const adapter = ADAPTERS[provider];
  if (!adapter) {
    throw new Error(`Unsupported provider '${provider}'`);
  }
  return adapter;
}

export function getAdapterForModel(modelId: string): { definition: ModelDefinition; adapter: ModelAdapter } {
  const definition = resolveModel(modelId);
  return { definition, adapter: getAdapterForProvider(definition.provider) };
}

/** Serialize registry entries for GET /api/v2/models without internal dimension tables. */
export function listPublicModels(includeDeprecated = true): PublicModelDefinition[] {
  const items: PublicModelDefinition[] = [];
  for (const model of Object.values(MODEL_REGISTRY)) {
    if (!includeDeprecated && model.status === 'deprecated') continue;
    const { dimensions_by_resolution: _omit, ...rest } = model;
    void _omit;
    items.push(structuredClone(rest));
  }
  return items;
}

export function getTargetDimensions(
  modelId: string,
  resolution: string,
  aspectRatio: string,
): [number, number] | null {
  let definition: ModelDefinition;
  try {
    definition = resolveModel(modelId);
  } catch {
    return null;
  }
  const dims = definition.dimensions_by_resolution[resolution.trim().toUpperCase()]?.[aspectRatio.trim()];
  if (dims && dims.length === 2) {
    return [Math.trunc(dims[0]!), Math.trunc(dims[1]!)];
  }
  return null;
}

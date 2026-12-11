import type { ProviderId } from '../../types/providers';

/**
 * Provider catalog: features, list prices and sources for every provider Pixoshot supports.
 * Facts were read from each provider's official docs on CHECKED. Prices change, so every
 * page links the source and tells readers to confirm in the provider console.
 */
export const CATALOG_CHECKED = '2026-12-11';

export interface CatalogModel {
  name: string;
  /** Registry id used by the studio, when the model is wired in. */
  studioId?: string;
  price: string;
  refs: string;
  sizes: string;
  features: string[];
  note?: string;
  /** Machine-readable facts used by the filter and structured data. */
  maxRefs?: number;
  /** Lowest published per-image price in USD, when the provider publishes one. */
  fromUsd?: number;
  transparency?: boolean;
  layers?: boolean;
}

export interface CatalogProvider {
  id: ProviderId;
  name: string;
  blurb: string;
  /** Wired in the studio but not yet tested with a live key. */
  experimental: boolean;
  models: CatalogModel[];
  /** Features of the platform that apply to every model. */
  platform: string[];
  limits: string[];
  sources: { label: string; url: string }[];
  keyGuide: string;
  /** One-sentence answer shown first, written to be quoted by search and AI answers. */
  tldr: string;
  bestFor: string;
  /** Plain rules for choosing between this provider's models, derived from the facts above. */
  choose: string[];
}

const MODEL_FACTS: Record<string, { maxRefs: number; fromUsd?: number; transparency?: boolean; layers?: boolean }> = {
  "Nano Banana 3": { maxRefs: 14, fromUsd: 0.0336, transparency: true },
  "Nano Banana 2.1": { maxRefs: 14, fromUsd: 0.0336 },
  "Nano Banana 2 Lite": { maxRefs: 3, fromUsd: 0.0336 },
  "Nano Banana Pro": { maxRefs: 14, fromUsd: 0.134 },
  "GPT Image 2.6 (Sunburst and Flare)": { maxRefs: 16, transparency: true },
  "GPT Image 2.5 (Sunburst and Flare)": { maxRefs: 16 },
  "FLUX 3.1 Image": { maxRefs: 10, fromUsd: 0.03 },
  "FLUX 3 Image": { maxRefs: 10, fromUsd: 0.041 },
  "FLUX 3 Image Klein": { maxRefs: 10, fromUsd: 0.008 },
  "FLUX.2 Pro": { maxRefs: 8, fromUsd: 0.03 },
  "FLUX.2 Max": { maxRefs: 8, fromUsd: 0.07 },
  "FLUX.2 Flex": { maxRefs: 8, fromUsd: 0.05 },
  "FLUX.2 Klein 9B and 4B": { maxRefs: 4, fromUsd: 0.014 },
  "Grok Imagine 2.0": { maxRefs: 5, fromUsd: 0.04 },
  "Grok Imagine (1.0)": { maxRefs: 3, fromUsd: 0.02 },
  "Seedream 5.5": { maxRefs: 10, fromUsd: 0.02, transparency: true, layers: true },
  "Seedream 5.0 Pro": { maxRefs: 10, fromUsd: 0.045, layers: true },
  "Seedream 4.5": { maxRefs: 14, fromUsd: 0.04 },
  "MAI-Image 2.7": { maxRefs: 5, fromUsd: 0.043, transparency: true },
  "MAI-Image 2.7 Flash": { maxRefs: 5, fromUsd: 0.013, transparency: true },
  "FLUX 3.1 on fal": { maxRefs: 10, fromUsd: 0.03 },
  "Ideogram 4.6 edit": { maxRefs: 4, fromUsd: 0.008, transparency: true },
  "Kling Image 4.0": { maxRefs: 10, fromUsd: 0.063 },
  "Luma Uni-1 edit": { maxRefs: 8, fromUsd: 0.042 },
  "Ideogram 4.6 Precise Edit (direct)": { maxRefs: 4 },
  "Luma Uni-1 (direct)": { maxRefs: 8 },
  "Luma Uni-1 Max (direct)": { maxRefs: 8 },
  "Kling Image 4.0 (direct)": { maxRefs: 10, fromUsd: 0.063 },
  "MAI-Image 2.7 (Foundry)": { maxRefs: 5 },
  "MAI-Image 2.7 Flash (Foundry)": { maxRefs: 5 },
  "Qwen-Image 2.0": { maxRefs: 3, fromUsd: 0.035 },
  "Qwen-Image 2.0 Pro": { maxRefs: 3, fromUsd: 0.075 },
};

const CATALOG_SOURCE: CatalogProvider[] = [
  {
    id: 'gemini',
    name: 'Google Gemini (Nano Banana)',
    blurb: 'Nano Banana 3 is the default in Pixoshot and has the deepest harness: multi-turn edits, masks, layers, upscaling and transparency.',
    experimental: false,
    tldr: 'Nano Banana 3 is Google’s newest image model, from $0.0336 per 1K image, and it is the default in Pixoshot. It needs a paid, billing-enabled Gemini API key.',
    bestFor: 'Product photos that need edits, transparency, layers or upscaling from one model.',
    choose: ['Pick Nano Banana 3 when you need transparency, layers, masks or 8K output.', 'Pick Nano Banana 2.1 for the same 1K to 4K prices without the extra tools.', 'Pick Nano Banana 2 Lite only for cheap 1K drafts with up to 3 references.', 'Pick Nano Banana Pro if you prefer its look. It costs more per image than Nano Banana 3.'],
    keyGuide: '/guides/get-nano-banana-3-api-key',
    models: [
      {
        name: 'Nano Banana 3',
        studioId: 'nano-banana-3',
        price: '$0.0336 (1K), $0.0504 (2K), $0.113 (4K), $0.3402 (8K) per image. Batch is half price.',
        refs: 'Up to 14 (10 object, 4 character)',
        sizes: '1K, 2K, 4K, 8K',
        features: ['Native transparency', 'Layer decomposition (3 to 6 RGBA layers)', 'Object segmentation', 'Hard mask editing', 'Upscale to 2K, 4K or 8K', 'Thinking levels', 'Search grounding'],
      },
      {
        name: 'Nano Banana 2.1',
        studioId: 'nano-banana-2.1',
        price: '$0.0336 (1K), $0.0504 (2K), $0.113 (4K) per image.',
        refs: 'Up to 14',
        sizes: '1K, 2K, 4K',
        features: ['Fast general editing', 'Search grounding'],
      },
      {
        name: 'Nano Banana 2 Lite',
        studioId: 'nano-banana-2-lite',
        price: '$0.0336 (1K) per image. Batch $0.0168.',
        refs: 'Up to 3',
        sizes: '1K',
        features: ['Cheapest Gemini image model'],
        note: 'Marked experimental in the studio.',
      },
      {
        name: 'Nano Banana Pro',
        studioId: 'gemini-3-pro-image-preview',
        price: '$0.134 (1K and 2K), $0.24 (4K) per image.',
        refs: 'Up to 14 (6 object, 5 character, 3 style)',
        sizes: '1K, 2K, 4K',
        features: ['High detail', 'Search grounding'],
      },
    ],
    platform: ['No free API tier for image models', 'SynthID watermark on every output', 'Search grounding: 5,000 free per month, then $14 per 1,000'],
    limits: ['Nano Banana 3 tier 1: 100 requests per minute, 1,000 per day', 'Tier 2: 1,000 per minute, 15,000 per day'],
    sources: [
      { label: 'Gemini API pricing', url: 'https://ai.google.dev/gemini-api/docs/pricing' },
      { label: 'Google AI Studio API keys', url: 'https://aistudio.google.com/apikey' },
    ],
  },
  {
    id: 'openai',
    name: 'OpenAI (GPT Image)',
    blurb: 'GPT Image 2.6 and 2.5 are wired in with quality, output format, moderation and transparency options.',
    experimental: false,
    tldr: 'GPT Image 2.6 and 2.5 edit product photos through the OpenAI API and are billed by tokens. You need an OpenAI API key with billing set up.',
    bestFor: 'Detailed edits, text in images and transparent PNG or WebP cutouts.',
    choose: ['Pick GPT Image 2.6 for transparent cutouts and the complexity setting.', 'Pick GPT Image 2.5 if you want the xhigh and max quality levels or batch pricing.', 'Flare is the faster variant and Sunburst is the detailed-edit variant, according to how the studio labels them.'],
    keyGuide: '/guides/get-openai-api-key-for-image-generation',
    models: [
      {
        name: 'GPT Image 2.6 (Sunburst and Flare)',
        studioId: 'gpt-image-2.6-sunburst',
        price: 'Billed by tokens: $5 per 1M text input, $8 per 1M image input, $30 per 1M image output. Batch is not available on 2.6.',
        refs: 'Up to 16 images',
        sizes: '1K, 2K',
        features: ['Transparent background (PNG or WebP)', 'Complexity setting', 'Markup overlay', 'Output formats PNG, JPEG, WebP'],
      },
      {
        name: 'GPT Image 2.5 (Sunburst and Flare)',
        studioId: 'gpt-image-2.5-sunburst',
        price: 'Same token rates as 2.6. Batch is half price.',
        refs: 'Up to 16 images',
        sizes: '1K, 2K',
        features: ['Quality up to xhigh and max', 'Markup overlay', 'Batch API'],
      },
    ],
    platform: ['The gpt-image-1 model was shut down on 2026-10-23', 'Output SVG and GIF exist but need project access, so Pixoshot does not offer them yet', 'Moderation can be set to low'],
    limits: ['Limits depend on your usage tier in the OpenAI console'],
    sources: [
      { label: 'OpenAI image generation guide', url: 'https://platform.openai.com/docs/guides/image-generation' },
      { label: 'OpenAI pricing', url: 'https://openai.com/api/pricing/' },
    ],
  },
  {
    id: 'bfl',
    name: 'Black Forest Labs (FLUX)',
    blurb: 'Two request families: FLUX.2 uses width and height with numbered input images, FLUX 3 uses an images array with ratio and resolution tier.',
    experimental: false,
    tldr: 'Black Forest Labs sells FLUX 3.1, FLUX 3 and FLUX.2 through prepaid credits at 1 credit per $0.01, from about $0.008 per image on FLUX 3 Klein.',
    bestFor: 'Photorealism, many reference images and cheap fast drafts.',
    choose: ['Pick FLUX 3.1 for the newest model, mask input and fast or quality mode.', 'Pick FLUX 3 Klein for the cheapest drafts, from $0.008 per image.', 'Pick FLUX.2 Flex when you need to tune steps and guidance, for example for text.', 'Pick FLUX.2 Max or Pro when you want FLUX.2 realism with up to 8 reference images.'],
    keyGuide: '/guides/get-flux-2-pro-api-key-bfl',
    models: [
      { name: 'FLUX 3.1 Image', studioId: 'flux-3.1-image', price: 'Quality mode: $0.030 (1MP), $0.042 (2MP), $0.060 (4MP). Fast mode about half. Launch discounts run through 2026-12-31.', refs: 'Up to 10 images', sizes: '1MP to 16MP', features: ['Fast or quality mode', 'Web grounding', 'Bounding boxes', 'Mask input'] },
      { name: 'FLUX 3 Image', studioId: 'flux-3-image', price: '$0.041 (768 square), $0.048 (1k), $0.10 (2k), $0.607 (4k).', refs: 'Up to 10 images', sizes: '768 square to 4k', features: ['Web grounding'] },
      { name: 'FLUX 3 Image Klein', studioId: 'flux-3-image-klein', price: '$0.008 (768 square), $0.009 (1k), $0.014 (2k), $0.036 (4k).', refs: 'Up to 10 images', sizes: '768 square to 4k', features: ['Cheapest FLUX 3', 'Seed and steps'] },
      { name: 'FLUX.2 Pro', studioId: 'flux-2-pro', price: 'About $0.03 for the first megapixel plus $0.015 per extra. Edit pricing varies, verify at bfl.ai/pricing.', refs: 'Up to 8 images', sizes: 'Up to about 4MP', features: ['Seed', 'Prompt upsampling toggle', 'Safety tolerance 0 to 5'] },
      { name: 'FLUX.2 Max', studioId: 'flux-2-max', price: 'About $0.07 for the first megapixel plus $0.03 per extra.', refs: 'Up to 8 images', sizes: 'Up to about 4MP', features: ['Highest FLUX.2 quality'] },
      { name: 'FLUX.2 Flex', studioId: 'flux-2-flex', price: 'About $0.05 per megapixel.', refs: 'Up to 8 images', sizes: 'Up to about 4MP', features: ['Steps 1 to 50', 'Guidance 1.5 to 10', 'Strong text rendering'] },
      { name: 'FLUX.2 Klein 9B and 4B', studioId: 'flux-2-klein-9b', price: '9B about $0.015 plus $0.002 per extra MP. 4B about $0.014 plus $0.001.', refs: 'Up to 4 images', sizes: 'Up to about 4MP', features: ['Fast and cheap'] },
    ],
    platform: ['1 credit is $0.01, megapixels round up', 'Signed result URLs expire in 10 minutes (FLUX.2) or 1 hour (FLUX 3.x), so Pixoshot downloads at once', 'Default concurrency is 24 tasks, then HTTP 429', 'Regional hosts: api.eu.bfl.ai and api.us.bfl.ai'],
    limits: ['HTTP 402 means no credits left'],
    sources: [
      { label: 'BFL API docs', url: 'https://docs.bfl.ai' },
      { label: 'BFL pricing', url: 'https://bfl.ai/pricing' },
      { label: 'BFL dashboard', url: 'https://dashboard.bfl.ai' },
    ],
  },
  {
    id: 'xai',
    name: 'xAI (Grok Imagine)',
    blurb: 'Grok Imagine 2.0 edits with up to 5 source images and a quality setting. Experimental here until tested with a live key.',
    experimental: true,
    tldr: 'Grok Imagine 2.0 edits with up to 5 source images from $0.04 per 1K image, and needs an xAI console key with credits.',
    bestFor: 'Quick edits and multi-image prompts at a low price.',
    choose: ['Pick Grok Imagine 2.0 for edits with up to 5 source images and a quality setting.', 'Grok Imagine 1.0 is cheaper at $0.02 per image but is not wired in the studio.'],
    keyGuide: '/guides/get-xai-grok-imagine-api-key',
    models: [
      {
        name: 'Grok Imagine 2.0',
        studioId: 'grok-imagine-image-2',
        price: '$0.04 per 1K image and $0.06 per 2K image at low quality, plus $0.01 per input image on edits. Medium quality price is not published.',
        refs: 'Up to 5 images',
        sizes: '1k, 2k',
        features: ['Quality low, medium or auto', '16 aspect ratios', 'Deferred jobs', 'Up to 10 images per request (not used in Pixoshot)'],
      },
      { name: 'Grok Imagine (1.0)', price: '$0.02 per image.', refs: 'Up to 3 images', sizes: '1k, 2k', features: ['Cheaper, older model'], note: 'Not wired in the studio.' },
    ],
    platform: ['Edits must be JSON, not multipart', 'No seed parameter', 'Result URLs are temporary', 'Batch API gives no image discount'],
    limits: ['Requests per second by tier: T0 6, T1 12, T2 25, T3 50, T4 100'],
    sources: [
      { label: 'xAI image generation docs', url: 'https://docs.x.ai/developers/model-capabilities/images/generation' },
      { label: 'xAI console', url: 'https://console.x.ai' },
    ],
  },
  {
    id: 'bytedance',
    name: 'ByteDance Seedream (BytePlus)',
    blurb: 'Seedream 5.5 supports 10 references, native transparency and layer decomposition. Experimental here until tested with a live key.',
    experimental: true,
    tldr: 'Seedream 5.5 on BytePlus costs $0.020 to $0.079 per image depending on size, takes 10 references and can output transparent PNGs.',
    bestFor: 'Transparent cutouts, layers and cheap high-resolution output.',
    choose: ['Pick Seedream 5.5 for transparent output, 10 references and layer decomposition.', 'Seedream 4.5 and 5.0 Pro exist on BytePlus but are not wired in the studio yet.'],
    keyGuide: '/guides/get-seedream-api-key-byteplus',
    models: [
      {
        name: 'Seedream 5.5',
        studioId: 'seedream-5.5',
        price: '$0.020 (up to 1.5K), $0.035 (2K), $0.079 (up to 2880x2880) per image, plus $0.008 per input image.',
        refs: 'Up to 10 images',
        sizes: '1K, 1.5K, 2K and custom up to 8.29MP',
        features: ['Transparent background', 'Layer decomposition (up to 100 layers)', 'Text recognition in layers', 'PNG or JPEG'],
      },
      { name: 'Seedream 5.0 Pro', price: '$0.045 (up to 2.6MP), $0.09 above. First input image free.', refs: 'Up to 10 images', sizes: '1K to 2K', features: ['Layer decomposition'], note: 'Not wired in the studio.' },
      { name: 'Seedream 4.5', price: '$0.04 per image.', refs: 'Up to 14 images', sizes: '2K, 4K', features: ['Sequential image sets up to 15'], note: 'Not wired in the studio.' },
    ],
    platform: ['The model must be activated in the BytePlus console first', 'Watermark is on by default, Pixoshot turns it off', 'Result URLs expire in 24 hours', 'Only Singapore serves all models'],
    limits: ['Seedream 5.5: 50 images per minute. Older models: 500 per minute'],
    sources: [
      { label: 'BytePlus ModelArk image API', url: 'https://docs.byteplus.com/docs/en/modelark/image-generation-api' },
      { label: 'BytePlus ModelArk pricing', url: 'https://docs.byteplus.com/docs/en/modelark/model-pricing' },
    ],
  },
  {
    id: 'fal',
    name: 'fal.ai (many models, one key)',
    blurb: 'One fal key reaches Microsoft MAI, FLUX 3.1, Ideogram, Kling and Luma. Request fields differ per model, so each family has its own body. Experimental until tested with a live key.',
    experimental: true,
    tldr: 'fal.ai gives one API key for many hosted models, including MAI-Image 2.7, FLUX 3.1, Ideogram 4.6, Kling Image 4.0 and Luma Uni-1, on prepaid credits.',
    bestFor: 'Trying several vendors without opening several accounts.',
    choose: ['Pick MAI-Image 2.7 Flash for cheap, fast edits.', 'Pick FLUX 3.1 on fal if you want it without a separate BFL account.', 'Pick Ideogram 4.6 for mask-based edits and text in images.', 'Pick Kling Image 4.0 for series of related images at 2K and above.', 'Pick Luma Uni-1 for simple one-image edits that keep the source size.'],
    keyGuide: '/guides/get-fal-api-key',
    models: [
      { name: 'MAI-Image 2.7', studioId: 'fal-mai-image-2.7', price: 'Tokens: $5 per 1M text in, $8 per 1M image in, $34 per 1M image out. About $0.043 for a 1K edit.', refs: 'Up to 5 images', sizes: '1K, 2K', features: ['Transparency'] },
      { name: 'MAI-Image 2.7 Flash', studioId: 'fal-mai-image-2.7-flash', price: 'Tokens: $1.75, $2.50 and $10 per 1M. About $0.013 for a 1K edit.', refs: 'Up to 5 images', sizes: '1K, 2K', features: ['Cheap and fast'] },
      { name: 'FLUX 3.1 on fal', studioId: 'fal-flux-3.1', price: '$0.03 (1K), $0.06 (2K), $0.28 (4K). Fast variant $0.015, $0.04, $0.11.', refs: 'Up to 10 images', sizes: '1k, 2k, 4k', features: ['Bounding boxes'] },
      { name: 'Ideogram 4.6 edit', studioId: 'fal-ideogram-4.6', price: 'Per image at 2K or below: $0.008 very low, $0.03 low, $0.06 medium, $0.22 high.', refs: 'Up to 4 references', sizes: 'Follows source', features: ['Mask edits', 'Precise edit', 'Transparency'] },
      { name: 'Kling Image 4.0', studioId: 'fal-kling-4', price: '$0.063 (2K), $0.094 (4K), $0.157 (8K), plus $0.003 per reference.', refs: 'Up to 10 images', sizes: '2K, 4K, 8K', features: ['Series mode', 'Elements'] },
      { name: 'Luma Uni-1 edit', studioId: 'fal-luma-uni-1', price: '$0.042 plus $0.003 per image. Max tier $0.102 plus $0.003.', refs: 'Multiple references', sizes: 'Follows source', features: ['Manga style'] },
    ],
    platform: ['Prepaid credits that expire after 365 days', 'Concurrency starts at 2 running requests and scales with purchases', 'Queue results are available for 1 hour', 'The Nano Banana 3 and GPT Image 2.x models are also on fal'],
    limits: ['Failed 5xx requests are not billed, 422 errors can be'],
    sources: [
      { label: 'fal docs', url: 'https://fal.ai/docs' },
      { label: 'fal API keys', url: 'https://fal.ai/dashboard/keys' },
      { label: 'fal model catalog', url: 'https://fal.ai/models' },
    ],
  },
  {
    id: 'ideogram',
    name: 'Ideogram (direct API)',
    blurb: 'Ideogram 4.6 Precise Edit keeps the source size and takes up to 4 reference images. Experimental until tested with a live key.',
    experimental: true,
    tldr: 'Ideogram 4.6 Precise Edit is available through the direct Ideogram API with prepaid credits from $10, or through fal at $0.008 to $0.22 per image.',
    bestFor: 'Targeted edits and images with text in them.',
    choose: ['Pick the direct API if you already hold Ideogram credits.', 'Pick the fal route if you want one key for many vendors and a published price table.'],
    keyGuide: '/guides/get-ideogram-api-key',
    models: [
      { name: 'Ideogram 4.6 Precise Edit (direct)', studioId: 'ideogram-4.6-edit', price: 'Direct edit pricing is not published as a table. Use the dry run price quote. On fal: $0.008 very low, $0.03 low, $0.06 medium, $0.22 high.', refs: 'Up to 4 references', sizes: 'Matches the source up to 4.19MP, larger sources are scaled down first', features: ['Quality levels', 'Mask edits (API only)', 'Seed'] },
    ],
    platform: ['Prepaid credits from $10, balance cap $2,000', 'Result URLs expire after 24 hours', 'Default concurrency is 10 images in progress'],
    limits: ['Pixoshot sends no mask yet'],
    sources: [{ label: 'Ideogram API docs', url: 'https://developer.ideogram.ai' }],
  },
  {
    id: 'luma',
    name: 'Luma (direct API)',
    blurb: 'Luma Uni-1 and Uni-1 Max edit one source image with up to 8 references at 2K. Experimental until tested with a live key.',
    experimental: true,
    tldr: 'Luma Uni-1 edits cost 15 credits and Uni-1 Max 35 credits, plus 1 credit per extra reference. The dollar value of a credit depends on your plan.',
    bestFor: 'Simple one-image edits that keep the source shape.',
    choose: ['Pick Uni-1 for everyday edits.', 'Pick Uni-1 Max when you want the higher quality tier.', 'Through fal the same models are $0.042 and $0.102 plus $0.003 per image, which is easier to compare.'],
    keyGuide: '/guides/get-luma-api-key',
    models: [
      { name: 'Luma Uni-1 (direct)', studioId: 'luma-uni-1', price: '15 credits per edit plus 1 per extra reference. Dollar value depends on your plan.', refs: 'Up to 8 references', sizes: '2K, follows the source', features: ['Manga style (API only)'] },
      { name: 'Luma Uni-1 Max (direct)', studioId: 'luma-uni-1-max', price: '35 credits per edit plus 1 per extra reference.', refs: 'Up to 8 references', sizes: '2K, follows the source', features: ['Higher quality tier'] },
    ],
    platform: ['Result links are valid for 1 hour', 'Pay as you go has no minimum spend', 'The aspect ratio setting is ignored for edits'],
    limits: ['Rate and concurrency limits depend on your plan'],
    sources: [{ label: 'Luma Agents API docs', url: 'https://docs.agents.lumalabs.ai' }],
  },
  {
    id: 'kling',
    name: 'Kling (direct API)',
    blurb: 'Kling Image 4.0 takes up to 10 images and outputs 2K or 4K. Experimental until tested with a live key.',
    experimental: true,
    tldr: 'Kling Image 4.0 costs $0.063 per 2K image and $0.094 per 4K image, plus $0.003 per reference, billed from your Kling balance.',
    bestFor: 'High-resolution edits and series of related images.',
    choose: ['Pick 2K for most listings.', 'Pick 4K when you need to crop or zoom.', 'Series mode exists in the API but is not exposed in the studio yet.'],
    keyGuide: '/guides/get-kling-api-key',
    models: [
      { name: 'Kling Image 4.0 (direct)', studioId: 'kling-4', price: '$0.063 (2K), $0.094 (4K), $0.157 (8K), plus $0.003 per reference image.', refs: 'Up to 10 images', sizes: '2K, 4K (8K in the API)', features: ['Series mode (API only)', 'Elements'] },
    ],
    platform: ['Result URLs are kept for 30 days', 'Singapore host: api-singapore.klingai.com'],
    limits: ['Concurrency is per account and model, with no requests per second limit'],
    sources: [{ label: 'Kling API docs', url: 'https://kling.ai/document-api' }],
  },
  {
    id: 'foundry',
    name: 'Microsoft Foundry (MAI-Image)',
    blurb: 'MAI-Image 2.7 on your own Azure resource. Needs your endpoint and key. Experimental until tested with a live key.',
    experimental: true,
    tldr: 'MAI-Image 2.7 on Azure Foundry takes up to 5 images per edit. Azure shows no readable price, but fal lists $0.043 for a 1K edit and $0.013 for Flash.',
    bestFor: 'Teams that already run Azure and want MAI-Image on their own resource.',
    choose: ['Pick Foundry if your company already bills through Azure.', 'Pick the fal route for a published price and no Azure setup.'],
    keyGuide: '/guides/get-microsoft-foundry-mai-api-key',
    models: [
      { name: 'MAI-Image 2.7 (Foundry)', studioId: 'mai-image-2.7-foundry', price: 'Azure price not readable. fal lists tokens at $5 text in, $8 image in, $34 image out per 1M.', refs: 'Up to 5 images', sizes: 'Follows the model default', features: ['Edits with references'] },
      { name: 'MAI-Image 2.7 Flash (Foundry)', studioId: 'mai-image-2.7-flash-foundry', price: 'Azure price not readable. fal lists $1.75, $2.50 and $10 per 1M.', refs: 'Up to 5 images', sizes: 'Follows the model default', features: ['Fast and cheap'] },
    ],
    platform: ['Preview on Foundry', 'Deployment name must match the model name', 'Pixoshot only calls hosts ending in .services.ai.azure.com'],
    limits: ['Rate limits are per deployment tier'],
    sources: [{ label: 'Foundry docs', url: 'https://learn.microsoft.com/azure/ai-foundry/' }],
  },
  {
    id: 'qwen',
    name: 'Alibaba Qwen-Image (Model Studio)',
    blurb: 'Qwen-Image 2.0 edits with up to 3 images through your Model Studio workspace. Experimental until tested with a live key.',
    experimental: true,
    tldr: 'Qwen-Image 2.0 costs about $0.035 per image and the Pro tier $0.075 in Singapore, and needs your workspace endpoint and key.',
    bestFor: 'Cheap edits and Chinese-language prompts.',
    choose: ['Pick Qwen-Image 2.0 for everyday edits.', 'Pick Pro for higher quality at about double the price.'],
    keyGuide: '/guides/get-qwen-image-api-key',
    models: [
      { name: 'Qwen-Image 2.0', studioId: 'qwen-image-2.0', price: 'About $0.035 per image in Singapore. Edit price is not listed separately.', refs: 'Up to 3 images', sizes: 'Output follows the last image', features: ['PNG output'] },
      { name: 'Qwen-Image 2.0 Pro', studioId: 'qwen-image-2.0-pro', price: 'About $0.075 per image in Singapore.', refs: 'Up to 3 images', sizes: 'Output follows the last image', features: ['Higher quality tier'] },
    ],
    platform: ['Singapore and Beijing use separate keys and endpoints', 'Pixoshot only calls hosts ending in .maas.aliyuncs.com'],
    limits: ['120 requests per minute on qwen-image-2.0'],
    sources: [{ label: 'Model Studio API key docs', url: 'https://www.alibabacloud.com/help/en/model-studio/get-api-key' }],
  },
];

export const CATALOG: CatalogProvider[] = CATALOG_SOURCE.map((provider) => ({
  ...provider,
  models: provider.models.map((model) => ({ ...model, ...MODEL_FACTS[model.name] })),
}));

/** Days since the catalog facts were last checked, measured at build time. */
export function catalogAgeDays(now: Date = new Date()): number {
  return Math.floor((now.getTime() - new Date(`${CATALOG_CHECKED}T00:00:00Z`).getTime()) / 86_400_000);
}

export const CATALOG_STALE_AFTER_DAYS = 30;

export const PROVIDER_COVERAGE_NOTE =
  'Foundry and Qwen-Image ask for your own endpoint in Settings because every account has its own host.';

export function getCatalogProvider(id: string): CatalogProvider | undefined {
  return CATALOG.find((p) => p.id === id);
}

export function modelSlug(m: CatalogModel): string | null {
  return m.studioId ? m.studioId.replace(/\./g, '-') : null;
}

export function getCatalogModel(providerId: string, slug: string): { provider: CatalogProvider; model: CatalogModel } | undefined {
  const provider = getCatalogProvider(providerId);
  const model = provider?.models.find((m) => modelSlug(m) === slug);
  return provider && model ? { provider, model } : undefined;
}

import type { Guide } from './guides';
import { CATALOG } from './providerCatalog';

const UPDATED = '2026-12-12';

const sources = (() => {
  const seen = new Set<string>();
  const list: { label: string; url: string }[] = [];
  for (const provider of CATALOG) {
    for (const source of provider.sources) {
      if (seen.has(source.url)) continue;
      seen.add(source.url);
      list.push(source);
    }
  }
  return list;
})();

export const MODEL_CAPABILITY_GUIDES: Guide[] = [
  {
    slug: 'model-capabilities',
    topic: 'Models',
    title: 'AI Image Model Capabilities Explained: References, Masks, Transparency, Layers and Upscale',
    description:
      'What reference images, multi-turn editing, binary masks, transparency, layer decomposition, editable SVG and native upscaling mean, and how to find which models support them.',
    heading: 'AI image model capabilities explained',
    answer:
      'Every model page and the studio show the capabilities a model actually declares: reference image limits, multi-turn edits, masks, transparency, layer decomposition, editable SVG, native upscaling, search grounding and provider options. If a capability is not listed for a model, Pixoshot hides that control instead of sending an unsupported request.',
    sections: [
      {
        heading: 'How to check a model before you spend a generation',
        bullets: [
          'Open Providers, then the model page. The "What this model can do" section lists every capability with its limits and where to find it in the studio.',
          'In the studio, open "What <model> can do" in the controls sidebar. It is generated from the same registry the API and server validation use.',
          'Capabilities that are missing mean the model does not declare them. Pick a model that lists the control you need, or remove the step from your workflow.',
        ],
      },
      {
        heading: 'Capability reference',
        table: {
          headers: ['Capability', 'What it does', 'Where in Pixoshot', 'Important limit'],
          rows: [
            ['Image generation', 'Creates a new image from a prompt and an optional product photo.', 'Studio upload or sample photo', 'Always available'],
            ['Image editing', 'Changes an existing image while preserving the product.', 'Studio input image', 'Quality varies by model'],
            ['Multi-turn editing', 'Keeps context across instructions so you can refine one image step by step.', 'Multi-turn tab', 'Some models are single-turn only'],
            ['Reference images', 'Adds product, logo or style photos.', 'Reference images panel', 'Per-model maximum, shown on the model page'],
            ['Transparent background', 'Returns a cut-out with an alpha channel.', 'Multi-turn panel > Transparent PNG', 'PNG only; not every model'],
            ['Binary mask', 'Edits only the painted region.', 'Multi-turn panel > Mask > Binary', 'Mask resolution and pixel caps vary'],
            ['Visual annotation', 'Uses a marked-up image to select an area.', 'Multi-turn panel > Mask > Visual annotation', 'Best for quick, approximate edits'],
            ['Layer decomposition', 'Splits a flat image into aligned RGBA layers.', 'Multi-turn panel > Layers', 'Layer count is model-dependent'],
            ['Editable SVG layers', 'Returns editable text and vector layers as SVG.', 'Multi-turn panel > Editable SVG', 'Single-turn; sanitized before display'],
            ['Native upscaling', 'Upscales a generated image without browser resampling.', 'Preview > Upscale', 'Targets and availability vary'],
            ['Google Search grounding', 'Looks up real-world references before drawing.', 'Model controls', 'Gemini multi-turn models only'],
            ['Model options', 'Provider-specific controls such as quality, format, seed or safety.', 'Model options panel', 'Defined per model'],
            ['Sizes and ratios', 'Output resolutions and aspect ratios.', 'Output options', 'Defined per model'],
          ],
        },
      },
      {
        heading: 'Reference images',
        paragraphs: [
          'Reference images keep a product, logo or character consistent. Each model declares a maximum number of references, and Pixoshot shows that number in the reference panel. Sending more is rejected before a provider call, so you do not pay for a request that cannot run.',
          'Use the clearest photo for the product itself, then add detail shots, packaging or a style reference. Reference limits are listed per model because they differ widely between providers and model sizes.',
        ],
      },
      {
        heading: 'Binary masks versus visual annotation',
        paragraphs: [
          'Binary masks are precise: paint the area to change, export a black-and-white PNG and the model edits only that region. Pixoshot validates the mask resolution and pixel count against the model limit before calling the provider.',
          'Visual annotation is faster: draw or mark the area on the image and let the model interpret it. It suits quick object swaps and rough regions, while binary masks suit product edits that must not touch the rest of the frame.',
        ],
      },
      {
        heading: 'Transparency, layers and editable SVG',
        paragraphs: [
          'A transparent-output model can return a PNG with an alpha channel, which is useful for marketplaces that accept cut-outs or for composing a product over a new background.',
          'Layer decomposition splits an image into aligned RGBA layers. You can hide, reorder and export layers separately, which is useful for separating a product, text and background before layout work.',
          'Editable SVG layering returns live text and vector groups instead of a flat image. Pixoshot runs every SVG through a strict sanitizer before it reaches the browser, and this workflow is single-turn rather than part of a multi-turn chat.',
        ],
      },
      {
        heading: 'Native upscaling',
        paragraphs: [
          'Native upscaling asks the model to render a larger image rather than stretching pixels in the browser. Open a generated image preview and choose 2K, 4K or 8K when the model lists that capability. If the control is missing, the model does not declare native upscaling and a CSS resize will not add detail.',
        ],
      },
      {
        heading: 'Why the studio hides a capability',
        paragraphs: [
          'Server validation checks the same flags before a request. Mask controls, transparency, layer decomposition, editable SVG, upscaling and reference limits are hidden or rejected when the selected model does not support them. That prevents wasted spend and matches the provider contract.',
          'If you need a capability for one step of a larger workflow, generate with the model that supports it, then switch models for the next step. Pixoshot keeps the gallery and editing sessions local so you can move between providers.',
        ],
      },
      {
        heading: 'Where the limits come from',
        paragraphs: [
          'The registry in src/server/adapters is the single source of truth. Provider pages cite the official documentation used for prices, limits and features, with a checked date. Prices and limits change, so confirm the current values in the provider console before a large batch.',
          'In the repository, npm run verify:sources checks the official documentation links against their current HTTP status. It is a link check, not a guarantee that a provider has not changed its API.',
        ],
      },
    ],
    steps: [
      { name: 'Open the providers hub', text: 'Go to /providers and choose the provider you want to use.' },
      { name: 'Open the model page', text: 'Select the exact model. The "What this model can do" section lists every supported capability, its limits and where the control lives in the studio.' },
      { name: 'Confirm in the studio', text: 'Open /generate and expand "What <model> can do" in the sidebar. The same registry powers the controls and server validation.' },
    ],
    faqs: [
      {
        q: 'Does every image model support masks and transparency?',
        a: 'No. Masks, transparency, layers and native upscaling are model-specific. Open the model page or the studio capability list to see what that model supports before you rely on it.',
      },
      {
        q: 'What is the difference between image editing and multi-turn editing?',
        a: 'Image editing changes a supplied image once. Multi-turn editing keeps context between several instructions so you can refine the same image without starting over.',
      },
      {
        q: 'Can I upscale an image from any model?',
        a: 'Only models with native upscaling expose the Upscale control. It renders a larger image at the provider; browser resizing does not add detail.',
      },
      {
        q: 'Why is the reference limit different between models?',
        a: 'Each provider sets its own maximum. Pixoshot reads that number from the model registry and rejects requests above it before spending an API call.',
      },
      {
        q: 'Where can I see the official source for a capability?',
        a: 'Each provider and model page has a Sources section with the official documentation links used for the catalog, and the page shows the date those facts were checked.',
      },
    ],
    cta: { label: 'Compare models and capabilities', href: '/providers' },
    related: ['nano-banana-3', 'amazon-main-image-requirements', 'ai-image-api-keys-explained'],
    sources,
    updated: UPDATED,
  },
];

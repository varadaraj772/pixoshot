import type { Guide } from './guides';

const UPDATED = '2026-12-10';
const CAVEAT =
  'Details come from launch coverage in the first days after release (December 8, 2026) and can differ by product surface. Confirm exact limits and prices in Google’s official documentation.';

export const NANO_BANANA_GUIDES: Guide[] = [
  {
    slug: 'nano-banana-3',
    path: '/nano-banana-3',
    topic: 'Nano Banana 3',
    title: 'Nano Banana 3: Features, Pricing and How to Use It for Product Photos',
    description:
      'Nano Banana 3 is Google’s new image model (launched December 8, 2026): object-level editing, layers, transparency, 8K upscaling and per-image API pricing. Use it free in an open-source studio.',
    heading: 'Nano Banana 3: features, pricing and how to use it',
    answer:
      'Nano Banana 3 is Google’s image generation and editing model, launched on December 8, 2026. It adds object-level editing, editable layers, transparent backgrounds, exact hex colour control and upscaling to 8K. Google’s API pricing runs from $0.0336 per 1K image up to $0.3402 per 8K image. It is available in the Gemini app, Google Flow and the Gemini API.',
    sections: [
      {
        heading: 'What is new in Nano Banana 3',
        bullets: [
          'Object-level editing: select one element by prompt, tap, sketch or mask and change only that part of the image.',
          'Layers: split a flat image into background, object and text layers, and reported layered SVG output with editable text.',
          'Transparent backgrounds, so a product can be exported as a cut-out.',
          'Exact colour control with hex values, and requests for specific fonts in generated text.',
          'Upscaling to 8K, with 1K, 2K, 4K and 8K output tiers.',
          'Better consistency of products and characters across repeated edits.',
        ],
        paragraphs: [CAVEAT],
      },
      {
        heading: 'Nano Banana 3 API pricing per image',
        table: {
          headers: ['Output size', 'Price per image (Google pricing page)'],
          rows: [
            ['1K', 'About $0.0336'],
            ['2K', 'About $0.0504'],
            ['4K', 'About $0.113'],
            ['8K', 'About $0.34'],
          ],
        },
        paragraphs: [
          'Coverage reports these prices match Nano Banana 2.1 at the resolutions both support, batch requests at roughly half price, text input at $1.50 per million tokens and image output at $30 per million tokens.',
          'A four-image listing pack at 2K comes to about $0.20 per product. See the pricing guide for worked examples.',
        ],
      },
      {
        heading: 'Where you can use Nano Banana 3',
        bullets: [
          'The Gemini app and Google Search, with limits that vary by plan.',
          'Google Flow, for layered editing.',
          'The Gemini API, billed per image. Google’s pricing page shows no free tier for the API.',
          'Google AI Pro and Ultra subscribers also get it in Google Pics, Docs, Slides and Drive, as reported at launch.',
          'Pixoshot, a free open-source studio where you bring your own Gemini API key.',
        ],
      },
      {
        heading: 'Using Nano Banana 3 for product photography',
        paragraphs: [
          'Product photos need the product to stay exactly the same while the scene changes. Nano Banana 3’s consistency and object-level editing suit that job, and its transparency and layer features make cut-outs and text overlays practical.',
          'Pixoshot wraps the model for sellers: one click turns a phone photo into an Amazon main image, a lifestyle scene, an infographic and a Shopify hero, each cropped to its exact size and checked. It also exposes thinking level, Google Search grounding, up to 14 reference images (10 objects plus 4 characters), 14 aspect ratios, mask editing, layer decomposition, SVG layering and 2K, 4K or 8K upscaling.',
        ],
      },
      {
        heading: 'Nano Banana 3 and Nano Banana Pro',
        paragraphs: [
          'Nano Banana Pro is the earlier Gemini 3 Pro Image model. Nano Banana 3 is the newer release with the editing, layer and 8K features above. The comparison guide lists what changed and when an older model is still enough.',
        ],
      },
    ],
    steps: [
      { name: 'Get a Gemini API key', text: 'Create a key in Google AI Studio and enable billing if your account requires it. The Gemini API is billed per image.' },
      { name: 'Add the key in Pixoshot', text: 'Open Settings and paste the key. It is stored in an encrypted httpOnly cookie and is never readable by page scripts.' },
      { name: 'Upload a product photo', text: 'A plain phone photo on any background is enough.' },
      { name: 'Create a pack', text: 'Choose Listing pack or Social and ads, then click create. Pixoshot generates, crops and checks each image.' },
      { name: 'Download the ZIP', text: 'Files are named per platform and grouped per product, ready to upload.' },
    ],
    faqs: [
      { q: 'What is Nano Banana 3?', a: 'Nano Banana 3 is Google’s image generation and editing model, launched on December 8, 2026. It focuses on precise object-level editing, editable layers, transparent backgrounds, exact colour control and 8K upscaling.' },
      { q: 'When was Nano Banana 3 released?', a: 'Google launched Nano Banana 3 on December 8, 2026, according to launch coverage. It rolled out across the Gemini app, Google Search, Google Flow and the Gemini API.' },
      { q: 'How much does Nano Banana 3 cost?', a: 'Google’s pricing page lists $0.0336 for a 1K image, $0.0504 for 2K, $0.113 for 4K and $0.3402 for 8K. Batch requests are half price. Check the pricing page for current figures.' },
      { q: 'Is Nano Banana 3 free?', a: 'Consumer access in the Gemini app is reported to be free with plan-dependent limits. The Gemini API is billed per image, and Google’s pricing page shows no free API tier. Pixoshot itself is free and open source, but you pay Google for the images you generate.' },
      { q: 'Can Nano Banana 3 make transparent backgrounds and layers?', a: 'Yes. Launch coverage describes transparent backgrounds, splitting an image into background, object and text layers, and layered SVG output. Pixoshot exposes mask editing, layer decomposition and SVG layering.' },
      { q: 'Can I use Nano Banana 3 for Amazon and Shopify product photos?', a: 'Yes. Pixoshot uses Nano Banana 3 to create Amazon main images on pure white, Shopify heroes, lifestyle scenes and infographics, then crops each to the exact size and checks it.' },
    ],
    cta: { label: 'Try Nano Banana 3 in the studio', href: '/generate' },
    related: ['nano-banana-3-pricing', 'nano-banana-3-prompts-product-photography', 'nano-banana-3-harness', 'nano-banana-3-vs-nano-banana-pro'],
    sources: [
      { label: 'Google blog: Nano Banana 3', url: 'https://blog.google/innovation-and-ai/models-and-research/gemini-models/nano-banana-3/' },
      { label: 'Gemini API model page', url: 'https://aistudio.google.com/docs/models/gemini-nano-banana-3' },
      { label: 'Gemini API image generation docs', url: 'https://aistudio.google.com/docs/image-generation' },
    ],
    updated: UPDATED,
  },
  {
    slug: 'nano-banana-3-pricing',
    topic: 'Nano Banana 3',
    title: 'Nano Banana 3 API Pricing: Cost per Image and per Product Listing',
    description:
      'Nano Banana 3 API pricing from 1K to 8K, plus what a four-image listing pack costs per product and for 100 SKUs. Updated December 2026.',
    heading: 'Nano Banana 3 API pricing and what a listing costs',
    answer:
      'Google lists Nano Banana 3 at $0.0336 per 1K image, $0.0504 per 2K, $0.113 per 4K and $0.3402 per 8K through the Gemini API, with batch requests at half price. At 2K, a four-image listing pack costs about $0.20 per product, so 100 products cost about $20.',
    sections: [
      {
        heading: 'Price per image',
        table: {
          headers: ['Output size', 'Per image', 'Typical use'],
          rows: [
            ['1K', 'About $0.0336', 'Drafts and quick tests'],
            ['2K', 'About $0.0504', 'Marketplace and social images'],
            ['4K', 'About $0.113', 'Large crops, Etsy listings'],
            ['8K', 'About $0.34', 'Print, banners, heavy zoom'],
          ],
        },
        paragraphs: [CAVEAT],
      },
      {
        heading: 'What a product listing costs at 2K',
        table: {
          headers: ['Job', 'Images', 'Estimated cost'],
          rows: [
            ['One product, listing pack', '4', 'About $0.20'],
            ['10 products, listing pack', '40', 'About $2.02'],
            ['100 products, listing pack', '400', 'About $20.16'],
            ['One product, social pack', '4', 'About $0.20'],
            ['One image upscaled to 8K', '1', 'About $0.34'],
          ],
        },
        paragraphs: [
          'These are list-price estimates for generation only. Retries, upscales and extra edits add to the total. Pixoshot shows an estimate before every run so there are no surprises.',
        ],
      },
      {
        heading: 'How to keep costs down',
        bullets: [
          'Draft at 1K, then run the final at 2K.',
          'Use the listing pack only for products that are ready to publish.',
          'Upscale only the images you will actually zoom or print.',
          'Use batch pricing for large catalogs where you do not need results instantly.',
          'Set a spending cap on your Google Cloud billing account.',
        ],
      },
    ],
    faqs: [
      { q: 'How much is a Nano Banana 3 image?', a: 'About $0.0336 at 1K, $0.0504 at 2K, $0.113 at 4K and $0.34 at 8K, per launch coverage of the Gemini API.' },
      { q: 'Is there a free tier for the Nano Banana 3 API?', a: 'No. Google’s changelog says Nano Banana 3 is on the paid tier with no free tier, and the pricing page shows the free tier as not available. Consumer access in the Gemini app has plan-dependent limits.' },
      { q: 'Does Pixoshot add any fee?', a: 'No. Pixoshot is free and open source. You pay only Google for the images you generate with your own key.' },
    ],
    cta: { label: 'Estimate your cost in the studio', href: '/generate' },
    related: ['nano-banana-3', 'nano-banana-3-free'],
    sources: [
      { label: 'Gemini API pricing', url: 'https://aistudio.google.com/docs/pricing' },
      { label: 'Gemini API changelog', url: 'https://aistudio.google.com/docs/changelog' },
    ],
    updated: UPDATED,
  },
  {
    slug: 'nano-banana-3-prompts-product-photography',
    topic: 'Nano Banana 3',
    title: 'Nano Banana 3 Prompts for Product Photography (Copy and Paste)',
    description:
      'Ten copy-and-paste Nano Banana 3 prompts for product photography: white background, lifestyle, luxury, flat lay, social and more, plus a simple prompt formula.',
    heading: 'Nano Banana 3 prompts for product photography',
    answer:
      'A good Nano Banana 3 product prompt names the product and says to keep it unchanged, then describes the setting, lighting, camera angle and any constraints. Start with “Use the provided product photo. Keep the product exactly as it is” and add the scene. The prompts below are ready to paste.',
    sections: [
      {
        heading: 'The prompt formula',
        bullets: [
          'Preserve: “Use the provided product photo. Keep the shape, label text, logo and colours exactly the same.”',
          'Setting: the surface and background, such as white seamless paper, oak table, wet slate.',
          'Light: softbox, window light, rim light, golden hour. Say where it comes from.',
          'Camera: angle and framing, such as three-quarter view, eye level, overhead flat lay.',
          'Constraints: no text, no extra products, leave empty space for a headline.',
        ],
      },
      {
        heading: 'Ten prompts to copy',
        table: {
          headers: ['Goal', 'Prompt'],
          rows: [
            ['White background (marketplace)', 'Use the provided product photo. Place the product on a pure white background, RGB 255,255,255. Keep the product exactly as it is. Show the whole product centred with clean space around it. No props, text or shadows beyond a faint contact shadow.'],
            ['Lifestyle, kitchen', 'Use the provided product photo. Keep the product unchanged. Place it on a light oak kitchen counter beside a window, soft morning light from the left, shallow depth of field, natural and lived-in.'],
            ['Dark luxe', 'Use the provided product photo. Keep the product unchanged. Place it on a black reflective surface with a dark background, one strong rim light from behind and a subtle reflection below.'],
            ['Editorial glass', 'Use the provided product photo. Keep the product unchanged. Place it on a glass shelf with soft diffused light, cool tones, and gentle bokeh behind.'],
            ['Outdoor natural', 'Use the provided product photo. Keep the product unchanged. Place it on a moss-covered stone in a forest, dappled sunlight, fresh and earthy.'],
            ['Flat lay', 'Use the provided product photo. Keep the product unchanged. Overhead flat lay on a linen cloth with two relevant props at the edges, even soft light, plenty of empty space.'],
            ['Infographic base', 'Use the provided product photo. Keep the product unchanged. Product centred on a clean light-grey background with a large empty area on the left for a headline and feature callouts.'],
            ['Seasonal', 'Use the provided product photo. Keep the product unchanged. Cosy winter gift scene with warm string lights out of focus behind, a wrapped box nearby, warm tones.'],
            ['Social story (9:16)', 'Use the provided product photo. Keep the product unchanged. Vertical composition with the product in the middle third on a bold coloured backdrop, clear space at top and bottom for captions.'],
            ['Colour variant', 'Use the provided product photo. Keep the shape, material and label unchanged. Recolour the product to #1E3A8A (deep blue) and keep realistic lighting and reflections.'],
          ],
        },
      },
      {
        heading: 'Tips that improve results',
        bullets: [
          'Always say what must not change. This is the most effective line for product work.',
          'Be specific about light and surface. Vague words like “nice” and “professional” add little.',
          'Add a reference image of the style you want instead of describing it at length.',
          'Raise the thinking level for crowded scenes; keep it low for simple white backgrounds.',
          'For marketplace images, let a post-processor set exact size and pure white rather than trusting the model. Pixoshot does this and then checks the result.',
        ],
      },
    ],
    faqs: [
      { q: 'How do I keep the product from changing?', a: 'State it explicitly: “Keep the product exactly as it is: shape, label text, logo and colours.” Pair it with the original photo as input.' },
      { q: 'Can I recolour a product with Nano Banana 3?', a: 'Launch coverage describes exact colour control with hex values. Give the hex code and ask to keep material and lighting realistic.' },
      { q: 'Where can I run these prompts?', a: 'In the Gemini app, Google Flow, the Gemini API, or Pixoshot, which adds exact marketplace sizing, packs and checks.' },
    ],
    cta: { label: 'Use these prompts in the studio', href: '/generate' },
    related: ['nano-banana-3', 'white-background-product-photo', 'amazon-lifestyle-and-infographic-images'],
    updated: UPDATED,
  },
  {
    slug: 'nano-banana-3-vs-nano-banana-pro',
    topic: 'Nano Banana 3',
    title: 'Nano Banana 3 vs Nano Banana Pro and Nano Banana 2: What Changed',
    description:
      'What Nano Banana 3 adds over Nano Banana Pro and Nano Banana 2: object-level editing, layers, transparency, hex colour control and 8K, and which to use for product photos.',
    heading: 'Nano Banana 3 vs Nano Banana Pro and Nano Banana 2',
    answer:
      'Nano Banana 3 adds object-level editing, editable layers, transparent backgrounds, exact hex colour control and 8K upscaling. Nano Banana Pro is the earlier Gemini 3 Pro Image model and Nano Banana 2 is Gemini 3.1 Flash Image. For product photos that need precise edits or cut-outs, Nano Banana 3 is the better fit.',
    sections: [
      {
        heading: 'What Nano Banana 3 adds',
        table: {
          headers: ['Capability', 'In Nano Banana 3', 'Why it matters for products'],
          rows: [
            ['Object-level editing', 'Select by prompt, tap, sketch or mask', 'Change a background or one detail without touching the product'],
            ['Layers', 'Split into background, object and text', 'Reuse the product cut-out and edit text separately'],
            ['Transparency', 'Transparent backgrounds', 'Cut-outs for any marketplace or ad'],
            ['Colour control', 'Exact hex values', 'Colourways and brand-accurate colours'],
            ['Resolution', 'Up to 8K', 'Print, banners and heavy zoom'],
          ],
        },
        paragraphs: [CAVEAT],
      },
      {
        heading: 'Names and model IDs',
        bullets: [
          'Nano Banana: Gemini 2.5 Flash Image, the original.',
          'Nano Banana 2: Gemini 3.1 Flash Image.',
          'Nano Banana Pro: Gemini 3 Pro Image.',
          'Nano Banana 3: the December 2026 release.',
        ],
      },
      {
        heading: 'Which should you use',
        bullets: [
          'Use Nano Banana 3 for edits, cut-outs, layered output, exact colours and 8K.',
          'An older model can still be enough for simple, single-pass scenes.',
          'Pixoshot supports Nano Banana 3 and keeps the earlier Gemini image models, OpenAI GPT Image 2.6 and 2.5 and FLUX.2 Pro available in the same studio.',
        ],
      },
    ],
    faqs: [
      { q: 'Is Nano Banana 3 better than Nano Banana Pro?', a: 'For editing, layers, transparency, hex colours and 8K, yes: those are new in Nano Banana 3. For a simple one-shot scene, an earlier model may be sufficient.' },
      { q: 'Does Nano Banana 3 cost more than Nano Banana 2?', a: 'Launch coverage reports the same API price as Nano Banana 2.1 at the resolutions both support.' },
    ],
    cta: { label: 'Compare models in the studio', href: '/generate' },
    related: ['nano-banana-3', 'nano-banana-3-pricing'],
    updated: UPDATED,
  },
  {
    slug: 'nano-banana-3-free',
    topic: 'Nano Banana 3',
    title: 'Is Nano Banana 3 Free? Ways to Use It and What It Really Costs',
    description:
      'Is Nano Banana 3 free? Consumer access, the paid Gemini API and a free open-source studio, with the real cost of a product listing.',
    heading: 'Is Nano Banana 3 free?',
    answer:
      'Partly. Consumer access in the Gemini app is reported to be free with plan-dependent limits, while the Gemini API is billed per image and Google lists no free API tier. Pixoshot is free and open source, so you pay only Google for the images you generate, about $0.05 each at 2K.',
    sections: [
      {
        heading: 'Your options',
        table: {
          headers: ['Option', 'Cost', 'Good for'],
          rows: [
            ['Gemini app', 'Free with limits, more on paid plans', 'Trying prompts, a few images'],
            ['Google Flow', 'Plan-dependent', 'Layered editing by hand'],
            ['Gemini API', 'Per image, about $0.034 to $0.34', 'Apps and bulk work'],
            ['Pixoshot (bring your own key)', 'Free software, you pay API usage', 'Product photo packs, exact marketplace sizes, checks'],
          ],
        },
        paragraphs: [CAVEAT],
      },
      {
        heading: 'What Pixoshot costs in practice',
        paragraphs: [
          'Pixoshot has no subscription and no credits. A four-image pack at 2K is about $0.20 per product at list price, and the studio shows an estimate before you run it.',
        ],
      },
    ],
    faqs: [
      { q: 'Can I use the Nano Banana 3 API for free?', a: 'No. Google lists Nano Banana 3 as paid tier only for the API. Pixoshot is free, but you pay Google per image.' },
      { q: 'Is Pixoshot really free?', a: 'Yes. It is MIT-licensed and has no fees. You bring your own API key and pay your provider directly.' },
    ],
    cta: { label: 'Open the free studio', href: '/generate' },
    related: ['nano-banana-3', 'nano-banana-3-pricing'],
    updated: UPDATED,
  },
];

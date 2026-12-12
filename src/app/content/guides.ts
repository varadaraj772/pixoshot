export interface GuideSection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
  table?: { headers: string[]; rows: string[][] };
}

export type GuideTopic = 'Nano Banana 3' | 'Models' | 'Marketplaces' | 'By product' | 'API keys' | 'Basics';

export interface Guide {
  slug: string;
  topic: GuideTopic;
  /** Serve at a top-level URL instead of /guides/<slug>. */
  path?: string;
  title: string;
  /** Meta description, ~150 characters. */
  description: string;
  /** H1 shown on the page. */
  heading: string;
  /** Direct answer, 40-60 words. Shown first so search and AI engines can quote it. */
  answer: string;
  sections: GuideSection[];
  /** Optional ordered steps; emits HowTo structured data. */
  steps?: { name: string; text: string }[];
  faqs: { q: string; a: string }[];
  cta: { label: string; href: string };
  related: string[];
  /** Official docs this guide relies on. Shown as a Sources list. */
  sources?: { label: string; url: string }[];
  updated: string; // ISO date
}

const CORE_GUIDES: Guide[] = [
  {
    slug: 'amazon-main-image-requirements',
    topic: 'Marketplaces',
    title: 'Amazon Main Image Requirements (2026 Guide)',
    description:
      'Amazon main image requirements: pure white RGB(255,255,255) background, ~85% product fill, 1000px minimum for zoom, 2000x2000 recommended. Free checker included.',
    heading: 'Amazon main image requirements',
    answer:
      'Amazon says product shots should be on a white background, RGB(255,255,255), with the product filling 85% or more of the frame. Images should be 500 to 10,000 pixels on the longest side, and larger than 1,000 pixels on each side is preferred so zoom works. JPEG is preferred, and TIFF, PNG and non-animated GIF are accepted. 2000x2000 is a common target.',
    sections: [
      {
        heading: 'Amazon main image specifications at a glance',
        table: {
          headers: ['Requirement', 'Value'],
          rows: [
            ['Background', 'Pure white, RGB(255,255,255)'],
            ['Product fill', '85% or more of the frame'],
            ['Allowed size range', '500 to 10,000 px on the longest side'],
            ['Preferred for zoom', 'Larger than 1,000 px on each side'],
            ['Commonly used target', '2000 x 2000 px, 1:1 square (a common seller target, not an Amazon figure)'],
            ['File formats', 'JPEG (preferred), TIFF, PNG, non-animated GIF'],
            ['File size', 'Amazon’s seller blog states no cap and says to keep files as small as quality allows. Third-party guides cite 10 MB.'],
            ['Content', 'Only the product is the widely repeated rule: no text, logos, watermarks or props (not stated on the pages we could read)'],
          ],
        },
      },
      {
        heading: 'Why the white background and 85% fill matter',
        paragraphs: [
          'Amazon uses the main image in search results and on the product page, so a clean white background keeps listings consistent. A product that fills most of the frame stays readable in small search thumbnails and makes the zoom feature useful.',
          'Near-white backgrounds such as RGB(250,250,250) can fail validation even though they look white on screen. Pixoshot post-processes Amazon Main outputs so the background is exactly RGB(255,255,255).',
        ],
      },
      {
        heading: 'Common reasons main images get suppressed',
        bullets: [
          'Off-white or gradient backgrounds',
          'Text, badges, watermarks or promotional graphics on the main image',
          'The product is too small in the frame, or cropped',
          'Props or accessories that are not included with the product',
          'Low resolution that blocks the zoom feature',
        ],
      },
      {
        heading: 'How to check and fix your image',
        paragraphs: [
          'Run your image through the free Pixoshot Amazon image checker to test dimensions, background purity and product fill in your browser. Nothing is uploaded. If an image fails, the Amazon Main preset generates a compliant 2000x2000 version from your original photo.',
          'Requirements can differ by category and change over time, so confirm the rules for your category in Amazon Seller Central.',
        ],
      },
      {
        heading: 'AI-generated images on Amazon',
        paragraphs: [
          'Amazon staff say the usual image rules apply whether or not AI is involved, and that light AI retouching is treated like normal photo editing. The main image must still accurately show your real product on pure white.',
          'Amazon now asks sellers to disclose images that contain photorealistic AI-generated people. In the listing tool you tick the AI-generated people option, or add the keyword contains-synthetic-performer to the image metadata. Images with no people, or with real people, are not affected. This comes from Amazon staff posts in the Seller Central forums, so check the current policy in Seller Central.',
        ],
      },
    ],
    faqs: [
      {
        q: 'What size should an Amazon main image be?',
        a: 'Amazon accepts 500 to 10,000 pixels on the longest side and prefers images larger than 1,000 pixels on each side so zoom works. 2000x2000 pixels in a 1:1 square is a common seller target.',
      },
      {
        q: 'Does an Amazon main image need a pure white background?',
        a: 'Yes, in most cases. Amazon says shots should be on white, RGB(255,255,255), and near-white or gradient backgrounds can lead to suppression.',
      },
      {
        q: 'How much of the frame should the product fill?',
        a: 'Amazon says 85% or more of the frame, so the product stays clear in search thumbnails and supports zoom.',
      },
      {
        q: 'Can I use AI-generated images on Amazon?',
        a: 'Amazon has no ban that we could find, and staff say the normal image rules apply. The image must accurately show your product, and photorealistic AI-generated people must be disclosed.',
      },
      {
        q: 'Can I put text or a logo on the main image?',
        a: 'No. The main image should show only the product. Put text, infographics and lifestyle scenes in the additional images.',
      },
    ],
    cta: { label: 'Check your Amazon image free', href: '/tools/amazon-image-checker' },
    related: ['shopify-product-image-size-guide', 'white-background-product-photo'],
    sources: [
      { label: 'Amazon Sell blog: How to take product photos', url: 'https://sell.amazon.com/blog/product-photos' },
      { label: 'Amazon Seller Forums: AI-generated product images', url: 'https://sellercentral.amazon.com/seller-forums/discussions/t/33503429-9a8a-4925-bef6-944b4c8ea1ac' },
    ],
    updated: '2026-12-10',
  },
  {
    slug: 'shopify-product-image-size-guide',
    topic: 'Marketplaces',
    title: 'Shopify Product Image Size Guide: 2048x2048 and Best Practices',
    description:
      'Shopify product image size guide: use 2048x2048 square images, keep a consistent aspect ratio, exceed 800px for zoom, and compress for fast collection pages.',
    heading: 'Shopify product image size guide',
    answer:
      'Use square 2048x2048 pixel product images on Shopify. Keep the same aspect ratio across a collection so grids line up, make images larger than 800 pixels to support zoom, and compress files to load quickly. Pixoshot targets 2048x2048 progressive JPEGs under about 1.5 MB.',
    sections: [
      {
        heading: 'Recommended Shopify product image settings',
        table: {
          headers: ['Setting', 'Recommendation'],
          rows: [
            ['Size', '2048 x 2048 px'],
            ['Aspect ratio', '1:1 square, consistent across the store'],
            ['Zoom', 'Larger than 800 px so product zoom works'],
            ['Format', 'JPEG for photos, PNG for transparency'],
            ['File weight', 'Compress for speed; Pixoshot targets under about 1.5 MB'],
          ],
        },
      },
      {
        heading: 'Why a consistent aspect ratio matters',
        paragraphs: [
          'Collection grids crop or letterbox images that do not share an aspect ratio. A square 1:1 set keeps your catalog aligned and avoids awkward cropping on mobile.',
        ],
      },
      {
        heading: 'Speed and Core Web Vitals',
        paragraphs: [
          'Large uncompressed images slow product pages, which hurts both conversion and search performance. Exporting progressive JPEGs at a sensible quality keeps pages fast without visible loss.',
        ],
      },
      {
        heading: 'Generate and check Shopify images',
        paragraphs: [
          'The Shopify Hero preset creates a clean studio-style 2048x2048 image with a soft neutral backdrop and natural shadow. The free Shopify image checker tests size, aspect ratio and file weight in your browser.',
        ],
      },
    ],
    faqs: [
      {
        q: 'What is the best Shopify product image size?',
        a: '2048x2048 pixels in a 1:1 square is a strong default. It supports zoom and works well in collection grids.',
      },
      {
        q: 'Should all my Shopify product images be square?',
        a: 'A consistent aspect ratio matters more than the specific ratio. Square images are the simplest way to keep grids aligned.',
      },
      {
        q: 'How large should product images be for zoom?',
        a: 'Images larger than 800 pixels enable zoom on most themes.',
      },
    ],
    cta: { label: 'Check your Shopify image free', href: '/tools/shopify-image-checker' },
    related: ['amazon-main-image-requirements'],
    sources: [{ label: 'Shopify Help Center: Product media', url: 'https://help.shopify.com/en/manual/products/product-media/product-media-types' }],
    updated: '2026-12-10',
  },
  {
    slug: 'white-background-product-photo',
    topic: 'Basics',
    title: 'How to Make a White Background Product Photo (Step by Step)',
    description:
      'Make a clean white background product photo from a phone picture: shoot in even light, get a pure white background, center the product, and export at 2000x2000.',
    heading: 'How to make a white background product photo',
    answer:
      'To make a white background product photo, shoot the product in even, soft light against a plain surface, center it with space around it, then replace or clean the background to pure white RGB(255,255,255) and export a square image, ideally 2000x2000 pixels. AI tools can do the cleanup from a single phone photo.',
    steps: [
      { name: 'Shoot in even light', text: 'Use soft, diffused daylight or a lightbox. Avoid harsh shadows and mixed light colors.' },
      { name: 'Use a plain surface', text: 'Place the product on a light, uniform surface and keep the camera level and steady.' },
      { name: 'Frame the whole product', text: 'Center the product and leave clean space around it so nothing is cropped.' },
      { name: 'Clean the background to pure white', text: 'Replace the background with RGB(255,255,255). Near-white is not enough for Amazon main images.' },
      { name: 'Export square at 2000x2000', text: 'Save as a high-quality JPEG in a 1:1 square so it works for zoom and marketplace grids.' },
    ],
    sections: [
      {
        heading: 'Why pure white matters',
        paragraphs: [
          'Marketplaces such as Amazon expect a pure white main image background, RGB(255,255,255). A gray or cream cast that looks fine on a phone screen can still fail validation, so check the actual pixel values.',
        ],
      },
      {
        heading: 'Common mistakes',
        bullets: [
          'Shadows or a gray gradient that never reaches pure white',
          'A product cropped at the edge of the frame',
          'Reflections of the room on glossy packaging',
          'Over-sharpening that creates halos around the product',
        ],
      },
      {
        heading: 'Do it with Pixoshot',
        paragraphs: [
          'Upload one phone photo to the Amazon Main preset. Pixoshot generates the product on white, cleans near-white borders to pure white, centers it at about 85% fill and exports a 2000x2000 JPEG. You can verify the result with the free Amazon image checker first.',
        ],
      },
    ],
    faqs: [
      { q: 'Can I make a white background product photo with just a phone?', a: 'Yes. Shoot in soft, even light on a plain surface, then use an AI studio or editor to clean the background to pure white.' },
      { q: 'What white value should the background be?', a: 'RGB(255,255,255), pure white. Near-white backgrounds can fail marketplace checks.' },
      { q: 'What size should the finished image be?', a: 'A 1:1 square of 2000x2000 pixels works well for Amazon and Shopify.' },
    ],
    cta: { label: 'Make a white background photo', href: '/generate?preset=amazon_main' },
    related: ['amazon-main-image-requirements', 'amazon-lifestyle-and-infographic-images'],
    updated: '2026-12-10',
  },
  {
    slug: 'amazon-lifestyle-and-infographic-images',
    topic: 'Marketplaces',
    title: 'Amazon Lifestyle and Infographic Images: What to Add After the Main Image',
    description:
      'After the main image, use lifestyle and infographic images to show scale, features and use. Learn what each image type does and how to create them.',
    heading: 'Amazon lifestyle and infographic images',
    answer:
      'The main image must be a clean product shot on white, but your additional images can use lifestyle scenes and infographics. Lifestyle images show the product in use and at scale; infographics call out features and benefits with short text. Together they answer buyer questions before they ask.',
    sections: [
      {
        heading: 'What each image type is for',
        table: {
          headers: ['Image type', 'Purpose', 'Tips'],
          rows: [
            ['Main image', 'Win the click in search results', 'Pure white, product only, about 85% fill'],
            ['Lifestyle', 'Show the product in context and at scale', 'Natural setting, clear product, room for text'],
            ['Infographic', 'Explain features and benefits fast', 'Short headline, 3 to 5 bullets, readable at small size'],
          ],
        },
      },
      {
        heading: 'Keep infographics readable',
        bullets: [
          'One headline and a few short bullets, not a paragraph',
          'High contrast text that stays legible on a phone',
          'Do not put promotional claims or prices on the main image',
        ],
      },
      {
        heading: 'Create them with Pixoshot',
        paragraphs: [
          'The Lifestyle preset places your product in a styled scene, and the Infographic preset composes your product with a headline, subheadline and feature bullets at 2000x2000. Both start from the same photo you used for the main image, which keeps the listing consistent.',
        ],
      },
    ],
    faqs: [
      { q: 'Can I use text on Amazon additional images?', a: 'Additional images, unlike the main image, can include text such as feature callouts. Check Amazon policy for your category.' },
      { q: 'How many images should a listing have?', a: 'Use as many slots as you can fill with useful images: a main image, lifestyle, infographic and detail shots.' },
    ],
    cta: { label: 'Create lifestyle and infographic images', href: '/generate?preset=amazon_lifestyle' },
    related: ['amazon-main-image-requirements', 'white-background-product-photo'],
    updated: '2026-12-10',
  },
  {
    slug: 'nano-banana-3-harness',
    path: '/nano-banana-3-harness',
    topic: 'Nano Banana 3',
    title: 'Nano Banana 3 Harness: Open-Source Studio for Editing, Layers and Upscaling',
    description:
      'Pixoshot is an open-source harness for Nano Banana 3: multi-turn editing, reference images, binary masks, layer decomposition and editable SVG layering.',
    heading: 'A Nano Banana 3 harness you can read and run',
    answer:
      'A Nano Banana 3 harness wraps the model in the plumbing a real app needs: model registry, request validation, multi-turn sessions, reference images, mask editing, layer decomposition, SVG output, upscaling and output verification. Pixoshot is an open-source, bring-your-own-key harness that implements these in TypeScript on Next.js.',
    sections: [
      {
        heading: 'What the harness covers',
        table: {
          headers: ['Capability', 'How Pixoshot handles it'],
          rows: [
            ['Model registry', 'One registry defines resolutions (1K to 8K), 14 aspect-ratio presets and capability flags per model'],
            ['Multi-turn editing', 'Sessions keep an interaction ID so each edit continues from the previous result'],
            ['Reference images', 'Up to 14 per request in Google’s docs: up to 10 object images and up to 4 character images'],
            ['Thinking levels', 'Minimal, medium or high thinking passed through to the model'],
            ['Search grounding', 'Optional Google Search grounding for product facts and context'],
            ['Native upscaling', 'The documented upscale task to 2K, 4K or 8K'],
            ['Cost estimates', 'Every response includes an estimated per-image cost so bring-your-own-key spend is visible'],
            ['Output verification', 'Marketplace and social outputs are audited for exact size, file weight and, on white-background presets, product fill and a pure-white border'],
            ['Mask editing', 'Binary masks (up to 2K) and visual-annotation edits, validated server-side'],
            ['Layer decomposition', 'Splits an image into aligned RGBA layers'],
            ['SVG layering', 'Requests editable SVG output and runs it through a strict sanitizer'],
            ['Other providers', 'Adapters for OpenAI GPT Image 2.6 and 2.5 and Black Forest Labs FLUX.2 Pro'],
          ],
        },
      },
      {
        heading: 'Bring your own key',
        paragraphs: [
          'There are no accounts or hosted credits. You add your own provider key in Settings. It is stored in an encrypted, httpOnly cookie and sent only with your generation requests.',
        ],
      },
      {
        heading: 'Why a harness and not just an API call',
        bullets: [
          'Validate resolution, aspect ratio and mask limits before spending an API call',
          'Normalize provider errors, including expired multi-turn interactions',
          'Sanitize model-generated SVG before it ever reaches the browser',
          'Post-process marketplace outputs deterministically (exact dimensions, pure white)',
        ],
      },
      {
        heading: 'Read the source',
        paragraphs: [
          'The adapters, registry and image pipeline are in the repository under src/server. Pixoshot is MIT licensed, so you can fork it and adapt the harness for your own product.',
        ],
      },
    ],
    faqs: [
      { q: 'What is a Nano Banana 3 harness?', a: 'It is the application layer around the model: validation, sessions, masks, references, post-processing and error handling that turn raw API calls into a usable editing tool.' },
      { q: 'Why use a harness instead of calling the API directly?', a: 'The raw API returns images. A harness validates requests before you spend money, keeps multi-turn edits connected, sanitizes SVG output, sizes images exactly for marketplaces, verifies the result and shows the cost.' },
      { q: 'Is Pixoshot free?', a: 'Yes. It is open source under the MIT license. You pay only your model provider for the images you generate with your own API key.' },
      { q: 'Does it support other models?', a: 'Yes. The adapter layer also supports earlier Gemini image models, OpenAI GPT Image 2.6 and 2.5 and Black Forest Labs FLUX.2 Pro, so you can compare them in one studio.' },
      { q: 'Is Pixoshot affiliated with Google?', a: 'No. Pixoshot is an independent open-source project that calls the Gemini API with your own key. Nano Banana is a Google product name.' },
      { q: 'How do I run it myself?', a: 'Clone the repository, run npm install, copy .env.example to .env.local and run npm run dev. Add your Gemini API key in Settings.' },
    ],
    cta: { label: 'Open the studio', href: '/generate' },
    related: ['nano-banana-3', 'amazon-main-image-requirements'],
    updated: '2026-12-10',
  },
];

import { NANO_BANANA_GUIDES } from './guidesNanoBanana';
import { MODEL_CAPABILITY_GUIDES } from './guidesCapabilities';
import { COMPLIANCE_GUIDES } from './guidesCompliance';
import { PLATFORM_GUIDES } from './guidesPlatforms';
import { PRODUCT_GUIDES } from './guidesProducts';
import { API_KEY_GUIDES } from './guidesApiKeys';
import { INTENT_GUIDES } from './guidesIntent';

export const GUIDES: Guide[] = [...NANO_BANANA_GUIDES, ...MODEL_CAPABILITY_GUIDES, ...COMPLIANCE_GUIDES, ...CORE_GUIDES, ...PLATFORM_GUIDES, ...PRODUCT_GUIDES, ...API_KEY_GUIDES, ...INTENT_GUIDES];

export const GUIDE_TOPICS: GuideTopic[] = ['Nano Banana 3', 'Models', 'Marketplaces', 'By product', 'API keys', 'Basics'];

export const getGuide = (slug: string): Guide | undefined => GUIDES.find((g) => g.slug === slug);

export const guidePath = (guide: Pick<Guide, 'slug' | 'path'>): string => guide.path ?? `/guides/${guide.slug}`;

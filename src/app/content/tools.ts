import type { MarketplacePlatform } from '../../types/marketplace';
import { CHECKER_SPECS, EXTRA_PLATFORMS } from './checkerSpecs';

export interface ToolSeo {
  platform: MarketplacePlatform;
  short: string;
  path: string;
  name: string;
  heading: string;
  answer: string;
  requirements: { headers: string[]; rows: string[][] };
  steps: { name: string; text: string }[];
  faqs: { q: string; a: string }[];
  guide: { slug: string; label: string };
  generatorHref: string;
}


function buildExtraTools(): Record<Exclude<MarketplacePlatform, 'amazon' | 'shopify'>, ToolSeo> {
  const out = {} as Record<Exclude<MarketplacePlatform, 'amazon' | 'shopify'>, ToolSeo>;
  for (const key of EXTRA_PLATFORMS) {
    const spec = CHECKER_SPECS[key];
    const rec = `${spec.recW} x ${spec.recH} px`;
    out[key] = {
      platform: key,
      short: spec.name,
      path: spec.path,
      name: `Free ${spec.name} Product Image Checker`,
      heading: `How the ${spec.name} image checker works`,
      answer: `The free ${spec.name} image checker tests a product photo for ${spec.covers}. It runs entirely in your browser, so your image is never uploaded. Sizes follow published ${spec.name} guidance, so confirm the current rules in your dashboard.`,
      requirements: {
        headers: ['Check', 'Target'],
        rows: [
          ['Recommended size', rec],
          ['Minimum', `${spec.minSide} px on the longest side`],
          ['Aspect ratio', spec.ratioLabel],
          ['File size', `Under ${spec.maxBytesLabel}`],
          ...(spec.white ? [['Background', 'Clean white']] : []),
        ],
      },
      steps: [
        { name: 'Upload your image', text: 'Drop a JPG, PNG or WebP photo into the checker.' },
        { name: 'Read the results', text: 'Review size, aspect ratio, file size and, for white-background platforms, border and fill.' },
        { name: 'Fix failures', text: `Open the ${spec.name} preset in the studio to generate a correctly sized image from the same photo.` },
      ],
      faqs: spec.faqs,
      guide: spec.guide,
      generatorHref: `/generate?preset=${spec.preset}`,
    };
  }
  return out;
}

export const TOOLS: Record<MarketplacePlatform, ToolSeo> = {
  ...buildExtraTools(),
  amazon: {
    platform: 'amazon',
    short: 'Amazon',
    path: '/tools/amazon-image-checker',
    name: 'Free Amazon Product Image Checker',
    heading: 'How the Amazon image checker works',
    answer:
      'The free Amazon image checker tests a product photo against main image rules: pure white RGB(255,255,255) background, about 85% product fill, at least 1000 pixels for zoom, and a 2000x2000 square. It runs entirely in your browser, so your image is never uploaded.',
    requirements: {
      headers: ['Check', 'Target'],
      rows: [
        ['Background', 'Pure white RGB(255,255,255)'],
        ['Product fill', 'About 85% of the frame'],
        ['Zoom eligibility', '1000 px or more on the longest side'],
        ['Recommended size', '2000 x 2000 px, 1:1'],
      ],
    },
    steps: [
      { name: 'Upload your image', text: 'Drop a JPG, PNG or WebP product photo into the checker.' },
      { name: 'Read the results', text: 'Review each check for dimensions, background purity, aspect ratio and product fill.' },
      { name: 'Fix failures', text: 'Open the Amazon Main preset to generate a compliant 2000x2000 version from the same photo.' },
    ],
    faqs: [
      { q: 'Is my image uploaded anywhere?', a: 'No. The analysis runs locally in your browser using the canvas API. The image never leaves your device.' },
      { q: 'What background does Amazon require for main images?', a: 'Pure white, RGB(255,255,255). Near-white backgrounds can fail validation even if they look white.' },
      { q: 'What size should my Amazon main image be?', a: 'At least 1000 pixels on the longest side for zoom. 2000x2000 pixels is the commonly recommended size.' },
      { q: 'Does passing this checker guarantee Amazon approval?', a: 'No. It tests common main image rules. Requirements vary by category, so confirm them in Seller Central.' },
    ],
    guide: { slug: 'amazon-main-image-requirements', label: 'Amazon main image requirements guide' },
    generatorHref: '/generate?preset=amazon_main',
  },
  shopify: {
    platform: 'shopify',
    short: 'Shopify',
    path: '/tools/shopify-image-checker',
    name: 'Free Shopify Product Image Checker',
    heading: 'How the Shopify image checker works',
    answer:
      'The free Shopify image checker tests a product photo for 2048x2048 size, a 1:1 aspect ratio, resolution above 800 pixels for zoom, and a file weight near 1.5 MB or less for fast pages. It runs in your browser, so your image is never uploaded.',
    requirements: {
      headers: ['Check', 'Target'],
      rows: [
        ['Size', '2048 x 2048 px'],
        ['Aspect ratio', '1:1 square, consistent across the store'],
        ['Zoom', 'Larger than 800 px'],
        ['File weight', 'About 1.5 MB or less'],
      ],
    },
    steps: [
      { name: 'Upload your image', text: 'Drop a JPG, PNG or WebP product photo into the checker.' },
      { name: 'Read the results', text: 'Review size, aspect ratio, zoom eligibility and file weight.' },
      { name: 'Fix failures', text: 'Open the Shopify Hero preset to generate a clean 2048x2048 studio image from the same photo.' },
    ],
    faqs: [
      { q: 'Is my image uploaded anywhere?', a: 'No. The analysis runs locally in your browser. The image never leaves your device.' },
      { q: 'What is the best Shopify product image size?', a: '2048x2048 pixels in a 1:1 square is a strong default that supports zoom and fits collection grids.' },
      { q: 'Why does file weight matter for Shopify?', a: 'Heavy images slow product and collection pages, which hurts conversion and search performance.' },
    ],
    guide: { slug: 'shopify-product-image-size-guide', label: 'Shopify product image size guide' },
    generatorHref: '/generate?preset=shopify_hero',
  },
};

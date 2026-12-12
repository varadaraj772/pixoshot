import { CHECKER_SPECS, type CheckerSpec } from './checkerSpecs';
import { MB, statusFor } from '../lib/checkerAnalysis';
import type {
  MarketplaceCheckItem,
  MarketplacePlatform,
  MarketplacePlatformConfig,
} from '../../types/marketplace';

const buildExtraConfig = (spec: CheckerSpec): MarketplacePlatformConfig => {
  const recLabel = `${spec.recW}x${spec.recH}`;
  return {
    name: spec.name,
    title: `${spec.name} image checker`,
    subtitle: `Check your photo against ${spec.name} image guidance: ${spec.covers}. Runs in your browser.`,
    logo: spec.logo,
    maxBytes: spec.maxBytes,
    maxBytesLabel: spec.maxBytesLabel,
    preset: spec.preset as MarketplacePlatformConfig['preset'],
    presetLabel: `${spec.name} preset`,
    otherHref: '/tools',
    otherLabel: 'All image checkers',
    whatChecks: [
      `Size: ${recLabel} recommended, ${spec.minSide}px minimum on the longest side`,
      spec.ratioRange ? `Aspect ratio within ${spec.ratioRange.label}` : `Aspect ratio close to ${spec.ratioLabel}`,
      `File size under ${spec.maxBytesLabel}`,
      ...(spec.white ? ['Near-white border and approximate product fill'] : []),
    ],
    disclaimer: `Sizes follow published ${spec.name} guidance and can change. Confirm the current rules in your ${spec.name} dashboard before publishing.`,
    rulesHeading: `${spec.name} image rules`,
    rulesText: `${recLabel} recommended, ${spec.minSide}px minimum, ${spec.ratioLabel} ratio, under ${spec.maxBytesLabel}${spec.white ? ', clean white background' : ''}.`,
    whyText: `Images that match ${spec.name} sizing look sharp, crop predictably and avoid upload rejections.`,
    nextText: `Generate a correctly sized ${spec.name} image from the same photo in the studio.`,
    buildChecks: (result) => {
      const side = Math.max(result.width, result.height);
      const ratio = result.width / result.height;
      const ratioDiff = Math.abs(ratio / spec.ratio - 1);
      const inRange = spec.ratioRange ? ratio >= spec.ratioRange.min * 0.99 && ratio <= spec.ratioRange.max * 1.01 : false;
      const items: MarketplaceCheckItem[] = [
        {
          label: `Recommended ${recLabel}`,
          detail: `${result.width} x ${result.height}px`,
          status: statusFor(
            result.width >= spec.recW && result.height >= spec.recH,
            side >= spec.minSide,
          ),
          help: `${spec.name} images look best at ${recLabel} or larger. ${spec.minSide}px on the longest side is the minimum.`,
        },
        {
          label: spec.ratioRange ? `Ratio within ${spec.ratioRange.label}` : `${spec.ratioLabel} aspect ratio`,
          detail: `${ratio.toFixed(2)}:1`,
          status: spec.ratioRange ? statusFor(inRange) : statusFor(ratioDiff <= 0.04, ratioDiff <= 0.2),
          help: spec.ratioRange
            ? `${spec.name} accepts feed photos in this range. ${spec.ratioLabel} uses the most screen space.`
            : `${spec.ratioLabel} crops cleanly on ${spec.name}. Other ratios may be cropped.`,
        },
        {
          label: 'File size',
          detail: `${(result.fileSize / MB).toFixed(1)} MB`,
          status: statusFor(result.fileSize <= spec.maxBytes),
          help: `Keep files under ${spec.maxBytesLabel}. JPEG is usually the smallest.`,
        },
      ];
      if (spec.white) {
        items.push(
          {
            label: 'White border',
            detail: `${Math.round(result.borderWhiteRatio * 100)}% near-white`,
            status: statusFor(result.borderWhiteRatio >= 0.97, result.borderWhiteRatio >= 0.85),
            help: 'The main image should sit on a pure white background.',
          },
          {
            label: 'Product fill',
            detail: `~${Math.round(result.fillRatio * 100)}% of frame`,
            status: statusFor(result.fillRatio >= 0.6 && result.fillRatio <= 0.95, result.fillRatio >= 0.45),
            help: 'The product should fill most of the frame without touching the edges.',
          },
        );
      }
      return items;
    },
  };
};

export const PLATFORM_CONFIG: Record<MarketplacePlatform, MarketplacePlatformConfig> = {
  ...(Object.fromEntries(
    Object.values(CHECKER_SPECS).map((spec) => [spec.platform, buildExtraConfig(spec)]),
  ) as Record<Exclude<MarketplacePlatform, 'amazon' | 'shopify'>, MarketplacePlatformConfig>),
  amazon: {
    name: 'Amazon',
    title: 'Amazon image checker',
    subtitle:
      'Check your product image against Amazon main-image rules: pure white background, 2000x2000 size, zoom eligibility, file size, and product fill. Runs in your browser.',
    logo: '/brands/amazon.svg',
    maxBytes: 10 * 1024 * 1024,
    maxBytesLabel: '10MB',
    preset: 'amazon_main',
    presetLabel: 'Amazon Main',
    otherHref: '/tools',
    otherLabel: 'All image checkers',
    whatChecks: [
      'Main image dimensions (2000x2000 recommended) and zoom (>= 1000px)',
      'File size under 10MB (a commonly cited cap)',
      'Near-white border (proxy for pure white RGB 255,255,255)',
      'Approximate product fill inside the frame (~85%)',
    ],
    disclaimer:
      'It cannot detect text, logos, props, or category-specific rules. Always review current Amazon Seller Central requirements before publishing.',
    rulesHeading: 'Amazon main image rules',
    rulesText:
      '2000x2000 recommended, 1000px minimum for zoom, pure white RGB 255 background, ~85% frame fill, JPEG under 10MB, no text or watermarks.',
    whyText:
      'Off-white backgrounds and small images can suppress listings or disable zoom. A compliant main image is the baseline for every listing.',
    nextText:
      'Fix the image in the studio, then add lifestyle and infographic images for the rest of your listing.',
    buildChecks: (result) => [
      {
        label: 'Recommended dimensions',
        detail: `${result.width} x ${result.height}px`,
        status: statusFor(result.width >= 2000 && result.height >= 2000, result.width >= 1000 && result.height >= 1000),
        help: '2000x2000 is the recommended Amazon size. 1000px is the minimum for zoom.',
      },
      {
        label: 'Zoom-eligible',
        detail: result.width >= 1000 && result.height >= 1000 ? 'Yes' : 'No',
        status: statusFor(result.width >= 1000 && result.height >= 1000),
        help: 'Amazon prefers images larger than 1000px on each side so zoom works.',
      },
      {
        label: 'Square 1:1 ratio',
        detail: `${(result.width / result.height).toFixed(2)}:1`,
        status: statusFor(Math.abs(result.width / result.height - 1) <= 0.08, true),
        help: 'Square 1:1 is the safest ratio for Amazon search and product pages.',
      },
      {
        label: 'File size',
        detail: `${(result.fileSize / (1024 * 1024)).toFixed(1)} MB`,
        status: statusFor(result.fileSize <= 10 * 1024 * 1024),
        help: 'Amazon prefers JPEG and says to keep files small. 10MB is the commonly cited cap.',
      },
      {
        label: 'White border',
        detail: `${Math.round(result.borderWhiteRatio * 100)}% near-white`,
        status: statusFor(result.borderWhiteRatio >= 0.97, result.borderWhiteRatio >= 0.85),
        help: 'The main image should sit on pure white RGB(255,255,255).',
      },
      {
        label: 'Product fill',
        detail: `~${Math.round(result.fillRatio * 100)}% of frame`,
        status: statusFor(result.fillRatio >= 0.62 && result.fillRatio <= 0.95, result.fillRatio >= 0.45),
        help: 'Amazon recommends the product fill roughly 85% of the frame.',
      },
    ],
  },
  shopify: {
    name: 'Shopify',
    title: 'Shopify image checker',
    subtitle:
      'Check your product image against official Shopify guidelines: 2048x2048 recommended size, >800px zoom threshold, 1:1 grid ratio, and Core Web Vitals file weight. Runs in your browser.',
    logo: '/brands/shopify.svg',
    maxBytes: 20 * 1024 * 1024,
    maxBytesLabel: '20MB',
    preset: 'shopify_hero',
    presetLabel: 'Shopify Hero',
    otherHref: '/tools',
    otherLabel: 'All image checkers',
    whatChecks: [
      'Recommended 2048x2048 square resolution and >800px zoom support',
      '1:1 aspect ratio consistency for Shopify collection grids',
      'File size under 20MB limit and <1.5MB storefront speed target',
      'Maximum 5000x5000px / 25MP Shopify upload ceiling',
    ],
    disclaimer:
      'Guidelines follow Shopify Help Center defaults. Some themes use 4:5 or 3:2 collection ratios; keep ratios consistent across your catalog.',
    rulesHeading: 'Shopify product image rules',
    rulesText:
      '2048x2048 square (1:1) recommended, >800x800px required for product zoom, maximum 5000x5000px (25MP) and 20MB per file.',
    whyText:
      'Consistent 1:1 square images prevent uneven collection grids, while keeping files under 1.5MB improves storefront speed and Core Web Vitals.',
    nextText:
      'Normalize your photo to an exact 2048x2048 Shopify Hero shot in the studio and export as an optimized JPEG.',
    buildChecks: (result) => {
      const megapixels = (result.width * result.height) / 1_000_000;
      const withinLimit = result.width <= 5000 && result.height <= 5000 && megapixels <= 25;
      const fastTargetBytes = 1.5 * 1024 * 1024;
      const ratioDiff = Math.abs(result.width / result.height - 1);

      return [
        {
          label: 'Recommended 2048x2048',
          detail: `${result.width} x ${result.height}px`,
          status: statusFor(result.width >= 2048 && result.height >= 2048, result.width > 800 && result.height > 800),
          help: 'Shopify recommends 2048x2048px for sharp retina display and product zoom.',
        },
        {
          label: 'Product zoom ready (>800px)',
          detail: result.width > 800 && result.height > 800 ? 'Yes' : 'No',
          status: statusFor(result.width > 800 && result.height > 800),
          help: 'Shopify requires product images larger than 800x800px for zoom.',
        },
        {
          label: 'Upload limit (<= 5000px / 25MP)',
          detail: `${megapixels.toFixed(1)} MP`,
          status: statusFor(withinLimit),
          help: 'Shopify accepts images up to 5000x5000px or 25 megapixels.',
        },
        {
          label: 'Square 1:1 grid ratio',
          detail: `${(result.width / result.height).toFixed(2)}:1`,
          status: statusFor(ratioDiff <= 0.05, ratioDiff <= 0.25),
          help: '1:1 square aligns uniformly across Shopify themes and collection grids.',
        },
        {
          label: 'Storefront speed (<1.5MB)',
          detail: `${(result.fileSize / (1024 * 1024)).toFixed(2)} MB`,
          status: statusFor(result.fileSize <= fastTargetBytes, result.fileSize <= 20 * 1024 * 1024),
          help: 'Shopify accepts up to 20MB, but <1.5MB keeps product pages fast.',
        },
      ];
    },
  },
};

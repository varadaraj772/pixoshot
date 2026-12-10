/**
 * Data for the extra image checkers (eBay, Walmart, Etsy, Instagram, Pinterest).
 * Amazon and Shopify keep their hand-written configs. Sizes come from each platform's published
 * guidance and may change, so every page tells sellers to confirm in their own dashboard.
 */
export type ExtraPlatform = 'ebay' | 'walmart' | 'etsy' | 'instagram' | 'pinterest';

export interface CheckerSpec {
  platform: ExtraPlatform;
  name: string;
  path: string;
  logo: string;
  preset: string;
  /** Smallest acceptable longest side in px. */
  minSide: number;
  /** Recommended size in px. */
  recW: number;
  recH: number;
  /** Target width / height ratio. */
  ratio: number;
  ratioLabel: string;
  /** Accepted width/height range when the platform allows more than one ratio. */
  ratioRange?: { min: number; max: number; label: string };
  maxBytes: number;
  maxBytesLabel: string;
  /** White-background platforms also check border and product fill. */
  white: boolean;
  guide: { slug: string; label: string };
  /** One sentence on what the checker covers. */
  covers: string;
  faqs: { q: string; a: string }[];
}

const MB = 1024 * 1024;

export const CHECKER_SPECS: Record<ExtraPlatform, CheckerSpec> = {
  ebay: {
    platform: 'ebay',
    name: 'eBay',
    path: '/tools/ebay-image-checker',
    logo: '/brands/ebay.svg',
    preset: 'ebay_main',
    minSide: 500,
    recW: 1600,
    recH: 1600,
    ratio: 1,
    ratioLabel: '1:1',
    maxBytes: 12 * MB,
    maxBytesLabel: '12MB',
    white: true,
    guide: { slug: 'ebay-product-image-requirements', label: 'eBay product image requirements guide' },
    covers: 'a 1600x1600 square, at least 500 pixels on the longest side, a clean white background and a file under 12 MB',
    faqs: [
      { q: 'What size should eBay photos be?', a: 'eBay accepts photos with a longest side of at least 500 pixels. 1600 pixels is the usual recommendation because it enables zoom.' },
      { q: 'Does eBay require a white background?', a: 'A plain white or neutral background is strongly recommended for the main photo and is required in some categories. Confirm your category rules in Seller Hub.' },
      { q: 'Is my image uploaded anywhere?', a: 'No. The checks run in your browser and the image never leaves your device.' },
    ],
  },
  walmart: {
    platform: 'walmart',
    name: 'Walmart',
    path: '/tools/walmart-image-checker',
    logo: '/brands/walmart.svg',
    preset: 'walmart_main',
    minSide: 1500,
    recW: 2000,
    recH: 2000,
    ratio: 1,
    ratioLabel: '1:1',
    maxBytes: 5 * MB,
    maxBytesLabel: '5MB',
    white: true,
    guide: { slug: 'walmart-main-image-requirements', label: 'Walmart main image requirements guide' },
    covers: 'a 2000x2000 square, at least 1500 pixels for zoom, a pure white background and a file near 2 MB or less',
    faqs: [
      { q: 'What size is a Walmart main image?', a: 'Walmart asks for a square image, at least 1500 pixels for zoom and under 5 MB. Walmart’s Canada docs recommend 2200x2200, and 2000x2000 or more is a safe target.' },
      { q: 'Does Walmart require a white background?', a: 'Yes. Main images should show the product on a pure white background with no text, badges or watermarks.' },
      { q: 'Is my image uploaded anywhere?', a: 'No. The checks run in your browser and the image never leaves your device.' },
    ],
  },
  etsy: {
    platform: 'etsy',
    name: 'Etsy',
    path: '/tools/etsy-image-checker',
    logo: '/brands/etsy.svg',
    preset: 'etsy_listing',
    minSide: 2000,
    recW: 2800,
    recH: 2100,
    ratio: 4 / 3,
    ratioLabel: '4:3',
    maxBytes: 10 * MB,
    maxBytesLabel: '10MB',
    white: false,
    guide: { slug: 'etsy-listing-photo-size', label: 'Etsy listing photo size guide' },
    covers: 'at least 2000 pixels, a landscape or square frame (4:3 is Pixoshot’s suggested ratio) and a modest file size',
    faqs: [
      { q: 'What size should Etsy listing photos be?', a: 'Etsy recommends at least 2000 pixels in width and height, and says images over 1 MB may not finish uploading. Etsy gives no fixed ratio; Pixoshot suggests 4:3 landscape such as 2800x2100 because it crops cleanly.' },
      { q: 'Does Etsy need a white background?', a: 'No. Natural, styled scenes usually perform well on Etsy. Use a clean background that shows the product clearly.' },
      { q: 'Is my image uploaded anywhere?', a: 'No. The checks run in your browser and the image never leaves your device.' },
    ],
  },
  instagram: {
    platform: 'instagram',
    name: 'Instagram',
    path: '/tools/instagram-image-checker',
    logo: '/brands/instagram.svg',
    preset: 'social_feed',
    minSide: 1080,
    recW: 1080,
    recH: 1350,
    ratio: 4 / 5,
    ratioLabel: '4:5',
    ratioRange: { min: 0.75, max: 1.91, label: '3:4 to 1.91:1' },
    maxBytes: 8 * MB,
    maxBytesLabel: '8MB',
    white: false,
    guide: { slug: 'social-product-photo-sizes', label: 'social product photo sizes guide' },
    covers: 'a feed ratio between 4:5 and 1.91:1 (3:4 is now also supported in the app), 1080 pixels wide as a recommended size, and Instagram’s 8 MB limit for JPEG photos',
    faqs: [
      { q: 'What size is an Instagram feed post?', a: 'Instagram’s publishing docs accept feed photos from 4:5 to 1.91:1, in JPEG up to 8 MB, 320 to 1440 pixels wide. 1080x1350 (4:5) uses the most space, and 1080x1080 or 1080x566 also work. The app now also supports 3:4, and the profile grid shows 3:4 crops.' },
      { q: 'What about Stories and Reels?', a: 'Instagram recommends 9:16 for Stories and Reels. 1080x1920 pixels is the usual size at that ratio. Open the studio and pick Story / Reel to generate it.' },
      { q: 'Is my image uploaded anywhere?', a: 'No. The checks run in your browser and the image never leaves your device.' },
    ],
  },
  pinterest: {
    platform: 'pinterest',
    name: 'Pinterest',
    path: '/tools/pinterest-image-checker',
    logo: '/brands/pinterest.svg',
    preset: 'pinterest_pin',
    minSide: 1000,
    recW: 1000,
    recH: 1500,
    ratio: 2 / 3,
    ratioLabel: '2:3',
    maxBytes: 20 * MB,
    maxBytesLabel: '20MB',
    white: false,
    guide: { slug: 'social-product-photo-sizes', label: 'social product photo sizes guide' },
    covers: 'a 1000x1500 (2:3) vertical pin, at least 1000 pixels wide and a file under 20 MB',
    faqs: [
      { q: 'What size is a Pinterest pin?', a: 'Pinterest recommends a 2:3 vertical ratio such as 1000x1500 pixels. Very tall pins may be cropped in the feed.' },
      { q: 'Does a vertical pin matter?', a: 'Yes. Vertical pins take more room in the feed and tend to get more attention than square or landscape images.' },
      { q: 'Is my image uploaded anywhere?', a: 'No. The checks run in your browser and the image never leaves your device.' },
    ],
  },
};

export const EXTRA_PLATFORMS = Object.keys(CHECKER_SPECS) as ExtraPlatform[];

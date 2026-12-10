import type { Guide } from './guides';

const UPDATED = '2026-12-10';
const CONFIRM =
  'Marketplaces change their rules and publish slightly different figures on different help pages. Treat these numbers as a safe target and confirm the current requirements in your seller dashboard.';

export const PLATFORM_GUIDES: Guide[] = [
  {
    slug: 'ebay-product-image-requirements',
    topic: 'Marketplaces',
    title: 'eBay Product Image Size and Requirements (2026)',
    description:
      'eBay photo requirements: 500 px minimum on the longest side, 1600 px recommended, file size limits and background tips. Make eBay-ready images with a free AI studio.',
    heading: 'eBay product image size and requirements',
    answer:
      'eBay requires photos to be at least 500 pixels on the longest side, and recommends about 1600 pixels so buyers can zoom on desktop and mobile. A clean, uncluttered background is best practice, though eBay does not require pure white for every category. Aim for a square or near-square JPEG.',
    sections: [
      {
        heading: 'eBay image specifications',
        table: {
          headers: ['Item', 'Value'],
          rows: [
            ['Minimum size', '500 px on the longest side'],
            ['Recommended size', 'About 1600 px on the longest side (eBay pages cite 800 to 1600)'],
            ['Pixoshot eBay Main preset', '1600 x 1600 px, product on white, centred'],
            ['Upload limit', 'eBay pages cite 7 MB to 12 MB per image'],
            ['Background', 'Clean and uncluttered; white is the common choice'],
            ['Borders and text', 'Avoid borders, watermarks and promotional text'],
          ],
        },
        paragraphs: [CONFIRM],
      },
      {
        heading: 'Tips for eBay listings',
        bullets: [
          'Use all the photo slots: front, back, details, scale and any flaws.',
          'Keep the product large in the frame so it reads in small search thumbnails.',
          'Use a consistent background across a shop so listings look professional.',
          'For used items, show condition honestly in addition to the clean main image.',
        ],
      },
    ],
    faqs: [
      { q: 'What size should eBay photos be?', a: 'At least 500 pixels on the longest side. About 1600 pixels is recommended for good zoom on all devices.' },
      { q: 'Does eBay require a white background?', a: 'Not for every category. A clean background is best practice and white is the common choice, but check the rules for your category.' },
    ],
    cta: { label: 'Create an eBay main image', href: '/generate?preset=ebay_main' },
    related: ['white-background-product-photo', 'walmart-main-image-requirements'],
    sources: [
      { label: 'eBay Help: Adding pictures to listings', url: 'https://www.ebay.com/help/selling/listings/adding-pictures-listings?id=4148' },
    ],
    updated: UPDATED,
  },
  {
    slug: 'walmart-main-image-requirements',
    topic: 'Marketplaces',
    title: 'Walmart Marketplace Main Image Requirements (2026)',
    description:
      'Walmart main image requirements: seamless white background RGB 255, 2000 x 2000 px for zoom, 1:1 ratio, file size and content rules. Make compliant images fast.',
    heading: 'Walmart Marketplace main image requirements',
    answer:
      'Walmart main images should show the item on a seamless white background, RGB 255,255,255, in a 1:1 square. Walmart’s guidance cites 2000 x 2000 pixels for zoom, with 500 x 500 as an absolute minimum, and no logos, watermarks, overlays or text on the image. Keep the file under 2 MB to satisfy the strictest figure.',
    sections: [
      {
        heading: 'Walmart main image specifications',
        table: {
          headers: ['Item', 'Value'],
          rows: [
            ['Background', 'Seamless white, RGB 255,255,255'],
            ['Aspect ratio', '1:1 square'],
            ['Size for zoom', '2000 x 2000 px (300 ppi)'],
            ['Absolute minimum', '500 x 500 px (no zoom)'],
            ['File size', 'Walmart pages list 2 MB to 5 MB; 2 MB is the safe target'],
            ['Content', 'No extra graphics, logos, watermarks, overlays or text'],
            ['Walmart Canada developer docs', 'Recommend 2200 x 2200 px, 1500 px minimum for zoom, 5 MB maximum'],
            ['Pixoshot Walmart Main preset', '2000 x 2000 px, pure white, under 2 MB'],
          ],
        },
        paragraphs: [CONFIRM],
      },
      {
        heading: 'Common reasons Walmart images are rejected',
        bullets: [
          'Off-white or gradient backgrounds.',
          'Text, badges, logos or watermarks on the main image.',
          'Products cropped at the edge or too small in the frame.',
          'Accessories shown that do not ship with the item.',
        ],
      },
    ],
    faqs: [
      { q: 'What size should Walmart main images be?', a: '2000 x 2000 pixels for zoom, as a 1:1 square. 500 x 500 is the absolute minimum but disables zoom.' },
      { q: 'What is the Walmart image file size limit?', a: 'Walmart’s own pages list different caps, from 2 MB to 5 MB. Keeping files under 2 MB satisfies all of them.' },
    ],
    cta: { label: 'Create a Walmart main image', href: '/generate?preset=walmart_main' },
    related: ['amazon-main-image-requirements', 'white-background-product-photo'],
    sources: [
      { label: 'Walmart Marketplace developer docs (Canada)', url: 'https://developer.walmart.com/ca-marketplace/docs/set-up-item-add-your-items-from-walmarts-catalog' },
    ],
    updated: UPDATED,
  },
  {
    slug: 'etsy-listing-photo-size',
    topic: 'Marketplaces',
    title: 'Etsy Listing Photo Size and Best Practices (2026)',
    description:
      'Etsy listing photo size: at least 2000 px, 4:3 landscape or square, thumbnail crop and file rules. Create warm, natural Etsy photos from a phone shot.',
    heading: 'Etsy listing photo size and best practices',
    answer:
      'Etsy recommends listing photos at least 2000 pixels wide and tall, with the first photo at least 635 pixels so it ranks well in search. Etsy gives no fixed ratio, so 4:3 landscape (Pixoshot’s suggestion) or 1:1 square both work. Use JPG or PNG; transparent PNGs and animated GIFs are not allowed.',
    sections: [
      {
        heading: 'Etsy photo specifications',
        table: {
          headers: ['Item', 'Value'],
          rows: [
            ['Recommended size', 'At least 2000 px wide and tall'],
            ['First photo minimum', '635 px on each side to avoid ranking lower'],
            ['Aspect ratio', 'No fixed ratio from Etsy; 4:3 landscape or 1:1 square both work'],
            ['Search thumbnail', 'Roughly 570 x 456 px, cropped automatically'],
            ['Formats', 'JPG, PNG or GIF; no transparent PNG or animated GIF'],
            ['Pixoshot Etsy Listing preset', '2800 x 2100 px (4:3), natural scene'],
          ],
        },
        paragraphs: [CONFIRM],
      },
      {
        heading: 'What makes Etsy photos work',
        bullets: [
          'Natural light and tactile surfaces such as wood, linen and stone suit handmade goods.',
          'Keep the whole product inside the thumbnail crop, which trims the edges.',
          'Show scale with a hand or familiar object in a later photo.',
          'Keep a consistent look across the shop.',
        ],
      },
    ],
    faqs: [
      { q: 'What size are Etsy listing photos?', a: 'At least 2000 pixels wide and tall is recommended, with no fixed ratio from Etsy (4:3 landscape is Pixoshot’s suggestion). The first photo should be at least 635 pixels on each side.' },
      { q: 'Does Etsy allow white backgrounds?', a: 'Yes, but many shops use natural lifestyle scenes to stand out. Pixoshot’s Etsy preset creates a warm, natural scene.' },
    ],
    cta: { label: 'Create an Etsy listing photo', href: '/generate?preset=etsy_listing' },
    related: ['white-background-product-photo', 'social-product-photo-sizes'],
    sources: [
      { label: 'Etsy Help: How to add photos to your listings', url: 'https://help.etsy.com/hc/en-us/articles/115015663347-How-to-Add-Photos-to-Your-Listings' },
    ],
    updated: UPDATED,
  },
  {
    slug: 'social-product-photo-sizes',
    topic: 'Marketplaces',
    title: 'Product Photo Sizes for Instagram, Stories and Pinterest (2026)',
    description:
      'Instagram feed 1080x1350, Stories and Reels 1080x1920, Pinterest pins 1000x1500: the product photo sizes that work, and how to make all of them from one photo.',
    heading: 'Product photo sizes for Instagram, Stories and Pinterest',
    answer:
      'Use 1080 x 1350 pixels (4:5) for Instagram feed posts, 9:16 (usually 1080 x 1920) for Stories and Reels, and 1000 x 1500 (2:3) for Pinterest pins. Instagram accepts feed photos from 4:5 to 1.91:1 and now also supports 3:4. Pixoshot’s social pack creates these sizes from a single product photo.',
    sections: [
      {
        heading: 'Common social image sizes',
        table: {
          headers: ['Placement', 'Size', 'Ratio'],
          rows: [
            ['Instagram feed (portrait)', '1080 x 1350 px', '4:5 (3:4 also supported in the app)'],
            ['Instagram feed (square)', '1080 x 1080 px', '1:1'],
            ['Instagram feed (landscape)', '1080 x 566 px', '1.91:1 (widest allowed)'],
            ['Instagram feed limits (publishing API)', 'JPEG, up to 8 MB, 320 to 1440 px wide', '4:5 to 1.91:1'],
            ['Stories and Reels', '1080 x 1920 px', '9:16 (recommended by Instagram)'],
            ['Pinterest standard pin', '1000 x 1500 px', '2:3'],
            ['Website hero banner', '2520 x 1080 px', '21:9'],
          ],
        },
        paragraphs: [
          'Instagram’s publishing documentation sets the feed photo range (4:5 to 1.91:1, JPEG, 8 MB, 320 to 1440 px wide) and recommends 9:16 for Stories and Reels. Exact pixel sizes such as 1080 x 1350 and 1080 x 1920 are common conventions that fit those ratios. The app also supports 3:4 photos, and the profile grid shows 3:4 crops, so keep the product away from the top and bottom edges of a 4:5 image.',
          'Pinterest’s figures come from its help pages. Platforms change their layouts, so check current guidance before a big campaign.',
        ],
      },
      {
        heading: 'Design tips for each format',
        bullets: [
          'Stories and Reels: keep the product in the middle third; the top and bottom are covered by interface elements.',
          'Pinterest: leave room at the top for a title and keep the scene aspirational.',
          'Feed: 4:5 takes more screen space than square, which helps the post stand out.',
          'Banners: put the product to one side and leave clear space for a headline.',
        ],
      },
    ],
    faqs: [
      { q: 'What is the best Instagram image size for products?', a: '1080 x 1350 pixels (4:5) is the common default for feed posts because it uses more screen space than a square. Instagram accepts 4:5 to 1.91:1 through its publishing API, and the app now also supports 3:4.' },
      { q: 'What size are Instagram Stories and Reels?', a: 'Instagram recommends a 9:16 ratio. 1080 x 1920 pixels is the usual size. Keep the product in the middle so interface elements do not cover it.' },
      { q: 'Does the Instagram profile grid crop my photo?', a: 'The grid shows 3:4 crops, so a 4:5 image is trimmed slightly at the sides in the grid. The full image shows when opened.' },
      { q: 'What size is a Pinterest pin?', a: '1000 x 1500 pixels, a 2:3 ratio, is the standard recommendation.' },
    ],
    cta: { label: 'Create the social pack', href: '/generate' },
    related: ['etsy-listing-photo-size', 'nano-banana-3-prompts-product-photography'],
    sources: [
      { label: 'Meta developers: Instagram media publishing limits', url: 'https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/media' },
      { label: 'Pinterest Help: Pin specs', url: 'https://help.pinterest.com/en/article/review-pin-specs' },
      { label: 'Pinterest Help: Product specs for ads', url: 'https://help.pinterest.com/en/business/article/pinterest-product-specs' },
    ],
    updated: UPDATED,
  },
];

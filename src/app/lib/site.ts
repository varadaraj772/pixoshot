export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://pixoshot.store').replace(/\/$/, '');
export const SITE_NAME = 'Pixoshot';
/** Bare hostname, used as the alternate site name (Google Site Names fallback). */
export const SITE_HOST = new URL(SITE_URL).hostname;
export const SITE_TAGLINE = 'Open-source AI product photography for online sellers';
export const SITE_DESCRIPTION =
  'A free, open-source studio for Nano Banana 3, GPT Image, FLUX, Seedream and more: turn one phone photo into Amazon, Shopify, eBay, Walmart and Etsy images, lifestyle scenes, infographics and social posts, each cropped to its exact size and checked. Bring your own API key.';
export const GITHUB_URL = 'https://github.com/varadaraj772/pixoshot';
export const DEFAULT_OG_IMAGE = '/showcase/ex2.jpg';

export const absoluteUrl = (path = '/'): string => `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;

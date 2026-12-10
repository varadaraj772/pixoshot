export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://pixoshot.store').replace(/\/$/, '');
export const SITE_NAME = 'Pixoshot';
export const SITE_TAGLINE = 'Open-source AI product photography for Amazon and Shopify sellers';
export const SITE_DESCRIPTION =
  'Turn a phone photo into a 2000x2000 pure-white Amazon main image, a 2048x2048 Shopify product shot, lifestyle scenes, and infographics. Open source, bring your own API key, with free image compliance checkers.';
export const GITHUB_URL = 'https://github.com/varadaraj772/pixoshot';
export const DEFAULT_OG_IMAGE = '/showcase/ex2.jpg';

export const absoluteUrl = (path = '/'): string => `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;

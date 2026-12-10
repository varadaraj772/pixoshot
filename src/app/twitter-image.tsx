import { renderOg } from './lib/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Open-source AI product photography';

export default function Image() {
  return renderOg('Open-source AI product photography', 'Amazon 2000x2000 and Shopify 2048x2048 images from one phone photo');
}

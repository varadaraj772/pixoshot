import { renderOg } from '../../lib/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Free Shopify Product Image Checker';

export default function Image() {
  return renderOg('Free Shopify Product Image Checker', 'Test 2048x2048 size, aspect ratio and file weight in your browser');
}

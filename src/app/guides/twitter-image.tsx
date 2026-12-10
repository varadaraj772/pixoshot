import { renderOg } from '../lib/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Amazon and Shopify product image guides';

export default function Image() {
  return renderOg('Amazon and Shopify product image guides', 'Requirements, sizes and best practices');
}

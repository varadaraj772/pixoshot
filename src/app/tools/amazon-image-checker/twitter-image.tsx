import { renderOg } from '../../lib/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Free Amazon Product Image Checker';

export default function Image() {
  return renderOg('Free Amazon Product Image Checker', 'Test white background, size, zoom eligibility and product fill in your browser');
}

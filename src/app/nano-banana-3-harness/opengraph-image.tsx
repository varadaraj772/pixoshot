import { notFound } from 'next/navigation';
import { getGuide } from '../content/guides';
import { renderOg } from '../lib/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Nano Banana 3 harness: open-source studio';

export default function Image() {
  const guide = getGuide('nano-banana-3-harness');
  if (!guide) notFound();
  return renderOg(guide.heading, guide.description);
}

import { notFound } from 'next/navigation';
import { GUIDES, getGuide } from '../../content/guides';
import { renderOg } from '../../lib/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Pixoshot guide';

export function generateStaticParams() {
  return GUIDES.filter((guide) => !guide.path).map((guide) => ({ slug: guide.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide) notFound();
  return renderOg(guide.heading, guide.description);
}

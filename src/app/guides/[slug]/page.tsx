import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import GuideArticle from '../../components/seo/GuideArticle';
import { GUIDES, getGuide, guidePath } from '../../content/guides';
import { DEFAULT_OG_IMAGE, absoluteUrl } from '../../lib/site';

type Params = { slug: string };

export const dynamicParams = false;

// Guides with their own top-level path (for example /nano-banana-3) are served there.
export function generateStaticParams(): Params[] {
  return GUIDES.filter((guide) => !guide.path).map((guide) => ({ slug: guide.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide) return {};
  const path = guidePath(guide);
  return {
    title: guide.title,
    description: guide.description,
    alternates: { canonical: path },
    openGraph: {
      type: 'article',
      url: absoluteUrl(path),
      title: guide.title,
      description: guide.description,
      images: [DEFAULT_OG_IMAGE],
      modifiedTime: guide.updated,
    },
  };
}

export default async function GuidePage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide || guide.path) notFound();
  return <GuideArticle guide={guide} />;
}

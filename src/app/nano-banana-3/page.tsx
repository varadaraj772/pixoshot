import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import GuideArticle from '../components/seo/GuideArticle';
import { getGuide, guidePath } from '../content/guides';
import { DEFAULT_OG_IMAGE, absoluteUrl } from '../lib/site';

const guide = getGuide('nano-banana-3');

export const metadata: Metadata = guide
  ? {
      title: { absolute: guide.title },
      description: guide.description,
      alternates: { canonical: guidePath(guide) },
      keywords: ['Nano Banana 3', 'Nano Banana 3 pricing', 'Nano Banana 3 API', 'Nano Banana 3 prompts', 'Nano Banana 3 product photography'],
      openGraph: {
        type: 'article',
        url: absoluteUrl(guidePath(guide)),
        title: guide.title,
        description: guide.description,
        images: [DEFAULT_OG_IMAGE],
        modifiedTime: guide.updated,
      },
    }
  : {};

export default function NanoBanana3Page() {
  if (!guide) notFound();
  return <GuideArticle guide={guide} />;
}

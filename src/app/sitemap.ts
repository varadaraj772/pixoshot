import type { MetadataRoute } from 'next';
import { GUIDES, guidePath } from './content/guides';
import { CHECKER_SPECS, EXTRA_PLATFORMS } from './content/checkerSpecs';
import { CATALOG, modelSlug } from './content/providerCatalog';
import { absoluteUrl } from './lib/site';

// Only public, indexable pages. The studio, gallery and settings are excluded.
export default function sitemap(): MetadataRoute.Sitemap {
  const staticPages: MetadataRoute.Sitemap = [
    { url: absoluteUrl('/'), changeFrequency: 'weekly', priority: 1 },
    { url: absoluteUrl('/tools/amazon-image-checker'), changeFrequency: 'monthly', priority: 0.9 },
    { url: absoluteUrl('/tools/shopify-image-checker'), changeFrequency: 'monthly', priority: 0.9 },
    { url: absoluteUrl('/tools'), changeFrequency: 'monthly', priority: 0.8 },
    ...EXTRA_PLATFORMS.map((key) => ({ url: absoluteUrl(CHECKER_SPECS[key].path), changeFrequency: 'monthly' as const, priority: 0.85 })),
    { url: absoluteUrl('/providers'), changeFrequency: 'weekly', priority: 0.9 },
    ...CATALOG.map((p) => ({ url: absoluteUrl(`/providers/${p.id}`), changeFrequency: 'weekly' as const, priority: 0.8 })),
    ...CATALOG.flatMap((p) => p.models.flatMap((m) => (modelSlug(m) ? [{ url: absoluteUrl(`/providers/${p.id}/${modelSlug(m)}`), changeFrequency: 'weekly' as const, priority: 0.7 }] : []))),
    { url: absoluteUrl('/guides'), changeFrequency: 'weekly', priority: 0.8 },
    { url: absoluteUrl('/about'), changeFrequency: 'yearly', priority: 0.4 },
    { url: absoluteUrl('/privacy'), changeFrequency: 'yearly', priority: 0.2 },
    { url: absoluteUrl('/terms'), changeFrequency: 'yearly', priority: 0.2 },
  ];

  const guides: MetadataRoute.Sitemap = GUIDES.map((guide) => ({
    url: absoluteUrl(guidePath(guide)),
    lastModified: guide.updated,
    changeFrequency: 'monthly',
    priority: guide.topic === 'Nano Banana 3' ? 0.95 : 0.8,
  }));

  return [...staticPages, ...guides];
}

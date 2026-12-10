import type { MetadataRoute } from 'next';

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://pixoshot.varada.me';

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [
    '',
    '/generate',
    '/gallery',
    '/settings',
    '/tools/amazon-image-checker',
    '/tools/shopify-image-checker',
    '/privacy',
    '/terms',
  ];

  return routes.map((route) => ({
    url: `${BASE_URL}${route}`,
    lastModified: new Date(),
    changeFrequency: route === '/tools/amazon-image-checker' ? 'weekly' : 'monthly',
    priority: route === '' || route === '/tools/amazon-image-checker' ? 1 : 0.7,
  }));
}

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://pixoshot.varada.me';

export default function robots() {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/settings', '/gallery'],
    },
    sitemap: `${BASE_URL}/sitemap.xml`,
  };
}

import { DEFAULT_OG_IMAGE, GITHUB_URL, SITE_DESCRIPTION, SITE_HOST, SITE_NAME, SITE_URL, absoluteUrl } from '../../lib/site';

type JsonLdValue = Record<string, unknown>;

export function JsonLd({ data }: { data: JsonLdValue | JsonLdValue[] }) {
  const payload = Array.isArray(data) ? { '@context': 'https://schema.org', '@graph': data } : { '@context': 'https://schema.org', ...data };
  return (
    <script
      type="application/ld+json"
      // Escape "<" so content can never close the script tag.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(payload).replace(/</g, '\\u003c') }}
    />
  );
}

export const organizationSchema = (): JsonLdValue => ({
  '@type': 'Organization',
  '@id': `${SITE_URL}/#organization`,
  name: SITE_NAME,
  url: SITE_URL,
  logo: absoluteUrl('/logo.png'),
  sameAs: [GITHUB_URL],
});

export const websiteSchema = (): JsonLdValue => ({
  '@type': 'WebSite',
  '@id': `${SITE_URL}/#website`,
  url: `${SITE_URL}/`,
  name: SITE_NAME,
  alternateName: [SITE_HOST],
  description: SITE_DESCRIPTION,
  publisher: { '@id': `${SITE_URL}/#organization` },
});

export const softwareSchema = (): JsonLdValue => ({
  '@type': 'SoftwareApplication',
  '@id': `${SITE_URL}/#software`,
  name: SITE_NAME,
  url: SITE_URL,
  applicationCategory: 'MultimediaApplication',
  operatingSystem: 'Web',
  description: SITE_DESCRIPTION,
  image: absoluteUrl(DEFAULT_OG_IMAGE),
  isAccessibleForFree: true,
  license: 'https://opensource.org/licenses/MIT',
  codeRepository: GITHUB_URL,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
});

export const faqSchema = (items: readonly { q: string; a: string }[]): JsonLdValue => ({
  '@type': 'FAQPage',
  mainEntity: items.map((item) => ({
    '@type': 'Question',
    name: item.q,
    acceptedAnswer: { '@type': 'Answer', text: item.a },
  })),
});

export const breadcrumbSchema = (crumbs: readonly { name: string; path: string }[]): JsonLdValue => ({
  '@type': 'BreadcrumbList',
  itemListElement: crumbs.map((crumb, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: crumb.name,
    item: absoluteUrl(crumb.path),
  })),
});

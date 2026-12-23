import { describe, expect, it } from 'vitest';
import { organizationSchema, websiteSchema } from '../app/components/seo/JsonLd';
import { SITE_HOST, SITE_NAME, SITE_URL } from '../app/lib/site';

describe('site name signals', () => {
  it('uses the product name and bare host, with no personal name', () => {
    const site = websiteSchema() as Record<string, unknown>;
    expect(site.name).toBe(SITE_NAME);
    expect(site.alternateName).toEqual([SITE_HOST]);
    expect(site.url).toBe(`${SITE_URL}/`);
    const org = organizationSchema() as Record<string, unknown>;
    // The GitHub repo URL in sameAs is a link, not a name. Names themselves must not be personal.
    for (const name of [site.name, org.name, ...(site.alternateName as string[])]) expect(String(name)).not.toMatch(/varada/i);
  });

  it('keeps WebSite and Organization as separate nodes linked by @id', () => {
    const site = websiteSchema() as { '@id': string; publisher: { '@id': string } };
    const org = organizationSchema() as { '@id': string };
    expect(site['@id']).not.toBe(org['@id']);
    expect(site.publisher['@id']).toBe(org['@id']);
  });
});

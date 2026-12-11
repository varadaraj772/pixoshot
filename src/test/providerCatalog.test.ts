import { describe, expect, it } from 'vitest';
import { CATALOG, CATALOG_CHECKED, catalogAgeDays, modelSlug } from '../app/content/providerCatalog';
import { MODEL_REGISTRY } from '../server/adapters/registry';

describe('provider catalog', () => {
  it('has structured facts for every model', () => {
    for (const provider of CATALOG) {
      for (const model of provider.models) {
        expect(model.maxRefs, `${model.name} maxRefs`).toBeTypeOf('number');
      }
    }
  });

  it('only links studio ids that exist in the registry, with unique slugs', () => {
    const slugs = new Set<string>();
    for (const provider of CATALOG) {
      for (const model of provider.models) {
        if (!model.studioId) continue;
        expect(MODEL_REGISTRY[model.studioId], `${model.studioId} registry entry`).toBeDefined();
        const slug = modelSlug(model)!;
        expect(slugs.has(`${provider.id}/${slug}`)).toBe(false);
        slugs.add(`${provider.id}/${slug}`);
      }
    }
  });

  it('computes catalog age from the checked date', () => {
    expect(catalogAgeDays(new Date(`${CATALOG_CHECKED}T12:00:00Z`))).toBe(0);
    expect(catalogAgeDays(new Date('2027-02-01T00:00:00Z'))).toBeGreaterThan(30);
  });
});

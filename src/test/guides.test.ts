// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { GUIDES, GUIDE_TOPICS, getGuide, guidePath } from '../app/content/guides';

describe('guide content', () => {
  it('has unique slugs and paths', () => {
    const slugs = new Set<string>();
    const paths = new Set<string>();
    for (const guide of GUIDES) {
      expect(slugs.has(guide.slug), `duplicate slug ${guide.slug}`).toBe(false);
      slugs.add(guide.slug);
      expect(paths.has(guidePath(guide)), `duplicate path ${guidePath(guide)}`).toBe(false);
      paths.add(guidePath(guide));
      expect(guide.sections.length).toBeGreaterThan(0);
      expect(guide.answer.length).toBeGreaterThan(40);
      expect(guide.description.length).toBeLessThanOrEqual(300);
    }
  });

  it('registers the model capability guide with a topic and sources', () => {
    const guide = getGuide('model-capabilities');
    expect(guide).toBeDefined();
    expect(guide?.topic).toBe('Models');
    expect(GUIDE_TOPICS).toContain('Models');
    expect(guide?.sources?.length).toBeGreaterThan(15);
    expect(guide?.steps?.length).toBeGreaterThan(0);
    expect(guide?.sections.some((section) => section.table)).toBe(true);
    for (const source of guide?.sources ?? []) {
      expect(source.url).toMatch(/^https:\/\//);
    }
  });

  it('registers the compliance guide with primary sources', () => {
    const guide = getGuide('ai-image-disclosure');
    expect(guide).toBeDefined();
    expect(guide?.topic).toBe('Basics');
    expect(guide?.sources?.length).toBeGreaterThanOrEqual(5);
    expect(guide?.sources?.some((source) => source.url.includes('support.google.com/merchants'))).toBe(true);
    expect(guide?.sources?.some((source) => source.url.includes('iptc.org'))).toBe(true);
  });

  it('only links related guides that exist', () => {
    for (const guide of GUIDES) {
      for (const related of guide.related) {
        expect(getGuide(related), `${guide.slug} links missing guide ${related}`).toBeDefined();
      }
    }
  });
});

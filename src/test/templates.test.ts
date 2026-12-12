// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { TEMPLATES, getColorName } from '../server/templates';

describe('scene templates', () => {
  it('has unique ids and complete template data', () => {
    const ids = new Set<string>();
    expect(TEMPLATES.length).toBeGreaterThan(0);
    for (const template of TEMPLATES) {
      expect(template.id).toMatch(/^[a-z0-9_]+$/);
      expect(ids.has(template.id)).toBe(false);
      ids.add(template.id);
      expect(template.name.trim().length).toBeGreaterThan(0);
      expect(template.description.trim().length).toBeGreaterThan(0);
      expect(template.prompt.trim().length).toBeGreaterThan(40);
      expect(template.icon.trim().length).toBeGreaterThan(0);
      expect(template.color.trim().length).toBeGreaterThan(0);
    }
  });

  it('maps hex colors to the nearest readable name', () => {
    expect(getColorName('white')).toBe('white');
    expect(getColorName('black')).toBe('black');
    expect(getColorName('#fff')).toBe('white');
    expect(getColorName('#000000')).toBe('black');
    expect(getColorName('#ff0000')).toBe('red');
    expect(getColorName('#7f7f7f')).toBe('gray');
  });

  it('passes through values it cannot parse', () => {
    expect(getColorName('teal')).toBe('teal');
    expect(getColorName('#zzzzzz')).toBe('#zzzzzz');
    expect(getColorName('  #FFF  ')).toBe('white');
  });
});

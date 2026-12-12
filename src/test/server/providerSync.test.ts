// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  normalizeModelIds,
  registryApiModelIds,
  sameModels,
} from '../../../scripts/sync-providers.mjs';

describe('provider availability sync', () => {
  it('normalizes, deduplicates and sorts model ids', () => {
    expect(normalizeModelIds([' b ', 'a', 'b', '', '  '])).toEqual(['a', 'b']);
  });

  it('compares model lists regardless of duplicates', () => {
    expect(sameModels(['a', 'b'], ['a', 'b'])).toBe(true);
    expect(sameModels(['a', 'b'], ['b', 'a'])).toBe(false);
    expect(sameModels(['a'], ['a', 'b'])).toBe(false);
  });

  it('extracts registry api model ids for new-model detection', () => {
    const source = `
      api_model_id: 'gemini-nano-banana-3',
      api_model_id: "not-single-quoted",
      api_model_id: 'gpt-image-2.6-sunburst',
    `;
    const ids = registryApiModelIds(source);
    expect(ids.has('gemini-nano-banana-3')).toBe(true);
    expect(ids.has('gpt-image-2.6-sunburst')).toBe(true);
    expect(ids.has('not-single-quoted')).toBe(false);
  });
});

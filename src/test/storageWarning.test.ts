import { describe, expect, it } from 'vitest';
import {
  classifyGenerationError,
  isValidPreset,
  storageWarningFrom,
} from '../app/components/generate/useStudioGeneration';

describe('studio generation helpers', () => {
  it('reports images that could not be stored', () => {
    expect(storageWarningFrom(undefined)).toBeNull();
    expect(
      storageWarningFrom({ insertedCount: 1, trimmedCount: 0, failedCount: 2, error: 'quota' })
    ).toContain('2 images were not saved');
  });

  it('reports when older images were trimmed', () => {
    expect(storageWarningFrom({ insertedCount: 3, trimmedCount: 1 })).toContain('1 older image was removed');
    expect(storageWarningFrom({ insertedCount: 3, trimmedCount: 0 })).toBeNull();
  });

  it('treats a 401/403 as a key problem', () => {
    expect(classifyGenerationError('nope', 401).action).toBe('key');
    expect(classifyGenerationError('nope', 403).action).toBe('key');
    expect(classifyGenerationError('Image is too large').action).toBe('input');
    expect(classifyGenerationError('something else').action).toBe('retry');
  });

  it('accepts only known preset query values', () => {
    expect(isValidPreset('amazon_main')).toBe(true);
    expect(isValidPreset('shopify_hero')).toBe(true);
    expect(isValidPreset('../../etc/passwd')).toBe(false);
  });
});

// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { ENDPOINT_ENV, KEY_ENV } from '../../../scripts/smoke-live';
import { PROVIDER_IDS } from '../../types/providers';

describe('live smoke configuration', () => {
  it('maps every provider to a key variable', () => {
    expect(Object.keys(KEY_ENV).sort()).toEqual([...PROVIDER_IDS].sort());
    for (const name of Object.values(KEY_ENV)) expect(name).toMatch(/^[A-Z0-9_]+$/);
  });

  it('only requires endpoints for providers that need them', () => {
    expect(Object.keys(ENDPOINT_ENV).sort()).toEqual(['foundry', 'qwen']);
    for (const provider of Object.keys(ENDPOINT_ENV)) {
      expect(PROVIDER_IDS).toContain(provider);
    }
  });
});

// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  EMPTY_CONFIGURED,
  PROVIDER_KEY_CONFIG,
  isProviderId,
} from '../app/lib/providerKeys';
import { PROVIDER_DOCS } from '../app/content/providerDocs';
import { PROVIDER_KEY_ENV } from '../server/providerEnv';
import { PROVIDER_IDS } from '../types/providers';

describe('provider registry parity', () => {
  it('has one key config, doc and env var for every provider id', () => {
    const configIds = PROVIDER_KEY_CONFIG.map((item) => item.id).sort();
    const docIds = Object.keys(PROVIDER_DOCS).sort();
    const envIds = Object.keys(PROVIDER_KEY_ENV).sort();
    expect(configIds).toEqual([...PROVIDER_IDS].sort());
    expect(docIds).toEqual([...PROVIDER_IDS].sort());
    expect(envIds).toEqual([...PROVIDER_IDS].sort());
  });

  it('builds the configured map from the same provider list', () => {
    expect(Object.keys(EMPTY_CONFIGURED).sort()).toEqual([...PROVIDER_IDS].sort());
    expect(Object.values(EMPTY_CONFIGURED).every((value) => value === false)).toBe(true);
  });

  it('validates provider ids without accepting arbitrary strings', () => {
    for (const provider of PROVIDER_IDS) expect(isProviderId(provider)).toBe(true);
    expect(isProviderId('not-a-provider')).toBe(false);
    expect(isProviderId('')).toBe(false);
  });

  it('gives every key config a unique legacy storage key', () => {
    const legacyKeys = PROVIDER_KEY_CONFIG.map((item) => item.legacyKey);
    expect(new Set(legacyKeys).size).toBe(legacyKeys.length);
  });
});

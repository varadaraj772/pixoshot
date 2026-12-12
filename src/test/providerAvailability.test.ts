// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  availabilityFrom,
  lastAvailabilityCheck,
  modelAvailability,
  PROVIDER_AVAILABILITY,
  type AvailabilitySnapshot,
} from '../app/content/providerAvailability';
import { PROVIDER_IDS } from '../types/providers';

const snapshot: AvailabilitySnapshot = {
  providers: {
    gemini: {
      checkedAt: '2026-12-12',
      source: 'https://generativelanguage.googleapis.com/v1beta/models',
      models: ['gemini-nano-banana-3', 'gemini-3-pro-image'],
    },
  },
};

describe('provider availability', () => {
  it('reports a listed model with its check date', () => {
    expect(availabilityFrom(snapshot, 'gemini', 'gemini-nano-banana-3')).toEqual({
      listed: true,
      checkedAt: '2026-12-12',
      source: 'https://generativelanguage.googleapis.com/v1beta/models',
    });
  });

  it('reports a missing model without hiding the check date', () => {
    const result = availabilityFrom(snapshot, 'gemini', 'gemini-retired-model');
    expect(result?.listed).toBe(false);
    expect(result?.checkedAt).toBe('2026-12-12');
  });

  it('returns null for providers that have not been synced', () => {
    expect(availabilityFrom(snapshot, 'openai', 'gpt-image-2')).toBeNull();
  });

  it('validates the committed snapshot shape', () => {
    for (const [provider, entry] of Object.entries(PROVIDER_AVAILABILITY.providers)) {
      expect(PROVIDER_IDS).toContain(provider);
      expect(entry?.checkedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(entry?.source).toMatch(/^https:\/\//);
      const models = entry?.models ?? [];
      expect(models.length).toBe(new Set(models).size);
      expect(models).toEqual([...models].sort());
    }
  });

  it('uses the newest check date for catalog footers', () => {
    const latest = lastAvailabilityCheck();
    if (Object.keys(PROVIDER_AVAILABILITY.providers).length === 0) expect(latest).toBeNull();
    else expect(latest).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('reads the committed snapshot without throwing', () => {
    expect(() => modelAvailability('gemini', 'gemini-nano-banana-3')).not.toThrow();
  });
});

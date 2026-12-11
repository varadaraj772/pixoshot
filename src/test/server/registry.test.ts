// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MODEL_ID,
  MODEL_REGISTRY,
  getAdapterForModel,
  getTargetDimensions,
  listPublicModels,
  resolveModel,
} from '@/server/adapters';

describe('MODEL_REGISTRY', () => {
  it('is complete and unique', () => {
    expect(Object.keys(MODEL_REGISTRY).length).toBeGreaterThanOrEqual(4);
    expect(MODEL_REGISTRY[DEFAULT_MODEL_ID]).toBeDefined();
    const seen = new Set<string>();
    for (const [key, model] of Object.entries(MODEL_REGISTRY)) {
      expect(model.id).toBe(key);
      expect(seen.has(model.id)).toBe(false);
      seen.add(model.id);
      expect(['gemini', 'openai', 'bfl', 'xai', 'bytedance', 'fal', 'ideogram', 'luma', 'kling', 'foundry', 'qwen']).toContain(model.provider);
      expect(model.api_model_id).toBeTruthy();
      expect(model.name).toBeTruthy();
      expect(model.supported_resolutions.length).toBeGreaterThanOrEqual(1);
      expect(model.supported_aspect_ratios.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('resolves models and aliases', () => {
    const nb3 = resolveModel('nano-banana-3');
    expect(nb3.api_model_id).toBe('gemini-nano-banana-3');
    expect(nb3.supports_transparency).toBe(true);
    expect(nb3.max_reference_images).toBe(14);
    expect(resolveModel('gemini-nano-banana-3').id).toBe('nano-banana-3');
    const legacy = resolveModel('gemini-3.1-flash-image-preview');
    expect(legacy.status).toBe('deprecated');
    expect(legacy.provider).toBe('gemini');
  });

  it('rejects unsupported models', () => {
    expect(() => resolveModel('nonexistent-model-999')).toThrow(/Unsupported model/);
    expect(() => resolveModel('__proto__')).toThrow(/Unsupported model/);
  });

  it('selects adapter matching provider', () => {
    for (const [id, def] of Object.entries(MODEL_REGISTRY)) {
      const { definition, adapter } = getAdapterForModel(id);
      expect(definition.id).toBe(def.id);
      expect(adapter.provider).toBe(def.provider);
    }
  });

  it('lists public models without internal dimensions', () => {
    const all = listPublicModels(true);
    expect(all).toHaveLength(Object.keys(MODEL_REGISTRY).length);
    for (const item of all) expect(item).not.toHaveProperty('dimensions_by_resolution');
    const active = listPublicModels(false);
    expect(active.every((m) => m.status !== 'deprecated')).toBe(true);
  });

  it('looks up target dimensions', () => {
    expect(getTargetDimensions('nano-banana-3', '1K', '1:1')).toEqual([1024, 1024]);
    expect(getTargetDimensions('gemini-nano-banana-3', '2K', '16:9')).toEqual([2752, 1536]);
    expect(getTargetDimensions('gpt-image-2.6-sunburst', '1K', '1:1')).toBeNull();
    expect(getTargetDimensions('nope', '1K', '1:1')).toBeNull();
  });
});

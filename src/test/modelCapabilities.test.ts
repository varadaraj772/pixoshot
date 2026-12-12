// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { MODEL_REGISTRY } from '../server/adapters/registry';
import { modelCapabilities, supportsCapability } from '../app/lib/modelCapabilities';

const models = Object.values(MODEL_REGISTRY);

describe('model capability exposure', () => {
  it('gives every model generation and size capabilities', () => {
    for (const model of models) {
      const capabilities = modelCapabilities(model);
      const ids = capabilities.map((capability) => capability.id);
      expect(ids, model.id).toContain('generation');
      expect(ids, model.id).toContain('sizes');
      expect(new Set(ids).size, `${model.id} duplicate capabilities`).toBe(ids.length);
    }
  });

  it('maps every boolean capability flag to a visible capability', () => {
    for (const model of models) {
      const ids = modelCapabilities(model).map((capability) => capability.id);
      const expected: Array<[boolean | undefined, string]> = [
        [model.supports_image_editing, 'editing'],
        [model.supports_multi_turn, 'multi_turn'],
        [model.supports_transparency, 'transparency'],
        [model.supports_binary_mask, 'binary_mask'],
        [model.supports_soft_mask, 'visual_annotation'],
        [model.supports_layer_decomposition, 'layers'],
        [model.supports_svg_layering, 'svg'],
        [model.supports_upscale, 'upscale'],
      ];
      for (const [supported, id] of expected) {
        if (supported) expect(ids, `${model.id} should expose ${id}`).toContain(id);
        else expect(ids, `${model.id} should not expose ${id}`).not.toContain(id);
      }
    }
  });

  it('shows reference and mask limits when declared', () => {
    for (const model of models) {
      const capabilities = modelCapabilities(model);
      if (model.max_reference_images) {
        const references = capabilities.find((capability) => capability.id === 'references');
        expect(references?.detail).toContain(String(model.max_reference_images));
      }
      if (model.supports_binary_mask && model.max_mask_resolution) {
        const mask = capabilities.find((capability) => capability.id === 'binary_mask');
        expect(mask?.detail).toContain(model.max_mask_resolution);
      }
    }
  });

  it('exposes provider options and search grounding where the studio shows them', () => {
    for (const model of models) {
      const capabilities = modelCapabilities(model);
      const ids = capabilities.map((capability) => capability.id);
      if (model.options && model.options.length > 0) expect(ids).toContain('options');
      if (model.provider === 'gemini' && model.supports_multi_turn) expect(ids).toContain('grounding');
    }
  });

  it('offers a membership helper for each capability id', () => {
    const model = MODEL_REGISTRY['nano-banana-3']!;
    expect(supportsCapability(model, 'generation')).toBe(true);
    expect(supportsCapability(model, 'upscale')).toBe(true);
    const singleTurn = models.find((candidate) => !candidate.supports_multi_turn)!;
    expect(supportsCapability(singleTurn, 'multi_turn')).toBe(false);
  });
});

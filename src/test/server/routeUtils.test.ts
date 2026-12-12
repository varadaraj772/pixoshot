// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  adapterErrorToHttp,
  imageSize,
  lookupModel,
  optionalString,
  parseThinkingLevel,
  toDataUrl,
  validateRatio,
  validateResolution,
} from '../../server/routeUtils';
import { ProviderAdapterError } from '../../server/adapters';
import { HttpError } from '../../server/http';

const model = lookupModel('nano-banana-3').definition;

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

describe('route utils', () => {
  it('builds data URLs', () => {
    expect(toDataUrl(Uint8Array.from([1, 2, 3]), 'image/png')).toBe('data:image/png;base64,AQID');
  });

  it('resolves a known model and rejects an unknown one', () => {
    expect(lookupModel('nano-banana-3').definition.id).toBe('nano-banana-3');
    expect(() => lookupModel('not-a-model')).toThrow(HttpError);
  });

  it('normalizes and validates aspect ratios', () => {
    const ratio = validateRatio(model, model.supported_aspect_ratios[0]!);
    expect(model.supported_aspect_ratios).toContain(ratio);
    expect(() => validateRatio(model, '21:37')).toThrow(HttpError);
  });

  it('validates resolutions and applies the fallback', () => {
    expect(validateResolution(model, '', '1K')).toBe('1K');
    expect(validateResolution(model, model.supported_resolutions[0]!, '1K')).toBe(
      model.supported_resolutions[0]
    );
    expect(() => validateResolution(model, '96K', '1K')).toThrow(HttpError);
  });

  it('maps expired interactions to 410 and other adapter errors to their status', () => {
    try {
      adapterErrorToHttp(
        new ProviderAdapterError('expired', { provider: 'gemini', interactionExpired: true })
      );
    } catch (error) {
      expect(error).toBeInstanceOf(HttpError);
      expect((error as HttpError).status).toBe(410);
      expect((error as HttpError).extra.code).toBe('INTERACTION_EXPIRED');
    }

    try {
      adapterErrorToHttp(new ProviderAdapterError('rate limited', { provider: 'gemini', statusCode: 429 }));
    } catch (error) {
      expect((error as HttpError).status).toBe(429);
    }

    expect(() => adapterErrorToHttp(new Error('boom'))).toThrow('boom');
  });

  it('reads image dimensions and tolerates invalid bytes', async () => {
    expect(await imageSize(new Uint8Array(TINY_PNG))).toEqual({ width: 1, height: 1 });
    expect(await imageSize(Uint8Array.from([1, 2, 3]))).toEqual({ width: null, height: null });
  });

  it('parses optional fields and thinking levels', () => {
    const form = new FormData();
    form.append('thinking_level', 'high');
    form.append('prompt', '  hello  ');
    form.append('empty', '   ');
    expect(parseThinkingLevel(form)).toBe('high');
    expect(optionalString(form, 'prompt')).toBe('hello');
    expect(optionalString(form, 'empty')).toBeNull();
    expect(optionalString(form, 'missing')).toBeNull();

    form.set('thinking_level', 'extreme');
    expect(() => parseThinkingLevel(form)).toThrow(HttpError);
    form.set('thinking_level', '   ');
    expect(parseThinkingLevel(form)).toBeNull();
  });
});

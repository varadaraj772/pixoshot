/** Validation for model-specific options sent by the client. */
import type { ModelDefinition, OptionValue } from './types';

export class ModelOptionsError extends Error {}

/**
 * Keep only options the model declares, with values of the right type and range.
 * Unknown keys are dropped. Invalid values throw so the client sees a clear 400.
 */
export function sanitizeModelOptions(definition: ModelDefinition, raw: unknown): Record<string, OptionValue> {
  let input: unknown = raw;
  if (typeof raw === 'string') {
    if (!raw.trim()) return {};
    try {
      input = JSON.parse(raw);
    } catch {
      throw new ModelOptionsError('model_options must be valid JSON.');
    }
  }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
  const source = input as Record<string, unknown>;
  const out: Record<string, OptionValue> = {};

  for (const option of definition.options) {
    if (!Object.hasOwn(source, option.id)) continue;
    const value = source[option.id];
    if (value === '' || value === null || value === undefined) continue;

    if (option.type === 'toggle') {
      if (typeof value !== 'boolean') throw new ModelOptionsError(`Option '${option.id}' must be true or false.`);
      out[option.id] = value;
    } else if (option.type === 'number') {
      const num = typeof value === 'number' ? value : Number(value);
      if (!Number.isFinite(num)) throw new ModelOptionsError(`Option '${option.id}' must be a number.`);
      if (option.min !== undefined && num < option.min) throw new ModelOptionsError(`Option '${option.id}' must be at least ${option.min}.`);
      if (option.max !== undefined && num > option.max) throw new ModelOptionsError(`Option '${option.id}' must be at most ${option.max}.`);
      out[option.id] = num;
    } else if (option.type === 'select') {
      const text = String(value);
      if (!option.choices?.some((choice) => choice.value === text)) {
        throw new ModelOptionsError(`Option '${option.id}' has an unsupported value '${text}' for model '${definition.id}'.`);
      }
      out[option.id] = text;
    } else {
      const text = String(value);
      if (text.length > 500) throw new ModelOptionsError(`Option '${option.id}' is too long.`);
      out[option.id] = text;
    }
  }
  return out;
}

import { NextResponse } from 'next/server';
import sharp from 'sharp';
import { ProviderAdapterError, getAdapterForModel } from '@/server/adapters';
import { normalizeAspectRatio } from '@/server/pipeline';
import { HttpError, formString } from './http';
import type { ModelDefinition, ModelAdapter } from '@/server/adapters';

export function toDataUrl(data: Uint8Array, mimeType: string): string {
  return `data:${mimeType};base64,${Buffer.from(data).toString('base64')}`;
}

export function lookupModel(modelId: string): { definition: ModelDefinition; adapter: ModelAdapter } {
  try {
    return getAdapterForModel(modelId);
  } catch (error) {
    throw new HttpError(400, error instanceof Error ? error.message : 'Unsupported model');
  }
}

export function validateRatio(definition: ModelDefinition, aspectRatio: string): string {
  const ratio = normalizeAspectRatio(aspectRatio);
  if (!definition.supported_aspect_ratios.includes(ratio)) {
    throw new HttpError(400, `Aspect ratio '${aspectRatio}' is not supported for model '${definition.id}'.`);
  }
  return ratio;
}

export function validateResolution(definition: ModelDefinition, resolution: string, fallback: string): string {
  const value = String(resolution || fallback).trim().toUpperCase();
  if (!definition.supported_resolutions.includes(value)) {
    throw new HttpError(400, `Resolution '${resolution}' is not supported for model '${definition.id}'.`);
  }
  return value;
}

/** Map adapter failures to HTTP responses (410 for expired interactions). */
export function adapterErrorToHttp(error: unknown): never {
  if (error instanceof ProviderAdapterError) {
    if (error.interactionExpired) {
      throw new HttpError(410, error.message, { success: false, code: 'INTERACTION_EXPIRED' });
    }
    throw new HttpError(error.statusCode, error.message);
  }
  throw error;
}

export async function imageSize(data: Uint8Array): Promise<{ width: number | null; height: number | null }> {
  try {
    const meta = await sharp(Buffer.from(data)).metadata();
    return { width: meta.width ?? null, height: meta.height ?? null };
  } catch {
    return { width: null, height: null };
  }
}

export function parseThinkingLevel(form: FormData): 'minimal' | 'medium' | 'high' | null {
  const raw = (formString(form, 'thinking_level') || '').trim().toLowerCase();
  if (!raw) return null;
  if (raw === 'minimal' || raw === 'medium' || raw === 'high') return raw;
  throw new HttpError(400, "Invalid thinking_level. Expected 'minimal', 'medium', or 'high'.");
}

export function optionalString(form: FormData, name: string): string | null {
  return (formString(form, name) || '').trim() || null;
}

export { NextResponse };

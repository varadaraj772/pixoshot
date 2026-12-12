/**
 * Marketplace-ready image post-processing, aspect-ratio normalization and
 * exact-resolution enforcement.
 * No background-removal model: deterministic cleanup + layout with sharp.
 */
import {
  Raster,
  bytesToDataUrl,
  decodeDataUrl,
  decodeToRgba,
  exportImageBytes,
  hasTransparency,
  readMeta,
  resizePreservingAlpha,
  toRgb,
} from './raster';

export * from './raster';
export * from './mask';
export * from './marketplace';
export * from './qa';
export * from './fidelity';

export const LEGACY_ASPECT_RATIO_ALIASES: Record<string, string> = {
  square: '1:1',
  portrait: '4:5',
  landscape: '16:9',
  wide: '21:9',
};

/** Normalize legacy and canonical aspect ratio values to canonical `w:h`. */
export function normalizeAspectRatio(aspectRatio: string | null | undefined): string {
  if (!aspectRatio) return '1:1';
  const raw = String(aspectRatio).trim();
  return Object.prototype.hasOwnProperty.call(LEGACY_ASPECT_RATIO_ALIASES, raw)
    ? (LEGACY_ASPECT_RATIO_ALIASES[raw] as string)
    : raw;
}

export interface ExactResolutionResult {
  url: string;
  width: number | null;
  height: number | null;
  resized: boolean;
}

export type TargetDimensionsResolver = (
  model: string,
  resolution: string,
  aspectRatio: string,
) => readonly [number, number] | null | undefined;

/**
 * Resize a generated data URL to the documented preset size. `getTargetDimensions`
 * is injected (Python called adapters.registry.get_target_dimensions). Never
 * throws: on any failure the original URL is returned unchanged.
 */
export async function ensureDataUrlExactResolution(
  dataUrl: string,
  model: string,
  aspectRatio: string,
  requestedResolution: string,
  getTargetDimensions: TargetDimensionsResolver,
): Promise<ExactResolutionResult> {
  const unchanged = { url: dataUrl, width: null, height: null, resized: false };
  try {
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:') || !dataUrl.includes(';base64,')) {
      return unchanged;
    }
    const target = getTargetDimensions(
      String(model ?? '').trim(),
      String(requestedResolution ?? '').trim().toUpperCase(),
      String(aspectRatio ?? '').trim(),
    );
    if (!target) return unchanged;

    const header = dataUrl.slice(0, dataUrl.indexOf(','));
    const originalMime = header.replace('data:', '').split(';')[0] || 'image/png';
    const binary = decodeDataUrl(dataUrl);
    const [tw, th] = target;

    // PIL's img.size is the raw (pre-EXIF) size.
    const meta = await readMeta(binary);
    if (meta.width === tw && meta.height === th) {
      return { url: dataUrl, width: meta.width, height: meta.height, resized: false };
    }
    const decoded = await decodeToRgba(binary, false);
    const source: Raster = hasTransparency(decoded) ? decoded : toRgb(decoded);
    const resized = await resizePreservingAlpha(source, [tw, th]);
    const outputMime = originalMime.startsWith('image/') ? originalMime : 'image/png';
    const out = await exportImageBytes(resized, outputMime);
    return { url: bytesToDataUrl(out.data, out.mime), width: tw, height: th, resized: true };
  } catch {
    return unchanged;
  }
}

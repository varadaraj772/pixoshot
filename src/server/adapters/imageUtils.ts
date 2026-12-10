/** sharp-based helpers replacing the Pillow usage inside the Python Gemini adapter (internal). */
import sharp from 'sharp';

export const BINARY_MASK_MAX_PIXELS = 4_200_000;
export const MAX_LAYER_PIXELS = 40_000_000;

const buf = (b: Uint8Array): Buffer => Buffer.from(b.buffer, b.byteOffset, b.byteLength);

export async function hasTransparency(input: Uint8Array | Buffer): Promise<boolean> {
  const meta = await sharp(input).metadata();
  if (!meta.hasAlpha) return false;
  const stats = await sharp(input).ensureAlpha().stats();
  const alpha = stats.channels[3];
  return alpha !== undefined && alpha.min < 255;
}

/** Source image dimensions after EXIF orientation. Throws on undecodable input. */
export async function loadImageSize(data: Uint8Array, maxPixels = MAX_LAYER_PIXELS): Promise<[number, number]> {
  const meta = await sharp(buf(data)).metadata();
  let w = meta.width ?? 0;
  let h = meta.height ?? 0;
  if (meta.orientation && meta.orientation >= 5) [w, h] = [h, w];
  if (w <= 0 || h <= 0 || w * h > maxPixels) {
    throw new Error(`Image dimensions ${w}x${h} exceed maximum allowed pixel limit (${maxPixels}).`);
  }
  await sharp(buf(data)).stats(); // force a full decode to surface corrupt data
  return [w, h];
}

export interface ParsedLayerImage {
  width: number;
  height: number;
  hasAlpha: boolean;
  png: Uint8Array;
}

/** Validate a provider layer image and return PNG bytes (re-encoding non-PNG input). */
export async function parseLayerImage(raw: Uint8Array): Promise<ParsedLayerImage> {
  const input = buf(raw);
  const meta = await sharp(input).metadata();
  const w = meta.width ?? 0;
  const h = meta.height ?? 0;
  if (w <= 0 || h <= 0 || w * h > MAX_LAYER_PIXELS) {
    throw new Error(`Layer dimensions ${w}x${h} exceed safety limit.`);
  }
  const alpha = await hasTransparency(input);
  const png =
    meta.format === 'png'
      ? raw
      : new Uint8Array(
          await sharp(input)
            .png({ compressionLevel: 9 })
            .toBuffer(),
        );
  return { width: w, height: h, hasAlpha: alpha, png };
}

/**
 * Validate an opaque EXIF-normalised base image and a matching lossless PNG mask, returning
 * strict 0/255 mask PNG and re-encoded base PNG. Throws Error with user-facing messages.
 */
export async function validateBaseAndBinaryMask(
  baseBytes: Uint8Array,
  maskBytes: Uint8Array,
  maxPixels = BINARY_MASK_MAX_PIXELS,
): Promise<{ base: Uint8Array; mask: Uint8Array; size: [number, number] }> {
  const mp = (n: number): string => (n / 1_000_000).toFixed(1);
  const baseLimitMsg = (w: number, h: number): string =>
    `Base image (${w}x${h}, ${((w * h) / 1_000_000).toFixed(2)} MP) exceeds the ${mp(maxPixels)} MP (~2K) limit for binary mask editing.`;

  let baseW: number;
  let baseH: number;
  let basePng: Buffer;
  try {
    const rawMeta = await sharp(buf(baseBytes)).metadata();
    const rw = rawMeta.width ?? 0;
    const rh = rawMeta.height ?? 0;
    if (rw <= 0 || rh <= 0 || rw * rh > maxPixels) throw new LimitError(baseLimitMsg(rw, rh));
    const out = await sharp(buf(baseBytes)).rotate().toBuffer({ resolveWithObject: true });
    baseW = out.info.width;
    baseH = out.info.height;
    if (await hasTransparency(buf(baseBytes))) {
      throw new LimitError(
        'Binary mask editing requires an opaque base image. Flatten or composite the transparent source onto a background before masking.',
      );
    }
    if (baseW * baseH > maxPixels) throw new LimitError(baseLimitMsg(baseW, baseH));
    basePng = await sharp(out.data).removeAlpha().png({ compressionLevel: 9 }).toBuffer();
  } catch (err) {
    if (err instanceof LimitError) throw new Error(err.message);
    throw new Error(`Invalid base image: ${err instanceof Error ? err.message : String(err)}`);
  }

  let maskPng: Buffer;
  try {
    const m = sharp(buf(maskBytes));
    const meta = await m.metadata();
    if (meta.format !== 'png') throw new LimitError('Binary mask must be a lossless PNG image.');
    const mw = meta.width ?? 0;
    const mh = meta.height ?? 0;
    if (mw <= 0 || mh <= 0 || mw * mh > maxPixels) {
      throw new LimitError(`Mask dimensions (${mw}x${mh}) exceed the ${mp(maxPixels)} MP (~2K) limit.`);
    }
    const oriented = await sharp(buf(maskBytes)).rotate().toBuffer({ resolveWithObject: true });
    if (oriented.info.width !== baseW || oriented.info.height !== baseH) {
      throw new LimitError(
        `Mask dimensions (${oriented.info.width}x${oriented.info.height}) must match EXIF-normalized base image dimensions (${baseW}x${baseH}).`,
      );
    }
    const luma = await sharp(oriented.data).removeAlpha().greyscale().toColourspace('b-w').toBuffer();
    const stats = await sharp(luma).stats();
    if ((stats.channels[0]?.max ?? 0) < 128) {
      throw new LimitError('Binary mask selection is empty. Paint white over the region you want to edit.');
    }
    maskPng = await sharp(luma).threshold(128).toColourspace('b-w').png({ compressionLevel: 9 }).toBuffer();
  } catch (err) {
    if (err instanceof LimitError) throw new Error(err.message);
    throw new Error(`Invalid mask image: ${err instanceof Error ? err.message : String(err)}`);
  }

  return { base: new Uint8Array(basePng), mask: new Uint8Array(maskPng), size: [baseW, baseH] };
}

class LimitError extends Error {}

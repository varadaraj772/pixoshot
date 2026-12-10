import sharp from 'sharp';
import { BINARY_MASK_MAX_PIXELS, decodeToRgba, hasTransparency, readMeta, toRgb } from './raster';

const mp = (n: number) => (n / 1_000_000).toFixed(2);

/**
 * Port of validate_base_and_binary_mask. Returns the EXIF-normalized opaque
 * RGB base as PNG, a strict 0/255 single-channel PNG mask and the (w, h).
 * Throws Error (Python ValueError) with the same messages.
 */
export async function validateBaseAndBinaryMask(
  baseBytes: Buffer | Uint8Array,
  maskBytes: Buffer | Uint8Array,
  opts: { maxPixels?: number } = {},
): Promise<{ base: Buffer; mask: Buffer; size: [number, number] }> {
  const maxPixels = opts.maxPixels ?? BINARY_MASK_MAX_PIXELS;
  const limitMsg = `${(maxPixels / 1_000_000).toFixed(1)} MP (~2K) limit`;

  let base;
  try {
    const raw = await readMeta(baseBytes);
    if (raw.width <= 0 || raw.height <= 0 || raw.width * raw.height > maxPixels) {
      throw new LimitError(
        `Base image (${raw.width}x${raw.height}, ${mp(raw.width * raw.height)} MP) exceeds the ${limitMsg} for binary mask editing.`,
      );
    }
    base = await decodeToRgba(baseBytes, true);
  } catch (exc) {
    if (exc instanceof LimitError) throw new Error(exc.message);
    throw new Error(`Invalid base image: ${(exc as Error).message}`);
  }

  if (hasTransparency(base)) {
    throw new Error(
      'Binary mask editing requires an opaque base image. Flatten or composite the transparent source onto a background before masking.',
    );
  }
  const { width: baseW, height: baseH } = base;
  if (baseW * baseH > maxPixels) {
    throw new Error(
      `Base image (${baseW}x${baseH}, ${mp(baseW * baseH)} MP) exceeds the ${limitMsg} for binary mask editing.`,
    );
  }

  let mask;
  try {
    const meta = await readMeta(maskBytes);
    if (meta.format !== 'png') throw new LimitError('Binary mask must be a lossless PNG image.');
    if (meta.width <= 0 || meta.height <= 0 || meta.width * meta.height > maxPixels) {
      throw new LimitError(
        `Mask dimensions (${meta.width}x${meta.height}) exceed the ${(maxPixels / 1_000_000).toFixed(1)} MP (~2K) limit.`,
      );
    }
    mask = await decodeToRgba(maskBytes, true);
  } catch (exc) {
    if (exc instanceof LimitError) throw new Error(exc.message);
    throw new Error(`Invalid mask image: ${(exc as Error).message}`);
  }

  if (mask.width !== baseW || mask.height !== baseH) {
    throw new Error(
      `Mask dimensions (${mask.width}x${mask.height}) must match EXIF-normalized base image dimensions (${baseW}x${baseH}).`,
    );
  }

  // PIL "L" conversion (alpha ignored), then strict threshold at 128.
  const n = baseW * baseH;
  const binary = Buffer.alloc(n);
  let max = 0;
  for (let i = 0; i < n; i++) {
    const r = mask.data[i * 4]!;
    const g = mask.data[i * 4 + 1]!;
    const b = mask.data[i * 4 + 2]!;
    const l = (r * 19595 + g * 38470 + b * 7471 + 0x8000) >> 16;
    if (l > max) max = l;
    binary[i] = l >= 128 ? 255 : 0;
  }
  if (max < 128) {
    throw new Error('Binary mask selection is empty. Paint white over the region you want to edit.');
  }

  const maskOut = await sharp(binary, { raw: { width: baseW, height: baseH, channels: 1 } })
    .toColourspace('b-w')
    .png({ compressionLevel: 9 })
    .toBuffer();
  const rgb = toRgb(base);
  const baseOut = await sharp(rgb.data, { raw: { width: baseW, height: baseH, channels: 3 } })
    .png({ compressionLevel: 9 })
    .toBuffer();
  return { base: baseOut, mask: maskOut, size: [baseW, baseH] };
}

class LimitError extends Error {}

export { BINARY_MASK_MAX_PIXELS };

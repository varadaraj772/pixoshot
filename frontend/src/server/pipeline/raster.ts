import sharp from 'sharp';

/**
 * Raw pixel image helpers (Pillow -> sharp port). A Raster is a tightly packed
 * 8-bit buffer with `channels` of 4 (RGBA), 3 (RGB) or 1 (L).
 */
export type RGB = readonly [number, number, number];

export interface Raster {
  data: Buffer;
  width: number;
  height: number;
  channels: 1 | 3 | 4;
}

export const AMAZON_CANVAS_SIZE = 2000;
export const AMAZON_TARGET_FILL = 0.85;
export const SHOPIFY_CANVAS_SIZE = 2048;
export const SHOPIFY_JPEG_MAX_BYTES = 1_500_000;
export const JPEG_MAX_BYTES = 9_500_000;
export const WHITE: RGB = [255, 255, 255];
export const MAX_DECODED_IMAGE_PIXELS = 40_000_000;
export const BINARY_MASK_MAX_PIXELS = 4_200_000;

export interface ImageMeta {
  width: number;
  height: number;
  format?: string;
}

/** Read the header dimensions (pre-EXIF-rotation, like PIL's Image.size). */
export async function readMeta(data: Buffer | Uint8Array): Promise<ImageMeta> {
  const meta = await sharp(data, { limitInputPixels: false }).metadata();
  return { width: meta.width ?? 0, height: meta.height ?? 0, format: meta.format };
}

export function newRaster(width: number, height: number, channels: 1 | 3 | 4, fill: readonly number[] = []): Raster {
  const data = Buffer.alloc(width * height * channels);
  if (fill.length === channels) {
    for (let i = 0; i < data.length; i += channels) {
      for (let c = 0; c < channels; c++) data[i + c] = fill[c]!;
    }
  }
  return { data, width, height, channels };
}

/** Decode any supported image, EXIF-normalize, and return 8-bit RGBA. */
export async function decodeToRgba(data: Buffer | Uint8Array, rotate = true): Promise<Raster> {
  let pipeline = sharp(data, { limitInputPixels: false });
  if (rotate) pipeline = pipeline.rotate();
  const out = await pipeline.toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: out.data, width: out.info.width, height: out.info.height, channels: 4 };
}

/** Port of load_image: size-limited decode, EXIF transpose, RGBA. */
export async function loadImage(data: Buffer | Uint8Array): Promise<Raster> {
  const { width, height } = await readMeta(data);
  if (width <= 0 || height <= 0 || width * height > MAX_DECODED_IMAGE_PIXELS) {
    throw new Error(
      `Image dimensions ${width}x${height} exceed maximum allowed pixel limit (${MAX_DECODED_IMAGE_PIXELS}).`,
    );
  }
  return decodeToRgba(data, true);
}

export function hasTransparency(image: Raster): boolean {
  if (image.channels !== 4) return false;
  const d = image.data;
  for (let i = 3; i < d.length; i += 4) if (d[i]! < 255) return true;
  return false;
}

export function toRgb(image: Raster): Raster {
  if (image.channels === 3) return image;
  const n = image.width * image.height;
  const out = Buffer.alloc(n * 3);
  for (let i = 0; i < n; i++) {
    if (image.channels === 4) {
      out[i * 3] = image.data[i * 4]!;
      out[i * 3 + 1] = image.data[i * 4 + 1]!;
      out[i * 3 + 2] = image.data[i * 4 + 2]!;
    } else {
      out[i * 3] = out[i * 3 + 1] = out[i * 3 + 2] = image.data[i]!;
    }
  }
  return { data: out, width: image.width, height: image.height, channels: 3 };
}

export function toRgba(image: Raster): Raster {
  if (image.channels === 4) return image;
  const n = image.width * image.height;
  const out = Buffer.alloc(n * 4);
  for (let i = 0; i < n; i++) {
    if (image.channels === 3) {
      out[i * 4] = image.data[i * 3]!;
      out[i * 4 + 1] = image.data[i * 3 + 1]!;
      out[i * 4 + 2] = image.data[i * 3 + 2]!;
    } else {
      out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = image.data[i]!;
    }
    out[i * 4 + 3] = 255;
  }
  return { data: out, width: image.width, height: image.height, channels: 4 };
}

/** PIL's blend: round(a*(255-m) + b*m, /255) using the same integer maths. */
function blend(dst: number, src: number, m: number): number {
  const tmp = dst * (255 - m) + src * m + 128;
  return (tmp + (tmp >> 8)) >> 8;
}

/**
 * Port of Image.paste(src, (x, y), mask=alpha) onto an RGB canvas (in place).
 * With no alpha (src RGB or RGBA with useAlpha=false) it is a plain copy.
 */
export function pasteOnto(canvas: Raster, src: Raster, x: number, y: number, useAlpha: boolean): void {
  if (canvas.channels !== 3) throw new Error('pasteOnto requires an RGB canvas');
  const s = toRgba(src);
  for (let sy = 0; sy < s.height; sy++) {
    const cy = y + sy;
    if (cy < 0 || cy >= canvas.height) continue;
    for (let sx = 0; sx < s.width; sx++) {
      const cx = x + sx;
      if (cx < 0 || cx >= canvas.width) continue;
      const si = (sy * s.width + sx) * 4;
      const ci = (cy * canvas.width + cx) * 3;
      const a = useAlpha ? s.data[si + 3]! : 255;
      if (a === 255) {
        canvas.data[ci] = s.data[si]!;
        canvas.data[ci + 1] = s.data[si + 1]!;
        canvas.data[ci + 2] = s.data[si + 2]!;
      } else if (a > 0) {
        canvas.data[ci] = blend(canvas.data[ci]!, s.data[si]!, a);
        canvas.data[ci + 1] = blend(canvas.data[ci + 1]!, s.data[si + 1]!, a);
        canvas.data[ci + 2] = blend(canvas.data[ci + 2]!, s.data[si + 2]!, a);
      }
    }
  }
}

/** Port of composite_on_background: flatten onto an opaque RGB background. */
export function compositeOnBackground(image: Raster, background: RGB = WHITE): Raster {
  const canvas = newRaster(image.width, image.height, 3, background);
  pasteOnto(canvas, image, 0, 0, true);
  return canvas;
}

export function cropRaster(image: Raster, left: number, top: number, right: number, bottom: number): Raster {
  const w = right - left;
  const h = bottom - top;
  const ch = image.channels;
  const out = Buffer.alloc(w * h * ch);
  for (let y = 0; y < h; y++) {
    const srcStart = ((top + y) * image.width + left) * ch;
    image.data.copy(out, y * w * ch, srcStart, srcStart + w * ch);
  }
  return { data: out, width: w, height: h, channels: ch };
}

/** Lanczos resize that keeps alpha when present (sharp premultiplies internally). */
export async function resizeRaster(image: Raster, width: number, height: number): Promise<Raster> {
  const out = await sharp(image.data, { raw: { width: image.width, height: image.height, channels: image.channels } })
    .resize(width, height, { fit: 'fill', kernel: 'lanczos3' })
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data: out.data, width: out.info.width, height: out.info.height, channels: image.channels };
}

/** Port of resize_preserving_alpha. */
export async function resizePreservingAlpha(image: Raster, size: readonly [number, number]): Promise<Raster> {
  return resizeRaster(image, size[0], size[1]);
}

/** Port of ImageOps.fit (centered cover crop + Lanczos). */
export async function fitCover(image: Raster, width: number, height: number): Promise<Raster> {
  const out = await sharp(image.data, { raw: { width: image.width, height: image.height, channels: image.channels } })
    .resize(width, height, { fit: 'cover', position: 'centre', kernel: 'lanczos3' })
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data: out.data, width: out.info.width, height: out.info.height, channels: image.channels };
}

function rawInput(image: Raster) {
  return sharp(image.data, { raw: { width: image.width, height: image.height, channels: image.channels } });
}

/** Port of image_to_png_bytes: RGBA PNG when alpha is present, else RGB. */
export async function imageToPngBytes(image: Raster): Promise<Buffer> {
  const prepared = image.channels === 4 || hasTransparency(image) ? toRgba(image) : toRgb(image);
  return rawInput(prepared).png({ compressionLevel: 9 }).toBuffer();
}

/**
 * Port of image_to_jpeg_bytes: quality ladder from `quality` down to 56 in
 * steps of 4, stopping at the first output <= maxBytes (otherwise the last).
 */
export async function imageToJpegBytes(
  image: Raster,
  quality = 92,
  maxBytes = JPEG_MAX_BYTES,
): Promise<Buffer> {
  const rgb = toRgb(image);
  let best: Buffer = Buffer.alloc(0);
  for (let q = quality; q > 54; q -= 4) {
    best = await rawInput(rgb)
      .jpeg({ quality: q, progressive: true, optimiseCoding: true, chromaSubsampling: '4:2:0' })
      .toBuffer();
    if (best.length <= maxBytes) return best;
  }
  return best;
}

/** Port of export_image_bytes. */
export async function exportImageBytes(
  image: Raster,
  outputMime = 'image/png',
  background: RGB = WHITE,
): Promise<{ data: Buffer; mime: string }> {
  const normalized = (outputMime || 'image/png').trim().toLowerCase();
  const alpha = image.channels === 4 || hasTransparency(image);
  if (normalized === 'image/jpeg' || normalized === 'image/jpg') {
    const opaque = alpha ? compositeOnBackground(image, background) : toRgb(image);
    return { data: await imageToJpegBytes(opaque), mime: 'image/jpeg' };
  }
  if (normalized === 'image/webp') {
    const prepared = alpha ? toRgba(image) : toRgb(image);
    return { data: await rawInput(prepared).webp({ quality: 95 }).toBuffer(), mime: 'image/webp' };
  }
  return { data: await imageToPngBytes(image), mime: 'image/png' };
}

export function bytesToDataUrl(data: Uint8Array, mime: string): string {
  return `data:${mime};base64,${Buffer.from(data).toString('base64')}`;
}

/** Port of decode_data_url. */
export function decodeDataUrl(dataUrl: string): Buffer {
  if (typeof dataUrl !== 'string' || !dataUrl.includes(',')) {
    throw new Error('Invalid image data URL');
  }
  return Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
}

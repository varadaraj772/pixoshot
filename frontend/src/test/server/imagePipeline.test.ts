// @vitest-environment node
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import {
  compositeOnBackground,
  composeInfographic,
  ensureDataUrlExactResolution,
  exportImageBytes,
  floodFillWhite,
  hasTransparency,
  imageToPngBytes,
  loadImage,
  makeAmazonMain,
  makeInfographic,
  makeShopifyHero,
  newRaster,
  normalizeAspectRatio,
  resizePreservingAlpha,
  validateBaseAndBinaryMask,
  decodeDataUrl,
  type Raster,
} from '@/server/pipeline';

const px = (img: Raster, x: number, y: number) => {
  const i = (y * img.width + x) * img.channels;
  return Array.from(img.data.subarray(i, i + img.channels));
};

async function transparentPng(width = 200, height = 200): Promise<Buffer> {
  const img = newRaster(width, height, 4);
  for (let y = Math.floor(height / 4); y < Math.floor((3 * height) / 4); y++) {
    for (let x = Math.floor(width / 4); x < Math.floor((3 * width) / 4); x++) {
      const i = (y * width + x) * 4;
      img.data.set([220, 40, 40, 255], i);
    }
  }
  return sharp(img.data, { raw: { width, height, channels: 4 } }).png().toBuffer();
}

const rgbPng = (w = 64, h = 64, c = [10, 120, 200]) =>
  sharp({ create: { width: w, height: h, channels: 3, background: { r: c[0], g: c[1], b: c[2] } } })
    .png()
    .toBuffer();

async function maskBytes(w = 64, h = 64, box: [number, number, number, number] | null = [16, 16, 48, 48], fmt: 'png' | 'jpeg' = 'png') {
  const data = Buffer.alloc(w * h);
  if (box) for (let y = box[1]; y < box[3]; y++) for (let x = box[0]; x < box[2]; x++) data[y * w + x] = 255;
  const s = sharp(data, { raw: { width: w, height: h, channels: 1 } });
  return fmt === 'png' ? s.png().toBuffer() : s.jpeg().toBuffer();
}

describe('image pipeline: alpha handling', () => {
  it('preserves alpha on load, resize and PNG export', async () => {
    const loaded = await loadImage(await transparentPng(200, 200));
    expect(loaded.channels).toBe(4);
    expect(hasTransparency(loaded)).toBe(true);
    expect(px(loaded, 0, 0)[3]).toBe(0);
    expect(px(loaded, 100, 100)[3]).toBe(255);

    const resized = await resizePreservingAlpha(loaded, [100, 100]);
    expect(resized.channels).toBe(4);
    expect(hasTransparency(resized)).toBe(true);
    expect(px(resized, 0, 0)[3]).toBe(0);

    const png = await imageToPngBytes(resized);
    const meta = await sharp(png).metadata();
    expect(meta.hasAlpha).toBe(true);
    const reloaded = await loadImage(png);
    expect(px(reloaded, 0, 0)[3]).toBe(0);
  });

  it('JPEG export composites onto the explicit background', async () => {
    const loaded = await loadImage(await transparentPng(100, 100));
    const { data, mime } = await exportImageBytes(loaded, 'image/jpeg', [255, 255, 255]);
    expect(mime).toBe('image/jpeg');
    const jpeg = await sharp(data).raw().toBuffer({ resolveWithObject: true });
    expect(jpeg.info.channels).toBe(3);
    expect(Array.from(jpeg.data.subarray(0, 3))).toEqual([255, 255, 255]);

    const flat = compositeOnBackground(loaded, [240, 240, 240]);
    expect(px(flat, 0, 0)).toEqual([240, 240, 240]);
  });
});

describe('image pipeline: marketplace outputs', () => {
  it('amazon main and shopify hero from transparent input', async () => {
    const raw = await transparentPng(400, 400);
    const amazon = await makeAmazonMain(raw);
    expect([amazon.width, amazon.height, amazon.mime_type]).toEqual([2000, 2000, 'image/jpeg']);
    expect(amazon.bytes).toBeLessThanOrEqual(9_500_000);
    // Subject is ~50% of the source, upscaling is disallowed -> stays centered in white.
    const out = await loadImage(decodeDataUrl(amazon.data_url));
    expect(px(out, 5, 5).every((v) => v >= 250)).toBe(true);

    const shopify = await makeShopifyHero(raw);
    expect([shopify.width, shopify.height, shopify.mime_type]).toEqual([2048, 2048, 'image/jpeg']);
  });

  it('amazon main flood-fills off-white borders and fills ~85%', async () => {
    const w = 600;
    const img = newRaster(w, w, 3, [250, 250, 250]);
    for (let y = 100; y < 500; y++) for (let x = 200; x < 400; x++) img.data.set([200, 30, 30], (y * w + x) * 3);
    const src = await sharp(img.data, { raw: { width: w, height: w, channels: 3 } }).png().toBuffer();
    const amazon = await makeAmazonMain(src);
    const out = await loadImage(decodeDataUrl(amazon.data_url));
    // 400x200 subject <= 1700 box -> not upscaled; corners pure-ish white.
    expect(px(out, 0, 0).every((v) => v >= 254)).toBe(true);
    expect(px(out, 1000, 1000)[0]).toBeGreaterThan(150);
  });

  it('floodFillWhite only paints border-connected near-white pixels', () => {
    const img = newRaster(20, 20, 3, [240, 240, 240]);
    img.data.set([0, 0, 0], (10 * 20 + 10) * 3);
    const filled = floodFillWhite(img);
    expect(px(filled, 0, 0)).toEqual([255, 255, 255]);
    expect(px(filled, 10, 10)).toEqual([0, 0, 0]);
  });

  it('infographic renders 2000x2000 JPEG', async () => {
    const raw = await transparentPng(400, 400);
    const res = await makeInfographic(raw, { headline: 'Great Product', bullets: ['One', 'Two'], accent: '#ff0000' });
    expect([res.width, res.height, res.mode]).toEqual([2000, 2000, 'infographic']);
    const canvas = await composeInfographic(raw, { size: 500 });
    expect([canvas.width, canvas.height, canvas.channels]).toEqual([500, 500, 3]);
  });
});

describe('aspect ratio and exact resolution', () => {
  it('normalizes aspect ratios', () => {
    expect(normalizeAspectRatio('')).toBe('1:1');
    expect(normalizeAspectRatio('square')).toBe('1:1');
    expect(normalizeAspectRatio(' wide ')).toBe('21:9');
    expect(normalizeAspectRatio('3:2')).toBe('3:2');
  });

  it('resizes data URLs to the target and is a no-op otherwise', async () => {
    const png = await rgbPng(64, 64);
    const url = `data:image/png;base64,${png.toString('base64')}`;
    const res = await ensureDataUrlExactResolution(url, 'm', '1:1', '1k', () => [128, 128]);
    expect(res).toMatchObject({ width: 128, height: 128, resized: true });
    const meta = await sharp(decodeDataUrl(res.url)).metadata();
    expect([meta.width, meta.height, meta.format]).toEqual([128, 128, 'png']);
    expect((await ensureDataUrlExactResolution(url, 'm', '1:1', '1k', () => [64, 64])).resized).toBe(false);
    expect((await ensureDataUrlExactResolution(url, 'm', '1:1', '1k', () => null)).url).toBe(url);
    expect((await ensureDataUrlExactResolution('nope', 'm', '1:1', '1k', () => [1, 1])).url).toBe('nope');
  });
});

describe('validateBaseAndBinaryMask', () => {
  it('accepts opaque base and normalizes to strict 0/255', async () => {
    const { base, mask, size } = await validateBaseAndBinaryMask(await rgbPng(), await maskBytes(64, 64, [10, 10, 30, 30]));
    expect(size).toEqual([64, 64]);
    const bm = await sharp(base).metadata();
    expect([bm.format, bm.channels, bm.width, bm.height]).toEqual(['png', 3, 64, 64]);
    const mm = await sharp(mask).metadata();
    expect([mm.format, mm.channels, mm.space]).toEqual(['png', 1, 'b-w']);
    const raw = await sharp(mask).raw().toBuffer();
    expect(new Set(raw)).toEqual(new Set([0, 255]));
  });

  it('rejects transparent base', async () => {
    const base = await sharp({ create: { width: 64, height: 64, channels: 4, background: { r: 10, g: 120, b: 200, alpha: 0 } } })
      .png()
      .toBuffer();
    await expect(validateBaseAndBinaryMask(base, await maskBytes())).rejects.toThrow(/transparent/);
  });

  it('normalizes EXIF orientation', async () => {
    const base = await sharp({ create: { width: 40, height: 80, channels: 3, background: { r: 50, g: 100, b: 150 } } })
      .jpeg()
      .withMetadata({ orientation: 6 })
      .toBuffer();
    const { base: norm, size } = await validateBaseAndBinaryMask(base, await maskBytes(80, 40, [10, 10, 30, 30]));
    expect(size).toEqual([80, 40]);
    const m = await sharp(norm).metadata();
    expect([m.width, m.height]).toEqual([80, 40]);
  });

  it('rejects non-PNG mask, mismatched dims, empty selection and oversized input', async () => {
    const base = await rgbPng();
    await expect(validateBaseAndBinaryMask(base, await maskBytes(64, 64, [16, 16, 48, 48], 'jpeg'))).rejects.toThrow(/lossless PNG/);
    await expect(validateBaseAndBinaryMask(base, await maskBytes(32, 32, [8, 8, 24, 24]))).rejects.toThrow(/dimensions/);
    await expect(validateBaseAndBinaryMask(base, await maskBytes(64, 64, null))).rejects.toThrow(/empty/);
    await expect(
      validateBaseAndBinaryMask(await rgbPng(100, 100), await maskBytes(100, 100), { maxPixels: 5_000 }),
    ).rejects.toThrow(/exceeds/);
  });
});

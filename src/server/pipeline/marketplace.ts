import sharp from 'sharp';
import {
  AMAZON_CANVAS_SIZE,
  AMAZON_TARGET_FILL,
  SHOPIFY_CANVAS_SIZE,
  SHOPIFY_JPEG_MAX_BYTES,
  JPEG_MAX_BYTES,
  WHITE,
  Raster,
  bytesToDataUrl,
  compositeOnBackground,
  cropRaster,
  fitCover,
  hasTransparency,
  imageToJpegBytes,
  loadImage,
  newRaster,
  pasteOnto,
  resizeRaster,
  toRgb,
} from './raster';

export interface MarketplaceResult {
  data_url: string;
  width: number;
  height: number;
  mime_type: 'image/jpeg';
  bytes: number;
  mode: string;
}

/**
 * Port of flood_fill_white: PIL ImageDraw.floodfill from 8 border seeds with
 * `thresh` (sum of per-channel abs diffs vs the seed colour, 4-connected).
 * Returns a new RGB raster.
 */
export function floodFillWhite(image: Raster, tolerance = 18): Raster {
  const filled = { ...toRgb(image), data: Buffer.from(toRgb(image).data) };
  const { width, height, data } = filled;
  if (width < 8 || height < 8) return filled;

  const seeds: Array<[number, number]> = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
    [Math.floor(width / 2), 0],
    [Math.floor(width / 2), height - 1],
    [0, Math.floor(height / 2)],
    [width - 1, Math.floor(height / 2)],
  ];
  const [wr, wg, wb] = WHITE;
  const visited = new Uint8Array(width * height);

  for (const [sx, sy] of seeds) {
    const si = (sy * width + sx) * 3;
    const br = data[si]!;
    const bg = data[si + 1]!;
    const bb = data[si + 2]!;
    // Seed already within tolerance of the fill colour: PIL returns early.
    if (Math.abs(wr - br) + Math.abs(wg - bg) + Math.abs(wb - bb) <= tolerance) continue;
    visited.fill(0);
    const stack: number[] = [sy * width + sx];
    while (stack.length) {
      const p = stack.pop() as number;
      if (visited[p]) continue;
      const i = p * 3;
      if (Math.abs(data[i]! - br) + Math.abs(data[i + 1]! - bg) + Math.abs(data[i + 2]! - bb) > tolerance) continue;
      visited[p] = 1;
      data[i] = wr;
      data[i + 1] = wg;
      data[i + 2] = wb;
      const x = p % width;
      const y = (p - x) / width;
      if (x > 0) stack.push(p - 1);
      if (x < width - 1) stack.push(p + 1);
      if (y > 0) stack.push(p - width);
      if (y < height - 1) stack.push(p + width);
    }
  }
  return filled;
}

/** Port of _non_white_bbox: [left, top, right, bottom) or null. */
export function nonWhiteBbox(image: Raster, threshold = 12): [number, number, number, number] | null {
  const rgb = toRgb(image);
  const { width, height, data } = rgb;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 3;
      const dr = 255 - data[i]!;
      const dg = 255 - data[i + 1]!;
      const db = 255 - data[i + 2]!;
      const l = (dr * 19595 + dg * 38470 + db * 7471 + 0x8000) >> 16;
      if (l > threshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  return maxX < 0 ? null : [minX, minY, maxX + 1, maxY + 1];
}

/** Bounding box of non-zero alpha (PIL getchannel("A").getbbox()). */
function alphaBbox(image: Raster): [number, number, number, number] | null {
  const { width, height, data } = image;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3]! !== 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  return maxX < 0 ? null : [minX, minY, maxX + 1, maxY + 1];
}

/** Port of _fit_to_box (downscale only). */
export async function fitToBox(image: Raster, maxWidth: number, maxHeight: number): Promise<Raster> {
  const { width, height } = image;
  if (width <= 0 || height <= 0) return image;
  const scale = Math.min(maxWidth / width, maxHeight / height, 1.0);
  if (scale >= 1.0) return image;
  return resizeRaster(image, Math.max(1, Math.trunc(width * scale)), Math.max(1, Math.trunc(height * scale)));
}

/** Port of normalize_amazon_main: returns a 2000x2000 RGB raster. */
export async function normalizeAmazonMain(imageBytes: Buffer | Uint8Array): Promise<Raster> {
  return normalizeWhiteMain(imageBytes, AMAZON_CANVAS_SIZE, AMAZON_TARGET_FILL);
}

/** Product centred on a pure-white square canvas of `size`, filling about `targetFill` of it. */
export async function normalizeWhiteMain(
  imageBytes: Buffer | Uint8Array,
  size: number,
  targetFill: number,
): Promise<Raster> {
  const loaded = await loadImage(imageBytes);
  const canvas = newRaster(size, size, 3, WHITE);
  const maxDim = Math.trunc(size * targetFill);

  if (hasTransparency(loaded)) {
    const bb = alphaBbox(loaded);
    let subject = bb ? cropRaster(loaded, ...bb) : loaded;
    subject = await fitToBox(subject, maxDim, maxDim);
    pasteOnto(
      canvas,
      subject,
      Math.floor((size - subject.width) / 2),
      Math.floor((size - subject.height) / 2),
      true,
    );
    return canvas;
  }

  let image = floodFillWhite(loaded);
  const bbox = nonWhiteBbox(image);
  if (bbox) image = cropRaster(image, ...bbox);
  image = await fitToBox(image, maxDim, maxDim);
  pasteOnto(
    canvas,
    image,
    Math.floor((size - image.width) / 2),
    Math.floor((size - image.height) / 2),
    false,
  );
  return canvas;
}

function safeHex(value: unknown, fallback = '#0f172a'): string {
  if (typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value.trim())) return value.trim();
  return fallback;
}

const FONT_STACK = "Helvetica, Arial, 'Liberation Sans', 'DejaVu Sans', sans-serif";

/** Approximate Arial/Helvetica advance width (em units) for wrapping. */
function charWidth(ch: string): number {
  if ('iljI.,;:\'|!`'.includes(ch)) return 0.28;
  if (ch === ' ') return 0.278;
  if ('ft()[]-/\\r'.includes(ch)) return 0.34;
  if ('mwMW@%'.includes(ch)) return 0.83;
  if (/[A-Z]/.test(ch)) return 0.68;
  if (/[0-9]/.test(ch)) return 0.556;
  if (ch.charCodeAt(0) > 0x2e7f) return 1.0; // CJK / wide glyphs
  return 0.54;
}

export function measureText(text: string, fontSize: number, bold: boolean): number {
  let w = 0;
  for (const ch of text) w += charWidth(ch);
  return w * fontSize * (bold ? 1.06 : 1);
}

/** Port of _wrap_text using the width estimator above. */
export function wrapText(text: string, fontSize: number, bold: boolean, maxWidth: number): string[] {
  const words: string[] = String(text || '')
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return [];
  const lines: string[] = [];
  let current = words[0] as string;
  for (const word of words.slice(1)) {
    const candidate = `${current} ${word}`;
    if (measureText(candidate, fontSize, bold) <= maxWidth) current = candidate;
    else {
      lines.push(current);
      current = word;
    }
  }
  lines.push(current);
  return lines;
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Port of compose_infographic: returns a size x size RGB raster. */
export async function composeInfographic(
  imageBytes: Buffer | Uint8Array,
  opts: {
    headline?: string | null;
    subheadline?: string | null;
    bullets?: Iterable<unknown> | null;
    accent?: string | null;
    size?: number;
  } = {},
): Promise<Raster> {
  const size = opts.size ?? AMAZON_CANVAS_SIZE;
  const accent = safeHex(opts.accent);
  const headline = (opts.headline || 'Your Product').trim() || 'Your Product';
  const subheadline = (opts.subheadline || 'A better listing starts with a better image.').trim();
  let bulletList = Array.from(opts.bullets ?? [])
    .map((b) => String(b).trim())
    .filter(Boolean);
  if (!bulletList.length) bulletList = ['Premium quality', 'Fast shipping', '100% authentic'];

  const loaded = await loadImage(imageBytes);
  const productHasAlpha = hasTransparency(loaded);
  let product: Raster;
  if (productHasAlpha) {
    const bb = alphaBbox(loaded);
    product = bb ? cropRaster(loaded, ...bb) : loaded;
  } else {
    product = floodFillWhite(loaded);
    const bb = nonWhiteBbox(product);
    if (bb) product = cropRaster(product, ...bb);
  }
  product = await fitToBox(product, Math.trunc(size * 0.38), Math.trunc(size * 0.68));

  const t = (f: number) => Math.trunc(size * f);
  const panelWidth = t(0.54);
  const margin = t(0.075);
  const headlineSize = t(0.068);
  const bodySize = t(0.028);
  const bulletSize = t(0.03);
  const labelSize = t(0.021);
  const ASCENT = 0.905; // PIL draws text from the ascender line; SVG uses the baseline.

  const parts: string[] = [];
  const text = (x: number, y: number, s: string, fs: number, bold: boolean, fill: string) =>
    parts.push(
      `<text x="${x}" y="${(y + fs * ASCENT).toFixed(2)}" font-family="${esc(FONT_STACK)}" font-size="${fs}" font-weight="${bold ? 700 : 400}" fill="${fill}" xml:space="preserve">${esc(s)}</text>`,
    );

  parts.push(`<rect x="0" y="0" width="${size}" height="${size}" fill="rgb(248,248,245)"/>`);
  parts.push(`<rect x="0" y="0" width="${panelWidth + 1}" height="${size}" fill="#ffffff"/>`);
  parts.push(
    `<rect x="${margin}" y="${margin}" width="${t(0.18) + 1}" height="${t(0.012) + 1}" rx="${t(0.006)}" fill="${accent}"/>`,
  );

  let y = margin + t(0.08);
  for (const line of wrapText(headline, headlineSize, true, panelWidth - margin * 2).slice(0, 4)) {
    text(margin, y, line, headlineSize, true, 'rgb(15,23,42)');
    y += t(0.078);
  }
  y += t(0.018);
  for (const line of wrapText(subheadline, bodySize, false, panelWidth - margin * 2).slice(0, 4)) {
    text(margin, y, line, bodySize, false, 'rgb(71,85,105)');
    y += t(0.038);
  }
  y += t(0.045);
  for (const bullet of bulletList.slice(0, 5)) {
    const r = t(0.016);
    parts.push(`<circle cx="${margin + r + 0.5}" cy="${y + r + 0.5}" r="${r + 0.5}" fill="${accent}"/>`);
    text(margin + r * 3, y - t(0.002), bullet, bulletSize, true, 'rgb(15,23,42)');
    y += t(0.058);
  }
  text(
    margin,
    size - margin - t(0.03),
    'AMAZON-READY  •  2000 × 2000',
    labelSize,
    true,
    'rgb(148,163,184)',
  );

  const cardMargin = t(0.05);
  const card: [number, number, number, number] = [panelWidth + cardMargin, cardMargin, size - cardMargin, size - cardMargin];
  // PIL outlines are drawn inside the (inclusive) bbox; SVG strokes are centred.
  parts.push(
    `<rect x="${card[0] + 1}" y="${card[1] + 1}" width="${card[2] - card[0] - 1}" height="${card[3] - card[1] - 1}" rx="${t(0.03)}" fill="#ffffff" stroke="rgb(232,232,228)" stroke-width="2"/>`,
  );

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${parts.join('')}</svg>`;
  const rendered = await sharp(Buffer.from(svg)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const canvas: Raster = { data: rendered.data, width: rendered.info.width, height: rendered.info.height, channels: 3 };

  const productX = card[0] + Math.floor((card[2] - card[0] - product.width) / 2);
  const productY = card[1] + Math.floor((card[3] - card[1] - product.height) / 2);
  pasteOnto(canvas, product, productX, productY, productHasAlpha);
  return canvas;
}

async function finish(image: Raster, data: Buffer, mode: MarketplaceResult['mode']): Promise<MarketplaceResult> {
  return {
    data_url: bytesToDataUrl(data, 'image/jpeg'),
    width: image.width,
    height: image.height,
    mime_type: 'image/jpeg',
    bytes: data.length,
    mode,
  };
}

/** Port of make_shopify_hero: 2048x2048 progressive JPEG, <= 1.5MB target. */
export async function makeShopifyHero(imageBytes: Buffer | Uint8Array): Promise<MarketplaceResult> {
  const loaded = await loadImage(imageBytes);
  const source = hasTransparency(loaded) ? compositeOnBackground(loaded, WHITE) : toRgb(loaded);
  const image = await fitCover(source, SHOPIFY_CANVAS_SIZE, SHOPIFY_CANVAS_SIZE);
  const data = await imageToJpegBytes(image, 90, SHOPIFY_JPEG_MAX_BYTES);
  return finish(image, data, 'shopify_hero');
}

/** Port of make_amazon_main: 2000x2000 white-background JPEG (<~9.5MB). */
export async function makeAmazonMain(imageBytes: Buffer | Uint8Array): Promise<MarketplaceResult> {
  const image = await normalizeAmazonMain(imageBytes);
  return finish(image, await imageToJpegBytes(image), 'amazon_main');
}

/** Port of make_infographic. */
export async function makeInfographic(
  imageBytes: Buffer | Uint8Array,
  opts: { headline?: string | null; subheadline?: string | null; bullets?: Iterable<unknown> | null; accent?: string | null } = {},
): Promise<MarketplaceResult> {
  const image = await composeInfographic(imageBytes, opts);
  return finish(image, await imageToJpegBytes(image), 'infographic');
}

/** Square white-background main image for marketplaces other than Amazon (eBay, Walmart). */
export async function makeWhiteMain(
  imageBytes: Buffer | Uint8Array,
  opts: { size: number; maxBytes: number; mode: string; fill?: number },
): Promise<MarketplaceResult> {
  const image = await normalizeWhiteMain(imageBytes, opts.size, opts.fill ?? AMAZON_TARGET_FILL);
  const data = await imageToJpegBytes(image, 92, Math.min(opts.maxBytes, JPEG_MAX_BYTES));
  return finish(image, data, opts.mode);
}

/** Scene image cropped and resized to an exact width x height (social, banners, Etsy). */
export async function makeFormatImage(
  imageBytes: Buffer | Uint8Array,
  opts: { width: number; height: number; maxBytes: number; mode: string },
): Promise<MarketplaceResult> {
  const loaded = await loadImage(imageBytes);
  const source = hasTransparency(loaded) ? compositeOnBackground(loaded, WHITE) : toRgb(loaded);
  const image = await fitCover(source, opts.width, opts.height);
  const data = await imageToJpegBytes(image, 90, Math.min(opts.maxBytes, JPEG_MAX_BYTES));
  return finish(image, data, opts.mode);
}

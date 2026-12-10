import sharp from 'sharp';
import { OUTPUT_PRESETS } from '../../app/lib/presets';

export interface QaCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface QaReport {
  passed: boolean;
  checks: QaCheck[];
}

interface QaSpec {
  width: number;
  height: number;
  maxBytes: number;
  /** Require a pure-white border (Amazon main). */
  requirePureWhiteBorder: boolean;
  /** Acceptable product-fill range as a fraction of the frame's longest side. */
  fill?: [number, number];
}

const SPECS: Record<string, QaSpec> = {
  amazon_main: { width: 2000, height: 2000, maxBytes: 10 * 1024 * 1024, requirePureWhiteBorder: true, fill: [0.8, 0.92] },
  shopify_hero: { width: 2048, height: 2048, maxBytes: 1.5 * 1024 * 1024, requirePureWhiteBorder: false, fill: [0.6, 0.95] },
};

for (const preset of OUTPUT_PRESETS) {
  SPECS[preset.id] = {
    width: preset.width,
    height: preset.height,
    maxBytes: preset.maxBytes,
    requirePureWhiteBorder: preset.background === 'white',
    ...(preset.fill ? { fill: preset.fill } : {}),
  };
}

const WHITE_FLOOR = 250; // a pixel counts as background above this value in every channel

/**
 * Verify a finished marketplace image against the rules the free checkers use, so every
 * generated image ships with proof it meets the preset instead of trusting the model.
 */
export async function auditMarketplaceImage(bytes: Uint8Array, preset: string): Promise<QaReport | null> {
  const spec = SPECS[preset];
  if (!spec) return null;

  const { data, info } = await sharp(Buffer.from(bytes))
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;

  const border = Math.max(2, Math.round(Math.min(width, height) * 0.02));
  let borderTotal = 0;
  let borderPure = 0;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * channels;
      const r = data[i] ?? 0;
      const g = data[i + 1] ?? 0;
      const b = data[i + 2] ?? 0;
      const inBorder = x < border || y < border || x >= width - border || y >= height - border;
      if (inBorder) {
        borderTotal += 1;
        if (r === 255 && g === 255 && b === 255) borderPure += 1;
      }
      if (r < WHITE_FLOOR || g < WHITE_FLOOR || b < WHITE_FLOOR) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const fill = maxX < 0 ? 0 : Math.max(maxX - minX + 1, maxY - minY + 1) / Math.max(width, height);
  const checks: QaCheck[] = [
    {
      id: 'dimensions',
      label: 'Exact dimensions',
      passed: width === spec.width && height === spec.height,
      detail: `${width}x${height} (required ${spec.width}x${spec.height})`,
    },
    {
      id: 'file_size',
      label: 'File size',
      passed: bytes.byteLength <= spec.maxBytes,
      detail: `${(bytes.byteLength / (1024 * 1024)).toFixed(2)} MB (limit ${(spec.maxBytes / (1024 * 1024)).toFixed(1)} MB)`,
    },
  ];
  if (spec.fill) {
    const [lo, hi] = spec.fill;
    checks.push({
      id: 'product_fill',
      label: 'Product fill',
      passed: fill >= lo && fill <= hi,
      detail: `${Math.round(fill * 100)}% (target ${Math.round(lo * 100)}-${Math.round(hi * 100)}%)`,
    });
  }
  if (spec.requirePureWhiteBorder) {
    const ratio = borderTotal ? borderPure / borderTotal : 0;
    checks.push({
      id: 'pure_white_border',
      label: 'Pure white background RGB(255,255,255)',
      passed: ratio >= 0.995,
      detail: `${(ratio * 100).toFixed(1)}% of border pixels are exactly white`,
    });
  }

  return { passed: checks.every((c) => c.passed), checks };
}

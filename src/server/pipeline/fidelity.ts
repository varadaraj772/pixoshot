import sharp from 'sharp';
import type { FidelityCheck, FidelityReport } from '../../types/images';

interface Raster {
  data: Buffer;
  width: number;
  height: number;
  channels: number;
}

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
  count: number;
  mask: Uint8Array;
}

const ANALYSIS_SIZE = 256;
const BACKGROUND_DISTANCE = 30;

async function toRaster(bytes: Uint8Array): Promise<Raster> {
  const { data, info } = await sharp(Buffer.from(bytes))
    .removeAlpha()
    .resize(ANALYSIS_SIZE, ANALYSIS_SIZE, { fit: 'inside', withoutEnlargement: false })
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height, channels: info.channels };
}

function pixel(raster: Raster, x: number, y: number): [number, number, number] {
  const offset = (y * raster.width + x) * raster.channels;
  return [raster.data[offset] ?? 0, raster.data[offset + 1] ?? 0, raster.data[offset + 2] ?? 0];
}

/** Average of the outermost two rows and columns, used as a cheap background estimate. */
function borderColor(raster: Raster): [number, number, number] {
  const samples: Array<[number, number, number]> = [];
  for (let x = 0; x < raster.width; x += 1) {
    samples.push(pixel(raster, x, 0), pixel(raster, x, raster.height - 1));
  }
  for (let y = 0; y < raster.height; y += 1) {
    samples.push(pixel(raster, 0, y), pixel(raster, raster.width - 1, y));
  }
  const total = samples.reduce(
    (sum, [r, g, b]) => [sum[0] + r, sum[1] + g, sum[2] + b] as [number, number, number],
    [0, 0, 0] as [number, number, number]
  );
  return [
    Math.round(total[0] / samples.length),
    Math.round(total[1] / samples.length),
    Math.round(total[2] / samples.length),
  ];
}

/** Pixels far enough from the border colour; returns null when the product cannot be isolated. */
function foregroundBox(raster: Raster): Box | null {
  const [br, bg, bb] = borderColor(raster);
  const mask = new Uint8Array(raster.width * raster.height);
  let minX = raster.width;
  let minY = raster.height;
  let maxX = -1;
  let maxY = -1;
  let count = 0;

  for (let y = 0; y < raster.height; y += 1) {
    for (let x = 0; x < raster.width; x += 1) {
      const [r, g, b] = pixel(raster, x, y);
      const distance = Math.max(Math.abs(r - br), Math.abs(g - bg), Math.abs(b - bb));
      if (distance > BACKGROUND_DISTANCE) {
        mask[y * raster.width + x] = 1;
        count += 1;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const fraction = count / (raster.width * raster.height);
  if (fraction < 0.04 || fraction > 0.92 || maxX < minX || maxY < minY) return null;
  return { left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1, count, mask };
}

/**
 * 9x8 silhouette coverage grid. Coverage is scale-invariant, unlike a pixel hash, so the
 * same product shot at a different size and position still matches.
 */
function coverageGrid(raster: Raster, box: Box): number[] {
  const columns = 9;
  const rows = 8;
  const cells = Array.from({ length: columns * rows }, () => ({ covered: 0, total: 0 }));

  for (let y = box.top; y < box.top + box.height; y += 1) {
    for (let x = box.left; x < box.left + box.width; x += 1) {
      const cellX = Math.min(columns - 1, Math.floor(((x - box.left) * columns) / box.width));
      const cellY = Math.min(rows - 1, Math.floor(((y - box.top) * rows) / box.height));
      const cell = cells[cellY * columns + cellX]!;
      cell.total += 1;
      if (box.mask[y * raster.width + x]) cell.covered += 1;
    }
  }
  return cells.map((cell) => (cell.total ? cell.covered / cell.total : 0));
}

function gridDistance(left: number[], right: number[]): number {
  let total = 0;
  for (let index = 0; index < Math.min(left.length, right.length); index += 1) {
    total += Math.abs(left[index]! - right[index]!);
  }
  return total / Math.max(1, Math.min(left.length, right.length));
}

function averageColor(raster: Raster, box: Box): [number, number, number] {
  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;
  for (let y = box.top; y < box.top + box.height; y += 1) {
    for (let x = box.left; x < box.left + box.width; x += 1) {
      const [pr, pg, pb] = pixel(raster, x, y);
      r += pr;
      g += pg;
      b += pb;
      count += 1;
    }
  }
  return count ? [r / count, g / count, b / count] : [0, 0, 0];
}

function status(value: number, pass: number, warn: number): 'pass' | 'warn' | 'fail' {
  if (value <= pass) return 'pass';
  if (value <= warn) return 'warn';
  return 'fail';
}

/**
 * Compare the product in the source photo with the one in the generated image.
 *
 * This is a heuristic: it estimates the background from the border, isolates the product,
 * then compares a perceptual hash, average product colour and crop aspect ratio. It is a
 * warning signal, not a segmentation model, and returns null when the product cannot be
 * isolated confidently.
 */
export async function auditFidelity(
  sourceBytes: Uint8Array,
  outputBytes: Uint8Array
): Promise<FidelityReport | null> {
  let source: Raster;
  let output: Raster;
  try {
    [source, output] = await Promise.all([toRaster(sourceBytes), toRaster(outputBytes)]);
  } catch {
    return null;
  }

  const sourceBox = foregroundBox(source);
  const outputBox = foregroundBox(output);
  if (!sourceBox || !outputBox) return null;

  const shapeDelta = gridDistance(coverageGrid(source, sourceBox), coverageGrid(output, outputBox));
  const shapeDistance = Math.round(shapeDelta * 64);
  const [sr, sg, sb] = averageColor(source, sourceBox);
  const [or, og, ob] = averageColor(output, outputBox);
  const colorDelta = Math.sqrt((sr - or) ** 2 + (sg - og) ** 2 + (sb - ob) ** 2);
  const sourceAspect = sourceBox.width / sourceBox.height;
  const outputAspect = outputBox.width / outputBox.height;
  const aspectDelta = Math.abs(sourceAspect - outputAspect) / Math.max(sourceAspect, outputAspect);

  const shapeStatus = status(shapeDistance, 8, 16);
  const colorStatus = status(colorDelta, 22, 45);
  const aspectStatus = status(aspectDelta, 0.12, 0.3);

  const penalty =
    Math.min(40, shapeDelta * 160) +
    Math.min(35, colorDelta * 0.6) +
    Math.min(35, aspectDelta * 60);
  const score = Math.max(0, Math.round(100 - penalty));

  const checks: FidelityCheck[] = [
    {
      id: 'fidelity_shape',
      label: 'Product shape',
      status: shapeStatus,
      detail: `silhouette difference ${Math.round(shapeDelta * 100)}%`,
    },
    {
      id: 'fidelity_color',
      label: 'Product colour',
      status: colorStatus,
      detail: `average colour delta ${Math.round(colorDelta)}/441`,
    },
    {
      id: 'fidelity_proportions',
      label: 'Proportions',
      status: aspectStatus,
      detail: `aspect change ${Math.round(aspectDelta * 100)}%`,
    },
  ];

  return {
    score,
    passed:
      score >= 70 &&
      shapeStatus !== 'fail' &&
      colorStatus !== 'fail' &&
      aspectStatus !== 'fail',
    checks,
    note: 'Approximate check of the product shape, colour and proportions against the source photo. Confirm labels and fine details by eye.',
  };
}

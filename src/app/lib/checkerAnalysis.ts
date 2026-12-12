import type { CheckStatus, ImageAnalysisMetrics } from '../../types/marketplace';

const ANALYZE_SIZE = 700;

export const readImage = (file: File): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Could not read this image. Try a JPG, PNG, or WebP.'));
      if (typeof reader.result === 'string') {
        image.src = reader.result;
      } else {
        reject(new Error('Could not read this image.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read this file.'));
    reader.readAsDataURL(file);
  });

/** Downscale once, then measure border whiteness and product fill from the pixels. */
export const analyzeImage = (image: HTMLImageElement): ImageAnalysisMetrics => {
  const scale = Math.min(1, ANALYZE_SIZE / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) {
    throw new Error('Could not initialize canvas 2D context.');
  }
  context.drawImage(image, 0, 0, width, height);
  const { data } = context.getImageData(0, 0, width, height);

  const border = Math.max(2, Math.round(Math.min(width, height) * 0.08));
  let borderPixels = 0;
  let nearWhiteBorder = 0;

  const isNearWhite = (r: number, g: number, b: number): boolean => r >= 248 && g >= 248 && b >= 248;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const inBorder = x < border || y < border || x >= width - border || y >= height - border;
      if (!inBorder) continue;
      const offset = (y * width + x) * 4;
      borderPixels += 1;
      if (isNearWhite(data[offset] ?? 0, data[offset + 1] ?? 0, data[offset + 2] ?? 0)) {
        nearWhiteBorder += 1;
      }
    }
  }

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      const distance = Math.max(
        Math.abs(255 - (data[offset] ?? 0)),
        Math.abs(255 - (data[offset + 1] ?? 0)),
        Math.abs(255 - (data[offset + 2] ?? 0))
      );
      if (distance > 18) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  const borderWhiteRatio = borderPixels ? nearWhiteBorder / borderPixels : 0;
  const bboxWidth = maxX >= minX ? maxX - minX + 1 : 0;
  const bboxHeight = maxY >= minY ? maxY - minY + 1 : 0;
  const fillRatio = width && height ? (bboxWidth * bboxHeight) / (width * height) : 0;

  return {
    width: image.naturalWidth,
    height: image.naturalHeight,
    borderWhiteRatio,
    fillRatio,
  };
};

export const statusFor = (ok: boolean, warning = false): CheckStatus =>
  ok ? 'pass' : warning ? 'warn' : 'fail';

export const MB = 1024 * 1024;

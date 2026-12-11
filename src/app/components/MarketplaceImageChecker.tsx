'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Image as ImageIcon,
  UploadCloud,
  XCircle,
} from 'lucide-react';
import { track } from '../lib/telemetry';
import AppShell from './layout/AppShell';
import { CHECKER_SPECS, type CheckerSpec } from '../content/checkerSpecs';
import type {
  CheckStatus,
  MarketplaceCheckItem,
  ImageAnalysisMetrics,
  MarketplaceCheckResult,
  MarketplacePlatform,
  MarketplacePlatformConfig,
} from '../../types/marketplace';

const ANALYZE_SIZE = 700;

const readImage = (file: File): Promise<HTMLImageElement> =>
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

const analyzeImage = (image: HTMLImageElement): ImageAnalysisMetrics => {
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

const statusFor = (ok: boolean, warning = false): CheckStatus =>
  ok ? 'pass' : warning ? 'warn' : 'fail';

const MB = 1024 * 1024;

const buildExtraConfig = (spec: CheckerSpec): MarketplacePlatformConfig => {
  const recLabel = `${spec.recW}x${spec.recH}`;
  return {
    name: spec.name,
    title: `${spec.name} image checker`,
    subtitle: `Check your photo against ${spec.name} image guidance: ${spec.covers}. Runs in your browser.`,
    logo: spec.logo,
    maxBytes: spec.maxBytes,
    maxBytesLabel: spec.maxBytesLabel,
    preset: spec.preset as MarketplacePlatformConfig['preset'],
    presetLabel: `${spec.name} preset`,
    otherHref: '/tools',
    otherLabel: 'All image checkers',
    whatChecks: [
      `Size: ${recLabel} recommended, ${spec.minSide}px minimum on the longest side`,
      spec.ratioRange ? `Aspect ratio within ${spec.ratioRange.label}` : `Aspect ratio close to ${spec.ratioLabel}`,
      `File size under ${spec.maxBytesLabel}`,
      ...(spec.white ? ['Near-white border and approximate product fill'] : []),
    ],
    disclaimer: `Sizes follow published ${spec.name} guidance and can change. Confirm the current rules in your ${spec.name} dashboard before publishing.`,
    rulesHeading: `${spec.name} image rules`,
    rulesText: `${recLabel} recommended, ${spec.minSide}px minimum, ${spec.ratioLabel} ratio, under ${spec.maxBytesLabel}${spec.white ? ', clean white background' : ''}.`,
    whyText: `Images that match ${spec.name} sizing look sharp, crop predictably and avoid upload rejections.`,
    nextText: `Generate a correctly sized ${spec.name} image from the same photo in the studio.`,
    buildChecks: (result) => {
      const side = Math.max(result.width, result.height);
      const ratio = result.width / result.height;
      const ratioDiff = Math.abs(ratio / spec.ratio - 1);
      const inRange = spec.ratioRange ? ratio >= spec.ratioRange.min * 0.99 && ratio <= spec.ratioRange.max * 1.01 : false;
      const items: MarketplaceCheckItem[] = [
        {
          label: `Recommended ${recLabel}`,
          detail: `${result.width} x ${result.height}px`,
          status: statusFor(
            result.width >= spec.recW && result.height >= spec.recH,
            side >= spec.minSide,
          ),
          help: `${spec.name} images look best at ${recLabel} or larger. ${spec.minSide}px on the longest side is the minimum.`,
        },
        {
          label: spec.ratioRange ? `Ratio within ${spec.ratioRange.label}` : `${spec.ratioLabel} aspect ratio`,
          detail: `${ratio.toFixed(2)}:1`,
          status: spec.ratioRange ? statusFor(inRange) : statusFor(ratioDiff <= 0.04, ratioDiff <= 0.2),
          help: spec.ratioRange
            ? `${spec.name} accepts feed photos in this range. ${spec.ratioLabel} uses the most screen space.`
            : `${spec.ratioLabel} crops cleanly on ${spec.name}. Other ratios may be cropped.`,
        },
        {
          label: 'File size',
          detail: `${(result.fileSize / MB).toFixed(1)} MB`,
          status: statusFor(result.fileSize <= spec.maxBytes),
          help: `Keep files under ${spec.maxBytesLabel}. JPEG is usually the smallest.`,
        },
      ];
      if (spec.white) {
        items.push(
          {
            label: 'White border',
            detail: `${Math.round(result.borderWhiteRatio * 100)}% near-white`,
            status: statusFor(result.borderWhiteRatio >= 0.97, result.borderWhiteRatio >= 0.85),
            help: 'The main image should sit on a pure white background.',
          },
          {
            label: 'Product fill',
            detail: `~${Math.round(result.fillRatio * 100)}% of frame`,
            status: statusFor(result.fillRatio >= 0.6 && result.fillRatio <= 0.95, result.fillRatio >= 0.45),
            help: 'The product should fill most of the frame without touching the edges.',
          },
        );
      }
      return items;
    },
  };
};

const PLATFORM_CONFIG: Record<MarketplacePlatform, MarketplacePlatformConfig> = {
  ...(Object.fromEntries(
    Object.values(CHECKER_SPECS).map((spec) => [spec.platform, buildExtraConfig(spec)]),
  ) as Record<Exclude<MarketplacePlatform, 'amazon' | 'shopify'>, MarketplacePlatformConfig>),
  amazon: {
    name: 'Amazon',
    title: 'Amazon image checker',
    subtitle:
      'Check your product image against Amazon main-image rules: pure white background, 2000x2000 size, zoom eligibility, file size, and product fill. Runs in your browser.',
    logo: '/brands/amazon.svg',
    maxBytes: 10 * 1024 * 1024,
    maxBytesLabel: '10MB',
    preset: 'amazon_main',
    presetLabel: 'Amazon Main',
    otherHref: '/tools',
    otherLabel: 'All image checkers',
    whatChecks: [
      'Main image dimensions (2000x2000 recommended) and zoom (>= 1000px)',
      'File size under 10MB (a commonly cited cap)',
      'Near-white border (proxy for pure white RGB 255,255,255)',
      'Approximate product fill inside the frame (~85%)',
    ],
    disclaimer:
      'It cannot detect text, logos, props, or category-specific rules. Always review current Amazon Seller Central requirements before publishing.',
    rulesHeading: 'Amazon main image rules',
    rulesText:
      '2000x2000 recommended, 1000px minimum for zoom, pure white RGB 255 background, ~85% frame fill, JPEG under 10MB, no text or watermarks.',
    whyText:
      'Off-white backgrounds and small images can suppress listings or disable zoom. A compliant main image is the baseline for every listing.',
    nextText:
      'Fix the image in the studio, then add lifestyle and infographic images for the rest of your listing.',
    buildChecks: (result) => [
      {
        label: 'Recommended dimensions',
        detail: `${result.width} x ${result.height}px`,
        status: statusFor(result.width >= 2000 && result.height >= 2000, result.width >= 1000 && result.height >= 1000),
        help: '2000x2000 is the recommended Amazon size. 1000px is the minimum for zoom.',
      },
      {
        label: 'Zoom-eligible',
        detail: result.width >= 1000 && result.height >= 1000 ? 'Yes' : 'No',
        status: statusFor(result.width >= 1000 && result.height >= 1000),
        help: 'Amazon prefers images larger than 1000px on each side so zoom works.',
      },
      {
        label: 'Square 1:1 ratio',
        detail: `${(result.width / result.height).toFixed(2)}:1`,
        status: statusFor(Math.abs(result.width / result.height - 1) <= 0.08, true),
        help: 'Square 1:1 is the safest ratio for Amazon search and product pages.',
      },
      {
        label: 'File size',
        detail: `${(result.fileSize / (1024 * 1024)).toFixed(1)} MB`,
        status: statusFor(result.fileSize <= 10 * 1024 * 1024),
        help: 'Amazon prefers JPEG and says to keep files small. 10MB is the commonly cited cap.',
      },
      {
        label: 'White border',
        detail: `${Math.round(result.borderWhiteRatio * 100)}% near-white`,
        status: statusFor(result.borderWhiteRatio >= 0.97, result.borderWhiteRatio >= 0.85),
        help: 'The main image should sit on pure white RGB(255,255,255).',
      },
      {
        label: 'Product fill',
        detail: `~${Math.round(result.fillRatio * 100)}% of frame`,
        status: statusFor(result.fillRatio >= 0.62 && result.fillRatio <= 0.95, result.fillRatio >= 0.45),
        help: 'Amazon recommends the product fill roughly 85% of the frame.',
      },
    ],
  },
  shopify: {
    name: 'Shopify',
    title: 'Shopify image checker',
    subtitle:
      'Check your product image against official Shopify guidelines: 2048x2048 recommended size, >800px zoom threshold, 1:1 grid ratio, and Core Web Vitals file weight. Runs in your browser.',
    logo: '/brands/shopify.svg',
    maxBytes: 20 * 1024 * 1024,
    maxBytesLabel: '20MB',
    preset: 'shopify_hero',
    presetLabel: 'Shopify Hero',
    otherHref: '/tools',
    otherLabel: 'All image checkers',
    whatChecks: [
      'Recommended 2048x2048 square resolution and >800px zoom support',
      '1:1 aspect ratio consistency for Shopify collection grids',
      'File size under 20MB limit and <1.5MB storefront speed target',
      'Maximum 5000x5000px / 25MP Shopify upload ceiling',
    ],
    disclaimer:
      'Guidelines follow Shopify Help Center defaults. Some themes use 4:5 or 3:2 collection ratios; keep ratios consistent across your catalog.',
    rulesHeading: 'Shopify product image rules',
    rulesText:
      '2048x2048 square (1:1) recommended, >800x800px required for product zoom, maximum 5000x5000px (25MP) and 20MB per file.',
    whyText:
      'Consistent 1:1 square images prevent uneven collection grids, while keeping files under 1.5MB improves storefront speed and Core Web Vitals.',
    nextText:
      'Normalize your photo to an exact 2048x2048 Shopify Hero shot in the studio and export as an optimized JPEG.',
    buildChecks: (result) => {
      const megapixels = (result.width * result.height) / 1_000_000;
      const withinLimit = result.width <= 5000 && result.height <= 5000 && megapixels <= 25;
      const fastTargetBytes = 1.5 * 1024 * 1024;
      const ratioDiff = Math.abs(result.width / result.height - 1);

      return [
        {
          label: 'Recommended 2048x2048',
          detail: `${result.width} x ${result.height}px`,
          status: statusFor(result.width >= 2048 && result.height >= 2048, result.width > 800 && result.height > 800),
          help: 'Shopify recommends 2048x2048px for sharp retina display and product zoom.',
        },
        {
          label: 'Product zoom ready (>800px)',
          detail: result.width > 800 && result.height > 800 ? 'Yes' : 'No',
          status: statusFor(result.width > 800 && result.height > 800),
          help: 'Shopify requires product images larger than 800x800px for zoom.',
        },
        {
          label: 'Upload limit (<= 5000px / 25MP)',
          detail: `${megapixels.toFixed(1)} MP`,
          status: statusFor(withinLimit),
          help: 'Shopify accepts images up to 5000x5000px or 25 megapixels.',
        },
        {
          label: 'Square 1:1 grid ratio',
          detail: `${(result.width / result.height).toFixed(2)}:1`,
          status: statusFor(ratioDiff <= 0.05, ratioDiff <= 0.25),
          help: '1:1 square aligns uniformly across Shopify themes and collection grids.',
        },
        {
          label: 'Storefront speed (<1.5MB)',
          detail: `${(result.fileSize / (1024 * 1024)).toFixed(2)} MB`,
          status: statusFor(result.fileSize <= fastTargetBytes, result.fileSize <= 20 * 1024 * 1024),
          help: 'Shopify accepts up to 20MB, but <1.5MB keeps product pages fast.',
        },
      ];
    },
  },
};

interface MarketplaceImageCheckerProps {
  platform?: MarketplacePlatform;
  /** Server-rendered content (guides, FAQ) shown below the tool. */
  children?: React.ReactNode;
}

export default function MarketplaceImageChecker({ platform = 'amazon', children }: MarketplaceImageCheckerProps) {
  const config = PLATFORM_CONFIG[platform] || PLATFORM_CONFIG.amazon;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [result, setResult] = useState<MarketplaceCheckResult | null>(null);
  const [error, setError] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const handleFile = async (file: File | undefined): Promise<void> => {
    if (!file) return;
    setError('');
    setResult(null);
    setPreviewUrl('');
    if (file.size > config.maxBytes) {
      setFileName('');
      setError(`That image is over ${config.maxBytesLabel}. ${config.name} requires files under ${config.maxBytesLabel}.`);
      return;
    }
    setFileName(file.name);
    try {
      const image = await readImage(file);
      const analysis = analyzeImage(image);
      setPreviewUrl(image.src);
      setResult({
        ...analysis,
        fileSize: file.size,
        fileName: file.name,
        previewUrl: image.src,
        checks: [],
      });
      track('checker_completed', {
        platform,
        dimensionsOk: analysis.width >= 2000 && analysis.height >= 2000,
        fileSizeOk: file.size <= config.maxBytes,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not analyze this image.';
      setError(message);
      setPreviewUrl('');
    }
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    void handleFile(file);
  };

  const checks = result ? config.buildChecks(result) : [];
  const passCount = checks.filter((check) => check.status === 'pass').length;
  const score = checks.length ? Math.round((passCount / checks.length) * 100) : 0;
  const fixHref = `/generate?preset=${config.preset}&from=checker`;

  return (
    <AppShell>
      <section className="mx-auto max-w-6xl py-4 sm:py-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 text-sm font-medium text-zinc-600">
              <img src={config.logo} alt={config.name} className="brand-chip h-5 w-5 rounded bg-white object-contain p-0.5" />
              <span>Free tool</span>
            </div>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">
              {config.title}
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-zinc-600">
              {config.subtitle}
            </p>
          </div>

          <Link
            href={config.otherHref}
            className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg border border-zinc-300 bg-white px-4 text-sm font-semibold text-zinc-800 hover:bg-zinc-50"
          >
            {config.otherLabel}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div>
            <div
              onDragOver={(event) => {
                event.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`flex min-h-[280px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed p-6 text-center transition ${
                isDragging ? 'border-zinc-900 bg-zinc-100' : 'border-zinc-300 bg-white hover:bg-zinc-50'
              }`}
              onClick={() => inputRef.current?.click()}
            >
              <input
                ref={inputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(event) => {
                  void handleFile(event.target.files?.[0]);
                }}
              />
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Product preview"
                  className="max-h-[200px] w-auto rounded-lg border border-zinc-200 bg-white object-contain"
                />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50">
                  <UploadCloud className="h-6 w-6 text-zinc-600" />
                </div>
              )}
              <p className="mt-4 text-sm font-semibold text-zinc-950">
                {fileName || 'Drop an image here, or click to upload'}
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                JPG, PNG, or WebP - under {config.maxBytesLabel}
              </p>
            </div>

            {error && (
              <p className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-600">
                {error}
              </p>
            )}

            {result && (
              <div className="mt-4 flex items-center justify-between rounded-xl border border-zinc-900 bg-zinc-900 p-5 text-white">
                <div>
                  <p className="text-xs font-medium text-zinc-400">Readiness score</p>
                  <p className="mt-1 font-mono text-3xl font-bold">{score}%</p>
                </div>
                <div className="text-right text-xs text-zinc-300">
                  <p>{passCount} of {checks.length} checks passed</p>
                  <p className="mt-1 text-zinc-400">Browser-side check</p>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-3">
            {!result && (
              <div className="rounded-xl border border-zinc-200 bg-white p-6">
                <div className="flex items-center gap-2">
                  <ImageIcon className="h-5 w-5 text-zinc-600" />
                  <h2 className="text-base font-semibold text-zinc-950">What this checks</h2>
                </div>
                <ul className="mt-4 space-y-2 text-sm leading-relaxed text-zinc-600">
                  {config.whatChecks.map((item) => (
                    <li key={item}>- {item}</li>
                  ))}
                </ul>
                <p className="mt-4 text-xs leading-relaxed text-zinc-500">
                  {config.disclaimer}
                </p>
              </div>
            )}

            {result && checks.map((check) => {
              const Icon = check.status === 'pass' ? CheckCircle2 : check.status === 'warn' ? AlertTriangle : XCircle;
              const color = check.status === 'pass' ? 'text-emerald-600' : check.status === 'warn' ? 'text-orange-600' : 'text-red-600';
              const bg = check.status === 'pass' ? 'bg-emerald-50' : check.status === 'warn' ? 'bg-orange-50' : 'bg-red-50';
              return (
                <div key={check.label} className="rounded-xl border border-zinc-200 bg-white p-4">
                  <div className="flex items-start gap-3">
                    <div className={`rounded-lg p-2 ${bg}`}>
                      <Icon className={`h-4 w-4 ${color}`} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="text-sm font-semibold text-zinc-950">{check.label}</p>
                        <p className={`shrink-0 font-mono text-xs font-bold ${color}`}>{check.detail}</p>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-zinc-600">{check.help}</p>
                    </div>
                  </div>
                </div>
              );
            })}

            {result && (
              <div className="rounded-xl border border-zinc-200 bg-white p-6">
                <h2 className="text-base font-semibold text-zinc-950">
                  Make it {config.name}-ready in Pixoshot
                </h2>
                <p className="mt-1 text-sm text-zinc-600">
                  Create a compliant {config.presetLabel} image directly from your photo.
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <Link
                    href={fixHref}
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-emerald-600 px-5 text-sm font-semibold text-white hover:bg-emerald-700"
                  >
                    Create {config.presetLabel}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    className="min-h-11 rounded-lg border border-zinc-300 bg-white px-4 text-sm font-semibold text-zinc-800 hover:bg-zinc-50"
                  >
                    Check another
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <section className="mt-12 grid grid-cols-1 gap-6 border-t border-zinc-200 pt-8 md:grid-cols-3">
          <div>
            <h2 className="text-sm font-semibold text-zinc-950">{config.rulesHeading}</h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-600">{config.rulesText}</p>
          </div>
          <div>
            <h2 className="text-sm font-semibold text-zinc-950">Why it matters</h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-600">{config.whyText}</p>
          </div>
          <div>
            <h2 className="text-sm font-semibold text-zinc-950">What to do next</h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-600">{config.nextText}</p>
          </div>
        </section>
        {children}
      </section>
    </AppShell>
  );
}

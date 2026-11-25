'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, CheckCircle2, Image as ImageIcon, UploadCloud, XCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { track } from '../../lib/telemetry';

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ANALYZE_SIZE = 700;

const readImage = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not read this image. Try a JPG or PNG.'));
    image.src = reader.result;
  };
  reader.onerror = () => reject(new Error('Could not read this file.'));
  reader.readAsDataURL(file);
});

const analyzeImage = (image) => {
  const scale = Math.min(1, ANALYZE_SIZE / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(image, 0, 0, width, height);
  const { data } = context.getImageData(0, 0, width, height);

  const border = Math.max(2, Math.round(Math.min(width, height) * 0.08));
  let borderPixels = 0;
  let nearWhiteBorder = 0;
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;

  const isNearWhite = (r, g, b) => r >= 248 && g >= 248 && b >= 248;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const inBorder = x < border || y < border || x >= width - border || y >= height - border;
      if (!inBorder) continue;
      const offset = (y * width + x) * 4;
      const r = data[offset];
      const g = data[offset + 1];
      const b = data[offset + 2];
      borderPixels += 1;
      sumR += r;
      sumG += g;
      sumB += b;
      if (isNearWhite(r, g, b)) nearWhiteBorder += 1;
    }
  }

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  let nonWhitePixels = 0;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      const r = data[offset];
      const g = data[offset + 1];
      const b = data[offset + 2];
      const distance = Math.max(Math.abs(255 - r), Math.abs(255 - g), Math.abs(255 - b));
      if (distance > 18) {
        nonWhitePixels += 1;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  const borderWhiteRatio = borderPixels ? nearWhiteBorder / borderPixels : 0;
  const average = borderPixels
    ? { r: Math.round(sumR / borderPixels), g: Math.round(sumG / borderPixels), b: Math.round(sumB / borderPixels) }
    : { r: 255, g: 255, b: 255 };
  const bboxWidth = maxX >= minX ? maxX - minX + 1 : 0;
  const bboxHeight = maxY >= minY ? maxY - minY + 1 : 0;
  const fillRatio = width && height ? (bboxWidth * bboxHeight) / (width * height) : 0;
  const productCoverage = width && height ? nonWhitePixels / (width * height) : 0;

  return {
    width: image.naturalWidth,
    height: image.naturalHeight,
    borderWhiteRatio,
    average,
    fillRatio,
    productCoverage,
  };
};

const statusFor = (ok, warning = false) => (ok ? 'pass' : warning ? 'warn' : 'fail');

export default function AmazonImageCheckerPage() {
  const { isAuthenticated } = useAuth();
  const inputRef = useRef(null);
  const [fileName, setFileName] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const handleFile = async (file) => {
    if (!file) return;
    setError('');
    setResult(null);
    setPreviewUrl('');
    if (file.size > MAX_FILE_BYTES) {
      setFileName('');
      setError('That image is over 10MB. Amazon requires files under 10MB — please use a smaller image.');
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
        fileType: file.type || 'image/*',
      });
      track('checker_completed', {
        dimensionsOk: analysis.width >= 2000 && analysis.height >= 2000,
        whiteBorderOk: analysis.borderWhiteRatio >= 0.97,
        fileSizeOk: file.size <= MAX_FILE_BYTES,
      });
    } catch (err) {
      setError(err.message || 'Could not analyze this image.');
      setPreviewUrl('');
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    handleFile(file);
  };

  const checks = result ? [
    {
      label: 'Recommended dimensions',
      detail: `${result.width} × ${result.height}px`,
      status: statusFor(result.width >= 2000 && result.height >= 2000, result.width >= 1000 && result.height >= 1000),
      help: '2000×2000 is the safest Amazon size. 1000px is the minimum for zoom.',
    },
    {
      label: 'Zoom-eligible',
      detail: result.width >= 1000 && result.height >= 1000 ? 'Yes' : 'No',
      status: statusFor(result.width >= 1000 && result.height >= 1000),
      help: 'Amazon enables zoom when the longest side is at least 1000px.',
    },
    {
      label: 'Square-ish main image',
      detail: `${(result.width / result.height).toFixed(2)}:1`,
      status: statusFor(Math.abs(result.width / result.height - 1) <= 0.08, true),
      help: 'Square is not mandatory, but 1:1 is the safest main image.',
    },
    {
      label: 'File size',
      detail: `${(result.fileSize / (1024 * 1024)).toFixed(1)} MB`,
      status: statusFor(result.fileSize <= MAX_FILE_BYTES),
      help: 'Amazon accepts files under 10MB. JPEG is preferred.',
    },
    {
      label: 'White border',
      detail: `${Math.round(result.borderWhiteRatio * 100)}% near-white`,
      status: statusFor(result.borderWhiteRatio >= 0.97, result.borderWhiteRatio >= 0.85),
      help: 'The main image should sit on pure white RGB 255,255,255.',
    },
    {
      label: 'Product fill',
      detail: `~${Math.round(result.fillRatio * 100)}% of frame`,
      status: statusFor(result.fillRatio >= 0.62 && result.fillRatio <= 0.95, result.fillRatio >= 0.45),
      help: 'Amazon recommends the product fill roughly 85% of the frame.',
    },
  ] : [];

  const passCount = checks.filter((check) => check.status === 'pass').length;
  const score = checks.length ? Math.round((passCount / checks.length) * 100) : 0;

  return (
    <main className="min-h-screen bg-white">
      <section className="mx-auto max-w-5xl px-4 py-16 md:px-8 md:py-24">
        <div className="max-w-3xl">
          <p className="text-[10px] font-black uppercase tracking-[0.35em] text-slate-500">
            Free tool
          </p>
          <h1 className="mt-4 text-4xl font-black uppercase tracking-tight text-slate-900 md:text-6xl">
            Amazon image <span className="text-slate-400">checker.</span>
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-600">
            Check your product image against the common Amazon main-image rules:
            pure white background, size, zoom eligibility, file size, and approximate
            product fill. No upload to our servers — this runs in your browser.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-2">
          <div>
            <div
              onDragOver={(event) => {
                event.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`flex min-h-[320px] cursor-pointer flex-col items-center justify-center rounded-[2rem] border-2 border-dashed p-8 text-center transition ${
                isDragging ? 'border-slate-900 bg-slate-50' : 'border-slate-200 bg-slate-50/50'
              }`}
              onClick={() => inputRef.current?.click()}
            >
              <input
                ref={inputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(event) => handleFile(event.target.files?.[0])}
              />
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Product preview"
                  className="max-h-[220px] w-auto rounded-xl border border-slate-200 bg-white object-contain"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white shadow-sm">
                  <UploadCloud className="h-7 w-7 text-slate-500" />
                </div>
              )}
              <p className="mt-5 text-sm font-bold text-slate-900">
                {fileName || 'Drop an image here, or click to upload'}
              </p>
              <p className="mt-1 text-xs text-slate-500">JPG, PNG, or WebP · under 10MB</p>
            </div>

            {error && (
              <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-600">
                {error}
              </p>
            )}

            {result && (
              <div className="mt-6 flex items-center justify-between rounded-2xl bg-slate-900 p-5 text-white">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Readiness score</p>
                  <p className="mt-1 text-4xl font-black">{score}%</p>
                </div>
                <div className="text-right text-xs text-slate-300">
                  <p>{passCount} of {checks.length} checks passed</p>
                  <p className="mt-1 text-slate-500">Approximate check, not Amazon approval.</p>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-3">
            {!result && (
              <div className="rounded-[2rem] border border-slate-200 bg-white p-6">
                <div className="flex items-center gap-3">
                  <ImageIcon className="h-5 w-5 text-slate-400" />
                  <h2 className="text-sm font-black uppercase tracking-tight text-slate-900">What this checks</h2>
                </div>
                <ul className="mt-4 space-y-3 text-sm leading-relaxed text-slate-600">
                  <li>• Main image dimensions and zoom eligibility</li>
                  <li>• File size and format guidance</li>
                  <li>• Near-white border (a proxy for pure white background)</li>
                  <li>• Approximate product fill inside the frame</li>
                </ul>
                <p className="mt-4 text-[10px] leading-relaxed text-slate-400">
                  It cannot detect text, logos, props, or category-specific rules. Always review
                  the current Amazon Seller Central requirements before publishing.
                </p>
              </div>
            )}

            {result && checks.map((check) => {
              const Icon = check.status === 'pass' ? CheckCircle2 : check.status === 'warn' ? AlertTriangle : XCircle;
              const color = check.status === 'pass' ? 'text-emerald-600' : check.status === 'warn' ? 'text-amber-600' : 'text-rose-600';
              const bg = check.status === 'pass' ? 'bg-emerald-50' : check.status === 'warn' ? 'bg-amber-50' : 'bg-rose-50';
              return (
                <div key={check.label} className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="flex items-start gap-3">
                    <div className={`rounded-lg p-1.5 ${bg}`}>
                      <Icon className={`h-4 w-4 ${color}`} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="text-xs font-bold text-slate-900">{check.label}</p>
                        <p className={`shrink-0 text-xs font-black ${color}`}>{check.detail}</p>
                      </div>
                      <p className="mt-1 text-[10px] leading-relaxed text-slate-500">{check.help}</p>
                    </div>
                  </div>
                </div>
              );
            })}

            {result && (
              <div className="rounded-2xl border border-slate-900 bg-slate-900 p-5 text-white">
                <p className="text-sm font-bold">Want us to fix it for you?</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  Generate a 2000×2000 Amazon main image from your product photo. No design
                  skills needed. Your first image is free.
                </p>
                {isAuthenticated ? (
                  <Link
                    href="/generate?preset=amazon_main&from=checker"
                    onClick={() => track('checker_cta_clicked', { authenticated: true })}
                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-black uppercase tracking-widest text-slate-900"
                  >
                    Fix with Pixoshot <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : (
                  <div className="mt-4">
                    <Link
                      href="/signup?next=%2Fgenerate%3Fpreset%3Damazon_main%26from%3Dchecker"
                      onClick={() => track('checker_cta_clicked', { authenticated: false })}
                      className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-black uppercase tracking-widest text-slate-900"
                    >
                      Sign up free to fix it <ArrowRight className="h-4 w-4" />
                    </Link>
                    <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
                      Free Google sign-up. The checker stays free — no card needed.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <section className="mt-20 grid grid-cols-1 gap-6 border-t border-slate-100 pt-10 md:grid-cols-3">
          <div>
            <h2 className="text-sm font-black uppercase tracking-tight text-slate-900">Amazon main image rules</h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              2000×2000 recommended, 1000px minimum for zoom, pure white RGB 255 background,
              product filling about 85% of the frame, JPEG under 10MB, no text or watermarks.
            </p>
          </div>
          <div>
            <h2 className="text-sm font-black uppercase tracking-tight text-slate-900">Why it matters</h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Off-white backgrounds and small images can suppress listings or lose the zoom
              feature. A compliant main image is the baseline for a professional listing.
            </p>
          </div>
          <div>
            <h2 className="text-sm font-black uppercase tracking-tight text-slate-900">What to do next</h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Fix the image in the studio, then add lifestyle and infographic images for the rest
              of the listing. Download the full set as a ZIP.
            </p>
          </div>
        </section>
      </section>
    </main>
  );
}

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
import { analyzeImage, readImage } from '../lib/checkerAnalysis';
import { PLATFORM_CONFIG } from '../content/checkerPlatforms';
import type {
  MarketplaceCheckResult,
  MarketplacePlatform,
} from '../../types/marketplace';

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

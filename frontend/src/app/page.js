'use client';

import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  Image as ImageIcon,
  Key,
  Layers,
  Maximize,
  Search,
  ShieldCheck,
  Sparkles,
  UploadCloud,
} from 'lucide-react';

const features = [
  {
    icon: ImageIcon,
    title: 'White-background main image',
    desc: '2000×2000, pure white, product centered at ~85% fill — ready for Amazon.',
  },
  {
    icon: Sparkles,
    title: 'Lifestyle scenes',
    desc: 'Turn a plain phone photo into a styled product shot without a studio.',
  },
  {
    icon: Layers,
    title: 'Infographics',
    desc: 'Add a headline, subheadline, and bullet points on a clean product card.',
  },
  {
    icon: Download,
    title: 'Ready-to-upload ZIP',
    desc: 'Every image exported with a platform-ready filename and a README.',
  },
  {
    icon: ShieldCheck,
    title: 'Local-first & private',
    desc: 'Your photos stay in your browser. Download them when you are done.',
  },
  {
    icon: Key,
    title: 'Bring your own key',
    desc: 'Use your own Gemini API key for unlimited generations — stored only in your browser.',
  },
];

const steps = [
  { n: '01', title: 'Upload', desc: 'Drop in any product photo from your phone or camera.' },
  { n: '02', title: 'Pick a preset', desc: 'Amazon main, lifestyle, or infographic. Set your options.' },
  { n: '03', title: 'Download', desc: 'Get marketplace-ready images in one ZIP. First one is free.' },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-white text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="text-lg font-extrabold tracking-tight">
            PIXO<span className="text-indigo-600">SHOT</span>
          </Link>
          <nav className="hidden items-center gap-7 text-sm font-semibold text-slate-600 md:flex">
            <Link href="/generate" className="hover:text-slate-900">Studio</Link>
            <Link href="/tools/amazon-image-checker" className="hover:text-slate-900">Free image checker</Link>
            <Link href="/pricing" className="hover:text-slate-900">Pricing</Link>
          </nav>
          <Link
            href="/generate"
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
          >
            Open Studio <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-100 bg-gradient-to-b from-slate-50 to-white">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-2 lg:gap-16 lg:px-8 lg:py-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-indigo-700">
              <Sparkles className="h-3.5 w-3.5" /> Built for online sellers
            </span>
            <h1 className="mt-6 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
              Amazon-ready product photos, <span className="text-indigo-600">minus the studio.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Turn one phone photo into a white-background main image, a lifestyle scene, and an
              infographic. No design skills, no watermarks, no uploads to our servers.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/generate?preset=amazon_main"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-200 hover:bg-indigo-700"
              >
                Make my first image free <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/tools/amazon-image-checker"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                <Search className="h-4 w-4" /> Check an image free
              </Link>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> No card needed</span>
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> 2000×2000 output</span>
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> Credits never expire</span>
            </div>
          </div>

          <div className="relative">
            <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-200/70">
              <img
                src="/showcase/ex2.jpg"
                alt="Studio-quality product photo"
                className="aspect-[4/3] w-full object-cover"
              />
            </div>
            <div className="absolute -bottom-5 -left-3 w-32 overflow-hidden rounded-2xl border-4 border-white bg-white shadow-lg sm:-left-6 sm:w-40">
              <img src="/showcase/original.jpeg" alt="Original phone photo" className="aspect-square w-full object-cover" />
              <span className="block px-2 py-1.5 text-center text-[9px] font-bold uppercase tracking-wide text-slate-500">Your photo</span>
            </div>
            <div className="absolute -right-2 -top-4 rounded-xl bg-slate-900 px-3 py-2 text-[10px] font-bold uppercase tracking-wide text-white shadow-lg sm:-right-4">
              Amazon-ready
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-600">Everything you need</p>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">One upload. A full listing set.</h2>
          <p className="mt-3 text-slate-600">Simple tools that get your product looking like it belongs in a professional catalog.</p>
        </div>
        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-indigo-200 hover:shadow-md">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-slate-100 bg-slate-50">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-600">How it works</p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">Three steps. About a minute.</h2>
          </div>
          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
            {steps.map((step) => (
              <div key={step.n} className="rounded-2xl border border-slate-200 bg-white p-6">
                <span className="text-sm font-extrabold text-indigo-600">{step.n}</span>
                <h3 className="mt-3 text-lg font-bold">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Checker CTA */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <div className="flex flex-col items-start gap-6 overflow-hidden rounded-3xl bg-slate-900 p-7 text-white sm:flex-row sm:items-center sm:justify-between sm:p-10">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Not sure if your image passes Amazon&apos;s rules?</h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-300">
              Run it through our free checker. No signup, no upload to a server — it runs right in your browser.
            </p>
          </div>
          <Link
            href="/tools/amazon-image-checker"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-slate-900 hover:bg-slate-100"
          >
            Check my image <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* Final CTA */}
      <section className="border-t border-slate-100">
        <div className="mx-auto max-w-6xl px-4 py-16 text-center sm:px-6 sm:py-24 lg:px-8">
          <UploadCloud className="mx-auto h-8 w-8 text-indigo-600" />
          <h2 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-4xl">Your next listing starts with one photo.</h2>
          <p className="mx-auto mt-3 max-w-lg text-slate-600">Your first Amazon main image is free. No card, no subscription.</p>
          <Link
            href="/generate?preset=amazon_main"
            className="mt-7 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-200 hover:bg-indigo-700"
          >
            Start free <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-100">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-8 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <Link href="/" className="text-lg font-extrabold tracking-tight">
                PIXO<span className="text-indigo-600">SHOT</span>
              </Link>
              <p className="mt-2 text-xs text-slate-500">Professional AI product photos, made simple.</p>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs font-semibold text-slate-600">
              <Link href="/generate" className="hover:text-slate-900">Studio</Link>
              <Link href="/gallery" className="hover:text-slate-900">Gallery</Link>
              <Link href="/pricing" className="hover:text-slate-900">Pricing</Link>
              <Link href="/tools/amazon-image-checker" className="hover:text-slate-900">Image Checker</Link>
              <Link href="/privacy" className="hover:text-slate-900">Privacy</Link>
              <Link href="/terms" className="hover:text-slate-900">Terms</Link>
            </div>
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-6 text-[11px] text-slate-400">
            <span>© 2026 Pixoshot. All rights reserved.</span>
            <span className="inline-flex items-center gap-1.5"><Maximize className="h-3.5 w-3.5" /> 2000×2000 exports</span>
          </div>
        </div>
      </footer>
    </main>
  );
}

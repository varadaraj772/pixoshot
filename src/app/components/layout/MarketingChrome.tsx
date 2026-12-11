import Link from 'next/link';
import ThemeToggle from './ThemeToggle';

type Tone = 'light' | 'dark';

export function MarketingHeader({ tone = 'light' }: { tone?: Tone }) {
  const dark = tone === 'dark';
  return (
    <header
      className={`sticky top-0 z-40 border-b backdrop-blur ${
        dark ? 'border-white/10 bg-zinc-950/70' : 'border-zinc-200 bg-white'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className={`text-base font-bold tracking-tight ${dark ? 'text-white' : 'text-zinc-950'}`}>
          Pixoshot
        </Link>
        <nav className={`hidden items-center gap-6 text-sm font-medium md:flex ${dark ? 'text-zinc-300' : 'text-zinc-600'}`} aria-label="Primary">
          <Link href="/generate" className={dark ? 'hover:text-white' : 'hover:text-zinc-950'}>Studio</Link>
          <Link href="/tools" className={dark ? 'hover:text-white' : 'hover:text-zinc-950'}>Free image checkers</Link>
          <Link href="/nano-banana-3" className={dark ? 'hover:text-white' : 'hover:text-zinc-950'}>Nano Banana 3</Link>
          <Link href="/providers" className={dark ? 'hover:text-white' : 'hover:text-zinc-950'}>Providers</Link>
          <Link href="/guides" className={dark ? 'hover:text-white' : 'hover:text-zinc-950'}>Guides</Link>
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link
            href="/generate"
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-400 px-4 text-sm font-semibold text-zinc-950 hover:bg-emerald-300"
          >
            Open studio
          </Link>
        </div>
      </div>
    </header>
  );
}

export function MarketingFooter({ tone = 'light' }: { tone?: Tone }) {
  const dark = tone === 'dark';
  return (
    <footer className={`border-t ${dark ? 'border-white/10 bg-zinc-950' : 'border-zinc-200 bg-zinc-50'}`}>
      <div className={`mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6 ${dark ? 'text-zinc-400' : 'text-zinc-600'}`}>
        <span>Pixoshot (2026) - free, open-source AI product photography</span>
        <div className="flex flex-wrap gap-6">
          <Link href="/generate" className={dark ? 'hover:text-white' : 'hover:text-zinc-950'}>Studio</Link>
          <Link href="/gallery" className={dark ? 'hover:text-white' : 'hover:text-zinc-950'}>Gallery</Link>
          <Link href="/settings" className={dark ? 'hover:text-white' : 'hover:text-zinc-950'}>API Keys</Link>
          <Link href="/tools" className={dark ? 'hover:text-white' : 'hover:text-zinc-950'}>Image checkers</Link>
          <Link href="/nano-banana-3" className={dark ? 'hover:text-white' : 'hover:text-zinc-950'}>Nano Banana 3</Link>
          <Link href="/nano-banana-3-harness" className={dark ? 'hover:text-white' : 'hover:text-zinc-950'}>Harness</Link>
          <Link href="/providers" className={dark ? 'hover:text-white' : 'hover:text-zinc-950'}>Providers</Link>
          <Link href="/guides" className={dark ? 'hover:text-white' : 'hover:text-zinc-950'}>Guides</Link>
          <Link href="/about" className={dark ? 'hover:text-white' : 'hover:text-zinc-950'}>About</Link>
          <Link href="/privacy" className={dark ? 'hover:text-white' : 'hover:text-zinc-950'}>Privacy</Link>
          <Link href="/terms" className={dark ? 'hover:text-white' : 'hover:text-zinc-950'}>Terms</Link>
        </div>
      </div>
    </footer>
  );
}

import Link from 'next/link';

export function MarketingHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="text-base font-bold tracking-tight text-zinc-950">
          Pixoshot
        </Link>
        <nav className="hidden items-center gap-6 text-sm font-medium text-zinc-600 md:flex" aria-label="Primary">
          <Link href="/generate" className="hover:text-zinc-950">Studio</Link>
          <Link href="/tools/amazon-image-checker" className="hover:text-zinc-950">Amazon Checker</Link>
          <Link href="/tools/shopify-image-checker" className="hover:text-zinc-950">Shopify Checker</Link>
          <Link href="/guides" className="hover:text-zinc-950">Guides</Link>
          <Link href="/settings" className="hover:text-zinc-950">API Keys</Link>
        </nav>
        <div className="flex items-center gap-2">
          <Link
            href="/tools/amazon-image-checker"
            className="hidden min-h-10 items-center rounded-lg border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-700 hover:bg-zinc-50 sm:inline-flex"
          >
            Check image
          </Link>
          <Link
            href="/generate"
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            Open Studio
          </Link>
        </div>
      </div>
    </header>
  );
}

export function MarketingFooter() {
  return (
    <footer className="border-t border-zinc-200 bg-zinc-50">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-zinc-600 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <span>Pixoshot (2026) - AI product photography for Amazon and Shopify</span>
        <div className="flex flex-wrap gap-6">
          <Link href="/generate" className="hover:text-zinc-950">Studio</Link>
          <Link href="/gallery" className="hover:text-zinc-950">Gallery</Link>
          <Link href="/settings" className="hover:text-zinc-950">API Keys</Link>
          <Link href="/tools/amazon-image-checker" className="hover:text-zinc-950">Amazon Checker</Link>
          <Link href="/tools/shopify-image-checker" className="hover:text-zinc-950">Shopify Checker</Link>
          <Link href="/guides" className="hover:text-zinc-950">Guides</Link>
          <Link href="/about" className="hover:text-zinc-950">About</Link>
          <Link href="/privacy" className="hover:text-zinc-950">Privacy</Link>
          <Link href="/terms" className="hover:text-zinc-950">Terms</Link>
        </div>
      </div>
    </footer>
  );
}

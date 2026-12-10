'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React, { useState } from 'react';
import {
  Image as ImageIcon,
  Key,
  Layers,
  Menu,
  Search,
  Settings,
  X,
  type LucideIcon,
} from 'lucide-react';

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const navItems: NavItem[] = [
  { href: '/generate', label: 'Studio', icon: Layers },
  { href: '/gallery', label: 'Gallery', icon: ImageIcon },
  { href: '/tools/amazon-image-checker', label: 'Amazon Checker', icon: Search },
  { href: '/tools/shopify-image-checker', label: 'Shopify Checker', icon: Search },
  { href: '/settings', label: 'API Keys & Settings', icon: Settings },
];

interface NavLinkProps {
  href: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
  compact?: boolean;
  onClick?: () => void;
}

const NavLink = ({ href, label, icon: Icon, active, compact = false, onClick }: NavLinkProps) => (
  <Link
    href={href}
    onClick={onClick}
    className={`flex items-center transition ${
      compact
        ? `min-h-10 flex-col justify-center gap-1 rounded-lg px-3 py-1 text-xs font-medium ${
            active ? 'text-zinc-950 font-semibold' : 'text-zinc-500 hover:text-zinc-900'
          }`
        : `min-h-10 gap-3 rounded-lg px-3 py-2 text-sm font-medium ${
            active
              ? 'bg-zinc-900 text-white'
              : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950'
          }`
    }`}
  >
    <Icon className="h-4 w-4 shrink-0" />
    <span>{label}</span>
  </Link>
);

const AppShell = ({ children }: { children: React.ReactNode }) => {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900">
      <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white">
        <div className="flex h-12 w-full items-center justify-between px-4 md:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-100"
              aria-label="Open navigation drawer"
            >
              <Menu className="h-4 w-4" />
            </button>
            <Link href="/" className="text-base font-bold tracking-tight text-zinc-950">
              Pixoshot
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/settings"
              className="flex h-9 items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
              title="Configure provider API keys"
            >
              <Key className="h-4 w-4 text-zinc-500" />
              <span>API Keys</span>
            </Link>
          </div>
        </div>
      </header>

      <div
        className={`fixed inset-0 z-50 ${
          drawerOpen ? 'pointer-events-auto visible' : 'pointer-events-none invisible'
        }`}
        aria-hidden={!drawerOpen}
      >
        <button
          type="button"
          tabIndex={drawerOpen ? 0 : -1}
          className={`absolute inset-0 bg-zinc-950/35 transition-opacity duration-200 ease-out ${
            drawerOpen ? 'opacity-100' : 'opacity-0'
          }`}
          onClick={() => setDrawerOpen(false)}
          aria-label="Close drawer"
        />
        <aside
          className={`absolute left-0 top-0 flex h-full w-64 flex-col border-r border-zinc-200 bg-white p-4 transition-transform duration-200 ease-out ${
            drawerOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="mb-4 flex items-center justify-between">
            <Link
              href="/"
              onClick={() => setDrawerOpen(false)}
              className="text-base font-bold tracking-tight text-zinc-950"
            >
              Pixoshot
            </Link>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-100"
              aria-label="Close navigation drawer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => (
              <NavLink
                key={item.href}
                href={item.href}
                label={item.label}
                icon={item.icon}
                active={pathname === item.href || pathname.startsWith(`${item.href}/`)}
                onClick={() => setDrawerOpen(false)}
              />
            ))}
          </nav>

          <div className="mt-auto border-t border-zinc-200 pt-4 text-xs text-zinc-500">
            <div className="flex gap-4">
              <Link href="/privacy" onClick={() => setDrawerOpen(false)} className="hover:text-zinc-900">
                Privacy
              </Link>
              <Link href="/terms" onClick={() => setDrawerOpen(false)} className="hover:text-zinc-900">
                Terms
              </Link>
            </div>
          </div>
        </aside>
      </div>

      <main className="min-w-0 flex-1 pb-16 md:pb-0">{children}</main>

      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-zinc-200 bg-white py-1 md:hidden">
        {navItems.slice(0, 4).map((item) => (
          <NavLink
            key={item.href}
            href={item.href}
            label={item.label}
            icon={item.icon}
            active={pathname === item.href}
            compact
          />
        ))}
      </nav>
    </div>
  );
};

export default AppShell;

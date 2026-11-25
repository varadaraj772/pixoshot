'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React, { useMemo, useState } from 'react';
import { Coins, Image as ImageIcon, Layers, Menu, Search, Settings, X } from 'lucide-react';

import { useAuth } from '../../contexts/AuthContext';

const navItems = [
  { href: '/generate', label: 'Studio', icon: Layers },
  { href: '/gallery', label: 'Gallery', icon: ImageIcon },
  { href: '/tools/amazon-image-checker', label: 'Amazon Checker', icon: Search },
  { href: '/tools/shopify-image-checker', label: 'Shopify Checker', icon: Search },
  { href: '/pricing', label: 'Pricing', icon: Coins },
  { href: '/settings', label: 'Settings', icon: Settings },
];

const NavLink = ({ href, label, icon: Icon, active, compact = false, onClick }) => (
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

const AppShell = ({ children }) => {
  const pathname = usePathname();
  const { isAuthenticated, userData, user } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const userName = useMemo(
    () => userData?.name || user?.displayName || user?.email || 'Account',
    [userData?.name, user?.displayName, user?.email]
  );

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
            {isAuthenticated ? (
              <>
                <Link
                  href="/pricing"
                  className="flex h-9 items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-900 hover:bg-zinc-50"
                  title="View or buy credits"
                >
                  <Coins className="h-4 w-4 text-zinc-500" />
                  <span className="font-mono text-sm font-semibold">
                    {Number(userData?.creditsBalance || 0)}
                  </span>
                  <span className="hidden text-zinc-500 sm:inline">credits</span>
                </Link>
                <Link
                  href="/settings"
                  className="hidden h-9 items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50 sm:flex"
                  title={userName}
                >
                  <Settings className="h-4 w-4 text-zinc-500" />
                  <span className="max-w-[120px] truncate">{userName}</span>
                </Link>
              </>
            ) : (
              <Link
                href={`/signup?next=${encodeURIComponent(pathname)}`}
                className="inline-flex h-9 items-center rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Sign in
              </Link>
            )}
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
          <nav className="flex-1 space-y-1" aria-label="Workspace navigation">
            {navItems.map((item) => (
              <NavLink
                key={item.href}
                {...item}
                active={pathname === item.href}
                onClick={() => setDrawerOpen(false)}
              />
            ))}
          </nav>
          <div className="border-t border-zinc-200 pt-4 text-xs text-zinc-500">
            {isAuthenticated ? userName : 'Not signed in'}
          </div>
        </aside>
      </div>

      <main
        className={
          pathname === '/generate'
            ? 'w-full'
            : 'w-full p-4 md:p-6'
        }
      >
        {children}
      </main>
    </div>
  );
};

export default AppShell;

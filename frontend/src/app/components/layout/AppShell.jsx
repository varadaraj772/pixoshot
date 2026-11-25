'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React, { useMemo, useState } from 'react';
import { Coins, Home, Image as ImageIcon, Menu, Settings, X } from 'lucide-react';

import { useAuth } from '../../contexts/AuthContext';

const navItems = [
  { href: '/generate', label: 'Generate', icon: Home },
  { href: '/gallery', label: 'Gallery', icon: ImageIcon },
  { href: '/pricing', label: 'Pricing', icon: Coins },
  { href: '/settings', label: 'Settings', icon: Settings }
];

const NavLink = ({ href, label, icon: Icon, active, compact = false, onClick }) => (
  <Link
    href={href}
    onClick={onClick}
    className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition ${
      active
        ? 'bg-slate-900 text-white'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`}
  >
    <Icon className="h-4 w-4" />
    {!compact && <span>{label}</span>}
  </Link>
);

const AppShell = ({ children }) => {
  const pathname = usePathname();
  const { isAuthenticated, userData, user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const userName = useMemo(
    () => userData?.name || user?.displayName || user?.email || 'Account',
    [userData?.name, user?.displayName, user?.email]
  );

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/90">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 md:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 md:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <Link href="/" className="text-lg font-extrabold tracking-tight text-slate-900 group">
              PIXO<span className="text-slate-400 group-hover:text-slate-500 transition-colors">SHOT</span>
            </Link>
          </div>

          <nav className="hidden items-center gap-2 md:flex">
            {navItems.map((item) => (
              <NavLink key={item.href} {...item} active={pathname === item.href} />
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {isAuthenticated && (
              <Link
                href="/pricing"
                className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 transition hover:bg-slate-50"
                title="Buy credits"
              >
                <Coins className="h-4 w-4 text-amber-500" />
                <span className="text-xs font-bold text-slate-700">
                  {Number(userData?.creditsBalance || 0)}
                </span>
              </Link>
            )}
            {!isAuthenticated && (
              <Link
                href={`/signup?next=${encodeURIComponent(pathname)}`}
                className="rounded-lg px-3 py-1.5 text-xs font-bold text-slate-600 hover:text-slate-900"
              >
                Sign in
              </Link>
            )}
            <Link
              href="/settings"
              className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 transition hover:bg-slate-50"
            >
              <Settings className="h-4 w-4 text-slate-500" />
              <span className="text-sm font-medium text-slate-700">Settings</span>
            </Link>
          </div>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close menu"
          />
          <div className="absolute left-0 top-0 h-full w-72 border-r border-slate-200 bg-white p-4">
            <div className="mb-4 flex items-center justify-between">
              <p className="text-base font-bold text-slate-900">Navigation</p>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2">
              {navItems.map((item) => (
                <NavLink
                  key={item.href}
                  {...item}
                  active={pathname === item.href}
                  onClick={() => setMobileMenuOpen(false)}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-7xl px-4 pb-24 pt-4 md:px-6 md:pb-6 md:pt-6">{children}</main>

      <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 p-2 md:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-around">
          {navItems.map((item) => (
            <NavLink key={item.href} {...item} active={pathname === item.href} compact />
          ))}
        </div>
      </nav>
    </div>
  );
};

export default AppShell;

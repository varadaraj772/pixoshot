'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React from 'react';
import ThemeToggle from './ThemeToggle';
import {
  Image as ImageIcon,
  Layers,
  Search,
  Settings,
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
  { href: '/tools/amazon-image-checker', label: 'Image checker', icon: Search },
  { href: '/settings', label: 'API keys', icon: Settings },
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
  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`) || (href.startsWith('/tools') && pathname.startsWith('/tools'));

  return (
    <div className="theme-dark min-h-screen bg-zinc-50 text-zinc-900">
      <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white">
        <div className="flex h-14 w-full items-center justify-between gap-6 px-4 md:px-6">
          <Link href="/" className="text-base font-bold tracking-tight text-zinc-950">
            Pixoshot
          </Link>
          <nav className="hidden flex-1 items-center gap-1 md:flex" aria-label="App">
            {navItems.map((item) => (
              <NavLink key={item.href} href={item.href} label={item.label} icon={item.icon} active={isActive(item.href)} />
            ))}
          </nav>
          <div className="flex items-center gap-4 text-sm font-medium text-zinc-600">
            <Link href="/guides" className="hidden hover:text-zinc-950 sm:inline">Guides</Link>
            <a
              href="https://github.com/varadaraj772/pixoshot"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden hover:text-zinc-950 sm:inline"
            >
              GitHub
            </a>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="min-w-0 flex-1 pb-16 md:pb-0">{children}</main>

      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-zinc-200 bg-white py-1 md:hidden" aria-label="App">
        {navItems.map((item) => (
          <NavLink key={item.href} href={item.href} label={item.label} icon={item.icon} active={isActive(item.href)} compact />
        ))}
      </nav>
    </div>
  );
};

export default AppShell;

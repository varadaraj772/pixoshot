import type { Metadata } from 'next';
import React from 'react';
import AppShell from '../components/layout/AppShell';

// The studio, gallery and settings are app screens, not landing pages.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}

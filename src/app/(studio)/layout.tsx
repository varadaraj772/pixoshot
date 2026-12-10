import type { Metadata } from 'next';
import React from 'react';
import { connection } from 'next/server';
import AppShell from '../components/layout/AppShell';

// The studio, gallery and settings are app screens, not landing pages.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  // Render per request so Next can apply the nonce from src/proxy.ts to its scripts.
  await connection();
  return <AppShell>{children}</AppShell>;
}

import type { Metadata } from 'next';
import React from 'react';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import AppProviders from './components/AppProviders';
import ErrorBoundary from './components/ErrorBoundary';

const geistSans = Geist({
  subsets: ['latin'],
  variable: '--font-geist-sans',
  display: 'swap',
});

const geistMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-geist-mono',
  display: 'swap',
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://pixoshot.varada.me';
const faviconHref = '/logo.png?v=20260421';
const appleIconHref = '/apple-icon.png?v=20260421';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Pixoshot - AI Product Photography for Amazon and Shopify Sellers',
    template: '%s | Pixoshot',
  },
  description:
    'Turn any phone product photo into a 2000x2000 pure-white Amazon main image, 2048x2048 Shopify product shot, lifestyle scene, and infographic. Includes a free Amazon image compliance checker.',
  keywords: [
    'AI product photography',
    'Amazon main image generator',
    'white background product photo',
    'Shopify product image optimizer',
    'ecommerce product photo studio',
    'Amazon image compliance checker',
    'product lifestyle photo AI',
    'product infographic maker',
    '2000x2000 Amazon product image',
    '2048x2048 Shopify product image',
    'FLUX.2 Pro product photography',
    'Gemini AI product photos',
  ],
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    url: siteUrl,
    siteName: 'Pixoshot',
    title: 'Pixoshot - AI Product Photography for Amazon and Shopify Sellers',
    description:
      'Create Amazon-compliant 2000x2000 white-background main images, 2048x2048 Shopify hero shots, lifestyle scenes, and infographics from one phone photo.',
    images: [
      {
        url: '/showcase/ex2.jpg',
        width: 1200,
        height: 900,
        alt: 'Pixoshot AI product photography before and after showcase',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Pixoshot - AI Product Photography for Amazon and Shopify',
    description:
      'Turn a phone photo into Amazon-ready 2000x2000 white-background images, Shopify 2048x2048 shots, and infographics.',
    images: ['/showcase/ex2.jpg'],
  },
  icons: {
    icon: faviconHref,
    shortcut: faviconHref,
    apple: appleIconHref,
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body className={`${geistSans.className} min-h-screen bg-zinc-50 text-zinc-900 antialiased`}>
        <ErrorBoundary>
          <AppProviders>{children}</AppProviders>
        </ErrorBoundary>
      </body>
    </html>
  );
}

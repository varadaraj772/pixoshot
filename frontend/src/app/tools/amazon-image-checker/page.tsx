import type { Metadata } from 'next';
import CheckerClient from './CheckerClient';

export const metadata: Metadata = {
  title: 'Free Amazon Product Image Checker | Pixoshot',
  description:
    'Check an Amazon product image for white background, 2000x2000 size, zoom eligibility, file size, and product fill. Free, browser-based checker.',
  keywords: [
    'amazon image requirements',
    'amazon product image checker',
    'white background checker',
    'amazon main image',
    'product photo checker',
  ],
};

export default function AmazonImageCheckerPage() {
  return <CheckerClient />;
}

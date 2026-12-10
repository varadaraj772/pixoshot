import type { Metadata } from 'next';
import GeneratePageClient from './GeneratePageClient';

export const metadata: Metadata = {
  title: 'Generate Amazon-ready product images | Pixoshot',
  description:
    'Upload a product photo and create a white-background Amazon main image, lifestyle scene, or infographic.',
};

export default function GeneratePage() {
  return <GeneratePageClient />;
}

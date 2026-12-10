import type { Metadata } from 'next';
import MarketplaceImageChecker from '../../components/MarketplaceImageChecker';
import ToolSeoContent from '../../components/seo/ToolSeoContent';

export const metadata: Metadata = {
  title: 'Free Shopify Product Image Checker',
  alternates: { canonical: '/tools/shopify-image-checker' },
  description:
    'Check a Shopify product image for 2048x2048 size, >800px zoom eligibility, 1:1 grid aspect ratio, and <1.5MB storefront speed. Free browser-based checker.',
  keywords: [
    'shopify image requirements',
    'shopify product image checker',
    'shopify 2048x2048 image size',
    'shopify image aspect ratio checker',
    'shopify product photo optimizer',
  ],
};

export default function ShopifyImageCheckerPage() {
  return (
    <MarketplaceImageChecker platform="shopify">
      <ToolSeoContent platform="shopify" />
    </MarketplaceImageChecker>
  );
}

import type { GenerationPreset } from './providers';

export type MarketplacePlatform = 'amazon' | 'shopify' | 'ebay' | 'walmart' | 'etsy' | 'instagram' | 'pinterest';

export type CheckStatus = 'pass' | 'warn' | 'fail';

export interface MarketplaceCheckItem {
  label: string;
  detail: string;
  status: CheckStatus;
  help: string;
}

export interface ImageAnalysisMetrics {
  width: number;
  height: number;
  borderWhiteRatio: number;
  fillRatio: number;
}

export interface MarketplaceCheckResult extends ImageAnalysisMetrics {
  fileSize: number;
  fileName: string;
  previewUrl: string;
  checks: MarketplaceCheckItem[];
}

export interface MarketplacePlatformConfig {
  name: string;
  title: string;
  subtitle: string;
  logo: string;
  maxBytes: number;
  maxBytesLabel: string;
  preset: GenerationPreset;
  presetLabel: string;
  otherHref: string;
  otherLabel: string;
  whatChecks: string[];
  disclaimer: string;
  rulesHeading: string;
  rulesText: string;
  whyText: string;
  nextText: string;
  buildChecks: (result: MarketplaceCheckResult) => MarketplaceCheckItem[];
}

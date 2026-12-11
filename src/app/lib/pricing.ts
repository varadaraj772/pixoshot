/**
 * Estimated list prices (USD per generated image, Standard tier) so BYOK users can see
 * what a request will cost. Source: Google AI Studio pricing page as of 2026-12-10.
 * These are estimates, not billing data: always confirm on your provider's pricing page.
 */
const IMAGE_PRICES_USD: Record<string, Record<string, number>> = {
  'nano-banana-3': { '1K': 0.0336, '2K': 0.0504, '4K': 0.113, '8K': 0.3402 },
  'nano-banana-2.1': { '1K': 0.0336, '2K': 0.0504, '4K': 0.113 },
  'nano-banana-2-lite': { '1K': 0.0336 },
  'gemini-3-pro-image-preview': { '1K': 0.134, '2K': 0.134, '4K': 0.24 },
  // Black Forest Labs, quality mode, per image (launch discounts not applied).
  'flux-3.1-image': { '1K': 0.03, '2K': 0.042, '4K': 0.06 },
  'flux-3-image': { '1K': 0.048, '2K': 0.1, '4K': 0.607 },
  'flux-3-image-klein': { '1K': 0.009, '2K': 0.014, '4K': 0.036 },
  // ByteDance Seedream 5.5 output price; each input image adds $0.008.
  'seedream-5.5': { '1K': 0.02, '2K': 0.035 },
  // xAI Grok Imagine 2.0 at low quality; each input image adds $0.01.
  'grok-imagine-image-2': { '1K': 0.04, '2K': 0.06 },
  // fal.ai per-image prices.
  'fal-flux-3.1': { '1K': 0.03, '2K': 0.06, '4K': 0.28 },
  'fal-kling-4': { '2K': 0.063, '4K': 0.094 },
  'kling-4': { '2K': 0.063, '4K': 0.094 },
};

export function estimateImageCostUsd(modelId: string, resolution: string, count = 1): number | null {
  const price = IMAGE_PRICES_USD[modelId]?.[resolution.toUpperCase()];
  if (price === undefined) return null;
  return Math.round(price * count * 10_000) / 10_000;
}

export function formatUsd(value: number): string {
  return value < 0.1 ? `$${value.toFixed(3)}` : `$${value.toFixed(2)}`;
}

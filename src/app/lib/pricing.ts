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
};

export function estimateImageCostUsd(modelId: string, resolution: string, count = 1): number | null {
  const price = IMAGE_PRICES_USD[modelId]?.[resolution.toUpperCase()];
  if (price === undefined) return null;
  return Math.round(price * count * 10_000) / 10_000;
}

export function formatUsd(value: number): string {
  return value < 0.1 ? `$${value.toFixed(3)}` : `$${value.toFixed(2)}`;
}

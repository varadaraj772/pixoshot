import { renderOg } from '../../lib/og';
import { CHECKER_SPECS, type ExtraPlatform } from '../../content/checkerSpecs';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Free product image checker';

export default async function Image({ params }: { params: Promise<{ platform: string }> }) {
  const key = (await params).platform.replace(/-image-checker$/, '') as ExtraPlatform;
  const spec = CHECKER_SPECS[key];
  const name = spec?.name ?? 'Product';
  return renderOg(`Free ${name} Product Image Checker`, 'Test size, aspect ratio and file weight in your browser');
}

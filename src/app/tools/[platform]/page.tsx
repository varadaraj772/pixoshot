import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import MarketplaceImageChecker from '../../components/MarketplaceImageChecker';
import ToolSeoContent from '../../components/seo/ToolSeoContent';
import { CHECKER_SPECS, EXTRA_PLATFORMS, type ExtraPlatform } from '../../content/checkerSpecs';
import { TOOLS } from '../../content/tools';

export const dynamicParams = false;

export function generateStaticParams() {
  return EXTRA_PLATFORMS.map((key) => ({ platform: `${key}-image-checker` }));
}

function resolve(slug: string): ExtraPlatform | null {
  const key = slug.replace(/-image-checker$/, '') as ExtraPlatform;
  return key in CHECKER_SPECS ? key : null;
}

export async function generateMetadata({ params }: { params: Promise<{ platform: string }> }): Promise<Metadata> {
  const key = resolve((await params).platform);
  if (!key) return {};
  const tool = TOOLS[key];
  const spec = CHECKER_SPECS[key];
  return {
    title: tool.name,
    alternates: { canonical: tool.path },
    description: `Check a product photo for ${spec.name}: ${spec.covers}. Free, runs in your browser.`,
    keywords: [`${spec.name.toLowerCase()} image size`, `${spec.name.toLowerCase()} image requirements`, `${spec.name.toLowerCase()} image checker`],
  };
}

export default async function ExtraCheckerPage({ params }: { params: Promise<{ platform: string }> }) {
  const key = resolve((await params).platform);
  if (!key) notFound();
  return (
    <MarketplaceImageChecker platform={key}>
      <ToolSeoContent platform={key} />
    </MarketplaceImageChecker>
  );
}

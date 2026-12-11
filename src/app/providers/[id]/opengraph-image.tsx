import { CATALOG, getCatalogProvider } from '../../content/providerCatalog';
import { renderOg } from '../../lib/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'AI image provider for product photos';

export function generateStaticParams() {
  return CATALOG.map((p) => ({ id: p.id }));
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const provider = getCatalogProvider((await params).id);
  return renderOg(provider ? `${provider.name} for product photos` : 'AI image providers', provider ? `${provider.models.length} models, prices and API key guide` : 'Models, prices and key guides');
}

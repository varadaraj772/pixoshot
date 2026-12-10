import { GUIDES } from '../content/guides';
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL, absoluteUrl } from '../lib/site';

export const dynamic = 'force-static';

const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function GET(): Response {
  const items = GUIDES.map(
    (g) => `    <item>
      <title>${esc(g.title)}</title>
      <link>${absoluteUrl(`/guides/${g.slug}`)}</link>
      <guid isPermaLink="true">${absoluteUrl(`/guides/${g.slug}`)}</guid>
      <pubDate>${new Date(g.updated).toUTCString()}</pubDate>
      <description>${esc(g.description)}</description>
    </item>`
  ).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${esc(SITE_NAME)} Guides</title>
    <link>${SITE_URL}</link>
    <description>${esc(SITE_DESCRIPTION)}</description>
${items}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
}

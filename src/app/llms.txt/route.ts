import { GUIDES } from '../content/guides';
import { GITHUB_URL, SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE, absoluteUrl } from '../lib/site';

export const dynamic = 'force-static';

export function GET(): Response {
  const lines = [
    `# ${SITE_NAME}`,
    '',
    `> ${SITE_TAGLINE}. ${SITE_DESCRIPTION}`,
    '',
    '## Product',
    `- [Home](${absoluteUrl('/')}): What Pixoshot does, supported presets and FAQ`,
    `- [Amazon image checker](${absoluteUrl('/tools/amazon-image-checker')}): Free browser-based check for Amazon main image rules`,
    `- [Shopify image checker](${absoluteUrl('/tools/shopify-image-checker')}): Free browser-based check for Shopify product image size and weight`,
    '',
    `- [About](${absoluteUrl('/about')}): What Pixoshot is, what it stores, how to contribute`,
    `- [Full text for LLMs](${absoluteUrl('/llms-full.txt')}): All guides and tool FAQs in one file`,
    '',
    '## Guides',
    ...GUIDES.map((g) => `- [${g.title}](${absoluteUrl(`/guides/${g.slug}`)}): ${g.description}`),
    '',
    '## Source',
    `- [GitHub repository](${GITHUB_URL}): MIT-licensed source code`,
    '',
  ];
  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

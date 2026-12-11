import { CHECKER_SPECS, EXTRA_PLATFORMS } from '../content/checkerSpecs';
import { GUIDES, GUIDE_TOPICS, guidePath } from '../content/guides';
import { CATALOG, modelSlug } from '../content/providerCatalog';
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
    `- [Nano Banana 3](${absoluteUrl('/nano-banana-3')}): Features, pricing, availability and how to use Nano Banana 3 for product photos`,
    `- [Nano Banana 3 harness](${absoluteUrl('/nano-banana-3-harness')}): The open-source harness around Nano Banana 3: validation, multi-turn, masks, layers, upscaling and output checks`,
    `- [Amazon image checker](${absoluteUrl('/tools/amazon-image-checker')}): Free browser-based check for Amazon main image rules`,
    `- [Shopify image checker](${absoluteUrl('/tools/shopify-image-checker')}): Free browser-based check for Shopify product image size and weight`,
    ...EXTRA_PLATFORMS.map((key) => `- [${CHECKER_SPECS[key].name} image checker](${absoluteUrl(CHECKER_SPECS[key].path)}): Free browser-based ${CHECKER_SPECS[key].name} image size and file check`),
    `- [Providers](${absoluteUrl('/providers')}): Compare models, reference limits, sizes and list prices across Google, OpenAI, Black Forest Labs, xAI, ByteDance and fal.ai`,
    ...CATALOG.map((p) => `- [${p.name}](${absoluteUrl(`/providers/${p.id}`)}): ${p.blurb}`),
    ...CATALOG.flatMap((p) => p.models.flatMap((m) => (modelSlug(m) ? [`- [${m.name}](${absoluteUrl(`/providers/${p.id}/${modelSlug(m)}`)}): ${m.price}`] : []))),
    '',
    `- [About](${absoluteUrl('/about')}): What Pixoshot is, what it stores, how to contribute`,
    `- [Full text for LLMs](${absoluteUrl('/llms-full.txt')}): All guides and tool FAQs in one file`,
    '',
    ...GUIDE_TOPICS.flatMap((topic) => [
      `## ${topic}`,
      ...GUIDES.filter((g) => g.topic === topic).map((g) => `- [${g.title}](${absoluteUrl(guidePath(g))}): ${g.description}`),
      '',
    ]),
    '',
    '## Source',
    `- [GitHub repository](${GITHUB_URL}): MIT-licensed source code`,
    '',
  ];
  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

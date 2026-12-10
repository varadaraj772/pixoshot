import { GUIDES, guidePath, type Guide } from '../content/guides';
import { TOOLS } from '../content/tools';
import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE, absoluteUrl } from '../lib/site';

export const dynamic = 'force-static';

function renderGuide(guide: Guide): string[] {
  const out = [`## ${guide.title}`, `URL: ${absoluteUrl(guidePath(guide))}`, `Updated: ${guide.updated}`, '', guide.answer, ''];
  guide.steps?.forEach((step, i) => out.push(`${i + 1}. ${step.name}: ${step.text}`));
  if (guide.steps) out.push('');
  for (const section of guide.sections) {
    out.push(`### ${section.heading}`);
    section.paragraphs?.forEach((p) => out.push(p, ''));
    section.bullets?.forEach((b) => out.push(`- ${b}`));
    if (section.bullets) out.push('');
    if (section.table) {
      out.push(section.table.headers.join(' | '));
      section.table.rows.forEach((row) => out.push(row.join(' | ')));
      out.push('');
    }
  }
  out.push('### FAQ');
  guide.faqs.forEach((f) => out.push(`Q: ${f.q}`, `A: ${f.a}`, ''));
  return out;
}

export function GET(): Response {
  const lines = [`# ${SITE_NAME}`, '', `> ${SITE_TAGLINE}. ${SITE_DESCRIPTION}`, ''];
  for (const tool of Object.values(TOOLS)) {
    lines.push(`## ${tool.name}`, `URL: ${absoluteUrl(tool.path)}`, '', tool.answer, '');
    tool.faqs.forEach((f) => lines.push(`Q: ${f.q}`, `A: ${f.a}`, ''));
  }
  GUIDES.forEach((g) => lines.push(...renderGuide(g)));
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}

import type { MarketplacePlatform } from '../../../types/marketplace';
import Link from 'next/link';
import { TOOLS } from '../../content/tools';
import { JsonLd, breadcrumbSchema, faqSchema, organizationSchema } from './JsonLd';
import { DEFAULT_OG_IMAGE, SITE_NAME, absoluteUrl } from '../../lib/site';

export default function ToolSeoContent({ platform }: { platform: MarketplacePlatform }) {
  const tool = TOOLS[platform];
  return (
    <>
      <JsonLd
        data={[
          organizationSchema(),
          {
            '@type': 'WebApplication',
            name: tool.name,
            url: absoluteUrl(tool.path),
            applicationCategory: 'BusinessApplication',
            operatingSystem: 'Web',
            isAccessibleForFree: true,
            description: tool.answer,
            image: absoluteUrl(DEFAULT_OG_IMAGE),
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
          },
          {
            '@type': 'HowTo',
            name: `How to check a product image for ${tool.short}`,
            step: tool.steps.map((step, index) => ({
              '@type': 'HowToStep',
              position: index + 1,
              name: step.name,
              text: step.text,
            })),
          },
          faqSchema(tool.faqs),
          breadcrumbSchema([
            { name: SITE_NAME, path: '/' },
            { name: tool.name, path: tool.path },
          ]),
        ]}
      />
      <section className="mt-10 space-y-8 border-t border-zinc-200 pt-8">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-zinc-950">{tool.heading}</h2>
          <p className="mt-3 max-w-3xl text-base leading-relaxed text-zinc-700">{tool.answer}</p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-zinc-700">
              <tr>{tool.requirements.headers.map((h) => <th key={h} className="p-3 font-semibold">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {tool.requirements.rows.map((row) => (
                <tr key={row[0]}>
                  {row.map((cell, i) => (
                    <td key={`${row[0]}-${i}`} className={`p-3 ${i === 0 ? 'font-semibold text-zinc-950' : 'text-zinc-700'}`}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div>
          <h2 className="text-xl font-bold tracking-tight text-zinc-950">Frequently asked questions</h2>
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {tool.faqs.map((item) => (
              <div key={item.q} className="rounded-xl border border-zinc-200 bg-white p-5">
                <h3 className="text-base font-semibold text-zinc-950">{item.q}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-600">{item.a}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="text-sm text-zinc-600">
          Read the{' '}
          <Link href={`/guides/${tool.guide.slug}`} className="font-medium text-emerald-700 hover:underline">
            {tool.guide.label}
          </Link>
          , or{' '}
          <Link href={tool.generatorHref} className="font-medium text-emerald-700 hover:underline">
            generate a compliant image
          </Link>
          .
        </p>
      </section>
    </>
  );
}

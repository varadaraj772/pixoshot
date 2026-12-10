import Link from 'next/link';
import { ArrowRight, ExternalLink } from 'lucide-react';
import { MarketingFooter, MarketingHeader } from '../layout/MarketingChrome';
import { JsonLd, breadcrumbSchema, faqSchema, organizationSchema } from './JsonLd';
import { getGuide, guidePath, type Guide } from '../../content/guides';
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL, absoluteUrl } from '../../lib/site';

const slugify = (text: string): string =>
  text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

export default function GuideArticle({ guide }: { guide: Guide }) {
  const path = guidePath(guide);
  const related = guide.related.map(getGuide).filter((g): g is NonNullable<typeof g> => Boolean(g));

  return (
    <main className="theme-dark min-h-screen bg-zinc-50 text-zinc-900">
      <JsonLd
        data={[
          organizationSchema(),
          {
            '@type': 'Article',
            headline: guide.title,
            description: guide.description,
            dateModified: guide.updated,
            datePublished: guide.updated,
            mainEntityOfPage: absoluteUrl(path),
            image: absoluteUrl(DEFAULT_OG_IMAGE),
            ...(guide.sources ? { citation: guide.sources.map((source) => source.url) } : {}),
            author: { '@id': `${SITE_URL}/#organization` },
            speakable: { '@type': 'SpeakableSpecification', cssSelector: ['h1', '[data-speakable]'] },
            publisher: { '@id': `${SITE_URL}/#organization` },
          },
          ...(guide.steps
            ? [
                {
                  '@type': 'HowTo',
                  name: guide.heading,
                  description: guide.description,
                  step: guide.steps.map((step, index) => ({
                    '@type': 'HowToStep',
                    position: index + 1,
                    name: step.name,
                    text: step.text,
                  })),
                },
              ]
            : []),
          faqSchema(guide.faqs),
          breadcrumbSchema([
            { name: SITE_NAME, path: '/' },
            { name: 'Guides', path: '/guides' },
            { name: guide.heading, path },
          ]),
        ]}
      />
      <MarketingHeader />

      <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <nav aria-label="Breadcrumb" className="text-sm text-zinc-500">
          <Link href="/" className="hover:text-zinc-950">Home</Link>
          <span className="mx-2">/</span>
          <Link href="/guides" className="hover:text-zinc-950">Guides</Link>
        </nav>

        <h1 className="mt-4 text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">{guide.heading}</h1>
        <p className="mt-2 text-xs text-zinc-500">
          By the Pixoshot team · Updated <time dateTime={guide.updated}>{guide.updated}</time>
        </p>

        <p data-speakable className="mt-6 rounded-xl border border-zinc-200 bg-white p-5 text-base leading-relaxed text-zinc-800">
          {guide.answer}
        </p>

        {(() => {
          const entries = [
            ...(guide.steps ? [{ id: 'steps', label: 'Steps' }] : []),
            ...guide.sections.map((section) => ({ id: slugify(section.heading), label: section.heading })),
            { id: 'faq', label: 'Frequently asked questions' },
          ];
          return entries.length > 3 ? (
            <nav aria-label="On this page" className="mt-6">
              <p className="text-xs font-semibold uppercase tracking-widest text-zinc-500">On this page</p>
              <ul className="mt-2 space-y-1 text-sm">
                {entries.map((entry) => (
                  <li key={entry.id}>
                    <a href={`#${entry.id}`} className="text-zinc-600 hover:text-zinc-950">{entry.label}</a>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null;
        })()}

        {guide.steps && (
          <section id="steps" className="mt-10 scroll-mt-20">
            <h2 className="text-xl font-bold tracking-tight text-zinc-950 sm:text-2xl">Steps</h2>
            <ol className="mt-4 space-y-3">
              {guide.steps.map((step, index) => (
                <li key={step.name} className="rounded-xl border border-zinc-200 bg-white p-4">
                  <p className="text-base font-semibold text-zinc-950">{index + 1}. {step.name}</p>
                  <p className="mt-1 text-sm leading-relaxed text-zinc-600">{step.text}</p>
                </li>
              ))}
            </ol>
          </section>
        )}

        {guide.sections.map((section) => (
          <section key={section.heading} id={slugify(section.heading)} className="mt-10 scroll-mt-20">
            <h2 className="text-xl font-bold tracking-tight text-zinc-950 sm:text-2xl">{section.heading}</h2>
            {section.paragraphs?.map((text) => (
              <p key={text} className="mt-3 text-base leading-relaxed text-zinc-700">{text}</p>
            ))}
            {section.bullets && (
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-base leading-relaxed text-zinc-700">
                {section.bullets.map((item) => <li key={item}>{item}</li>)}
              </ul>
            )}
            {section.table && (
              <div className="mt-4 overflow-x-auto rounded-xl border border-zinc-200 bg-white">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="border-b border-zinc-200 bg-zinc-50 text-zinc-700">
                    <tr>
                      {section.table.headers.map((h) => <th key={h} className="p-3 font-semibold">{h}</th>)}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200">
                    {section.table.rows.map((row) => (
                      <tr key={row[0]}>
                        {row.map((cell, i) => (
                          <td key={`${row[0]}-${i}`} className={`p-3 ${i === 0 ? 'font-semibold text-zinc-950' : 'text-zinc-700'}`}>
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ))}

        <section id="faq" className="mt-12 scroll-mt-20">
          <h2 className="text-xl font-bold tracking-tight text-zinc-950 sm:text-2xl">Frequently asked questions</h2>
          <div className="mt-4 space-y-3">
            {guide.faqs.map((item) => (
              <div key={item.q} className="rounded-xl border border-zinc-200 bg-white p-5">
                <h3 className="text-base font-semibold text-zinc-950">{item.q}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-600">{item.a}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 rounded-xl border border-zinc-200 bg-white p-6 sm:flex-row sm:items-center">
          <p className="text-base font-semibold text-zinc-950">Ready to fix your product photos?</p>
          <Link
            href={guide.cta.href}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-400 px-4 text-sm font-semibold text-zinc-950 hover:bg-emerald-300"
          >
            {guide.cta.label}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        {guide.topic !== 'API keys' && (
          <p className="mt-3 text-sm text-zinc-600">
            New here? Pixoshot is free. You only need an API key,{' '}
            <Link href="/guides/ai-image-api-keys-explained" className="font-medium text-emerald-700 hover:underline">
              here is how to get one in 2 minutes
            </Link>
            .
          </p>
        )}

        {guide.sources && guide.sources.length > 0 && (
          <section className="mt-10">
            <h2 className="text-base font-semibold text-zinc-950">Sources and official docs</h2>
            <ul className="mt-2 space-y-1 text-sm">
              {guide.sources.map((source) => (
                <li key={source.url}>
                  <a href={source.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-emerald-700 hover:underline">
                    {source.label} <ExternalLink className="h-3 w-3" />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {related.length > 0 && (
          <section className="mt-10">
            <h2 className="text-base font-semibold text-zinc-950">Related guides</h2>
            <ul className="mt-2 space-y-1 text-sm">
              {related.map((g) => (
                <li key={g.slug}>
                  <Link href={guidePath(g)} className="text-emerald-700 hover:underline">{g.title}</Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>

      <MarketingFooter />
    </main>
  );
}

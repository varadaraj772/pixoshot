import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { MarketingFooter, MarketingHeader } from '../../components/layout/MarketingChrome';
import { JsonLd, breadcrumbSchema, faqSchema, organizationSchema } from '../../components/seo/JsonLd';
import { GUIDES, getGuide } from '../../content/guides';
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL, absoluteUrl } from '../../lib/site';

type Params = { slug: string };

export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  return GUIDES.map((guide) => ({ slug: guide.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide) return {};
  const path = `/guides/${guide.slug}`;
  return {
    title: guide.title,
    description: guide.description,
    alternates: { canonical: path },
    openGraph: {
      type: 'article',
      url: absoluteUrl(path),
      title: guide.title,
      description: guide.description,
      images: [DEFAULT_OG_IMAGE],
      modifiedTime: guide.updated,
    },
  };
}

export default async function GuidePage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide) notFound();

  const path = `/guides/${guide.slug}`;
  const related = guide.related.map(getGuide).filter((g): g is NonNullable<typeof g> => Boolean(g));

  return (
    <main className="min-h-screen bg-zinc-50 text-zinc-900">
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
          Updated <time dateTime={guide.updated}>{guide.updated}</time>
        </p>

        <p data-speakable className="mt-6 rounded-xl border border-zinc-200 bg-white p-5 text-base leading-relaxed text-zinc-800">
          {guide.answer}
        </p>

        {guide.steps && (
          <section className="mt-10">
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
          <section key={section.heading} className="mt-10">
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

        <section className="mt-12">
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
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            {guide.cta.label}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {related.length > 0 && (
          <section className="mt-10">
            <h2 className="text-base font-semibold text-zinc-950">Related guides</h2>
            <ul className="mt-2 space-y-1 text-sm">
              {related.map((g) => (
                <li key={g.slug}>
                  <Link href={`/guides/${g.slug}`} className="text-emerald-700 hover:underline">{g.title}</Link>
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

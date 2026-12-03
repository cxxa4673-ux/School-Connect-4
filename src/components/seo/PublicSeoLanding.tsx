import React, { useMemo } from 'react';
import { landingForView, type PublicLandingContent } from '../../data/seoLandingContent';
import {
  DEFAULT_OG_IMAGE,
  SITE_NAME,
  SITE_URL,
  organizationNode,
  softwareApplicationNode,
  useJsonLd,
  useSEOMeta,
  useSuppressSiteSchema,
  webPageNode,
  websiteNode,
} from '../../lib/seo';

/**
 * The public page that renders around the sign-in card for a logged-out
 * visitor on a `?view=` deep link.
 *
 * Before this existed, `https://…/?view=revise` served a crawler nothing but
 * the auth card: one H1, no H2s, no links, no structured data and no
 * answer-shaped text — which is why the page scored 15/100 on answer-engine
 * checks. The copy (see `data/seoLandingContent.ts`) is genuine product
 * description and it is the same DOM a signed-out human gets; nothing here is
 * hidden from users and shown only to bots.
 *
 * Document outline: exactly one H1 (the brand lockup in `LoginPage` drops to an
 * H2 for this page), H2 per section, H3 for sub-blocks and FAQ questions — so
 * no heading level is ever skipped.
 */

const LAST_UPDATED_LABEL = new Date('2026-09-29T00:00:00Z').toLocaleDateString('en-IN', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

/** BreadcrumbList + WebPage + FAQPage (+ HowTo) for one landing page. */
function buildGraph(content: PublicLandingContent) {
  const breadcrumbId = `${content.url}#breadcrumb`;
  const breadcrumb = {
    '@type': 'BreadcrumbList',
    '@id': breadcrumbId,
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
      {
        '@type': 'ListItem',
        position: 2,
        name: content.eyebrow === SITE_NAME ? 'Overview' : content.eyebrow,
        item: content.url,
      },
    ],
  };

  const webPage = {
    ...webPageNode({
      url: content.url,
      name: content.h1,
      description: content.description,
      about: content.definition.split('.')[0],
      audience: content.audience.replace(/^Who it is for:\s*/i, ''),
      keywords: content.keywords,
      dateModified: content.dateModified,
      breadcrumbId,
    }),
    ...(content.ogImage
      ? { primaryImageOfPage: { '@type': 'ImageObject', url: content.ogImage } }
      : { primaryImageOfPage: { '@type': 'ImageObject', url: DEFAULT_OG_IMAGE } }),
  };

  const faq = {
    '@type': 'FAQPage',
    '@id': `${content.url}#faq`,
    isPartOf: { '@id': `${content.url}#webpage` },
    mainEntity: content.faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };

  const howTo = content.steps?.length
    ? {
        '@type': 'HowTo',
        '@id': `${content.url}#howto`,
        name: content.stepsHeading || `How to use ${content.eyebrow}`,
        description: content.summary,
        step: content.steps.map((s, i) => ({
          '@type': 'HowToStep',
          position: i + 1,
          name: s.name,
          text: s.text,
        })),
      }
    : null;

  const relatedLinks = {
    '@type': 'ItemList',
    '@id': `${content.url}#related`,
    name: `Related ${SITE_NAME} pages`,
    itemListElement: content.internalLinks.map((l, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: `${SITE_URL}${l.href}`,
      name: l.label,
    })),
  };

  return {
    '@context': 'https://schema.org',
    '@graph': [
      organizationNode(),
      websiteNode(),
      softwareApplicationNode(),
      webPage,
      breadcrumb,
      faq,
      ...(howTo ? [howTo] : []),
      relatedLinks,
    ],
  };
}

export const PublicSeoLanding: React.FC<{
  content?: PublicLandingContent;
  /**
   * Shorthand for `content`: resolve the landing copy for a `?view=` id.
   * The shell lazy-loads this component precisely so the ~44 KB landing
   * corpus stays OUT of the entry bundle — passing `viewId` keeps that true
   * (the content is then imported by THIS chunk, not by App.tsx).
   */
  viewId?: string;
  children?: React.ReactNode;
}> = ({ content: contentProp, viewId, children }) => {
  const content = useMemo(
    () => contentProp ?? landingForView(viewId ?? 'dashboard'),
    [contentProp, viewId]
  );
  const graph = useMemo(() => buildGraph(content), [content]);

  useSEOMeta({
    title: content.title,
    description: content.description,
    keywords: content.keywords.join(', '),
    canonicalUrl: content.url,
    ogTitle: content.h1,
    ogDescription: content.summary.slice(0, 200),
    ogType: 'website',
    ogUrl: content.url,
    ogImage: content.ogImage,
    ogImageAlt: content.ogImageAlt,
    twitterCard: 'summary_large_image',
    twitterTitle: content.h1,
    twitterDescription: content.description,
    twitterImage: content.ogImage,
    twitterImageAlt: content.ogImageAlt,
  });
  // The static head ships the site-wide graph; this page owns the page-shaped
  // nodes, so take the static one out while we are mounted.
  useSuppressSiteSchema(true);
  useJsonLd('ld-view', graph);

  return (
    <div className="min-h-dvh bg-slate-950 text-slate-100 font-sans">
      <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 py-8 sm:py-10">
        {/* ---------- Above the sign-in card: the answer block ---------- */}
        <header className="text-center">
          <nav aria-label="Breadcrumb" className="mb-3">
            <ol className="flex items-center justify-center gap-1.5 text-xs text-slate-500">
              <li>
                <a href="/" className="hover:text-slate-300 underline">
                  Home
                </a>
              </li>
              <li aria-hidden="true">/</li>
              <li aria-current="page" className="text-slate-400">
                {content.eyebrow}
              </li>
            </ol>
          </nav>

          <p className="text-xs font-extrabold uppercase tracking-widest text-cyan-400">{content.eyebrow}</p>
          <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-50 text-balance">
            {content.h1}
          </h1>
          <p className="mt-2 text-xs text-slate-500">
            Last updated{' '}
            <time dateTime={content.dateModified}>{LAST_UPDATED_LABEL}</time> · by {SITE_NAME}
          </p>
        </header>

        {/* Key takeaway + definition: the two blocks an answer engine lifts. */}
        <div className="mt-5 rounded-2xl border border-cyan-500/25 bg-cyan-500/5 p-4 sm:p-5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-cyan-300">Key takeaway</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-200">{content.summary}</p>
        </div>
        <p className="mt-4 text-sm leading-relaxed text-slate-300">{content.definition}</p>

        {/* ---------- The sign-in card (passed in by App) ---------- */}
        {children ? <div className="mt-7">{children}</div> : null}

        {/* ---------- Below the sign-in card: the full page ---------- */}
        <div className="mt-10 space-y-10">
          <section aria-labelledby="seo-audience">
            <h2 id="seo-audience" className="text-lg font-bold text-slate-50">
              Who is this for, and when should you use it?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">{content.audience}</p>
            <ul className="mt-3 space-y-1.5 text-sm leading-relaxed text-slate-300 list-disc list-outside pl-5">
              {content.useCases.map((u) => (
                <li key={u}>{u}</li>
              ))}
            </ul>
          </section>

          {content.sections.map((section) => (
            <section key={section.heading} aria-labelledby={`seo-${slug(section.heading)}`}>
              <h2 id={`seo-${slug(section.heading)}`} className="text-lg font-bold text-slate-50">
                {section.heading}
              </h2>
              {section.paragraphs.map((p) => (
                <p key={p.slice(0, 40)} className="mt-2 text-sm leading-relaxed text-slate-300">
                  {p}
                </p>
              ))}
              {section.bullets?.length ? (
                <ul className="mt-3 space-y-1.5 text-sm leading-relaxed text-slate-300 list-disc list-outside pl-5">
                  {section.bullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              ) : null}
              {section.subsections?.map((sub) => (
                <div key={sub.heading} className="mt-4">
                  <h3 className="text-sm font-bold text-slate-100">{sub.heading}</h3>
                  {sub.paragraphs.map((p) => (
                    <p key={p.slice(0, 40)} className="mt-1.5 text-sm leading-relaxed text-slate-300">
                      {p}
                    </p>
                  ))}
                  {sub.bullets?.length ? (
                    <ul className="mt-2 space-y-1 text-sm leading-relaxed text-slate-300 list-disc list-outside pl-5">
                      {sub.bullets.map((b) => (
                        <li key={b}>{b}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ))}
            </section>
          ))}

          {content.comparison ? (
            <section aria-labelledby="seo-comparison">
              <h2 id="seo-comparison" className="text-lg font-bold text-slate-50">
                {content.comparison.heading}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">{content.comparison.intro}</p>
              <div className="mt-3 overflow-x-auto rounded-xl border border-slate-800">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="bg-slate-900">
                      {content.comparison.columns.map((c, i) => (
                        <th
                          key={c || `col-${i}`}
                          scope="col"
                          className="px-3 py-2 font-bold text-slate-200 border-b border-slate-800 align-bottom"
                        >
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {content.comparison.rows.map((row) => (
                      <tr key={row.label} className="align-top">
                        <th
                          scope="row"
                          className="px-3 py-2 font-semibold text-slate-200 bg-slate-900/60 border-b border-slate-800 whitespace-nowrap"
                        >
                          {row.label}
                        </th>
                        {row.cells.map((cell, i) => (
                          <td key={`${row.label}-${i}`} className="px-3 py-2 text-slate-300 border-b border-slate-800">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">{content.comparison.note}</p>
            </section>
          ) : null}

          {content.steps?.length ? (
            <section aria-labelledby="seo-steps">
              <h2 id="seo-steps" className="text-lg font-bold text-slate-50">
                {content.stepsHeading}
              </h2>
              {/* `list-none`: the numbered badge below already shows the step
                  number, so the <ol> marker would print it twice ("1. 1"). */}
              <ol className="mt-3 space-y-3 list-none">
                {content.steps.map((s, i) => (
                  <li key={s.name} className="flex gap-3">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-500/15 text-xs font-bold text-cyan-300">
                      {i + 1}
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-slate-100">{s.name}</h3>
                      <p className="mt-0.5 text-sm leading-relaxed text-slate-300">{s.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          <section aria-labelledby="seo-faq">
            <h2 id="seo-faq" className="text-lg font-bold text-slate-50">
              Frequently asked questions
            </h2>
            <div className="mt-3 space-y-4">
              {content.faqs.map((f) => (
                <div key={f.q}>
                  <h3 className="text-sm font-bold text-slate-100">{f.q}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-300">{f.a}</p>
                </div>
              ))}
            </div>
          </section>

          <section aria-labelledby="seo-related">
            <h2 id="seo-related" className="text-lg font-bold text-slate-50">
              Related {SITE_NAME} pages
            </h2>
            <ul className="mt-3 space-y-2">
              {content.internalLinks.map((l) => (
                <li key={l.href} className="text-sm">
                  <a href={l.href} className="font-semibold text-cyan-300 hover:text-cyan-200 underline">
                    {l.label}
                  </a>
                  <span className="text-slate-400"> — {l.note}</span>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="seo-sources">
            <h2 id="seo-sources" className="text-lg font-bold text-slate-50">
              Sources and official references
            </h2>
            <ul className="mt-3 space-y-2">
              {content.externalLinks.map((l) => (
                <li key={l.href} className="text-sm">
                  <a
                    href={l.href}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="font-semibold text-cyan-300 hover:text-cyan-200 underline"
                  >
                    {l.label}
                  </a>
                  <span className="text-slate-400"> — {l.note}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
};

function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
}

export default PublicSeoLanding;

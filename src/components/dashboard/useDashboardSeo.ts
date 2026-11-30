import { useMemo } from 'react';
import {
  SITE_URL,
  organizationNode,
  softwareApplicationNode,
  useJsonLd,
  useSEOMeta,
  useSuppressSiteSchema,
  webPageNode,
  websiteNode,
} from '../../lib/seo';
import { CONTENT_REVIEWED_ON } from '../../data/seoLandingContent';

/** Keep signed-in dashboard metadata consistent across both layouts. */
export function useDashboardSeo(currentExam: string | undefined) {
  /**
   * Metadata for the dashboard.
   *
   * This is a SIGNED-IN screen, so a crawler normally lands on the public
   * landing for `?view=dashboard` instead (see `components/seo/
   * PublicSeoLanding.tsx`). If this screen is ever rendered to one anyway, it
   * must still carry honest tags: the old title ran to ~72 characters, carried
   * no `og:image`, and its schema said nothing about who publishes the page.
   *
   * Deliberately absent: FAQPage / HowTo. An answer schema has to describe
   * content that is actually on the page, and a private app screen has no FAQ
   * to point at — the public landing supplies those.
   */
  const dashboardUrl = `${SITE_URL}/?view=dashboard`;
  const dashboardTitle = `Prep Dashboard · ${currentExam || 'JEE / NEET'} Coverage & Accuracy`;
  const dashboardDescription = `Track ${currentExam || 'JEE / NEET'} syllabus coverage, mock accuracy, pace and weak chapters in one view, with one clear next action. Measured from your own attempts.`;

  useSEOMeta({
    title: dashboardTitle,
    description: dashboardDescription,
    keywords: `student dashboard, ${currentExam || 'JEE NEET'} preparation tracker, syllabus coverage, mock test accuracy, weak chapter analysis, School-Connect`,
    canonicalUrl: dashboardUrl,
    ogTitle: dashboardTitle,
    ogDescription: dashboardDescription,
    ogType: 'website',
    ogUrl: dashboardUrl,
    ogImage: `${SITE_URL}/og/og-dashboard.png`,
    ogImageAlt:
      'School-Connect student dashboard — syllabus coverage, mock accuracy, pace and weak chapters.',
    twitterCard: 'summary_large_image',
    twitterTitle: dashboardTitle,
    twitterDescription: dashboardDescription,
    twitterImage: `${SITE_URL}/og/og-dashboard.png`,
    twitterImageAlt:
      'School-Connect student dashboard — syllabus coverage, mock accuracy, pace and weak chapters.',
  });

  // Same rule as the public landing: this page owns the page-shaped nodes, so
  // the static site-wide graph stands down and the entity nodes come with it.
  useSuppressSiteSchema(true);
  useJsonLd(
    'ld-view',
    useMemo(
      () => ({
        '@context': 'https://schema.org',
        '@graph': [
          organizationNode(),
          websiteNode(),
          softwareApplicationNode(),
          webPageNode({
            url: dashboardUrl,
            name: 'Student Dashboard: Syllabus Coverage, Mock Accuracy and Weak Chapters in One View',
            description: dashboardDescription,
            about: `Preparation tracking for ${currentExam || 'JEE / NEET'}`,
            audience: 'Class 10-12 students and dropper-batch aspirants',
            keywords: ['syllabus coverage', 'mock test accuracy', 'weak chapter analysis', 'exam readiness'],
            dateModified: CONTENT_REVIEWED_ON,
            breadcrumbId: `${dashboardUrl}#breadcrumb`,
          }),
          {
            '@type': 'BreadcrumbList',
            '@id': `${dashboardUrl}#breadcrumb`,
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
              { '@type': 'ListItem', position: 2, name: 'Dashboard', item: dashboardUrl },
            ],
          },
        ],
      }),
      [dashboardUrl, dashboardDescription, currentExam]
    )
  );

}

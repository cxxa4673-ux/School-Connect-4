import { useEffect } from 'react';

/**
 * Shared SEO / AEO / GEO metadata helpers.
 *
 * `?view=` deep links are real pages to a crawler (each one renders its own
 * public landing — see `components/seo/PublicSeoLanding.tsx`), so the tags and
 * the JSON-LD below are per-view rather than global. Everything that is true
 * for the whole site lives once here so the static `index.html` head and the
 * client-injected blocks cannot drift apart.
 */

/** Canonical production origin. Every absolute URL in metadata is built from it. */
export const SITE_URL = 'https://school-connect-4-bvtv.vercel.app';
export const SITE_NAME = 'School-Connect';
export const SITE_TAGLINE = 'CBT & AI Academic Ecosystem';
export const SITE_LOCALE = 'en_IN';
export const ORGANIZATION_ID = `${SITE_URL}/#organization`;
export const WEBSITE_ID = `${SITE_URL}/#website`;

/** 1200×630 social card. Kept in `public/og/` so it ships with the static build. */
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og/og-default.png`;
export const DEFAULT_OG_IMAGE_ALT =
  'School-Connect — CBT mock tests, PYQ bank and AI revision workspace on a dark blue background.';

export interface SEOProps {
  title: string;
  description: string;
  keywords?: string;
  canonicalUrl?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogType?: string;
  ogUrl?: string;
  ogImage?: string;
  ogImageAlt?: string;
  ogImageWidth?: number;
  ogImageHeight?: number;
  twitterCard?: string;
  twitterTitle?: string;
  twitterDescription?: string;
  twitterImage?: string;
  twitterImageAlt?: string;
  structuredData?: Record<string, unknown> | Record<string, unknown>[];
}

function setMetaTag(attrName: 'name' | 'property', attrValue: string, content: string) {
  let element = document.querySelector(`meta[${attrName}="${attrValue}"]`) as HTMLMetaElement | null;
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attrName, attrValue);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

/**
 * Custom React hook to inject and update standard SEO meta tags,
 * Open Graph tags, Twitter card tags, and JSON-LD structured data.
 */
export function useSEOMeta(props: SEOProps) {
  useEffect(() => {
    // 1. Update Document Title
    const originalTitle = document.title;
    document.title = props.title;

    // 2. Standard Primary Meta Tags
    setMetaTag('name', 'description', props.description);
    if (props.keywords) {
      setMetaTag('name', 'keywords', props.keywords);
    }
    setMetaTag('name', 'robots', 'index, follow');
    setMetaTag('name', 'author', SITE_NAME);

    // 3. Open Graph Meta Tags
    const image = props.ogImage || DEFAULT_OG_IMAGE;
    setMetaTag('property', 'og:title', props.ogTitle || props.title);
    setMetaTag('property', 'og:description', props.ogDescription || props.description);
    setMetaTag('property', 'og:type', props.ogType || 'website');
    setMetaTag('property', 'og:site_name', SITE_NAME);
    setMetaTag('property', 'og:locale', SITE_LOCALE);
    setMetaTag('property', 'og:url', props.ogUrl || props.canonicalUrl || window.location.href);
    // `og:image` must be an absolute URL: Facebook/Twitter fetch it themselves
    // and silently drop a relative path.
    setMetaTag('property', 'og:image', image);
    setMetaTag('property', 'og:image:secure_url', image);
    setMetaTag('property', 'og:image:type', 'image/png');
    setMetaTag('property', 'og:image:width', String(props.ogImageWidth || 1200));
    setMetaTag('property', 'og:image:height', String(props.ogImageHeight || 630));
    setMetaTag('property', 'og:image:alt', props.ogImageAlt || DEFAULT_OG_IMAGE_ALT);

    // 4. Twitter Card Meta Tags
    setMetaTag('name', 'twitter:card', props.twitterCard || 'summary_large_image');
    setMetaTag('name', 'twitter:title', props.twitterTitle || props.ogTitle || props.title);
    setMetaTag(
      'name',
      'twitter:description',
      props.twitterDescription || props.ogDescription || props.description
    );
    setMetaTag('name', 'twitter:image', props.twitterImage || image);
    setMetaTag('name', 'twitter:image:alt', props.twitterImageAlt || props.ogImageAlt || DEFAULT_OG_IMAGE_ALT);

    // 5. Canonical Link Tag
    if (props.canonicalUrl) {
      let canonicalLink = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
      if (!canonicalLink) {
        canonicalLink = document.createElement('link');
        canonicalLink.setAttribute('rel', 'canonical');
        document.head.appendChild(canonicalLink);
      }
      canonicalLink.setAttribute('href', props.canonicalUrl);
    }

    // 6. JSON-LD Structured Data
    let scriptTag: HTMLScriptElement | null = null;
    if (props.structuredData) {
      scriptTag = document.createElement('script');
      scriptTag.type = 'application/ld+json';
      scriptTag.id = 'seo-structured-data';
      scriptTag.textContent = JSON.stringify(props.structuredData);
      document.head.appendChild(scriptTag);
    }

    // Cleanup when component unmounts
    return () => {
      document.title = originalTitle;
      if (scriptTag && scriptTag.parentNode) {
        scriptTag.parentNode.removeChild(scriptTag);
      }
    };
  }, [
    props.title,
    props.description,
    props.keywords,
    props.canonicalUrl,
    props.ogTitle,
    props.ogDescription,
    props.ogType,
    props.ogUrl,
    props.ogImage,
    props.ogImageAlt,
    props.ogImageWidth,
    props.ogImageHeight,
    props.twitterCard,
    props.twitterTitle,
    props.twitterDescription,
    props.twitterImage,
    props.twitterImageAlt,
    props.structuredData,
  ]);
}

/**
 * Mount one JSON-LD block for exactly as long as the calling view is mounted.
 *
 * Views render their own `WebPage` / `BreadcrumbList` / `FAQPage` graph, so the
 * block has to be torn down on unmount — otherwise navigating between `?view=`
 * pages would leave several contradictory `WebPage` nodes in the head.
 */
export function useJsonLd(
  id: string,
  data: Record<string, unknown> | Record<string, unknown>[] | null | undefined
) {
  useEffect(() => {
    if (!data) return;
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = id;
    script.textContent = JSON.stringify(data);
    document.head.appendChild(script);
    return () => {
      if (script.parentNode) script.parentNode.removeChild(script);
    };
    // Re-created only when the payload identity changes — callers pass a
    // `useMemo`'d graph, so this is once per view.
  }, [id, data]);
}

/**
 * Remove the static site-wide JSON-LD while a view renders its own graph.
 *
 * `index.html` ships Organization + WebSite + SoftwareApplication + the home
 * BreadcrumbList so a crawler that never runs JavaScript still gets entity
 * data. A live view then owns the page-shaped nodes (`WebPage`,
 * `BreadcrumbList`, `FAQPage`), so the two graphs never disagree about which
 * page the URL is.
 */
export function useSuppressSiteSchema(suppress: boolean, scriptId = 'ld-site') {
  useEffect(() => {
    if (!suppress) return;
    const existing = document.getElementById(scriptId);
    if (!existing || !existing.parentNode) return;
    const parent = existing.parentNode;
    parent.removeChild(existing);
    return () => {
      // Put it back on unmount (before the first child, i.e. where it was).
      if (!document.getElementById(scriptId)) parent.appendChild(existing);
    };
  }, [suppress, scriptId]);
}

/**
 * The publisher entity, spelled out in full.
 *
 * Every page graph carries the complete node rather than a bare
 * `{"@id": … }` reference: a view suppresses the static site-wide block while
 * it is mounted, so a reference alone would leave the page with a dangling id
 * and no Organization for an answer engine to attribute the content to.
 */
export function organizationNode(): Record<string, unknown> {
  return {
    '@type': ['Organization', 'EducationalOrganization'],
    '@id': ORGANIZATION_ID,
    name: SITE_NAME,
    alternateName: 'School Connect',
    url: `${SITE_URL}/`,
    logo: {
      '@type': 'ImageObject',
      url: `${SITE_URL}/icons/icon-512.png`,
      width: 512,
      height: 512,
    },
    image: DEFAULT_OG_IMAGE,
    description:
      'School + exam prep: CBT mocks, PYQ banks, AI revision, book store and four portals — student, parent, teacher, institute — for Classes 1–12, JEE, NEET, CUET, WBJEE.',
    areaServed: { '@type': 'Country', name: 'India' },
    // Only URLs that verifiably exist — an invented social profile would
    // disambiguate the entity in exactly the wrong direction.
    sameAs: ['https://github.com/cxxa4673-ux/School-Connect-4'],
    knowsAbout: [
      'JEE Main preparation',
      'JEE Advanced preparation',
      'NEET UG preparation',
      'CUET UG preparation',
      'WBJEE preparation',
      'CBSE board preparation',
      'Computer-based testing',
      'Previous-year exam questions',
      'Spaced repetition',
    ],
  };
}

/** The site node — the parent every `?view=` page hangs off. */
export function websiteNode(): Record<string, unknown> {
  return {
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    url: `${SITE_URL}/`,
    name: SITE_NAME,
    description: 'CBT mock tests, PYQ bank, AI revision and book store for Classes 1–12, Boards, JEE Main, JEE Advanced, NEET UG, CUET UG and WBJEE.',
    publisher: { '@id': ORGANIZATION_ID },
    inLanguage: 'en-IN',
  };
}

/**
 * The product node.
 *
 * `SoftwareApplication` (rather than a bare `Product`) is what tells a search
 * or answer engine that "School-Connect" in this context is software and not
 * one of the many schools and services with the same name — the entity-
 * disambiguation half of the GEO checklist.
 */
export function softwareApplicationNode(): Record<string, unknown> {
  return {
    '@type': 'SoftwareApplication',
    '@id': `${SITE_URL}/#app`,
    name: SITE_NAME,
    applicationCategory: 'EducationalApplication',
    applicationSubCategory: 'Exam preparation',
    operatingSystem: 'Any (modern web browser)',
    url: `${SITE_URL}/`,
    image: DEFAULT_OG_IMAGE,
    description:
      'NTA-style CBT mock papers, a chapter-wise previous-year question bank, a mistake-driven revision engine, spaced-repetition flashcards, syllabus tracking, a book store and a server-side AI tutor for Classes 1–12, Boards, JEE Main, JEE Advanced, NEET UG, CUET UG, WBJEE and NDA/CDS.',
    provider: { '@id': ORGANIZATION_ID },
    publisher: { '@id': ORGANIZATION_ID },
    audience: {
      '@type': 'EducationalAudience',
      educationalRole: 'student',
      audienceType: 'Class 1-12 students, dropper-batch aspirants, parents, teachers and coaching institutes',
    },
    featureList: [
      'NTA-standard CBT mock tests',
      'Chapter-wise previous-year question bank',
      'Spaced-repetition flashcards and mind maps',
      'Mistake notebook and rapid revision drills',
      'Chapter formula sheets and short notes',
      'Syllabus and readiness tracking',
      'Separate student, parent, teacher and institute portals',
      'Book store with free NCERT books and paid teacher-published books',
      'Classroom tools: attendance, timetable, assignments, gradebook, CBT studio',
      'Server-side AI tutor (Connect AI)',
    ],
  };
}

/** `WebPage` node for one `?view=` landing page. */
export function webPageNode(input: {
  url: string;
  name: string;
  description: string;
  about?: string;
  audience?: string;
  keywords?: string[];
  dateModified: string;
  breadcrumbId?: string;
}): Record<string, unknown> {
  return {
    '@type': 'WebPage',
    '@id': `${input.url}#webpage`,
    url: input.url,
    name: input.name,
    description: input.description,
    inLanguage: 'en-IN',
    isPartOf: { '@id': WEBSITE_ID },
    about: { '@id': ORGANIZATION_ID },
    publisher: { '@id': ORGANIZATION_ID },
    author: { '@id': ORGANIZATION_ID },
    ...(input.about ? { about: [{ '@id': ORGANIZATION_ID }, { '@type': 'Thing', name: input.about }] } : {}),
    ...(input.audience
      ? { audience: { '@type': 'Audience', audienceType: input.audience, name: input.audience } }
      : {}),
    ...(input.keywords?.length ? { keywords: input.keywords.join(', ') } : {}),
    dateModified: input.dateModified,
    ...(input.breadcrumbId ? { breadcrumb: { '@id': input.breadcrumbId } } : {}),
  };
}

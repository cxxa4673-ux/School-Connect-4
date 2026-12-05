/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { ThemeProvider } from '../../context/ThemeContext';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, cleanup, waitFor, act } from '@testing-library/react';

/**
 * SEO / AEO / GEO contract for the public `?view=` landing pages.
 *
 * A crawler that opens `/?view=revise` has no session, so what it can index is
 * whatever the signed-out render produces. Before this existed that was the
 * auth card alone: one H1, zero H2s, no links, no schema and no answer-shaped
 * text. These assertions are the checklist that an audit tool scores the page
 * against, expressed as a test so a refactor cannot quietly regress it.
 */

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));

// Force local mode: with Supabase configured the app waits on network calls
// that cannot succeed in a sandbox and the assertions never resolve.
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

const go = (view: string) => {
  // Long-form public copy is an explicit guide route. The normal signed-out
  // product URL remains a focused login screen.
  window.history.replaceState({}, '', `/?view=${view}&guide=1`);
};

const boot = async () => {
  const App = (await import('../../App')).default;
  return render(
    <ThemeProvider>
      <App />
    </ThemeProvider>
  );
};

/** The static block `index.html` ships; the landing must take it over. */
const mountSiteSchema = () => {
  const script = document.createElement('script');
  script.type = 'application/ld+json';
  script.id = 'ld-site';
  script.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': [{ '@type': 'Organization' }] });
  document.head.appendChild(script);
  return script;
};

const meta = (attr: 'name' | 'property', key: string) =>
  document.head.querySelector(`meta[${attr}="${key}"]`)?.getAttribute('content') || '';

const ldGraph = (id: string): Record<string, unknown>[] => {
  const raw = document.getElementById(id)?.textContent;
  if (!raw) return [];
  const parsed = JSON.parse(raw) as { '@graph'?: Record<string, unknown>[] };
  return parsed['@graph'] || [];
};

/** `@type` may be a single string or an array — flatten so assertions survive both. */
const typesIn = (id: string) =>
  ldGraph(id).flatMap((n) => {
    const t = n['@type'];
    return Array.isArray(t) ? t.map(String) : [String(t)];
  });

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  document.head.querySelectorAll('script[type="application/ld+json"]').forEach((n) => n.remove());
});

afterEach(() => {
  cleanup();
});

describe('signed-out routing', () => {
  it('keeps the normal product URL focused on login', async () => {
    window.history.replaceState({}, '', '/?view=dashboard');
    await boot();

    await waitFor(() => expect(document.body.textContent).toMatch(/Continue with Google/i));
    expect(document.body.textContent).not.toMatch(/Student Dashboard: Syllabus Coverage/i);
    expect(document.body.textContent).not.toMatch(/Sources and official references/i);
    expect(document.querySelectorAll('h1')).toHaveLength(1);
    expect(document.querySelector('h1')?.textContent).toMatch(/School-Connect/i);
  });
});

describe('public SEO guide (?view=revise&guide=1, signed out)', () => {
  it('renders one H1 and a real H2 outline over the sign-in card', async () => {
    go('revise');
    await boot();
    // The auth card is still there — the landing is additive, not a replacement.
    await waitFor(() => expect(document.body.textContent).toMatch(/Continue with Google/i));

    const h1s = Array.from(document.querySelectorAll('h1'));
    expect(h1s).toHaveLength(1);
    expect(h1s[0].textContent).toMatch(/Revision Hub/i);

    // Question-style headings, and no skipped levels.
    const h2s = Array.from(document.querySelectorAll('h2')).map((h) => h.textContent || '');
    expect(h2s.length).toBeGreaterThanOrEqual(6);
    expect(h2s.some((h) => /^What is/i.test(h))).toBe(true);
    expect(h2s.some((h) => /^How do I/i.test(h))).toBe(true);
    expect(h2s.some((h) => /^Should I/i.test(h))).toBe(true);
    expect(h2s.some((h) => /Frequently asked questions/i.test(h))).toBe(true);
    expect(document.querySelectorAll('h3').length).toBeGreaterThan(0);
    expect(document.querySelectorAll('h4').length).toBe(0);
  });

  it('puts a takeaway, a definition and the audience above the sign-in card', async () => {
    go('revise');
    await boot();
    await waitFor(() => expect(document.body.textContent).toMatch(/Key takeaway/i));

    const h1 = document.querySelector('h1')!;
    const takeaway = document.body.textContent!.indexOf('Key takeaway');
    const definition = document.body.textContent!.indexOf('Revision on School-Connect is a closed loop');
    expect(takeaway).toBeGreaterThan(0);
    expect(definition).toBeGreaterThan(takeaway);
    expect(document.body.textContent).toMatch(/Who this is for|Who it is for/i);
    expect(h1.compareDocumentPosition(document.querySelector('h2')!)).toBeGreaterThan(0);
  });

  it('shows a last-updated date', async () => {
    go('revise');
    await boot();
    await waitFor(() => expect(document.body.textContent).toMatch(/Last updated/i));
    const time = document.querySelector('time');
    expect(time?.getAttribute('datetime')).toBe('2026-09-29');
  });

  it('carries internal and external links with descriptive anchors', async () => {
    go('revise');
    await boot();
    await waitFor(() => expect(document.body.textContent).toMatch(/Sources and official references/i));

    const internal = Array.from(document.querySelectorAll('a[href^="/?view="]'));
    expect(internal.length).toBeGreaterThanOrEqual(3);
    internal.forEach((a) => expect((a.textContent || '').trim().length).toBeGreaterThan(2));

    const external = Array.from(document.querySelectorAll('a[href^="http"]')) as HTMLAnchorElement[];
    expect(external.length).toBeGreaterThanOrEqual(3);
    expect(external.some((a) => a.href.includes('nta.ac.in'))).toBe(true);
    expect(external.some((a) => a.href.includes('ncert.nic.in'))).toBe(true);
    expect(external.some((a) => a.href.includes('doi.org'))).toBe(true);
    external.forEach((a) => expect(a.rel).toContain('noopener'));
  });

  it('writes a title, description and social tags that match the view', async () => {
    go('revise');
    await boot();
    await waitFor(() => expect(document.title).toMatch(/Revise/i));

    expect(document.title.length).toBeLessThanOrEqual(60);
    const description = meta('name', 'description');
    expect(description.length).toBeGreaterThanOrEqual(110);
    expect(description.length).toBeLessThanOrEqual(165);

    expect(meta('property', 'og:title')).toBeTruthy();
    expect(meta('property', 'og:description')).toBeTruthy();
    expect(meta('property', 'og:image')).toMatch(/^https:\/\/.*\/og\/og-revise\.png$/);
    expect(meta('property', 'og:image:width')).toBe('1200');
    expect(meta('property', 'og:image:alt')).toBeTruthy();
    expect(meta('name', 'twitter:card')).toBe('summary_large_image');
    expect(meta('name', 'twitter:image')).toMatch(/og-revise\.png$/);
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toContain('view=revise');
  });

  it('replaces the static site schema with the page graph', async () => {
    mountSiteSchema();
    go('revise');
    await boot();
    await waitFor(() => expect(document.getElementById('ld-view')).toBeTruthy());

    // The static graph is out while a view owns the page-shaped nodes, so two
    // WebPage/BreadcrumbList nodes can never disagree about this URL.
    expect(document.getElementById('ld-site')).toBeNull();

    const types = typesIn('ld-view');
    expect(types).toContain('WebPage');
    expect(types).toContain('BreadcrumbList');
    expect(types).toContain('FAQPage');
    expect(types).toContain('HowTo');
    // Entity nodes travel WITH the page, not as bare {"@id"} references —
    // otherwise suppressing the static block leaves the graph dangling.
    expect(types).toContain('Organization');
    expect(types).toContain('SoftwareApplication');
    const org = ldGraph('ld-view').find((n) => String(n['@type']).includes('Organization')) as {
      sameAs?: string[];
    };
    expect(org.sameAs?.length).toBeGreaterThan(0);

    const faq = ldGraph('ld-view').find((n) => n['@type'] === 'FAQPage') as {
      mainEntity: { name: string; acceptedAnswer: { text: string } }[];
    };
    expect(faq.mainEntity.length).toBeGreaterThanOrEqual(4);
    // Every FAQ answer must be visible on the page, not schema-only.
    faq.mainEntity.forEach((q) => {
      expect(document.body.textContent).toContain(q.name);
      expect(document.body.textContent).toContain(q.acceptedAnswer.text);
    });

    const breadcrumb = ldGraph('ld-view').find((n) => n['@type'] === 'BreadcrumbList') as {
      itemListElement: { position: number; name: string; item: string }[];
    };
    expect(breadcrumb.itemListElement[0].name).toBe('Home');
    expect(breadcrumb.itemListElement[1].item).toContain('view=revise');
  });

  it('gives the dashboard its own landing with its own social card', async () => {
    go('dashboard');
    await boot();
    await waitFor(() => expect(document.title).toMatch(/Prep Dashboard/i));

    // 30-65 characters, main topic first (the dashboard's own title tag used to
    // run to ~72 characters).
    expect(document.title.length).toBeGreaterThanOrEqual(30);
    expect(document.title.length).toBeLessThanOrEqual(65);
    expect(meta('property', 'og:image')).toMatch(/og-dashboard\.png$/);

    const h1s = Array.from(document.querySelectorAll('h1'));
    expect(h1s).toHaveLength(1);
    expect(h1s[0].textContent).toMatch(/Student Dashboard/i);

    const h2s = Array.from(document.querySelectorAll('h2')).map((h) => h.textContent || '');
    expect(h2s.some((h) => /^What does the student dashboard show/i.test(h))).toBe(true);
    expect(h2s.some((h) => /^Why is there no predicted rank/i.test(h))).toBe(true);
    // Honesty rule: no invented rank or percentile anywhere in the copy.
    expect(document.body.textContent).toMatch(/no predicted percentile, rank/i);
  });

  it('keeps the SIGNED-IN dashboard honest if it is ever crawled', async () => {
    // A crawler normally gets the public landing. This asserts the fallback:
    // if the dashboard renders anyway, its tags and heading must still be
    // right, and its schema must not claim FAQ content that is not on screen.
    go('dashboard');
    // Same recipe as appBoot.test.tsx: a genuinely signed-in account with a
    // unique id, so no state left over from the earlier tests is reused.
    const { createLocalDevSession } = await import('../../services/authService');
    const { INITIAL_PROFILES } = await import('../../data/mockData');
    const { markOnboardingComplete } = await import('../../context/AppContext');
    const user = { ...INITIAL_PROFILES.student, id: 'user_seo_dashboard_1', name: 'Riya Nair' };
    createLocalDevSession(user);
    markOnboardingComplete(user.id);
    await act(async () => {
      await boot();
    });

    // The public landing paints first (its title also matches /Prep Dashboard/),
    // so wait for a string only the signed-in screen renders.
    await waitFor(() => expect(document.body.textContent).toMatch(/Welcome back/), { timeout: 15000 });
    expect(document.title.length).toBeLessThanOrEqual(65);
    const description = meta('name', 'description');
    expect(description.length).toBeGreaterThanOrEqual(110);
    expect(description.length).toBeLessThanOrEqual(165);

    // The signed-in dashboard greets the learner; metadata stays generic.
    const headings = Array.from(document.querySelectorAll('h1')).map((heading) => heading.textContent || '');
    expect(headings.some((text) => /^Welcome back/i.test(text))).toBe(true);
    expect(headings.some((text) => /^Hi, Riya/i.test(text))).toBe(true);

    // JSON-LD is inserted by an effect after the signed-in dashboard paints;
    // wait for the graph rather than racing its first render on a busy test run.
    await waitFor(() => expect(typesIn('ld-view')).toContain('Organization'));
    const types = typesIn('ld-view');
    expect(types).toContain('Organization');
    expect(types).toContain('WebPage');
    expect(types).toContain('BreadcrumbList');
    // No FAQ on a private app screen => no FAQPage schema.
    expect(types).not.toContain('FAQPage');
    expect(document.getElementById('ld-site')).toBeNull();
  }, 30000);

  it('gives every view its own landing and falls back to the platform page', async () => {
    go('pyq');
    await boot();
    await waitFor(() => expect(document.title).toMatch(/PYQ Bank/i));
    expect(document.querySelectorAll('h1')).toHaveLength(1);

    cleanup();
    go('institutes');
    await boot();
    // Institute Discovery has its own public screen — no second landing block.
    await waitFor(() => expect(document.body.textContent).toMatch(/Institute/i));
    expect(document.body.textContent).not.toMatch(/Key takeaway/i);
  });

  it('keeps public/landing.html, index.html and sitemap.xml aligned and indexable', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const root = process.cwd();
    const landingHtml = fs.readFileSync(path.join(root, 'public/landing.html'), 'utf8');
    const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const bootJs = fs.readFileSync(path.join(root, 'public/boot.js'), 'utf8');
    const sitemapXml = fs.readFileSync(path.join(root, 'public/sitemap.xml'), 'utf8');

    expect(landingHtml).not.toMatch(/noindex/i);
    expect(landingHtml).toMatch(/<title>School-Connect \| CBT Mocks &amp; PYQ Bank for JEE, NEET<\/title>/);
    expect(landingHtml).toMatch(/<meta name="description" content="[^"]{110,165}">/);
    expect(landingHtml).toContain('<link rel="canonical" href="https://school-connect-4-bvtv.vercel.app/landing.html">');
    expect(landingHtml).toContain('<meta property="og:title"');
    expect(landingHtml).toContain('<meta property="og:description"');
    expect(landingHtml).toContain('<meta property="og:image" content="https://school-connect-4-bvtv.vercel.app/og/og-default.png">');
    expect(landingHtml).toContain('<meta name="twitter:card" content="summary_large_image">');

    // index.html redirects signed-out visitors at bare / in <head> before /src/main.tsx
    const redirectIdx = indexHtml.indexOf('src="/boot.js"');
    expect(bootJs).toContain("loc.replace('/landing.html')");
    const mainScriptIdx = indexHtml.indexOf('/src/main.tsx');
    expect(redirectIdx).toBeGreaterThan(0);
    expect(redirectIdx).toBeLessThan(mainScriptIdx);
    expect(indexHtml).toContain('<link rel="canonical" href="https://school-connect-4-bvtv.vercel.app/landing.html">');
    expect(sitemapXml).toContain('<loc>https://school-connect-4-bvtv.vercel.app/landing.html</loc>');
  });
});

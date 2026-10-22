# SEO / AEO / GEO — how this app is built for crawlers and answer engines

Status: 2026-09-29 (copy refreshed 2026-10-22 with WBJEE + the book store and
classroom tools) · covers `/`, the `?view=` deep links, `public/landing.html`
and the public institute directory.

## The problem this solves

The app is a single-page shell behind a login gate. A crawler that opens
`https://school-connect-4-bvtv.vercel.app/?view=revise` has no session, so
before this work it received **only the sign-in card**: one `<h1>`, zero
`<h2>`s, no internal or external links, no structured data and no
answer-shaped prose. An audit of that URL scored **37/100** (SEO 64, AEO 15,
GEO 33) — and AEO/GEO were near-zero for a structural reason, not a copy
reason: there was nothing on the page to extract.

## The fix, in one sentence

Every signed-out `?view=` deep link renders a **real public page** — the
feature's honest description, with the sign-in card sitting inside it — instead
of a bare auth wall.

```
src/data/seoLandingContent.ts          editorial copy, one record per public view
                                       (dashboard, revise, pyq, test-series,
                                       plus the platform default)
src/components/seo/PublicSeoLanding.tsx renders it + writes tags and JSON-LD
src/lib/seo.ts                          site constants, tag writer, JSON-LD builders
index.html                              no-JS fallback tags + site-wide #ld-site graph
public/robots.txt, public/sitemap.xml   crawl surface — landing.html, the four
                                       SEO landings, the institute directory
                                       and the four legal pages
public/og/*.png                         1200×630 social cards
src/lib/__tests__/seoLanding.test.tsx   the audit checklist, as a regression test
```

## Page anatomy (`?view=revise`)

Rendered order, and why each block is there:

| Block | Answers the check |
|---|---|
| Breadcrumb `Home / Revise` (visible) | BreadcrumbList, hierarchy |
| `<h1>` — topic, not brand | One clear H1; title/H1 alignment |
| `Last updated <time>` | Freshness |
| **Key takeaway** (bottom-line answer) | Top summary; summary for AI extraction |
| Plain-language definition sentence | Definition support |
| **← the sign-in card** | conversion is not sacrificed |
| Who it is for + use cases | Audience and use-case clarity |
| Question-style `<h2>`s, each answered immediately | Question headings; answers after questions; conversational coverage |
| Comparison `<table>` | Comparison / decision support |
| How-to `<ol>` (+ HowTo schema) | Steps; HowTo support |
| Worked example with real numbers | Original experience; proof and examples |
| FAQ `<h3>`s (+ FAQPage schema) | FAQ section; FAQ schema |
| Related internal pages | Internal links (≥ 3) |
| Sources / official references | External citations (≥ 3) |

Measured on the rendered page (jsdom): **1 H1, 15 H2, 14 H3, ~1,890 words,
1 table, 6 lists, 5 internal links, 5 external links**, and a JSON-LD graph of
`Organization · WebSite · SoftwareApplication · WebPage · BreadcrumbList ·
FAQPage · HowTo · ItemList`.

## Structured data

Two blocks, never both claiming the page:

- **`#ld-site`** (static, in `index.html`) — `Organization` + `WebSite` +
  `WebPage` (home) + `BreadcrumbList` + `SoftwareApplication`. This is the
  no-JavaScript fallback.
- **`#ld-view`** (injected by `PublicSeoLanding`) — the same entity nodes **in
  full** (not bare `{"@id"}` references) plus the page-shaped ones: `WebPage`
  for this URL, `BreadcrumbList`, `FAQPage`, `HowTo`, `ItemList`.

While a landing is mounted, `useSuppressSiteSchema()` removes `#ld-site`, so
two graphs can never claim different `WebPage` nodes for the same URL. The
entity nodes are duplicated inside `#ld-view` on purpose: a reference alone
would dangle once the defining block is gone.

`Organization.sameAs` lists only URLs that verifiably exist (the public GitHub
repository). Invented social profiles would disambiguate the brand in the wrong
direction.

## Honesty rules

- **No invented numbers.** The old meta description claimed a "15,000+ PYQ
  bank" that nothing in the repository supports. Every figure now in metadata
  or landing copy is countable: 39 chapter records (`data/study-content/*.json`),
  304 curated formulas, the bundled question banks.
- **No invented outcomes.** `src/lib/readiness.ts` already refused to predict a
  percentile, rank or "readiness score"; the dashboard landing says so out loud
  and turns it into a differentiator ("Why is there no predicted rank or
  percentile?"). Never add a projected score to copy or schema.
- **No cloaking.** The landing is the same DOM a signed-out human sees. Nothing
  is served to bots only.
- **Sitemap lists only what a crawler can actually read.** Session-only screens
  (dashboards, chat, test engine) are absent; `robots.txt` disallows `/api/`
  and the SQL/setup pages.

## Adding a new public landing

1. Add a `PublicLandingContent` record in `src/data/seoLandingContent.ts` and
   register it in `BY_VIEW`.
2. Add its URL to `public/sitemap.xml`.
3. Render a matching `public/og/og-<view>.png` (1200×630) and point
   `ogImage` at it.
3. Add an `<h1>`-and-graph case to `src/lib/__tests__/seoLanding.test.tsx`.
4. Title ≤ 60 chars, description 110–165 chars — both asserted by the test.

## Regenerating the social cards

`public/og/og-default.png` and `public/og/og-revise.png` are committed assets
(1200×630). They were rendered from SVG with `sharp`; the source SVG lives in
the commit history of this doc's branch rather than as a build step, because
`sharp` is not a project dependency and adding one for two images is not worth
the install.

## Known gaps (deliberate)

- Authenticated screens set no per-view metadata: they are private and must not
  be indexed.
- `public/landing.html` is the marketing page that signed-out visitors at `/`
  are redirected to (`App.tsx`). It is a standalone static page with
  `noindex`, so it is not the indexed canonical root. Making it indexable (or
  moving it into `/`) is a separate product/SEO decision.

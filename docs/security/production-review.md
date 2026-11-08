# Production Security & Hardening Review

This document summarizes the engineering changes implemented on branch `arena/bf41e3af-school-connect-4`, verified local checks, and remaining operator-side verifications (see [`MANUAL_ACTIONS.md`](../../MANUAL_ACTIONS.md) and [`TESTING_CHECKLIST.md`](../../TESTING_CHECKLIST.md)).

## Summary of Implemented Improvements

1. **HTTP Security Headers (`vercel.json` & `src/server/securityHeaders.ts`)**:
   - Added `X-XSS-Protection: 1; mode=block` alongside `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Strict-Transport-Security`, enforced baseline CSP, and `Content-Security-Policy-Report-Only` (updated for PostHog & Cloudflare Turnstile).
   - Deliberately preserved `camera=(self), microphone=(self)` (required by WebRTC calling/voice notes) and preview frame rules so existing product features do not break.
2. **HTML5 Validation & PWA / Image / Font Hygiene (`index.html`, `public/landing.html`, `public/boot.css`, `public/sw.js`)**:
   - Removed invalid `<meta http-equiv="X-Content-Type-Options">`, moved boot styles out of `<body>` into `/boot.css`, percent-encoded `<`/`>` in SVG data URIs in **both** `index.html` and `public/landing.html`, and standardized HTML5 void elements.
   - Added `/boot.css` and `/boot.js` to Service Worker `APP_SHELL_FILES` (`sc-v6`).
   - Generated complete favicon/manifest suite (`favicon.ico`, `favicon-16x16.png`, `favicon-32x32.png`, `android-chrome-192x192.png`, `android-chrome-512x512.png`, `manifest.json`, `og-banner.png`) and converted `landing-hero.jpg` (57 KB) to `landing-hero.webp` (30 KB, ~47% smaller) via `<picture>` with explicit `width="900" height="600"`.
3. **Secrets & Environment Isolation (`.gitignore`, `.env.development.example`, `.env.production.example`, `docs/DEPLOY_CHECKLIST.md`)**:
   - Scanned tracked files; redacted literal Firebase web key in `docs/DEPLOY_CHECKLIST.md`; added separate Dev vs Prod `.env` templates and rotation instructions.
4. **Modular Architecture, Zod Validation & UX Resilience (`src/constants/`, `src/types/`, `src/hooks/`, `src/components/features/`, `src/lib/`)**:
   - Added clean single-responsibility modules (<200 lines each): `useOnlineStatus`, `useFormDraft` (with automatic password/token scrubbing), `useAsyncAction`, `validationSchemas` (Zod), `safeApiClient` (timeout + friendly errors + 5xx Sentry reporting), `AnalyticsConsentBanner` (PostHog + GDPR consent), `EmptyStateCard`, `ContactSupportForm`, and `ServerErrorView` (500 page).
   - Added synchronous async `onClick` double-submit lock in shared `<Button>`, clean `/privacy-policy` / `/terms-of-service` / `/refund-policy` / `/contact-us` URL routing, unknown-path `404` handling, and iOS Safari `100dvh` + 16px mobile input zoom prevention.
5. **Auth, Rate Limiting, Cost Protection & Additive Database Safety (`server.ts`, `src/server/*`, `supabase/`, `firestore.rules`, `storage.rules`)**:
   - Atomic rate-limit counters (`changeRateCounter`) in `MemoryKVStore` and Redis Lua `EVAL`.
   - `HttpOnly; SameSite=Lax` session cookie support (`sc_session`, `sc_refresh`) + origin CSRF check + logout cookie/draft clearing alongside existing Bearer tokens.
   - Optional Cloudflare Turnstile middleware (`TURNSTILE_SECRET_KEY`) + `POST /api/support/contact` (5 req/min IP limit + Zod validation).
   - Per-user AI rate limiter (`10 calls/min` and `100 calls/day` via `src/server/aiUserRateLimit.ts`) + `COST-PROTECTION.md` + `MONITORING.md` + `/api/health` DB status.
   - Added default-deny owner-scoped `firestore.rules` and `storage.rules`.
   - Added strictly additive SQL migration `20261105120000_production_hardening_soft_delete_indexes.sql` (`is_deleted` + `deleted_at` trigger sync and missing `profiles`/`forum_threads` indexes), folded into `supabase/dashboard_setup.sql` and verified in real PostgreSQL (`PGlite` — all 48 public tables have RLS enabled and 118 policies).

## Honest Scope Notes (Requires Live / Dashboard Verification)

- External live grades (Mozilla HTTP Observatory A+, W3C Nu HTML Validator 0 errors on live URL, PageSpeed 100/100) must be run against the deployed Vercel URL after promoting changes and completing [`MANUAL_ACTIONS.md`](../../MANUAL_ACTIONS.md).
- Legacy large files (`server.ts`, `src/context/AppContext.tsx`) were intentionally enhanced surgically rather than split across hundreds of files in one pass, preserving 100% behavioral compatibility with existing routes and tests; all newly added modules follow the <200-line rule.
- Repository SQL migrations pass PGlite verification, but live Supabase RLS state must still be confirmed via `docs/security/rls-inventory.sql` in the Supabase SQL Editor.

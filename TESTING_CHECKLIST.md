# Production Verification & Regression Checklist (`TESTING_CHECKLIST.md`)

Run through this checklist on your Preview / Staging deployment before merging `arena/bf41e3af-school-connect-4` into `main`.

---

## 1. Automated Pre-Merge Gates (Local / CI)

- [ ] `npm run lint` — TypeScript (`tsc --noEmit`) completes with 0 errors.
- [ ] `npm run check:schema` — All 106 migrations & `dashboard_setup.sql` apply twice in PGlite, converge identically (48 tables, 118 RLS policies), pass Supabase DB linter (`0 duplicate_index`), and pass `check:additive`.
- [ ] `npm run check:buttons` & `npm run check:design` — No raw button regression or design-token drift.
- [ ] `npm run check:commit-identity` — All commits on the branch are authored by the repository owner (`cxxa4673-ux`) so Vercel Hobby will not block deployment.
- [ ] `npm run build:vercel` — Client Vite bundle (`dist/`) + server bundle (`server-build/server.cjs`) build cleanly.
- [ ] Targeted test suites pass (`htmlShell`, `vercelSecurityHeaders`, `securityHeaders`, `atomicRateCounter`, `backendHardening`, `productionResilience`, `routeHardening`, `apiResponseBody`, `seoLanding`, `legalPages`, `viewRoute`).

---

## 2. Live HTTP Headers, HTML Validation & Performance

- [ ] **Health Check**: Open `GET /api/health` and verify HTTP `200` with `"ok": true`, `"status": "healthy"`, and `"db": "connected"` (when Supabase env vars are set).
- [ ] **Mozilla HTTP Observatory** ([https://developer.mozilla.org/en-US/observatory](https://developer.mozilla.org/en-US/observatory)): Scan the deployed domain; verify `X-Content-Type-Options: nosniff`, `X-XSS-Protection: 1; mode=block`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, and `Content-Security-Policy` headers are present.
- [ ] **W3C Nu HTML Checker** ([https://validator.w3.org/nu/](https://validator.w3.org/nu/)): Validate both `/landing.html` and `/index.html` (`/?view=dashboard`) — confirm 0 errors (encoded SVG data URIs, external `/boot.css`, valid HTML5 void elements).
- [ ] **PageSpeed Insights** ([https://pagespeed.web.dev](https://pagespeed.web.dev)): Test Mobile & Desktop on `/landing.html` — confirm WebP hero (`/landing-hero.webp`), explicit image `width`/`height` (zero CLS), `font-display: swap`, and Accessibility score preserved.
- [ ] **Social Preview & PWA**: Test URL in OpenGraph.xyz / WhatsApp share preview (`1200x630` banner loads) and Chrome DevTools → **Application → Manifest** (`/manifest.webmanifest`, `/favicon.ico`, `16x16`, `32x32`, `180x180`, `192x192`, `512x512` icons load without 404).

---

## 3. Authentication, Sessions, Rate Limiting & RBAC

- [ ] **Sign Up & Sign In**: Test Email + Password, Email OTP, Mobile OTP, and Google Sign-In.
- [ ] **Session Cookies & Persistence**: Reload the tab — user stays signed in. On local-session endpoints, verify `Set-Cookie: sc_session=...; HttpOnly; SameSite=Lax` is issued and cleared (`Max-Age=0`) on Sign Out.
- [ ] **Logout Completeness**: Click **Sign Out** — verify `sc_auth_session`, `sc_server_session`, and `sc_draft_*` keys are cleared from `localStorage`/`sessionStorage` and old session tokens are rejected (`401 SESSION_REVOKED`).
- [ ] **Password Reset**: Request OTP via Forgot Password, confirm 20-minute expiry & single-use behavior, and confirm older sessions are invalidated after password reset.
- [ ] **Rate Limiting**: Trigger >5 rapid requests/minute on `/api/support/contact` or auth mail routes and verify HTTP `429 Too Many Requests` (across serverless instances when `REDIS_URL` is configured).
- [ ] **Role & Portal Isolation**: As a `student`, visit `/?view=teacher-portal`, `/?view=institution-portal`, and `/?view=admin-console` — confirm access is blocked and `/api/admin/overview` returns `403`.

---

## 4. Core Product Flows & UX Edge Cases

- [ ] **Student Portal**: Attempt a CBT Mock Test, submit paper, inspect scorecard & AI Weakness Report, check PYQ bank, Flashcards, Mind Maps, Syllabus tracker, and Book Store.
- [ ] **Parent / Teacher / Institution Portals**: Verify Parent Mirror, Teacher Gradebook/Batches/CBT Studio, and Institution Students/Fee Ledger/Attendance/Timetable all render without layout or permission regressions.
- [ ] **Calls, Chat & PDFs**: Test Doubt Chat messaging, voice/video call camera & microphone prompt (`camera=(self), microphone=(self)`), and NCERT/uploaded PDF iframe viewer.
- [ ] **AI Cost Protection**: Verify 11th AI request within 60 seconds by the same signed-in user returns HTTP `429` (10/min user cap).
- [ ] **Clean Legal URLs & Draft Form**: Visit `/privacy-policy`, `/terms-of-service`, `/refund-policy`, and `/contact-us` while signed out. Type into the Contact Support form, refresh the page, and confirm the draft is restored from `localStorage`.
- [ ] **404 & Offline Handling**: Visit `/does-not-exist` and confirm the branded `404 · Page not found` screen renders with a working **Go Home** button. Toggle DevTools → **Network → Offline** and confirm the offline status banner appears immediately.
- [ ] **Double-Click & iOS Safari**: Rapidly double-click any async submit `<Button>` and verify only 1 network request fires. Check login & portal screens in mobile Safari / responsive mode (`100dvh`, no input focus auto-zoom).

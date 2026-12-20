# CLAUDE.md

Project instruction file for AI coding agents (Claude Code, Cursor, Copilot, etc.)
working on **School-Connect**. Read this before making changes.

## What this is

A SaaS education platform: school (Class 1–12) **and** competitive-exam prep
(Boards, JEE Main, JEE Advanced, WBJEE, NEET UG, CUET UG, NDA/CDS). React 19 +
TypeScript + Vite frontend, Express backend, a server-side AI chain
(Groq → NVIDIA → Gemini → free.ai), Supabase (optional, behind a localStorage
fallback).

Four portals — **student, teacher, parent, institution** — plus a platform-admin
console. Student and institution/teacher surfaces are deliberately separate
components with separate shells; the theme follows the role (teaching
designation → teacher theme, principal/non-teaching → institution theme).
Do not merge them.

## Critical: TWO operating modes

The app auto-detects its mode. **Never hardcode env reads in a component.**

| Mode | Trigger | Auth | Data |
|------|---------|------|------|
| **supabase** | `VITE_SUPABASE_URL` **and** `VITE_SUPABASE_ANON_KEY` are set | Real (Supabase Auth) | Supabase tables (localStorage = cache) |
| **local** | neither is set (default) | Local accounts (validated email+password shape) | localStorage only |

- Mode detection lives in `src/lib/config.ts` (`getStorageMode()`).
- All data reads/writes go through `src/services/dataService.ts` (write-through
  + hydrate with a localStorage fallback). **Never** call Supabase directly in a
  component.
- All auth via `src/services/authService.ts` (Supabase Auth or local demo).

## Secret handling (MUST follow)

- `GEMINI_API_KEY` — **server-side only** (`server.ts`). Never in the browser.
  All AI chat goes through `/api/ai/chat`; there is **no** browser-side Gemini
  call (the old `VITE_GEMINI_API_KEY` fallback was removed for security — a
  `VITE_` key ships in the JS bundle and anyone could drain your billing).
- Supabase: browser uses the **anon** key only. The **service_role** key must
  NEVER be in client code or a browser-exposed `.env` (it bypasses RLS).
- Passwords are never stored in localStorage.
- `.env` and all variants are git-ignored. Only `.env.example` is committed.

## Schema compatibility (v1 must keep working) — MUST follow

This repository ships **frozen release tags** (`v1.0.0`, `v2.0.0`, … — see
`docs/VERSIONING.md`). Rolling the code back is instant (`git checkout v1.0.0`,
or "Promote to Production" on the host) — but the **database is shared**, so an
old build must keep working against the newest schema. That is only true if
every migration is additive.

**The rule: `v2` may ADD. `v2` may never SUBTRACT, RENAME or NARROW.**

| Never in a migration | Why rolling back breaks |
|---|---|
| `DROP TABLE`, `TRUNCATE`, unscoped `DELETE FROM` | the rows v1 reads are gone |
| `DROP COLUMN` | v1 still `SELECT`s/`INSERT`s it → PostgREST 400 on every call that names it |
| `ALTER COLUMN … TYPE` / `SET NOT NULL` | rewrites values, or rejects rows v1 already leaves null |
| `RENAME TO` / `RENAME COLUMN` | v1 asks for the old name |
| `DROP SCHEMA/TYPE/DOMAIN/EXTENSION` | objects v1 depends on disappear |

Allowed, and how to change a shape instead: **add** a new nullable (or
`DEFAULT`ed) column and write both; **add** a new table and start reading it
when the old one is retired; `DROP POLICY/INDEX/VIEW/FUNCTION IF EXISTS` + the
matching `CREATE` (idempotent re-declare, used everywhere in this repo).
A `CHECK` constraint or a `NOT NULL` on existing data is legal but must be
backfilled first — it can reject rows the old build still writes.

**This is enforced, not remembered:**
`npm run check:additive` (also the last step of `npm run check:schema`) scans
`supabase/migrations/**`, and `src/lib/__tests__/additiveMigrations.test.ts` pins
it. Pre-existing exceptions live in `scripts/additive-sql-baseline.json`, each
with a written reason, under a ratchet that only lets the list shrink.

- **Never edit `scripts/additive-sql-baseline.json` to silence the gate.** If a
  new migration trips it, the migration is wrong — rewrite it additively.
- Need a genuinely destructive change? Don't ship it against a live tag. It
  waits for a release where the old tag is retired (documented in
  `docs/VERSIONING.md`), and lands as its own reviewed migration.
- A new migration still needs its `dashboard_setup.sql` `-- FILE:` block and
  `npm run sync:setup-sql` (see "Where to add code"); the additive rule applies
  to both copies.

## Commands

```
npm install      # install deps
npm run dev      # dev server http://0.0.0.0:3000 (Vite middleware + Express)
npm run preview  # build, then serve the REAL production bundle
npm run lint     # tsc --noEmit type-check
npm test         # vitest unit tests (346 files / 3,681 tests, ~16 min)
npm run check:security # fast security regression gate (auth, payments, CSRF, headers, RLS, policies)
npm run check:schema   # drift + migrations<->setup coverage + auth DDL + sync + apply/converge
npm run check:sql-applies # dono SQL paths ko PGlite par chala kar verify karo
npm run check:demo-purge  # demo data purge SQL still deletes every demo table
npm run check:buttons     # button inventory budget (no dead/unlabelled buttons)
npm run build    # production build -> dist/
npm start        # serve production build
```

## Where to add code

1. **Types** → `src/types.ts`
2. **Transport/data** → `src/services/*` (never direct Supabase in components)
3. **Shared state** → `src/context/AppContext.tsx` (single global provider)
4. **Route/View** → component under `src/components/`, lazy-load in `App.tsx`,
   add the view id to the `AppView` union in `AppContext.tsx`
5. **DB table** → migration in `supabase/migrations/`, add table to `TABLE_MAP`
   + `WRITABLE_COLUMNS` in `src/services/dataService.ts`, **and** fold the same
   SQL into `supabase/dashboard_setup.sql` + `npm run sync:setup-sql`.
   Migration-only = fresh projects break; setup-only = deployed projects break.
   `npm run check:schema` fails on either. Order aur re-run rules:
   `supabase/migrations/README.md`.
   - **Never DDL the `auth` schema.** On hosted Supabase `auth.users` is owned by
     `supabase_auth_admin` while migrations and the SQL editor run as the
     non-superuser `postgres`, so `ALTER TABLE auth.users …` fails the Supabase
     Preview check with `must be owner of table users (42501)` — and a scratch
     engine (superuser runner) cannot reproduce it. Reading `auth.users` inside a
     `DO` block that catches `insufficient_privilege` is fine (027). Expose
     operator data as a `security_invoker` view over `public` tables instead
     (`public.user_roles`, migration 20260920120000). `npm run check:auth-schema`
     enforces this; see `docs/FIX_SUPABASE_PREVIEW_AUTH_USERS_ROLE.md`.
   - Fold any new migration into `supabase/dashboard_setup.sql` and run
     `npm run sync:setup-sql` so the in-app setup page stays in sync.

## Routing / nav

- `src/App.tsx` is the router (switch on `currentView` from context). No react-router.
- Lazy-load heavy views with `React.lazy` + `Suspense`.
- `src/components/layout/*` holds Navbar, Sidebar, NotFoundView, EmptyState,
  LegalPages, ErrorBoundary, and `DesktopShell` (the desktop pane of a role
  screen — identical to its previous `hidden md:block` markup).
- **Mobile (< 768px) is a separate document, not a squeezed desktop.**
  `App.tsx`'s `ViewportRoot` swaps the whole React tree for
  `src/components/mobile/NewMobileShell.tsx`, which frames
  `public/mobile-app.html` edge-to-edge. The legacy mobile React kit (bottom
  bar, mobile topbars, per-role mobile headers/dashboards, `MobileLayout`, the
  mobile CSS layer in `src/styles/mobileResponsive.css`) has been deleted — do
  not reintroduce a second mobile UI. The shell is signed-in only (login and
  onboarding still render `AppShell`), and it mirrors role / name / SC id /
  theme / current view over `postMessage` (`SC_HOST_SYNC`, `SC_VIEW_CHANGE`,
  `SC_SHELL_READY`). `public/mobile-app.html` needs its own CSP — see
  `MOBILE_SHELL_CSP` in `server.ts` and the `/mobile-app.html` rule in
  `vercel.json`; the app-wide `script-src 'self'` would blank it.
- The floating AI bot (`ConnectAIAssistant`) is intentionally **not mounted** in
  chat views (`doubt-chat`, `chat`, `teacher-doubts`) — see `App.tsx`.
- `AppView` in `src/context/AppContext.tsx` is the route union (53 views). Deep
  links are `?view=…`; the public institute profile also carries `ins=<id>`.

## Demo school (v2.1.6) — do not regress

- The demo is **in-browser only**: `src/lib/demoLocalStore.ts` builds the seed
  (in memory) and `dataService` reads demo tables from it. Only the session
  ticket (`sc_demo_session`: owner, lens, school name) touches storage, so a
  reload rebuilds an identical school. **Never** write demo rows to Supabase,
  and never send a demo lens header to `/api/*`.
- Signing out clears the in-memory store (otherwise the next account on the same
  tab reads the previous visitor's school) but keeps the owner-scoped ticket.
- A demo lens ALWAYS lands on a console shell, so `DemoLensBar` is mounted in
  the faculty and campus console branches too — without it the lens is a
  one-way door.
- Access is server-granted: `DEMO_ACCESS_EMAILS` ∪ platform admins ∪
  `demo_access_grants` (`src/server/demoSchool.ts`, `/api/demo/status`).
  There is no public demo login and no demo credentials in the UI.
- "Remove demo" must delete only the demo keys; `supabase/DELETE_DEMO_DATA.sql`
  is the operator-side purge for rows created by the older server-seeded demo.

## SEO / AEO / GEO (read before touching metadata)

- A crawler opening `?view=…` has **no session**, so what it indexes is the
  signed-out render. Signed-out views therefore render a **public landing**
  (`src/components/seo/PublicSeoLanding.tsx`) around the sign-in card, with the
  copy in `src/data/seoLandingContent.ts`. See `docs/SEO_AEO_GEO.md`.
- **One H1 per page.** The landing owns it; `LoginPage` drops its brand lockup
  to an H2 for this reason (`brandHeadingLevel`).
- Metadata lives in **one** place: `src/lib/seo.ts` (site constants, tag writer,
  JSON-LD node builders). The static `index.html` head is the no-JS fallback and
  carries the site-wide `#ld-site` graph; a mounted view removes it and owns the
  page-shaped nodes instead, so two graphs never disagree.
- **Never invent numbers.** Every figure in metadata or landing copy must be
  countable from `data/` (39 chapter records, 304 formulas, the bundled banks).
- If you add a public landing view, add its copy, its URL to
  `public/sitemap.xml`, and a case to `src/lib/__tests__/seoLanding.test.tsx`.

## Chat / UI conventions

- Messenger look: own bubbles `bg-indigo-600`, incoming `bg-slate-800`, both on
  the `.chat-wallpaper` dot grid. The wallpaper colours are the `--chat-dot` /
  `--chat-wash` tokens in `src/index.css` — never hardcode a hex there again, it
  is the one colour that used to survive the light-theme remap.
- **The chat is pinned to the viewport.** `FULL_HEIGHT_VIEWS` in `App.tsx`
  renders those views in a non-scrolling `<main>` and gives `PageTransition`
  `flex min-h-0 flex-1`, which is what makes the component's `h-full` resolve.
  A new full-height view has to be added to that set, or it will grow to its
  content length and the page will scroll behind the composer.
- The thread renders through `buildFeedItems()`: day dividers plus bursts
  (consecutive messages from one sender share a single avatar/name and sit
  tighter together). Keep that model instead of mapping raw messages.
- **Nothing in the thread may be hover-only.** Edit / delete / react / reply /
  copy live in the message action sheet (long press or the in-bubble `⋯`); a
  `group-hover` control does not exist on a touch device.
- Composer is an auto-growing `<textarea>`: Enter sends, Shift+Enter breaks.
  A reply quote is passed as `sendMessage`'s 5th argument and persists to
  `chat_messages.reply_to` — pass it only when set, so a plain message keeps
  the 4-argument shape the tests pin.
- Accessible names are pinned by tests, keep them verbatim:
  `aria-label="Send message"`, `"Record voice note"`,
  `"Attach image, video, file, formula or question"`, the jump pill's
  `"New messages — jump to latest"`, and the Add buttons' names
  (`Add Classmate` for a student — a student must never be offered
  "Add Student").
- Keep the header/filter controls: `Messages`, `ID: <schoolConnectId>`,
  `Add Teacher`/`Add Student`/`Add Parent`, `All Chats`, role filter tabs.
  They may be icon-only below `sm`, but the name must stay in the DOM.
- `animate-in fade-in zoom-in-*` is **not available** (tailwindcss-animate is
  not installed and generates no CSS). Use `animate-scaleUp` / `animate-fadeIn`
  / `animate-slideLeft` from `src/index.css`, or `.chat-pop` for anchored
  popovers.
- Mobile overflow is guarded in `src/index.css` (`overflow-x: hidden`).

## Security (don't weaken) — Mandatory `security-audit` Skill

The **`security-audit` skill** is embedded directly in this repository at
`.agents/skills/security-audit/SKILL.md` (mirrored in `.claude/skills/security-audit`
and `agent/skills/security-audit/`, tracked in `skills-lock.json`).

**Every AI coding agent MUST apply security-by-design while writing or editing
code — not as an afterthought.** Before modifying any backend route, auth flow,
payment handler, storage/upload path, exam/question handler, SQL migration, or
HTTP header config, check the relevant class in
`.agents/skills/security-audit/ATTACK-CLASSES.md` and enforce these non-negotiable
School-Connect invariants:

1. **Authentication & Sessions (fail closed):**
   - Never overwrite an existing account's password hash, salt, or role in signup or account-sync helpers (`src/server/appSession.ts`).
   - Every token refresh (`POST /api/auth/local/session`) MUST verify `isRevoked(jti)`, `issuedBeforeInvalidation(id, iat)`, and soft-deleted `profiles`, and revoke rotated refresh tokens.
   - Multi-step auth permits (e.g., OTP → password reset, account delete) MUST bind to a high-entropy server-minted token stored as a SHA-256 hash and compared with `crypto.timingSafeEqual` — never an email address alone.
   - Firebase ID-token bridges MUST verify the exact `sign_in_provider` (`phone` vs `google.com`), E.164 `phone_number`, and `email_verified === true`.
2. **Authorization, Tenancy & IDOR:**
   - Never use `getSupabaseRest()` (`service_role`) without an explicit server-side ownership, role, or tenant check matching the caller's verified session (`req.user.id`).
   - Institution/campus actions MUST fail closed when `instituteCode` or `targetInstitutionCode` is missing or mismatched (`src/server/institutionPolicy.ts`). Never forcibly link independent teachers/students without explicit consent.
   - Global catalogs (`exam_options`, `class_options`, `/api/platform-admin/catalog`) are **platform-admin only** (`requirePlatformAdmin`).
   - Monetization/license writes (`PUT /api/institution/license/:code`, `PUT /api/community-keys`, `POST /api/plan-analytics`) MUST reject non-admin commercial/financial escalation and cross-donor tampering.
3. **Secrets & PII Redaction:**
   - Never return raw third-party API keys (`schoolByokGeminiKey`, `communityByokKeys[*].key`, provider keys) or cross-tenant analytics/licenses to browser clients; resolve campus/community BYOK keys server-side only.
   - Server denies `.git`, `.env`, `.key`, `.pem`, `.crt`, `.map`, `server.*`, `Dockerfile`, `.terraform`, and (prod) `.ts/.tsx/.tsbuildinfo`.
4. **Payments & Financial Integrity:**
   - Only settle orders/plans on gateway-verified `captured` status in `INR` currency matching the server-computed price.
   - Always bind gateway orders to `{ userId, planId, kind }` and enforce single-use payment/order replay rejection (`409 payment_already_used` + unique DB indexes).
5. **Exam & Answer-Key Integrity:**
   - Never expose answer keys or explanations for private, institutional, teacher-authored, or future `scheduled_at` embargoed tests via `/api/pyq/check`, `/api/tests/:testId/start`, or `/api/tests/:testId/submit` (`loadScorablePaper`).
6. **Storage, Proxies & Headers:**
   - Private upload signing (`GET /api/uploads/signed`) MUST verify either uploader ownership or attachment to a non-deleted message in a channel the caller belongs to (or `storage_objects`), with short TTLs (`15 min` private, `1 hr` upload/branding — never multi-month links).
   - Outbound proxies (`src/server/ncertProxy.ts`) MUST enforce strict host/protocol/port allowlists (HTTPS port 443 only), manual redirect validation, and bounded streaming byte caps.
   - Keep `X-Frame-Options: DENY`, `frame-ancestors 'none'` in `vercel.json`, `Cache-Control: no-store` on `/api/*`, CSRF enforcement on all cookie-authenticated mutations (`src/server/csrfProtection.ts`, `src/server/sessionCookie.ts`), and step-up re-authentication on destructive account actions (`POST /api/gdpr/soft-delete-request`, `DELETE /api/auth/account`).
   - Rate limiter evicts oldest expired IPs (never clears the whole map).
   - Global `ErrorBoundary` prevents blank white screens.
7. **Mandatory Security Verification Before Handoff:**
   - Run `npm run check:security` after any backend, auth, payment, storage, header, or migration edit, and add a regression test to `src/server/__tests__/securityAuditRemediation.test.ts` (or the relevant suite) for every security-sensitive change.

## Multi-Class & Multi-Exam Syllabus Engine (Architecture Guidelines)

- Detailed guide is in `docs/SYLLABUS_MULTI_EXAM_ARCHITECTURE.md`.
- **4-Layer Architecture:**
  1. Master DB Catalog (`syllabus_chapters` table, migration 046). Topics are stored with micro-topic IDs, difficulty, and `syllabusStatus` (`in` | `reduced` | `out`).
  2. Scoping Engine (`src/lib/subjectScope.ts` & `src/context/AppContext.tsx`): JEE (PCM), NEET (PCB), CBSE/CUET (All).
  3. Student & Parent UI (`src/components/syllabus/SyllabusTracker.tsx`, `RevisionHub.tsx`, `FormulaBrowser.tsx`): 1-tap class and exam filters with 0% progress loss on switching.
  4. Admin Bulk Uploader (`src/components/admin/BulkContentUpload.tsx` & `src/lib/bulkUpload.ts`): No-code CSV/JSON syllabus publishing.

## Deployment: commit identity decides whether Vercel builds

Production deploys from GitHub `main` through Vercel's **Git integration**, on a
**Hobby** account — one developer seat. Vercel resolves deploy permission from
the **commit author's email**, so a commit written by anyone/anything else is
**refused before the build starts**:

> "Deployment was blocked — the commit author does not have contributing access
> to the project on Vercel. Hobby teams do not support collaboration."

Symptom to look for: the PR's checks say **"Deployment was blocked"** with no
build log at all, while every test passes. This happened on 2026-10-29 (fixes
authored as `Arena Agent <agent@arena.ai>`); production silently stopped
updating even though `main` was green.

**Rule — every commit that lands on `main` must be authored by the owner:**

```bash
git config user.name  "cxxa4673-ux"
git config user.email "321337344+cxxa4673-ux@users.noreply.github.com"
# (cxxa4673@gmail.com is also accepted — both are verified on that GitHub account)
```

- Do not create commits as `Arena Agent`, `arena`, `Claude`, `copilot`, or any
  machine identity — not even if the tool sets it by default. Set the config
  above before the first commit of a branch.
- For a branch whose commits were already authored with the wrong identity,
  re-author and force-push **that branch only**:

```bash
git rebase --exec 'git commit --amend --no-edit --reset-author' origin/main
git push --force-with-lease origin <your-branch>
```

- **Never force-push `main`.** Historical commits stay as they are; the gate
  below only enforces the commits a branch would actually land.
- Check it before every push/merge — offline, no network, exit 1 = deploy
  would be blocked:

```bash
npm run check:commit-identity                      # origin/main..HEAD
node scripts/check-commit-identity.mjs --range a..b
```

A merge commit GitHub itself creates keeps its author (the owner who clicked
merge) and is allowed to carry `GitHub <noreply@github.com>` as committer.

## Compulsory PR & Merging Rules (Change Notes Required)

- Every PR merged into `main` or release branches **MUST** use the mandatory PR template (`.github/pull_request_template.md`).
- A PR cannot be merged without:
  1. Clear Summary of Changes (Kya badlav kiya gaya hai).
  2. Motivation & Context (Kyu kiya gaya).
  3. Affected Components and Database Migrations checked.
  4. Verification results: `npm test` passing and `npm run build` passing with 0 errors.

See `docs/ARCHITECTURE.md`, `docs/INFRASTRUCTURE.md`, `docs/SYLLABUS_MULTI_EXAM_ARCHITECTURE.md`, `SECURITY.md`, `docs/AI_DEVELOPMENT_WORKFLOW.md`, `docs/AI_CHANGE_TEMPLATE.md`, and `docs/PROJECT_ACCEPTANCE_CRITERIA.md` for depth. The workflow document defines the 16-phase review-safe process for AI-assisted changes; use the change template and project acceptance criteria before implementing a feature or fix.

## Mandatory instruction for every AI coding agent

Any AI that writes or edits code in this repository MUST treat the 16-phase workflow as a required engineering process, not optional advice. Before editing, inspect the relevant architecture, contracts, roles, services, schema, security rules, and tests. Implement the smallest complete change, preserve existing behavior and public contracts, and do not rewrite working code without a concrete requirement. After editing, run the relevant tests, type-check, build, security/schema checks, and a clean diff review. Add regression coverage for changed behavior, report every skipped or environment-blocked check honestly, and never claim a line-by-line review or production verification that was not actually performed. Never expose secrets, bypass service boundaries, weaken permissions/RLS, force dependency updates, or leave unrelated/generated changes in the diff.

**Migrations are additive — always.** `v1` stays deployable against the same database (see "Schema compatibility" above). Never drop, rename or narrow anything a released tag reads, and never move `scripts/additive-sql-baseline.json` to make the gate pass.

---

## 2026-09-08 agent notes (branch `arena/01a0815d-school-connect-4`)

- Commit-per-fix + push immediately; never let a backlog pile up (user asked
  for completion without stalls).
- `isDemoUser(currentUser)` is the single gate for showcase content — never
  `id === 'user_stu_1'` or storage-mode checks for demo flavour.
- Every user-facing number must derive from state; unknown → '—' + honest
  empty state. Never a plausible-looking constant.
- `SyllabusTracker.tsx` duplicates its tail under `edit_file` — always
  grep-verify EOF after edits. Python `str.replace` with assert-counts is the
  reliable edit path in this repo.
- Gate before handoff: `npx tsc --noEmit`, `npx vitest run`, `npm run build`,
  `npm run check:schema`, dev-server smoke (`/api/health` + OTP round-trip).

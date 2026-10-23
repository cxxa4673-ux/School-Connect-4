# Architecture — School-Connect

> How the pieces fit together, and **why** each boundary exists.
> Companion docs: `docs/INFRASTRUCTURE.md` (deploy/env), `CLAUDE.md` (rules for
> agents editing this repo), `SECURITY.md` (threat model).
> Verified against the code at **v2.1.6**.

---

## 1. The stack

| Layer | Choice |
| --- | --- |
| UI | React 19 + TypeScript 5.8, Vite 6, Tailwind 4 (`@tailwindcss/vite`), hand-written Bootstrap-token CSS (`--bs-*` under `data-bs-theme`) for the teacher/institution consoles — no Bootstrap package |
| Routing | **No react-router.** `src/App.tsx` switches on `currentView` from context; deep links arrive as `?view=` |
| State | One provider: `src/context/AppContext.tsx` |
| API | Express 4 inside `server.ts`, plus routers in `src/server/*` (dev server + production server + Vercel function) |
| Data | Supabase (Postgres + Auth + Storage), a localStorage fallback, and an **in-browser demo dataset** |
| AI | Server-side text chain: Groq → NVIDIA → Gemini → free.ai; images: Groq → Gemini → free.ai → NVIDIA |
| Charts / extras | `recharts`, `motion`, `lucide-react`, `katex`, `jspdf`, `canvas-confetti` |
| Tests | Vitest + Testing Library (jsdom) |

Two facts drive most of the unusual design here:

1. **The app must run with zero backend configured.** `src/lib/config.ts` picks
   the mode; nothing else in the codebase is allowed to care.
2. **Secrets never reach the browser.** Every privileged call is proxied through
   `server.ts`; the browser only ever holds the Supabase **anon** key.

---

## 2. Repo map

```
server.ts                  The Express app: middleware chain, 78 route handlers
                           (24 GET / 52 POST / 1 DELETE / 1 ALL) and the wiring
                           for the feature routers below. Bundled by esbuild
                           into dist/server.cjs (.vercel: server-build/).
src/server/                Server-side feature routers + helpers, registered from
                           server.ts: platformContent, platformCommerce,
                           platformNotifications, platformAdminDirectory,
                           platformAdminAudit, platformAdminDiagnostics,
                           platformSafety, institutionLinks, storageUpload,
                           grading, teacherClassroom, institutionTimetable,
                           learnerClassroom, syllabusAuthoring, paymentRoutes;
                           plus aiProvider, aiResponse, appSession, authCore,
                           demoSchool, storageProvider, questionBanks,
                           preparationPaper, grading, firebaseAuth, smsSender,
                           queue, logger, securityHeaders, gracefulShutdown.
                           (≈125 /api/* endpoints in total with server.ts.)
src/services/              The ONLY place that talks to a backend:
                           dataService, authService, phoneAuthService, aiService,
                           freeaiService/freeaiStudyService, uploadService,
                           storeService, marketplaceService, entitlementService,
                           discoveryService, institutionService,
                           teacherClassroomService, learnerClassroomService,
                           timetableService, demoSchoolService, offlineSync, …
src/lib/                   Pure helpers (config, storage, validation, phoneE164,
                           userScope, profileName, examCatalog, trackRules,
                           studyTools, userFacingError, …) + their unit tests.
src/context/AppContext.tsx One global provider: session, profiles, collections.
src/components/            Views grouped by area: admin, ai, analytics, bookmarks,
                           chat, dashboard, demo, discovery, forum, goals,
                           history, institution, layout, mindmap, modals,
                           preparation, pyq, seo, settings, social, store, study,
                           syllabus, teacher, test-engine, ui.
src/types.ts               Shared domain types.
src/types.store.ts         Book Store types (prices in paise, PLATFORM_FEE_PCT).
supabase/migrations/       96 numbered SQL migrations — schema + RLS history.
                           Additive only; never edit an applied migration.
public/                    landing.html (standalone marketing page), sw.js (PWA),
                           robots.txt, sitemap.xml, manifest.webmanifest.
api/index.mjs              Vercel serverless entry: imports the pre-bundled app.
scripts/                   Schema-drift / additive-SQL / demo-purge / chat-schema
                           audits, button inventory, provider mocks, bookgen.
books/                     Book Studio output: chapter JSON + A4 PDFs.
```

---

## 3. Request lifecycle

### Development (`npm run dev` → `tsx server.ts`)

One process, port 3000 (or `$PORT`). Express owns the port and mounts Vite in
**middleware mode**, so `/api/*` hits Express while every other path is
transformed live by Vite (HMR included). `vite.config.ts` sets
`server.host: '0.0.0.0'` and `allowedHosts: true` so proxied preview hosts work.

`npm run preview` builds first and then serves the **real production bundle**
(see `scripts/preview.sh`) — use it when you need to check prod-only behaviour.
`npm run dev` never proves what production will do.

### Production, single host (`npm run build` → `npm start`)

`vite build` emits `dist/` and esbuild emits `dist/server.cjs`. Express serves
`dist/` statically with an SPA catch-all and a security filter in front.

### Production, Vercel

`vercel.json`: build = `npm run build:vercel` (client → `dist/`, server →
`server-build/server.cjs`), `api/index.mjs` wraps that bundle as one serverless
function; `/api/(.*)` rewrites to it and everything else falls back to
`index.html`. Hashed assets are cached immutably, `sw.js` is `no-cache`.

### Middleware order (order is load-bearing)

```
trust proxy → security headers (helmet) → x-powered-by off
→ security/sensitive-path guard → JSON body parse (size-limited)
→ request logger → /api/ request timeout → /api/ NAT-aware rate limiter
→ /api/ai/ + /api/freeai/ AI rate limiter → routes
→ error handler → static (prod) / Vite middleware (dev) → SPA fallback
```

`Cache-Control: no-store` is applied to `/api/*` so no proxy ever caches an
authenticated response.

---

## 4. Operating modes (the one switch)

`src/lib/config.ts` → `getStorageMode()`:

| Mode | Trigger | Auth | Data |
| --- | --- | --- | --- |
| `supabase` | `VITE_SUPABASE_URL` **and** `VITE_SUPABASE_ANON_KEY` present | Supabase Auth | Supabase tables (localStorage = offline cache) |
| `local` | either missing | local accounts (email+password shape enforced) | localStorage only |

Since these are `VITE_` vars they are **baked at build time** — setting them
after a deploy does nothing until a rebuild. For exactly that failure mode, the
server also exposes `GET /api/public-config`, and `config.ts` merges that
runtime config in at boot, so a bundle built without the vars can still reach
the backend instead of silently dropping to `local`.

**Third, orthogonal mode — the demo school.** It is not a storage mode: it is a
per-visitor overlay. When a granted visitor loads the demo, `buildDemoSchool()`
(same generator the old server seeder used) produces 12 tables in
`src/lib/demoLocalStore.ts` **in memory**, and `dataService` /
`teacherClassroomService` / `learnerClassroomService` answer demo-table reads
from there instead of Supabase. Only the session ticket (owner, lens, school
name, `sc_demo_*`) goes to storage, so a reload rebuilds an identical school.
Nothing is written to the real database. Access is server-granted
(`/api/demo/status`) to `DEMO_ACCESS_EMAILS`, platform admins and rows in
`demo_access_grants`.

---

## 5. Data flow

```
component → AppContext (state + effects) → dataService → Supabase | demoLocalStore | localStorage
```

- **`src/services/dataService.ts` is the only data gateway.** Components never
  import the Supabase client.
- `TABLE_MAP` maps collection keys → real table names (`tests`, `questions`,
  `test_attempts`, `chat_channels`, `chat_messages`, `profiles`, …). Callers
  pass **TABLE_MAP keys**, not table names.
- **Column mapping** converts camelCase ↔ snake_case and sends only columns that
  exist, so a stale client cannot 400 a live deployment.
- **Read-only views**: migration `004_restrict_question_answers.sql` revoked
  table-level SELECT on `questions`; the client reads `questions_safe` (answer
  columns omitted) and writes to the base table. Scoring happens server-side
  (`POST /api/tests/:testId/submit`), which is what makes the CBT engine
  cheat-resistant.
- **Soft delete**: `tests`, `questions`, `marketplace_items`, `chat_messages`
  carry `deleted_at` (migration 009); reads filter it.
- **Demo overlay**: demo reads/writes go through `demoLocalStore` (12 tables,
  ~13 ms, zero network, no `X-Demo-Lens` header sent to `/api/*`). Rows are
  stored Postgres-shaped (snake_case) and every demo read ends in the same
  `dbToRow()` mapper as a Supabase read — a demo screen and a real screen see
  identical objects. Writes normalise camelCase → snake_case, because the
  classroom services query `batch_id`/`class_date` directly.
- **Offline**: `src/services/offlineSync.ts` queues actions while offline and
  replays them on reconnect with `BASE_DELAY * 2^(attempts-1)`, capped and
  bounded by `MAX_ATTEMPTS`.

---

## 6. Auth: who owns which channel

| Channel | Primary | Fallback |
| --- | --- | --- |
| Email + password | Supabase Auth | local accounts (`local` mode) |
| Email code (OTP) | server → Brevo/SMTP | Supabase mailer |
| Google | Supabase OAuth | Firebase |
| Phone OTP | server → Twilio / 2Factor (SMS or voice) | Firebase Phone Auth |
| Session for API calls | server-signed app-session token (`scs1.…`, HMAC from `APP_SESSION_SECRET`) | — |

`signInWithGoogle()` switches provider automatically at three points (pre-flight
probe, failed click, redirect returning `?error=…`); a deliberate cancel is
never retried (`src/lib/oauthErrors.ts`).

**There is no public demo login.** `/api/dev-login` is gated by `!IS_PROD` *and*
by `DEV_TEST_EMAIL`/`DEV_TEST_PASSWORD`; the demo school is reached only through
the server-granted `/api/demo/*` flow described in §4, and it never mints an
account against the real database.

---

## 7. AI layer

- Text chain configured by `AI_PROVIDER_ORDER`, default `groq,nvidia,gemini,freeai`.
  Image requests use Groq → Gemini → free.ai → NVIDIA while preserving that
  configured provider subset (`src/server/aiProvider.ts`). Keys are server-side only.
- Routes: `/api/ai/chat`, `explain-question`, `weakness-analysis`,
  `progress-report`, `smart-revision`, `study-content`, `/api/ai/status`, plus
  free.ai proxies (`tts`, `image`, `translate`, `study`).
- **`src/server/aiResponse.ts` shape-guards every JSON-returning route.** If the
  model returns prose, a refusal or truncated JSON, the route serves a
  data-derived local fallback plus an honest `note` — never a 200 with
  `undefined` fields (that once crashed the parent dashboard).
- Budget/usage is claimed per route and logged (`012_ai_usage_log.sql`).

---

## 8. Views and roles

`AppView` (in `src/context/AppContext.tsx`) is the single route union — **53
views** across four portals plus the platform-admin console:

- **Student / learner** — dashboard, study (Explore · Meri Study), revise, pyq,
  test-series, cbt-engine, cbt-live, test-result, ncert (NCERT Hub), syllabus,
  doubt-chat, chat, history, bookmarks, daily-goals, ai-tools, mind-maps,
  analytics, friends, study-groups, forum, book-store.
- **Teacher** — teacher-portal (8-tab desk), teacher-batches,
  teacher-create-question, teacher-create-test, teacher-doubts,
  teacher-marketplace, **seller-panel**.
- **Parent** — parent-mirror, parent-reports, parent-link, parent-tests.
- **Institution** — institution-portal (campus console, owns the whole window),
  institution-batches, institution-students, institution-faculty,
  institution-tests, institution-attendance, institution-timetable,
  institution-settings, institution-public-profile, institution-join-requests.
- **Public / signed-out** — institutes (`?view=institutes`), institute-profile
  (`?view=institute-profile&ins=<id>`), tos, privacy, contact, refund.
- **Platform admin** — admin-console: 6 areas / 14 modules — Overview, People
  (users & roles, institutes, family & links, listing approvals), Learning
  (curriculum, question bank, test studio, study library), Communications
  (notices), Operations (store & payments, review moderation, action audit),
  Insights (platform analytics, system health). Demo access is granted through
  `/api/platform-admin/demo-access` (env list ∪ grants table), not a console tile.

Heavy views are `React.lazy` + `Suspense`. Student and institution/teacher
surfaces are deliberately separate components with separate shells; the theme
follows the role (teaching designation → teacher theme, principal/non-teaching →
institution theme).

**A crash is contained to one screen.** `src/components/layout/ViewErrorBoundary.tsx`
wraps the rendered view (keyed on `currentView`), so a screen that throws shows a
compact in-place notice with "Try this screen again" / "Go to my dashboard" and
the sidebar, navbar and demo strip keep working. The global
`layout/ErrorBoundary.tsx` is still there for provider-level failures, but it
should no longer be reachable from a single view. `assertCleanScreen()` in the
sweep utilities fails on the contained fallback (`[data-testid="view-error"]`)
exactly as it fails on the global copy, so the boundary can never hide a bug.

**The demo strip follows the lens everywhere.** `DemoLensBar`
(`aria-label="Demo role"`) is mounted in the shared shell *and* in the faculty
and campus consoles — those two replace the chrome, so without it the
Principal/Teacher lens was a one-way door (no role switch, no "Exit demo").
While a lens is active, `readDemoTable()` is non-null and every demo read is
answered in the browser; the block-filtered redirect that corrects a view for a
NEW role is silent, so switching lens does not greet the visitor with a
"that screen stayed locked" notice.

---

## 9. Security model

- **RLS everywhere.** Migrations `003`–`096` tighten policies: anon holes closed,
  staff scoped to their institution, chat delivery guarded, profiles write
  grants narrowed, demo rows tagged and isolated.
- **`service_role` is server-only.** The server warns loudly and returns an
  explicit `503` from the endpoints that need it (test scoring, password reset,
  OTP account lookup) rather than pretending to succeed.
- **Dev/debug text is gated, not deleted.** `src/lib/userFacingError.ts`
  (`displayError`, `userFacingMessage`, `forViewer`) strips dev-facing strings
  for real visitors; `src/lib/devTextHidden.test.tsx` enforces it.
- **Path filter** denies `.env`, `.git`, keys/certs, `.map`, `server.*`,
  `Dockerfile`, `.terraform`, and (prod) `.ts/.tsx`.
- **Rate limiting** on `/api/` by verified account plus a high shared-IP safety
  ceiling (anonymous requests use a lower IP budget); auth/AI retain their
  own stricter per-route limits. Expired entries are evicted without clearing
  other users' budgets. Set `REDIS_URL` for a shared store across instances.
- **Uploads** go client-direct to the storage provider; the server mints a
  presigned URL and records usage (`storage_objects`, `storage_usage_for()`),
  returning `503 LEDGER_UNAVAILABLE` rather than uploading unmetered.

---

## 10. Tests

`vitest.config.ts` runs the suite — **346 files / 3,681 tests** at v2.1.7 —
and `vitest.audit.config.ts` is the narrower audit profile. Beyond unit tests
there are behavioural suites that boot the real provider and click through a
portal for every role (`src/lib/__tests__/roleClickThrough.test.tsx`), which is
the guard against "no dead buttons, no session-token errors".

Run before any handoff:

```bash
npx tsc --noEmit     # type gate
npx vitest run       # behaviour gate
npm run build        # prod build gate
npm run check:schema # migrations apply cleanly, twice, on a fresh DB
npm run check:demo-purge
```

See `docs/VERIFICATION_2026-09-17.md` for the last *recorded* run; the counts
above are the v2.1.6 run.

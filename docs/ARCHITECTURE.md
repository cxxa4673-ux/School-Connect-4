# Architecture — School-Connect

> How the pieces fit together, and **why** each boundary exists.
> Companion docs: `docs/INFRASTRUCTURE.md` (deploy/env), `CLAUDE.md` (rules for
> agents editing this repo), `SECURITY.md` (threat model).

---

## 1. The stack

| Layer | Choice |
| --- | --- |
| UI | React 19 + TypeScript, Vite 6, Tailwind 4 (`@tailwindcss/vite`) |
| Routing | **No react-router.** `src/App.tsx` switches on `currentView` from context |
| State | One provider: `src/context/AppContext.tsx` |
| API | Express 4 inside `server.ts` (dev server + production server + Vercel function) |
| Data | Supabase (Postgres + Auth + Storage), with a localStorage-only fallback |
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
server.ts                  The whole Express app: middleware chain + ~50 routes.
                           Bundled by esbuild for prod (dist/server.cjs).
src/server/                Server-side helpers extracted out of server.ts:
                           aiProvider, aiResponse, appSession, authCore,
                           firebaseAuth, firebaseStorage, parentLink, queue,
                           smsSender, supabaseMint, rate/timeout, logger.
src/services/              The ONLY place that talks to a backend:
                           dataService, authService, phoneAuthService,
                           aiService, freeaiService, uploadService,
                           parentLinkService, institutionService,
                           offlineSync, notificationService.
src/lib/                   Pure helpers (config, storage, validation, phoneE164,
                           userScope, profileName, userFacingError, …) + unit tests.
src/context/AppContext.tsx One global provider: session, profiles, all collections.
src/components/            Views grouped by area (dashboard, study, pyq, chat, …).
src/types.ts               Shared domain types.
supabase/migrations/       Numbered SQL migrations — schema + RLS policy history.
public/                    landing.html (standalone marketing page), sw.js (PWA),
                           setup*.sql helpers.
api/index.mjs              Vercel serverless entry: imports the pre-bundled app.
scripts/                   Schema-drift + chat-schema audits, provider mocks.
```

---

## 3. Request lifecycle

### Development (`npm run dev` → `tsx server.ts`)

One process, port 3000 (or `$PORT`). Express owns the port and mounts Vite in
**middleware mode**, so `/api/*` hits Express while every other path is
transformed live by Vite (HMR included). `vite.config.ts` sets
`server.host: '0.0.0.0'` and `allowedHosts: true` so proxied preview hosts work.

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

---

## 5. Data flow

```
component → AppContext (state + effects) → dataService → Supabase | localStorage
```

- **`src/services/dataService.ts` is the only data gateway.** Components never
  import the Supabase client.
- `TABLE_MAP` maps collection keys → real table names (`tests`, `questions`,
  `test_attempts`, `chat_channels`, `chat_messages`, `profiles`, …).
- **Column mapping** converts camelCase ↔ snake_case and sends only columns that
  exist, so a stale client cannot 400 a live deployment.
- **Read-only views**: migration `004_restrict_question_answers.sql` revoked
  table-level SELECT on `questions`; the client reads a view that omits answer
  columns and writes to the base table. Scoring happens server-side
  (`POST /api/tests/:testId/submit`), which is what makes the CBT engine
  cheat-resistant.
- **Soft delete**: `tests`, `questions`, `marketplace_items`, `chat_messages`
  carry `deleted_at` (migration 009); reads filter it.
- **Offline**: `src/services/offlineSync.ts` queues actions while offline and
  replays them on reconnect with `BASE_DELAY * 2^(attempts-1)`, capped and
  bounded by `MAX_ATTEMPTS`. `writeStatus` + `cacheManager` surface pending
  writes in the UI.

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
never retried (`src/lib/oauthErrors.ts`). There is **no demo login** in
production: the `/api/dev-login` route is gated by `!IS_PROD` *and* by
`DEV_TEST_EMAIL`/`DEV_TEST_PASSWORD` being set.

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

`AppView` (in `src/context/AppContext.tsx`) is the single route union — roughly
40 views across four portals:

- **Student** — dashboard, study, revise, pyq, test-series, cbt-engine,
  cbt-live, test-result, ncert, syllabus, doubt-chat, chat, history, bookmarks,
  daily-goals, ai-tools, mind-maps, analytics, friends, study-groups, forum,
  marketplace.
- **Teacher** — teacher-portal, batches, create-question, create-test, doubts,
  marketplace.
- **Parent** — parent-mirror, parent-reports, parent-link, parent-tests.
- **Institution** — portal, batches, students, faculty, tests, settings.

Heavy views are `React.lazy` + `Suspense`. Legal pages (`tos`, `privacy`) are
reached as `?view=` routes.

---

## 9. Security model

- **RLS everywhere.** Migrations `003`–`029` tighten policies: anon holes closed,
  staff scoped to their institution, chat delivery guarded, profiles write
  grants narrowed.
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
  other users' budgets.

---

## 10. Tests

`vitest.config.ts` runs the suite (107 files / 1153 tests as of 2026-09-17),
`vitest.audit.config.ts` is the narrower audit profile. Beyond unit tests there
are behavioural suites that boot the real provider and click through a portal
for every role (`src/lib/__tests__/roleClickThrough.test.tsx`), which is the
guard against "no dead buttons, no session-token errors".

Run before any handoff:

```bash
npx tsc --noEmit     # type gate
npx vitest run       # behaviour gate
npm run build        # prod build gate
```

See `docs/VERIFICATION_2026-09-17.md` for the last recorded result of all three.

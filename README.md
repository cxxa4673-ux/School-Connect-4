# School-Connect

SaaS education ecosystem with a CBT test engine, PYQ bank, Gemini AI weakness
tracker, and dual Independent + Institution portals.

## Quick start

```bash
npm install
npm run dev        # http://localhost:3000
npm run lint       # tsc --noEmit
npm test           # vitest unit tests
npm run build      # production build
```

### ⚠️ Going LIVE — read this (keep source private)

- **Always deploy the PRODUCTION build**: `npm run build` then `npm start`
  (`NODE_ENV=production`; the server also reads `PORT` from env). Never point a
  public host at `npm run dev`.
- The **`/download`** and **`/download/file`** routes are **DEV-ONLY and off by
  default**: they return `404` unless BOTH `NODE_ENV !== "production"` AND
  `ENABLE_SOURCE_DOWNLOAD=true` hold, so no one can pull your source through
  them. (The old `/download/zip`, `/download/school-connect-final.zip` and the
  in-app "Download Project ZIP" button no longer exist as routes at all — those
  URLs just fall through to the SPA shell like any other unknown path. Verified
  2026-09-12: in production the shell is served, no archive exists, and
  `.env`, `.git/*`, `server.ts`, `dist/*` and traversal probes are denied.)
- **Remember:** any website's client bundle (HTML/JS/CSS) is technically readable
  by anyone via DevTools — that's normal for a browser app. Your real secret
  source (server.ts, Supabase `service_role`, `.env`, migrations) never ships to
  the browser.

## Two operating modes

**Demo mode has been removed.** There is no `?demo=1` auto-login, no seeded demo
student, and no "preview the demo dashboards" button: every visitor — locally and
in production — signs in with a real account (Google, email or mobile OTP).

What remains is a **storage mode**, decided purely by whether a backend is
configured (`src/lib/config.ts`):

| Mode | When | What it means |
| --- | --- | --- |
| `supabase` | `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` are set at **build** time | Real accounts, cross-device sync, Supabase Google OAuth |
| `local` | either variable is empty | No backend: accounts and data stay in that one browser, Google falls back to Firebase (if `VITE_FIREBASE_*` is set). The console logs a warning on boot. |

**Google sign-in never depends on one of them.** `signInWithGoogle()` routes to
Supabase OAuth when the project has Google enabled and to Firebase otherwise,
switching automatically at three points: a pre-flight provider probe, a failed
click, and a redirect that comes back with `?error=…`. A deliberate cancel is
never retried. See `src/services/authService.ts` and `src/lib/oauthErrors.ts`.

Because these are `VITE_` variables they are baked in when the bundle is built,
so setting them **after** a deploy does nothing until you rebuild. On Vercel:
Settings → Environment Variables → add both → **Redeploy**. See
`docs/DEPLOY_CHECKLIST.md`.

## Project map

- `server.ts` — Express + AI routes + security middleware
- `public/landing.html` — public marketing landing page: one self-contained
  file (Tailwind Play CDN + vanilla JS, no build step). It lives in `public/`,
  so it ships with the app and is served at **`/landing.html`** in dev and in
  production. It reuses the app's own design tokens (dark slate surfaces,
  blue-600 primary, the indigo→purple→pink brand gradient) and links to the
  app's real pages — `Sign in` → `/`, and the legal pages →
  `/?view=tos` / `/?view=privacy`.
- `src/lib/config.ts` — env reading + mode detection
- `src/services/` — auth, data, and AI service layers
- `src/context/AppContext.tsx` — global state
- `supabase/migrations/` — Postgres schema + RLS
- `docs/README.md` — index of every doc (start here)
- `docs/ARCHITECTURE.md` — how everything fits together
- `docs/AI_PROVIDER_CHAIN.md` — the AI provider fallback chain: Groq → Gemini
  → NVIDIA (build.nvidia.com) → free.ai; keys, ordering, and NVIDIA live-model tracking
- `docs/AI_STUDY_TOOLS.md` — the AI Study Tools on the AI Tools page: prompt
  templates over free.ai's `/v1/chat/`, and how Subject/Level follow the student
- `docs/INFRASTRUCTURE.md` — production setup for hosting, DB/auth, storage,
  email, payments, analytics, error tracking, domain, AI provider
- `CLAUDE.md` — project instructions for AI coding agents
- `supabase/migrations/004_restrict_question_answers.sql` — anti-cheating: restrict
  answer columns from the client; server-side evaluation

## Dev-only test login
Set `DEV_TEST_EMAIL` / `DEV_TEST_PASSWORD` in `.env.local` (git-ignored) for a
quick local login. These are **SERVER-SIDE only** (no `VITE_` prefix), so they are
never baked into the client bundle. The client only calls `/api/dev-login` in a
**development build** (`import.meta.env.DEV`), and the server endpoint itself is
gated by `!IS_PROD`. **These must NOT be set in production** (including the server
env) — leaving them unset disables the feature automatically.

## Security notes

- All AI keys stay **server-side**.
- Rate limiting, security headers, prototype-pollution guard, and sensitive-file
  blocking are enabled on the server.
- Never put the Supabase `service_role` key in client code or `.env` exposed to
  the browser — use only the anon key there.

### Dev vs Production API keys (IMPORTANT)

Text AI routes use a fallback chain — Groq first, then NVIDIA
(build.nvidia.com), Gemini, and free.ai — configured with `AI_PROVIDER_ORDER` in
`.env`. Image questions use Groq → Gemini → free.ai → NVIDIA instead; providers
that cannot read images are safely skipped. For NVIDIA, `NVIDIA_MODEL=auto`
selects a safe text-chat model from the live server-side catalogue; a pinned
model is also automatically recovered once when NVIDIA retires it (unless
`NVIDIA_AUTO_MODEL=false`). See `docs/AI_PROVIDER_CHAIN.md`.

Before a production deploy, generate a **separate** API key per provider from a
dedicated **production** project/key — do not reuse the dev/testing keys. If a dev key ever leaks, your production users will be
unaffected. Similarly, use separate Supabase projects (and Sentry DSNs) for dev
and prod, and keep `ALLOWED_ORIGIN` / `CORS_ORIGIN` pointed at your real domain
in production.

---
## Session log — 2026-09-08 (branch `arena/01a0815d-school-connect-4`)

Today's work (vs earlier sessions, which built auth, demo-isolation and the
test engine): fixed audit items **#1–#34** (fake names/numbers/years, demo
content leaking to real users, blind parent-link, phantom negative marking),
re-ran the full suite (**tsc clean · vitest 479/479 · vite+esbuild PASS**),
smoke-tested the dev server (OTP send→verify round-trip creates a real
account), and recorded three fresh-audit fixes (honest chat attachments, no
fake institution phone, per-test marking scheme). Details in
`docs/reports/FIXES.md`; handover state in `docs/reports/HANDOFF.md`.
Historical session reports live in `docs/reports/` — see `docs/README.md`.

---
## Session log — 2026-09-10 (branch `arena/01a08b04-school-connect-4`)

Added an **AI provider fallback chain**: the six AI routes no longer call Gemini
directly. They call `generateWithFallback()` (`src/server/aiProvider.ts`), which
tries **NVIDIA (build.nvidia.com) → Gemini → free.ai** in the order set by
`AI_PROVIDER_ORDER`, and returns the first provider that answers. A failing
provider is skipped (never a 500); if all fail, each route keeps its existing
honest local fallback. New: `NVIDIA_API_KEY` / `NVIDIA_MODEL` /
`NVIDIA_VISION_MODEL` / `AI_TIMEOUT_MS` env vars, a model-picker helper
(`scripts/nvidia-models.mjs`), a richer `/api/ai/status` (chain, active
provider, redacted last errors), and 17 tests for the chain. Docs:
`docs/AI_PROVIDER_CHAIN.md`. Verified: **tsc clean · vitest 610/610 ·
vite+esbuild build PASS · dev + built server smoke-tested against a mock
OpenAI-compatible endpoint.**

---
## Session log — 2026-09-10 (AI Study Tools, branch `arena/01a08b04-school-connect-4`)

Added **AI Study Tools** as the main section of the AI Tools page: a tool
picker (Explain, Note Taker, Summary, Flashcards, Quiz, Step-by-Step Solve,
Exam Questions, Formula Sheet, Mnemonics, ELI5), Subject / Level / Language
selects and a topic box, with the answer rendered as rich text (LaTeX +
markdown-lite), interactive MCQ cards, or flip-cards that save into the
student's deck.

Subject and Level are **derived, never hardcoded**: they come from the signed-in
user's profile (`subjects`, `standardClass`, `targetExam`) and their syllabus
chapters, and the student can add their own (persisted per account). The call
goes to a new `POST /api/freeai/study` route, which turns each tool into a
prompt template over free.ai's `/v1/chat/` (qwen7b) — free.ai has no native
study-tools endpoint. JSON tools get one retry and degrade to text rather than
showing an empty screen. 30 new tests, docs in `docs/AI_STUDY_TOOLS.md`.
Verified: **tsc clean · vitest 640/640 · vite + esbuild build PASS · route
smoke-tested (text, JSON, 400 validation, graceful fallback).**

---
## Session log — 2026-09-10 (later): making AI failures honest

The "Sunen" (TTS) button failed with our own generic string, which hid the real
cause. Fixing it turned into a sweep of the same defect everywhere an AI call
could fail without saying why:

- **TTS** — `server.ts` pinned `FREEAI_BASE` to `https://api.free.ai` and ignored
  `FREEAI_BASE_URL`, so the proxies hit a host they were never pointed at. The
  base is now lazy/overridable; model and voice come from `FREEAI_TTS_MODEL` /
  `FREEAI_TTS_VOICE`; failures answer 502 with the upstream reason in `detail`
  (e.g. `free.ai 402: insufficient tokens for tts model`).
- **Deadlines** — `freeaiFetch` had no timeout at all (`FREEAI_TIMEOUT_MS`,
  default 45s, answers 504). On the client, one shared helper
  (`src/services/requestDeadline.ts`) bounds every AI call: 120s for a study
  tool (the server retries once), 60s elsewhere, and turns a dead network into
  "Server se connect nahi ho paya (fetch failed)" instead of the browser's own
  "fetch failed".
- **Stale answers** — hitting Generate again left the first request in flight;
  whichever resolved last won. `AIStudyTools` now aborts the previous request
  (and on unmount), and a cancellation is silent, not an error.
- **Silent failures** — PYQ "AI Breakdown", the parent AI Guard report and the
  post-test weakness diagnostic all logged to the console and showed the student
  nothing. Each now states why; the diagnostic result is recorded on the attempt
  as `aiAnalysisError` and the result screen says the score is unaffected.
- **Quiz quality** — duplicate options are dropped with `answerIndex` re-pointed
  at the surviving copy, and a repeated question is skipped.

New tests: `freeaiService` (9), `freeaiStudyService` (5), `aiService` (8), plus
dedupe cases in `freeaiStudy` (23). **679 tests pass, tsc clean, build clean.**
Verified live against a mock upstream: TTS 200 `audio/mpeg`, stalled upstream →
504 in 1.02s with the reason, quiz/notes/flashcards end to end.

Open item, unchanged: the ten tool names are a sensible catalogue rather than a
verified copy of free.ai's, because the screenshots never reached the sandbox.

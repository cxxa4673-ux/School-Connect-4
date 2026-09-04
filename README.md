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
- The **`/download`** route, `/download/zip`, and `/download/school-connect-final.zip`
  are **DEV-ONLY** (the in-app "Download Project ZIP" button too). In `production`
  they return **404**, and the button is compiled out — so **no one can download
  your source** through them. Verified: with `NODE_ENV=production`, all of these
  return `404` while the SPA still serves.
- The ZIP is **token-protected in dev** (`SCHOOL_CONNECT_ZIP_TOKEN`, or a random
  per-start token) so a stray public dev server can't be scraped easily.
- **Remember:** any website's client bundle (HTML/JS/CSS) is technically readable
  by anyone via DevTools — that's normal for a browser app. Your real secret
  source (server.ts, Supabase `service_role`, `.env`, migrations) never ships to
  the browser.

## Two operating modes

The app runs in **demo mode** out of the box (all data in localStorage, no
backend needed). To enable a real backend with accounts and cross-device sync,
copy `.env.example` → `.env` and fill in your **Supabase** URL + anon key and
**Gemini** API key. See `docs/ARCHITECTURE.md` for the full guide.

## Project map

- `server.ts` — Express + Gemini AI + security middleware
- `src/lib/config.ts` — env reading + mode detection
- `src/services/` — auth, data, and AI service layers
- `src/context/AppContext.tsx` — global state
- `supabase/migrations/` — Postgres schema + RLS
- `docs/ARCHITECTURE.md` — how everything fits together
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

Before a production deploy, generate a **separate** `GEMINI_API_KEY` from a
dedicated **production** Google AI Studio project/key — do not reuse the
dev/testing key. If a dev key ever leaks, your production users will be
unaffected. Similarly, use separate Supabase projects (and Sentry DSNs) for dev
and prod, and keep `ALLOWED_ORIGIN` / `CORS_ORIGIN` pointed at your real domain
in production.

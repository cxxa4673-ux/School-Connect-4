# CLAUDE.md

Project instruction file for AI coding agents (Claude Code, Cursor, Copilot, etc.)
working on **School-Connect**. Read this before making changes.

## What this is

A SaaS education platform for competitive-exam prep (JEE / NEET / SSC / UPSC /
CBSE). React 19 + TypeScript + Vite frontend, Express backend, Gemini AI
(server-side), Supabase (optional behind a localStorage fallback).

## Critical: TWO operating modes

The app auto-detects its mode. **Never hardcode env reads in a component.**

| Mode | Trigger | Auth | Data |
|------|---------|------|------|
| **supabase** | `VITE_SUPABASE_URL` **and** `VITE_SUPABASE_ANON_KEY` are set | Real (Supabase Auth) | Supabase tables (localStorage = cache) |
| **local** | neither is set (default) | Demo (validated email+password shape) | localStorage only |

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

## Commands

```
npm install      # install deps
npm run dev      # dev server http://0.0.0.0:3000
npm run lint     # tsc --noEmit type-check
npm test         # vitest unit tests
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
   + `WRITABLE_COLUMNS` in `src/services/dataService.ts`

## Routing / nav

- `src/App.tsx` is the router (switch on `currentView` from context). No react-router.
- Lazy-load heavy views with `React.lazy` + `Suspense`.
- `src/components/layout/*` holds Navbar, Sidebar, MobileBottomNavigation,
  NotFoundView, EmptyState, LegalPages, ErrorBoundary.
- The floating AI bot (`ConnectAIAssistant`) is intentionally **not mounted** in
  chat views (`doubt-chat`, `chat`, `teacher-doubts`) — see `App.tsx`.

## Chat / UI conventions

- Chat has a WhatsApp-style look (dark wallpaper, green/`#005c4b` own bubbles,
  dark `#1f2c34` other bubbles, small round avatars in the sidebar).
- Keep the header/filter controls: `Messages`, `ID: <schoolConnectId>`,
  `Add Teacher`/`Add Student`/`Add Parent`, `All Chats`, role filter tabs.
- Mobile overflow is guarded in `src/index.css` (`overflow-x: hidden`).

## Security (don't weaken)

- Server denies `.git`, `.env`, `.key`, `.pem`, `.crt`, `.map`, `server.*`,
  `Dockerfile`, `.terraform`, and (prod) `.ts/.tsx/.tsbuildinfo`.
- Rate limiter evicts oldest expired IPs (never clears the whole map).
- `Cache-Control: no-store` on `/api/*`.
- Global `ErrorBoundary` prevents blank white screens.

See `docs/ARCHITECTURE.md`, `docs/INFRASTRUCTURE.md`, and `SECURITY.md` for depth.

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
- Gate before handoff: `tsc --noEmit`, `npx vitest run` (479), `npm run build`,
  dev-server smoke (`/api/health` + OTP round-trip).

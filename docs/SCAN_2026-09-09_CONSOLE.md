# Full-Website Scan — 2026-09-09 (console + line-by-line)

Branch: `arena/01a086f3-school-connect-4` · Base: `ee5c0b6` (main, PR #31)
Method: gates (`tsc`, `vitest`, `vite build`, `npm audit`) → live dev-server
smoke tests → full-app jsdom render sweep (31 renders: every view ×
student/parent/teacher/institution_admin + CBT empty states + logged-out
login, with populated lists, spying `console.error`/`console.warn`) →
line-by-line read of `server.ts` (auth/limiter/AI/upload routes), `AppContext`,
`authService`, `dataService`, `CBTTestEngine`, `PYQExplorer`, `AuthForm`,
`DoubtChatSystem` send path, `StudyContext`, `ThemeContext`, clients
(`supabase`/`firebase`/`serverAuth`), `public/sw.js`, `index.css`,
`vercel.json`, `Dockerfile`.

## Baseline (before fixes)

- `tsc --noEmit`: 0 errors · `vitest run`: 541/541 (46 files) ·
  `vite build`: PASS · `npm audit`: 0 vulnerabilities
- Render sweep: 31/31 views render real content, 0 crashes,
  **0 console.error / console.warn** — the React render layer is clean.
- Prior audits' fixes re-verified intact (admin password reset, devOtp
  prod-guard, single Sentry error handler, ID formats, delete flow).

## Bugs found and fixed (13)

### P0 — broken in production (Supabase mode)

| # | Bug | Evidence | Fix |
|---|-----|----------|-----|
| 1 | CBT submit sent **no auth header** → `/api/tests/:id/submit` (behind `requireSupabaseAuth`) answered **401** on every Supabase-mode submit → user always saw "We could not score this attempt". Local mode masked it via the local-scoring fallback. | Live `curl` → 401; every sibling caller (AI, PYQ… no — AI, marketplace, parent-link, upload) already used `authJsonHeaders()`; these two did not. | `CBTTestEngine.tsx` submit now sends `await authJsonHeaders()`. |
| 2 | PYQ answer check sent **no auth header** → `/api/pyq/check` 401 → "Answer check failed (HTTP 401)" for every Supabase-mode user. | Same live 401 proof. | `PYQExplorer.tsx` now sends `await authJsonHeaders()`. |

### P1 — console errors / update breakage

| # | Bug | Evidence | Fix |
|---|-----|----------|-----|
| 3 | **Server console**: 3× `ERR_ERL_KEY_GEN_IPV6` ValidationError stack traces on **every boot** (dev-login + 2 OTP limiters used raw `req.ip` in custom keyGenerators; also lets IPv6 clients bypass limits). | Boot log. | All custom keys + `aiBudgetKey` now route through `ipKeyGenerator()`. Boot is clean; limiter counting re-verified live (`RateLimit-Remaining` 4→3→2, cooldown + limiter layered correctly). |
| 4 | **Browser console**: `[sw] Failed to cache app shell` on every visit + worker stuck in "waiting" forever (updates never activate) — `cache.addAll()` listed `/manifest.json`, which does not exist, and `addAll` is all-or-nothing. | `public/` has no manifest; nothing references one. | Dropped the entry; install is now per-file (`Promise.allSettled`) and always calls `skipWaiting()`. |
| 5 | SW served `/` + `/index.html` **cache-first** → returning users get stale HTML pointing at deleted hashed chunks after a deploy ("Failed to fetch dynamically imported module"). | Strategy review. | Navigations/documents are **network-first** (cached to the shell cache, not the API cache); hashed JS/CSS stay cache-first. |
| 6 | SW `queueForSync` answered failed POSTs with fake `{ok:true}` 202, while **nothing ever registers** the `sync-requests` tag — offline auth/submit calls looked successful and the write sat in IndexedDB forever. | `grep sync-requests src` → zero hits. | Honest `{ok:false, offline:true, queued:true}` 503. |

### P2 — correctness / consistency

| # | Bug | Fix |
|---|-----|-----|
| 7 | CBT marks badges hardcoded `+4.0` / `-1.0` even for teacher papers with `negativeMarks: 0` (same dishonesty class as the earlier F1, reversed). | Badges render `(activeTest.marksPerQuestion ?? 4)` / `(activeTest.negativeMarks ?? 1)`. |
| 8 | Reset-password form accepted `length ≥ 6`, but the server enforces `validatePassword` (8+ chars, letter + digit) → weak passwords passed the form then failed confusingly at the API. | Form uses `validatePassword(newPassword)`. |
| 9 | Local-path `timeSpentSeconds` could go negative on timer expiry (server path already clamped). | `Math.max(0, …)`. |
| 10 | `hover:bg-slate-850` / `hover:bg-slate-750` generated **no CSS** — the shades were plain `:root` vars, but Tailwind v4 only emits utilities for `@theme` keys (verified absent from `dist/*.css`; hover fills silently vanished). | Added `@theme { --color-slate-850/750 }`; utilities now generate and still flip via the `html.light` var overrides. |

### P3 — robustness (cheap insurance)

| # | Bug | Fix |
|---|-----|-----|
| 11 | `questions[currentIdx]` unguarded — a paper shrinking mid-attempt would white-screen on `undefined.id`. | `?? questions[questions.length - 1]` fallback + guarded `currentResp`. |
| 12 | `handleJumpToQuestion(idx)` had no bounds check. | Integer/range guard. |

## Regression tests

New `src/lib/__tests__/consoleScanFixes.test.ts` (13 tests): auth-header
presence + `authJsonHeaders` Bearer/plain behaviour, `ipKeyGenerator` usage,
SW install/fetch honesty, badge/scheme, reset policy, `@theme` shades.

## Gates after fixes

`tsc --noEmit` **0 errors** · `vitest run` **554/554 (47 files)** ·
`vite build` **PASS** (slate-850/750 utilities confirmed in `dist/*.css`) ·
`npm audit` **0 vulnerabilities** · dev-server boot **clean** (no
ValidationErrors) · smoke (`/api/health`, OTP send→cooldown→limiter layering,
submit/pyq 401-without-token, `sw.js` 200) **PASS**.

## Still operator-side (unchanged, not code)

No Supabase/Firebase/AI keys in this environment, so Supabase-mode and AI
routes are verified by code + contract only (same standing limitation as all
prior scans). Deploy checklist unchanged: apply migrations through `019`,
set `REDIS_URL` on serverless, make the `uploads` bucket PRIVATE.

# Full-website sweep — 2026-09-09 (second pass)

Follow-up to `SCAN_2026-09-09_CONSOLE.md`. Triggered by a production report:
**same Gmail → student signup, then parent signup → account came out as
role=student with the parent's name.** That bug is fixed here (F1), and the
whole repo was re-swept line-by-line for anything else genuine.

**Honest count: 5 fixed + 2 noted.** The codebase has already survived several
hardening passes, so most vectors came back clean — each is listed below with
its evidence instead of inventing bugs to hit a number.

Gates after all fixes: `tsc --noEmit` 0 · vitest **49 files / 567 tests pass** ·
`npm run build` PASS · API 404s return JSON · dev-server smoke clean.

---

## 1. Code maps (what links to what)

### 1.1 Signup / confirm / profile flow (the reported bug's neighbourhood)

```
AuthForm (src/components/auth/AuthForm.tsx) ── signup() ──┐
AuthForm (src/components/AuthForm.tsx) ── signUpWithEmail()┤
                                                          ▼
                                    src/services/authService.ts
  signup(): validate → [supabase: pending-conflict gate] →  supabase.auth.signUp
                                                                ├─ session+user → ensureProfile → profile row
                                                                ├─ user, no session → PARK sc_pending_signup → needsConfirmation
                                                                └─ identities:[] → accountExists (+ clear pending)
  verifyEmailOtp() / signin() → ensureProfile(userId, email, metadata)
                                  ├─ name = resolveProfileName(pending-name gated to email,
                                  │                            metadata-name, stored-name)
                                  └─ role = metadata role (server kept FIRST attempt's)
```

F1's mechanism: attempt #2 overwrote `sc_pending_signup` (name B) while
Supabase kept attempt #1's metadata (role=student) → confirmed account mixed
both. The parked name was also applied by `ensureProfile` with no email check.

### 1.2 Client → server API matrix (all cross-checked, multiline-aware)

Every client `fetch('/api/…')` resolves to a defined route. Previously
"suspicious" entries that turned out to exist (multi-line `app.post(` defs the
naive grep missed): `POST /api/uploads`, `POST /api/marketplace/purchase`.

| Client call | Server route | Auth | Verdict |
|---|---|---|---|
| `/api/auth/send-login-otp`, `verify-login-otp` | same | limiter + OTP caps | OK |
| `/api/auth/forgot-password`, `verify-otp`, `reset-password`, `resend-verification`, `check-verified` | same | limiter / OTP caps | OK |
| `/api/auth/phone-session`, `google-session`, `google-check` | same | limiter | OK |
| `/api/auth/delete-account/*`, `DELETE /api/auth/account` | same | session + owned-contact + OTP caps + single-use permit | OK |
| `/api/auth/diagnostics` | same | — (safe readout) | OK |
| `/api/tests/:id/start` | same | none (public by design, no answers, `is_public` guard) | OK |
| `/api/tests/:id/submit` | same | session + limiter | OK |
| `/api/pyq/check` | same | session + limiter | OK |
| `/api/uploads` (multipart) | same | session | OK |
| `/api/uploads/signed` | same | session | OK |
| `/api/marketplace/purchase` | same | session + buyer-email match + limiter | OK |
| `/api/parent-link/request`, `/respond` | same | session + caller-is-parent + limiter | OK |
| `/api/ai/chat|explain-question|progress-report|study-content|weakness-analysis` | same | `requireAiAuth` + budget | OK |
| `/api/freeai/image|translate|tts` | same | `requireAiAuth` + budget | OK |
| `/api/public-config`, `/api/health` | same | public | OK |
| `/api/auth/login|logout|me|refresh` | **none** | — | Dead callers in deleted `authCookies.ts` (F2) |

Server-only routes nobody calls: `GET /api/ai/status`, `POST
/api/ai/smart-revision`, `GET /api/admin/overview` (RBAC'd; frontend uses
RLS-scoped reads instead), `GET /download[/file]` (env-gated,
`!IS_PROD && ENABLE_SOURCE_DOWNLOAD`), `POST /api/dev-login` (`IS_PROD` → 404).

### 1.3 View inventory (single-state router, no react-router)

40/40 `ALL_APP_VIEWS` (`src/lib/viewRoute.ts`, `satisfies`-checked against the
`AppView` union) have a render case in `src/App.tsx`; unknown views fall to
`default: <NotFoundView/>`; `?view=` is validated by `isAppView` before use.
Every `setCurrentView('…')` literal resolves to a handled case. No blank-screen
path found.

### 1.4 Env map

All `import.meta.env.VITE_*` reads: Supabase URL/anon/bucket, Firebase ×6,
Sentry DSN, Analytics key+provider. Two were undocumented → added to
`.env.example` (F3). `VITE_GEMINI_API_KEY` was declared but read by nothing
(the browser-side Gemini fallback was removed for key-leak reasons) → decl
removed (F5). `npm audit --omit=dev`: **0 vulnerabilities**.

---

## 2. Findings fixed (5)

### F1 — Same-email signup mixed two identities (the reported bug) — FIXED
- **Files:** `src/services/authService.ts`, `src/components/auth/AuthForm.tsx`,
  `src/components/AuthForm.tsx`
- **Mechanism:** see §1.1. `signup()` parked `{email,name}` on every attempt
  with no identity check, no TTL, no email scoping; `ensureProfile` applied the
  parked name to whichever account hydrated next.
- **Fix:** parked payload now carries `role`/`accountType`/`at` + 24h TTL; a
  fresh parked signup blocks a retry with a different name/role
  (`alreadyPending` → "finish the first signup, or sign in"); identical retries
  stay idempotent; confirmed duplicates clear the payload; pending applies only
  to its own email; payload is consumed on verify/signin/signup success;
  `signUpWithEmail` (second signup door) enforces the same guard; both forms
  route `alreadyPending` to the confirm screen without clobbering the first
  attempt's credentials.
- **Tests:** `src/lib/__tests__/pendingIdentity.test.ts` (9 — incl. the exact
  student→parent scenario); `demoAccounts.test.ts` rewrite of the old
  overwrite-assertion to the new contract. Full suite green.

### F2 — Dead cookie-auth layer calling non-existent endpoints — REMOVED
- **File (deleted):** `src/server/authCookies.ts` (383 lines)
- **Evidence:** repo-wide grep (all `.ts/.tsx/.mjs/.js/.json`, incl. tests)
  found **zero** importers; `server.ts` never wires `handleLogin /
  handleLogout / handleRefresh / handleGetMe`; its client fns
  (`loginWithCookie`, `refreshAccessToken`, …) called `/api/auth/login|logout|
  refresh|me`, which exist nowhere (§1.2). Pure dead code that would 404 if
  ever invoked.
- **Verification:** `tsc` 0, 567 tests pass, build PASS after deletion.

### F3 — `.env.example` undocumented two live client vars — FIXED
- `VITE_ANALYTICS_PROVIDER` (read in `src/lib/config.ts`, default `none`) and
  `VITE_SUPABASE_STORAGE_BUCKET` (read in `src/lib/config.ts`, default
  `uploads`) added with comments.

### F4 — Demo OTP mint used `Math.random` — HARDENED
- **File:** `src/lib/localOtp.ts` (`issueLocalCode`)
- The store backs real gates with TTL + 5-attempt caps; mints now use
  `crypto.getRandomValues` with a `Math.random` fallback for ancient runtimes.
- **Tests:** `src/lib/__tests__/localOtp.test.ts` (4: format, uniqueness,
  namespace isolation, attempts, expiry).

### F5 — Stale `VITE_GEMINI_API_KEY` type declaration invited a key leak — REMOVED
- **File:** `src/vite-env.d.ts`. Nothing reads the var (verified); the
  browser-side Gemini fallback was deliberately removed because a `VITE_` key
  ships in the JS bundle. Decl replaced with a comment pointing at the
  server-side `GEMINI_API_KEY`.

---

## 3. Genuine but intentionally left (2)

- **N1 — Unused server endpoints** (`GET /api/ai/status`, `POST
  /api/ai/smart-revision`): harmless, authenticated + budgeted, likely future
  surface. Left in place.
- **N2 — `offlineSync` TODO ("notify user about failed sync"):** unreachable —
  all four queue conveniences (`queueTestSubmission`, `queueChatMessage`,
  `queueBookmark`, `queueProfileUpdate`) have zero callers, so the
  drop-after-5-tries path cannot run. Logged here; no fix needed until the
  queue is actually fed.

---

## 4. Vectors swept and closed with evidence (no bug)

- **Rate limiting "anomaly"** — 429-on-2nd-request was the 5-bucket exhausted
  by 7 prior tries; limiter correctly runs before the cooldown handler, and the
  cooldown body (`{ok:false, Please wait Ns}`) is distinct. Live-verified.
- **`/api/uploads` 404?** No — `POST /api/uploads` exists (multiline def).
- **`/api/marketplace/purchase` 404?** No — exists, authed, buyer-email
  matched, rate-limited.
- **Delete-account brute force?** No — session + owned-contact + `consumeOtp`
  5-attempt cap + single-use permit; password path likewise gated.
- **Test paper leak via public `/start`?** No — no answer columns, `is_public`
  + `deleted_at` guards.
- **XSS via KaTeX `dangerouslySetInnerHTML`?** No — executed render tests:
  `<img onerror>`, `\href{javascript:…}`, `\includegraphics{http}` all inert
  (payload survives only as escaped MathML annotation text).
- **Broken view links / blank screens?** No — §1.3, all 40 handled + default.
- **Missing PWA assets?** No — `/manifest.json`, `/local/avatar.png` refs
  exist only in tests; `/login-illustration.png` ships; nothing references a
  manifest.
- **`target=_blank` tabnabbing?** No — all 8 anchors carry `rel`.
- **Listener/interval leaks?** No — all 6 component listener sites and all 11
  interval sites have cleanup; rest are app-lifetime singletons.
- **`JSON.parse` crashes on corrupt storage?** No — all 27 client sites and all
  server sites guarded (try/catch + shape validation).
- **Hardcoded secrets / password in storage or logs?** No — PEM helper takes
  an env key; no `setItem` password; logs use redacted identifiers.
- **Weak randomness elsewhere?** No — salts use WebCrypto-first, parent-link
  ids use `randomBytes`, remaining `Math.random` is display/correlation ids.
- **API 404s swallowed by SPA fallback?** No — live curl: unknown `/api/*`
  returns JSON `{error: Not Found}` for GET and POST.
- **`/download` source leak / dev-login in prod?** No — both `IS_PROD`-refused;
  download additionally needs `ENABLE_SOURCE_DOWNLOAD=true` and excludes all
  real env files.
- **Stale `VITE_FIREBASE_SENDER_ID`?** No — only appears in a comment as the
  canonical typo example; all six real Firebase vars are declared and read
  consistently.

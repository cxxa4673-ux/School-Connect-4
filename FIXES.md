# School-Connect — Fix Log

## 2026-09-08 — Supabase database linter: performance round

**Branch** `arena/01a08249-school-connect-4`

**Input:** two database-linter dumps, observed 2026-09-08 — 18:15 UTC
(security WARNs) and 18:29 UTC (performance WARNs + INFOs). Both were captured
against the live project **before** migrations `015_fix_security_linter.sql`
and `20260912100002_questions_safe_security_invoker.sql` (was `016_questions_safe_security_invoker.sql`) were applied — repo HEAD already
fixes the whole security half (0011 search_path, 0024 always-true RLS, 0025
bucket listing, 0028/0029 definer grants, questions_safe view). The performance
half was not addressed anywhere, so this round adds migration
`supabase/migrations/017_database_linter_performance_fixes.sql`.

### What the 18:29 UTC report contained
- **0003_auth_rls_initplan (WARN × 43)** — every policy compares columns to a
  bare `auth.uid()` call, so the JWT is re-read once **per row**. Supabase's own
  lint (splinter `lints/0003`) flags any policy whose text contains
  `auth.uid()` etc. unless the deparsed expression shows `select auth.uid()`.
- **0009_duplicate_index (WARN)** — `idx_bookmarks_user` (011) is byte-for-byte
  the same index as `idx_bookmarks_user_id` (base migration).
- **0001_unindexed_foreign_keys (INFO × 12)** — `created_by` / `updated_by`
  (added in 010, FK → auth.users) have no covering index on the six shared
  tables.
- **0005_unused_index (INFO × 23)** — see decision below.

### Fix — `017_database_linter_performance_fixes.sql`
1. **RLS initplan (0003):** re-creates **all 63 policies** that call
   `auth.uid()` — the 43 flagged ones **plus the 20 that 015 introduced**
   (same bare-call shape inside their role subqueries; the very next advisor
   run would have flagged those too). Every call becomes `(select auth.uid())`,
   an uncorrelated subquery Postgres hoists into an InitPlan evaluated once per
   statement. Semantics are untouched — same roles, same USING/WITH CHECK
   logic, same anon escape `OR auth.uid()::text IS NULL`.
2. **Duplicate index (0009):** dropped `idx_bookmarks_user`; kept
   `idx_bookmarks_user_id`.
3. **FK coverage (0001):** added the 12 missing `idx_<table>_created_by` /
   `idx_<table>_updated_by` indexes.

### Decisions
- **0005 unused_index → keep all.** Project decision (user): the INFO rows are
  not safe to mass-drop — e.g. `idx_questions_test_id` backs the
  `questions.test_id ON DELETE CASCADE`, and most of the rest sit on hot paths
  whose query traffic didn't fall inside the advisor's usage window. No indexes
  were removed beyond the proven duplicate.
- **0029 (toggle_message_reaction) → stays SECURITY DEFINER + EXECUTE to
  authenticated.** RLS lets only the message *sender* UPDATE a row, but any
  channel participant toggles reactions — the function needs definer rights and
  already pins `search_path`, revokes PUBLIC/anon, validates channel
  membership, and touches only `reactions`. Supabase docs treat this as the
  "intentional" case (Option 3): if you want a zero-finding dashboard, dismiss
  that one finding for the object.
- **Leaked-password protection** (18:15 report) is an Auth **dashboard**
  setting (Authentication → Security), not SQL — enable it there.

### Verified (scratch Postgres via PGlite, Postgres 16)
Ran the **real linter SQL** from supabase/splinter against the full setup
script (base → 014 → chat → 015 → 016 → 017):

| Check | Result |
|---|---|
| 0003 rows before 017 | exactly **63** (43 + 20 from 015) |
| 0003 rows after 017 | **0** |
| 017 re-run | clean (idempotent) |
| 0009 duplicate bookmarks index | 1 index remains (`idx_bookmarks_user_id`) |
| 0001 FK covering indexes | all 12 present |
| RLS behaviour spot-checks | own-row insert OK, other-user insert denied, staff gate enforced, anon flashcards/forum escape intact, EXPLAIN shows `InitPlan` |
| Reaction RPC (0029) | participant toggles OK; non-member rejected |

Also appended the missing `chat realtime/columns`, `015`, `016`, `017` sections
to `supabase/dashboard_setup.sql` (and mirrored to `public/dashboard_setup.sql`)
so a **fresh** SQL-editor project gets the same state as the migration history.

### Apply on the live project
1. Push/run migrations in order: `015` → `016` → `017` (fresh projects: re-run
   the full `dashboard_setup.sql`).
2. Enable Leaked Password Protection (Auth → Security).
3. Optional: dismiss the intentional `toggle_message_reaction` finding (0029)
   in the dashboard Security Advisor.
4. Rerun the advisors — security and performance lists should both be empty.

---

Branch `arena/01a0788f-school-connect-4` · 2026-09-06
Companion to `BUG_REPORT.md` (the audit that found these).

## 2026-09-06 — Login channels + runtime config + scroll/delete verification

**User reports this round:**
1. sidebar + dashboard ek saath scroll hote hain, sidebar khatam hone ke baad khali jagah bachti hai → alag-alag scroll chahiye.
2. account delete: OTP/password verify + REAL background wipe + login page wapas (user demo account me pahunch gaya tha).
3. Login doctor: `Email OTP — BLOCKED (Brevo 401)` aur `Mobile OTP — configured nahi (Firebase Phone OFF)`.

**Root cause of #3 (and of half of #2):** the deployed browser bundle was built
**without** `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`, so the site ran in
LOCAL mode — accounts in localStorage, Google via Firebase, email OTP forced
through the server's dead Brevo key, and "delete" could only wipe this browser.

### R1 — Runtime public config (fixes LOCAL-mode deployments)
- New `GET /api/public-config` (server.ts): serves the **public** Supabase URL +
  anon key and Firebase web config from the server's own env. Never the
  service-role key, never provider keys (pinned by test).
- `src/lib/config.ts`: runtime override layer + `loadRuntimeConfig()`; build-time
  `VITE_*` values always win, the runtime layer only fills gaps.
- `src/main.tsx`: the app now boots `loadRuntimeConfig()` **before** the first
  render, so `getStorageMode()` / session restore see the final config.
- `src/lib/supabase.ts`: the client singleton rebuilds when the underlying
  credentials change instead of caching a null client forever.

Result: one build works in Supabase mode even when the `VITE_*` vars were
forgotten at build time (Vercel me `SUPABASE_URL` + `SUPABASE_ANON_KEY` hone
hi kaafi hain).

### R2 — Email OTP fallback via Supabase Auth ("Brevo 401" ab block nahi karta)
When the transactional provider (`EMAIL_PROVIDER`/`EMAIL_API_KEY`) fails or is
missing, the server now delivers OTP codes through **Supabase Auth's own
mailer** (`/auth/v1/otp`, `/auth/v1/recover`) and verifies them against
`/auth/v1/verify`:
- `/api/auth/send-login-otp` + `/api/auth/verify-login-otp` (`delivery: 'supabase'`)
- `/api/auth/forgot-password` + `/api/auth/verify-otp` + `/api/auth/reset-password`
  (recovery codes, one-time permit between the two steps)
- `/api/auth/delete-account/send-code` + `/verify-code`

The old unconditional `resetPasswordForEmail` double-send (two different codes
in two mails) was removed — exactly one mail per request now.
**Template caveat (console, not code):** Supabase → Auth → Email Templates →
*Magic Link* / *Reset Password* must contain `{{ .Token }}` for the 6-digit code
to be visible (modern default templates do). The login doctor now says this.

### R3 — Mobile OTP: provider chain + honest errors
- `sendSmsOtp` keeps Supabase → Firebase fallthrough (provider-off errors only)
  and adds the **reverse**: a Firebase-failed provider-off send now tries
  Supabase before dead-ending (covers Firebase-pinned deployments).
- When BOTH providers refuse, the error names both reasons + the exact console
  switch for each. (Enabling Phone auth itself remains a console action —
  Firebase → Authentication → Sign-in method → Phone + Blaze, ya Supabase →
  Authentication → Providers → Phone.)

### R4 — Login doctor updates
- Email channel: a rejected/missing provider **with Supabase configured** now
  reports `ok — <provider> → supabase fallback` instead of a false BLOCKED.
- LOCAL-mode banner mentions `/api/public-config` and the server-side vars.

### R5 — Scroll & delete verification (already shipped in this branch, now pinned)
- App shell (`h-screen` / `100dvh` + `overflow-hidden`), sidebar internal
  `overflow-y-auto overscroll-contain`, `<main>` scrolls independently —
  pinned by `appShellScroll.test.ts` + new Sidebar tests.
- Delete flow: email OTP (gmail hai to), phone OTP (number hai to), ya password
  — own-contact only; `DELETE /api/auth/account` hard-deletes every owned row
  across all tables, storage files, the profile row and the auth user
  (`admin.deleteUser`), then the app signs out to the **login page** (the
  "landed in a demo account" case was the LOCAL-mode build; demo auto-login no
  longer exists anywhere).

**Verified:** `npx tsc --noEmit` PASS · `npx vitest run` PASS (37 files, 460
tests) · `npm run build` PASS · live smoke test against a mock GoTrue
(`scripts/mock-gotrue.mjs`): send → `deliveredVia: supabase`, wrong code → 400,
right token → 200; forgot-password → Supabase recovery delivered; diagnostics →
`Email OTP … ok → supabase fallback`.

---


## Verification summary (what was actually run)

| Command | Result |
|---|---|
| `npx tsc --noEmit` | **PASS** |
| `npx vitest run` | **PASS** — 3 files, **29 tests** (was 14; +15 new) |
| `npm run build` (vite + esbuild) | **PASS** |
| `npm run dev` + curl (dev mode) | forgot-password / send-login-otp now **200** (were 500) |
| `node dist/server.cjs` + curl (prod mode) | OTP no longer in responses; guessed OTP → **400** |

Sandbox has no outbound internet (`curl https://google.com` → `000`), so anything that needs a
live Supabase round-trip is marked **[needs live Supabase]** — the code path and its error
contract were verified, the remote call itself could not be.

---

## A. Critical backend / data

### A1 — `require()` inside an ESM project ✅
`server.ts` now does a top-level `import { createClient as createSupabaseClient } from '@supabase/supabase-js'`.
Audit: `grep -n "require(" server.ts` → the only hit was the one at line 1649; there are no others.

**Verified (dev):** before → `[forgot-password] Error: ReferenceError: require is not defined`.
After:
```
$ curl -X POST localhost:3000/api/auth/forgot-password -d '{"email":"student@gmail.com"}'
{"ok":true,"emailSent":false,"message":"Reset code generated for student@gmail.com.","devOtp":"596496"}
$ curl -X POST localhost:3000/api/auth/send-login-otp -d '{"identifier":"student@gmail.com","channel":"email"}'
{"ok":true,"emailSent":false,...}
```

### A2 — Password reset never reset the password ✅
New module `src/server/authCore.ts` holds the logic with injected deps; `server.ts` wires it to the
Supabase Admin API (`auth.admin.listUsers` → `auth.admin.updateUserById`). The route now:
1. validates the OTP (`consumeOtp`),
2. resolves the auth user by email (404 if unknown),
3. **writes the new password**, and only then
4. burns the OTP, sends the confirmation email and answers success.
If the write fails → `502` and the code stays valid for a retry. No service key → `503`, never a
fake success.

**Verified (unit, real shipped function):** `src/server/__tests__/authCore.test.ts` —
*"lets the user log in with the NEW password (and not the old one)"* signs in with
`BrandNew456` → `ok:true`, and with `OldPass123` → `ok:false`. Plus: replay rejected, wrong OTP
leaves the password untouched, failed write keeps the code, unknown account → 404, expired code.

**Verified (dev, no service key):**
```
$ curl -X POST localhost:3000/api/auth/reset-password -d '{"email":...,"otp":"123456","newPassword":"BrandNew456"}'
http=503 {"ok":false,"error":"Password reset is unavailable: the server is missing SUPABASE_SERVICE_ROLE_KEY…"}
```
(Previously this answered `"Your password has been reset successfully!"` without doing anything.)

### A3 — OTP login: takeover + data loss ✅
**A3.1 leak.** `shouldExposeDevOtp({isProd, hasEmailProvider})` gates the debug echo: it is returned
only when `!IS_PROD && !EMAIL_API_KEY`. In production we `console.error(undeliverableOtpWarning(...))`
instead.

**Verified (prod build):**
```
$ NODE_ENV=production node dist/server.cjs
$ curl -X POST :3100/api/auth/forgot-password   → {"ok":true,...}            # no devOtp
$ curl -X POST :3100/api/auth/send-login-otp    → {"ok":true,...}            # no devOtp
$ curl -X POST :3100/api/auth/verify-login-otp -d '{"otp":"123456"}'
http=400 {"ok":false,"error":"Invalid code. (4 attempts remaining)"}
server log: [security] A login OTP was generated for victim@example.com but EMAIL_API_KEY is not
            configured … The code is NOT returned in the response.
```

**A3.2 wrong account.** `resolveLoginUser()` looks the identifier up in `profiles` first
(`getProfileByEmail` / `getProfileByPhone`), maps the row to the app's camelCase shape
(`mapProfileRow`) and returns `{user, existing:true}`. A fresh profile is created only when nothing
matches, and the response carries `newAccount` so the client can tell.

**Verified (unit):** *"returns the stored profile (mapped to camelCase) when the email exists"* —
`Priya@Gmail.com` → `id auth-uid-42, role teacher, schoolConnectId SC-TCH-3120`.
**Verified (dev, no backend to match against):** `{"ok":true,...,"newAccount":true,
"schoolConnectId":"SC-STU-3810"}` — note the ID is now 4 digits so `isValidIdFormat()` accepts it.
**[needs live Supabase]** for the "matched an existing row" path end-to-end.

### A4 — `tests` was missing four columns ✅
* `supabase/migrations/013_tests_missing_columns.sql` — adds `questions jsonb`, `author_id text`,
  `institution_id text`, `is_public boolean`, backfills pre-existing rows to public, indexes the two
  scoping columns.
* `dataService.ts` — `WRITABLE_COLUMNS.tests` now includes `questions, authorId, institutionId, isPublic`.
* `CBTTestEngine.tsx` — `safeQuestions()` defends against `undefined` anyway, and a question-less
  test renders "This test has no questions" instead of crashing.
* `AppContext.createTest()` now stamps `authorId / authorName / institutionId / isPublic`, which is
  what `filterScopedTests` reads — this is why real users saw zero tests.
* Bonus found while fixing this: `created_by`/`updated_by` are `uuid REFERENCES auth.users(id)`, so
  writing an app id like `user_stu_1` failed the whole upsert (22P02). `rowToDb` now only forwards
  values that are actually UUIDs (`isUuid()`).

**Verified:** `tsc` + build; the migration is idempotent SQL — **[needs live Supabase]** to apply.

### A5 — Scoring returned a confidently wrong score ✅
1. `getSupabaseRest()` now does what its comment says: `SUPABASE_SERVICE_ROLE_KEY` or `null`. The
   anon-key fallback (and the hardcoded key) are gone. A missing key logs a startup notice.
2. `/api/tests/:id/submit` answers a structured result on every path —
   `503 BACKEND_NOT_CONFIGURED`, `503 ANSWER_KEY_UNAVAILABLE`, `404 NO_QUESTIONS`,
   `500 EVALUATION_FAILED` — always with `evaluated:false` and a user-facing `message`.
3. `CBTTestEngine` no longer fabricates a score. `canScoreLocally()` returns true only when this
   client actually holds the answer key (demo/local mode); otherwise the attempt shows
   *"We could not score this attempt"* + Retry, and `submittedRef` is released so a retry works.

**Verified (dev):**
```
$ curl -X POST localhost:3000/api/tests/test_1/submit -d '{"responses":{}}'
http=503 {"evaluated":false,"code":"BACKEND_NOT_CONFIGURED",
          "message":"Server-side scoring needs SUPABASE_SERVICE_ROLE_KEY. Set it and retry."}
```
**[needs live Supabase]** for a scored round-trip.

*Also fixed (from the audit, same area):* `recordAiTokenUsage` upserted a fixed daily id while
migration 012 forbids UPDATE, so the per-user token cap never accumulated — it now inserts one row
per call. And the two error middlewares were merged: the first answered without `next()`, making the
Sentry handler dead code, so server errors were never reported.

---

## B. Onboarding / profile

### B1 — Welcome screen showed `aarav.sharma@gmail.com` ✅
Root cause: the verified profile was thrown away. `AuthForm` called `done()` and discarded the
`user` returned by `verifyEmailOtp` / `verifyLoginOtp` / `checkEmailConfirmedStatus`, so
`currentUser` stayed whatever was in localStorage (the demo profile).

New `AppContext.applyAuthResult(result)` sets `currentUser` + `isAuthenticated` and is now called by
all three paths. `registerAccount` also stores a provisional identity (real name/email, `SC-XXX-0000`
placeholder id) during the `needsConfirmation` step, so the verify/Welcome screens are correct before
a session exists. `signin()` falls back to `ensureProfile()` when the row is missing.

`OnboardingPage` already renders `{currentUser.email}` — it was simply being handed the wrong user.

### B2 — Independent Candidate class range ✅
`OnboardingPage` builds `classOptions`: Class 6→12 first, plus any extra non-class options
(Dropper / Graduate). Institution users keep their admin-configured batch list. `DEFAULT_CLASSES` in
`AppContext` was extended to `Class 6 … Class 12, Dropper Batch, Graduate / Other`.

### B3 — Sign-up name discarded / "Aarav Sharma" everywhere ✅
The name was persisted by `buildProfile()` but never reached `currentUser` (see B1) — that is now
fixed at the source. The hardcoded strings were replaced with real data:
`ParentDashboard`, `Navbar`, `Sidebar`, `SyllabusTracker`, `ConnectAIAssistant` (×2),
`DoubtChatSystem` → `AddTeacherModal`, `RoleSwitcherBottomSheet`, and the parent↔teacher channel
creator in `AppContext`. New `childDisplayName` in context derives the child's name from
`linkedChildIds` + the directories, falling back to `"your child"` / the user's own name.
The AI greeting is built from `currentUser.name` / `targetExam` and no longer claims a fake
"80% on your last mock test".

---

## C. Fake/seed data for new users ✅
Two causes, both fixed:
1. The account itself was wrong (B1/B3) — a new user was literally rendered as the demo profile,
   so Aarav's attempts were theirs.
2. Hardcoded stats. `StudentDashboard` now derives everything: `solvedPyqCount` and first-try
   accuracy from `testAttempts`, and a real `currentStreakDays` from completed `dailyGoals` dates
   (was literally `"6 Days"`, `"420"`, `"82% First-try accuracy"`, `"Best: 14 Days streak in July"`).
   With no activity these read `0 Days` / "Complete a daily goal to start your streak" /
   "No questions attempted yet".
`PerformanceTrendsAnalytics` already had a "No Test Attempts Logged Yet" empty state; it now
actually gets reached because the attempt list is the user's own.

## D. Redirect loop back to onboarding ✅
`needsOnboarding` was re-decided on **every** `onAuthStateChange` (token refresh, tab refocus,
reconnect), and the `catch` branch set it to `true` — so any transient profile-fetch failure dumped
an onboarded user back on the Welcome screen.

Now: completion is persisted per account (`sc_onboarded_<userId>`, written by `completeOnboarding`
and by `applyAuthResult`); a missing profile triggers `ensureProfile()` before concluding onboarding
is needed; and failures only log. Logging added on every branch:
```
[auth] session for priya@gmail.com: profile found, onboardingComplete=true
[auth] session for <uid>: no profile row yet, running ensureProfile()
[auth] profile unavailable; keeping the existing session state
[auth] no Supabase session (localSession=true)
```

## E. Layout & scroll
* **E1** — `App.tsx` shell is now `h-screen overflow-hidden flex flex-col`; the row below the navbar
  is `flex-1 min-h-0`, `<main>` owns `overflow-y-auto custom-scrollbar`, and the sidebar sizes with
  `lg:h-full` (was `lg:h-[calc(100vh-3.5rem)] lg:sticky lg:top-14`). Three independent scroll
  containers instead of one page scroll.
* **E2** — the `max-w-[1400px]` cap was what stopped the panel from growing. It now lives on the
  content and is lifted (`max-w-none`) when `isSidebarOpen` is false, so collapsing the sidebar
  expands the panel; the chat view is uncapped and `h-full` (its old `h-[calc(100vh-64px)]` was 8px
  off — the navbar is 56px).
* **E3** — chat padding trimmed from `p-1.5 sm:p-3 lg:p-4` to `p-0 sm:p-1.5 lg:p-2`.

**How verified:** `tsc` + `npm run build` pass and every touched module serves `200` from the dev
server. There is no browser in this sandbox, so the pixel result is **not** visually confirmed —
worth an eyeball in the preview.

## Extra (your request) — dev opens without asking for login ✅
`AppContext` auto-signs-in as the seeded demo student when `import.meta.env.DEV` is true:
```
[dev] auto-login as aarav.sharma@gmail.com — dev builds skip the login screen. Sign out to reach the login page.
```
It is statically compiled out of production builds, runs at most once per page load, and never
overrides a real Supabase/local session. It writes a real local session
(`authService.createLocalDevSession`) so the Supabase "no session" event on mount cannot immediately
sign the developer back out, and **Sign out still lands on the login page**.

---

## Files touched
`server.ts` · `src/server/authCore.ts` *(new)* · `src/server/__tests__/authCore.test.ts` *(new)* ·
`supabase/migrations/013_tests_missing_columns.sql` *(new)* · `src/App.tsx` ·
`src/context/AppContext.tsx` · `src/services/authService.ts` · `src/services/dataService.ts` ·
`src/components/auth/AuthForm.tsx` · `src/components/auth/OnboardingPage.tsx` ·
`src/components/test-engine/CBTTestEngine.tsx` · `src/components/dashboard/StudentDashboard.tsx` ·
`src/components/dashboard/ParentDashboard.tsx` · `src/components/layout/{Navbar,Sidebar,RoleSwitcherBottomSheet}.tsx` ·
`src/components/syllabus/SyllabusTracker.tsx` · `src/components/ai/ConnectAIAssistant.tsx` ·
`src/components/chat/{DoubtChatSystem,AddTeacherModal}.tsx`

---
---

# Round 2 — cross-device verification, Google sign-in, sign-up name

## 1. Laptop never noticed the email was confirmed on the phone

**What was wrong.** The verify screen had only two exits: type the 6-digit code, or press
*"I've clicked the link in my email"*. That button called `checkEmailConfirmedStatus()`, which
runs `supabase.auth.getUser()` — i.e. it reads **this device's session**. When the link is opened
on a phone, the phone gets the session and the laptop has none, so the check could only ever
return `confirmed: false`. Nothing was polling, and there was no `USER_UPDATED` listener. The
laptop therefore sat on the verify screen forever.

**What changed.**
* `server.ts` — new `POST /api/auth/check-verified { email }`. It asks Supabase's **admin** API
  about the *account*, not about the caller's session, so it reports the truth regardless of
  which device confirmed. Uses the GoTrue admin REST endpoint
  (`/auth/v1/admin/users?filter=<email>`) because `auth.admin.getUserByEmail()` does not exist in
  the pinned supabase-js version and `listUsers()` cannot filter by email. Returns only a boolean
  plus `createdAt` — never a user object or token. `503 SERVICE_UNAVAILABLE` without
  `SUPABASE_SERVICE_ROLE_KEY`; `400 MISSING_EMAIL` for a blank/invalid address.
* `src/services/authService.ts` — new `checkEmailVerifiedOnServer(email)`. A `503` or a network
  failure returns `{ available: false }`, which callers must treat as *"unknown"*, never as *"no"*.
* `src/components/auth/AuthForm.tsx` — while `mode === 'verify_email'`, the credentials typed at
  sign-up are kept in a ref and the screen polls the endpoint every 5 s for up to 3 minutes. The
  moment the account is confirmed, **this** device signs itself in with those credentials and
  lands on the dashboard — no re-entry, no re-signup. If no password is available (user arrived
  from a blocked login) it moves to the sign-in screen instead. A live banner shows
  *"Waiting for you to confirm on your other device… (Ns)"*. Polling self-terminates on
  success, on timeout, and when the backend is unavailable — it does not spin forever.
* The manual *"I've clicked the link"* button is now cross-device aware too: it tries the
  same-device session first, then the backend, and finishes the login either way.

**Fallback preserved.** Without `SUPABASE_SERVICE_ROLE_KEY` the banner says automatic detection
is unavailable and the 6-digit code path still works exactly as before.

**How verified.** With `SUPABASE_SERVICE_ROLE_KEY` temporarily set to a dummy value so the route
reaches its lookup (the sandbox has no outbound network):
```
POST {}                          → HTTP 400 {"ok":false,"error":"MISSING_EMAIL"}
POST {"email":"not-an-email"}    → HTTP 400 {"ok":false,"error":"MISSING_EMAIL"}
POST {"email":"a@gmail.com"}     → HTTP 503 {"ok":false,"error":"SERVICE_UNAVAILABLE"}   (fetch failed)
```
Without the key the guard short-circuits first, so all three bodies return
`503 SERVICE_UNAVAILABLE` — confirmed on both `NODE_ENV=production node dist/server.cjs` and
`npm run dev`, which is the real deployed shape here (`grep -c SUPABASE_SERVICE_ROLE_KEY .env` → `0`).
Frontend `/` and `/dashboard` → `200`; the hashed JS bundle → `200` with a byte-identical md5 to
the file on disk, and all six new UI strings present in it.

> **Correction to an earlier claim.** A first "prod" run was started as `node dist/server.cjs`
> *without* `NODE_ENV=production`, so the server logged `[DEVELOPMENT]`, mounted the Vite
> middleware and answered `/assets/index-*.js` with the SPA fallback `index.html` (3,386 bytes
> starting `<!doctype html>`) instead of the 473,220-byte bundle. The `200` was real but proved
> nothing about the built output. Re-run with `NODE_ENV=production` → `[PRODUCTION]`, and the md5
> of the served bundle now matches `dist/assets/index-CIi0KeZU.js` exactly. `server.ts` only serves
> `dist/` when `NODE_ENV === 'production'` (line 2410).

---

## 2. Google sign-in spun forever — *"Encrypted OAuth 2.0 Handshake Active"*

**What was wrong.** `LoginPage` derived `isOAuthProcessing` **once**, from
`window.location.hash.includes('access_token=')` / `search.includes('code=')`, and nothing ever
set it back to `false`. The overlay could only disappear when `App.tsx` unmounted it after a
successful sign-in. The 12 s timer merely *appended* a small *"Return to standard sign in"* text
link — it never stopped the spinner, never cleared the loading state, never showed an error. So
whenever the token exchange did not complete, the spinner ran indefinitely. Provider errors were
invisible: nothing in the codebase read `error=` / `error_description=` / `error_code=`.

**What changed (`src/components/auth/LoginPage.tsx`).** The one-way flag is now a real state
machine — `oauthPhase: 'idle' | 'processing' | 'error'`:
* On mount, a provider error in the URL (`error` / `error_code` / `error_description`) is
  translated into a human message (`access_denied` → *"You cancelled the Google sign-in"*,
  `unauthorized_client` → *"Google sign-in is not enabled for this app yet"*, …) and shown at once.
* A hard **12 s timeout** now moves the phase to `error`: the spinner stops, the loading state
  clears, and a card appears with **Retry Login** and **"Use email & password instead"**.
* `clearOAuthUrl()` strips `code` / `access_token` / `id_token` / `error*` / `state` from the
  address bar, so a refresh cannot replay a single-use PKCE `?code=` back into the spinner.
  Retry reloads from the clean origin, which is the only correct way to restart the flow.

**What code cannot fix — configuration on your side.** The handshake itself fails for
environmental reasons, and no client-side change can repair these:
1. **Supabase → Auth → URL Configuration → Redirect URLs** must allowlist the exact origin you
   use. `signInWithGoogle()` sends `redirectTo: window.location.origin`, and Supabase only
   honours allowlisted URLs — otherwise it falls back to the Site URL or returns `?error=…`.
2. **Supabase → Auth → Providers → Google** must be enabled with a valid Client ID and Secret.
3. Third-party/iframe storage partitioning can block the session write, so `onAuthStateChange`
   never delivers `SIGNED_IN`.

After this change those cases produce a clear message and a retry instead of an infinite spinner.

**How verified.** `tsc --noEmit` clean; module served in dev with `oauthPhase`,
`readOAuthErrorFromUrl`, `clearOAuthUrl` and `OAUTH_TIMEOUT_MS` all present. **Not verifiable
here:** this sandbox has no browser and no outbound network, and an OAuth hash fragment is never
sent to a server — so the real Google round-trip cannot be exercised. Stated as a gap, not tested.

---

## 3. The name typed at sign-up was replaced by the Gmail name

**What was wrong.** `ensureProfile()` returned an existing `profiles` row **untouched**. When the
confirmation link is opened on a phone, that device has no `sc_pending_signup` payload, so it
built the row with `name: email.split('@')[0]` — the Gmail prefix. The laptop then read that row
back and displayed the Gmail name. Google sign-ins had the same problem in the other direction:
the real name in the JWT (`full_name`) was never read. There is no DB trigger creating profile
rows (only `trg_set_default_profile_role`), so app code is the only writer.

**What changed.**
* `src/lib/profileName.ts` *(new, pure, unit-tested)* — `isRealName`, `isAutoGeneratedName`,
  `emailLocalPart`, `resolveProfileName`, `shouldReplaceStoredName`, `nameFromUserMetadata`.
  Priority: **name typed at sign-up → OAuth provider name → an existing non-derived name →
  prettified email prefix**. `isAutoGeneratedName` recognises `aarav.sharma`, `Aarav Sharma`,
  `Aarav.Sharma` and `aarav_sharma` as the same email-derived placeholder.
* `ensureProfile(userId, email, userMetadata)` now **repairs** an existing row whose stored name
  is empty or an email-derived placeholder, when an authoritative name is available. A name the
  user already chose is never overwritten. The repair is best-effort: an RLS-denied UPDATE is
  logged and the stored name kept, so sign-in is never blocked.
* All five call sites now pass the auth user's metadata, so a Google sign-in picks up the real
  Google name.

**A second bug, in the wiring rather than the logic.** Adding the repair inside `ensureProfile`
was not enough, because both hydration paths short-circuited *around* it:

```ts
// authService.signin
const user = (await getProfileByUserId(data.user.id)) || (await ensureProfile(...));
//                                                        ^ never runs when a row exists

// AppContext.subscribeAuth
const profile = await getProfileByUserId(authId);
if (profile) { setCurrentUser(profile); ...; return; }   // returns before ensureProfile
```

`||` and the early `return` both skip `ensureProfile` whenever a profile row already exists — and
an existing row is *precisely* the cross-device case: the phone created it from the Gmail prefix
while the typed name stayed on the laptop. So the laptop would have kept showing the Gmail name and
the fix would have done nothing for the reported symptom.

Both sites now route every hydration through `ensureProfile`, which reads the existing row itself,
creates it from the pending payload when missing, and repairs a placeholder name in both cases. The
now-unused `getProfileByUserId` import was dropped from `AppContext.tsx`. The one remaining call is
inside `ensureProfile` itself, which is intentional.

**A bug the tests caught.** `shouldReplaceStoredName()` first compared against
`resolveProfileName()`, which prettifies `aarav.sharma` → `Aarav Sharma`. That would have
rewritten the row on **every sign-in** for anyone whose name legitimately matches their email
prefix. It now requires an *authoritative* source (typed name or OAuth metadata) before
overwriting. `src/lib/__tests__/profileName.test.ts` pins this.

**The repair write is a single-column UPDATE, not a full-row upsert.** The first version called
`upsertCollection('currentUser', [patched])`, which re-sends every writable column. But
`getProfileByUserId()` only hydrates a *subset* of the row — `bio`, `phone`, `city`, `rating`,
`totalRatings`, `bloodGroup` and `enrolledBatches` are all in `WRITABLE_COLUMNS.currentUser` yet
absent from the object it returns. That version depended on the server leaving payload-absent
columns alone, which is a behaviour this repair has no business relying on and which cannot be
exercised in this sandbox (no outbound network). It is now:

```ts
const { error } = await supabase.from('profiles').update({ name: betterName }).eq('id', userId);
```

Touching only `name` makes clobbering any other column structurally impossible.

**How verified.** `npx vitest run` → **51 tests / 4 files pass** (29 pre-existing + 22 new).
`tsc --noEmit` clean. The UPDATE itself is client-side and needs a real Supabase session, so it is
**not executed here** — this sandbox has no browser and no outbound network. What was verified is
that the statement is present in the served source and the built bundle.

---

## Round 2 verification summary

```
npx tsc --noEmit                    PASS
npx vitest run                      51 tests, 4 files — PASS (29 pre-existing + 22 new)
npm run build                       PASS  (dist/server.cjs 101.6 kb; bundle index-CIi0KeZU.js 473,220 B)
NODE_ENV=production dist/server.cjs [PRODUCTION] · check-verified → 503 · / and /dashboard → 200
                                    · bundle 200, md5 == disk, 6/6 new UI strings present
npm run dev                         [DEVELOPMENT] · check-verified → 503 · 5 changed modules → 200
                                    · served source grepped: AppContext getProfileByUserId( → 0,
                                      await ensureProfile( → 1; authService "||" fallback → 0
```

> `npm ci` fails in this repo because `package-lock.json` is out of sync with `package.json`
> (`recharts@3.10.1`, `@reduxjs/toolkit@2.12.0` and friends are missing from the lock file).
> Pre-existing, unrelated to these fixes. I installed with
> `npm install --no-package-lock` so the lock file was left untouched.

### New files
`src/lib/profileName.ts` · `src/lib/__tests__/profileName.test.ts`

---

---

# Round 3 — syllabus progress was leaking too (correction)

## What I got wrong

In the demo-data round I wrote that `syllabus`, NCERT resources and class/batch
labels were "shared curriculum reference content" and deliberately left them
alone. **That was wrong for `syllabus`.** `INITIAL_SYLLABUS` is two different
things glued together:

```ts
{
  id: 'ch_phy_optics',
  name: 'Ray Optics & Optical Instruments',   // <- curriculum (reference)
  weightagePercent: 8,                        // <- curriculum (reference)
  status: 'In Progress',                      // <- AARAV'S PROGRESS
  topics: [
    { name: 'Reflection & Spherical Mirrors', completed: true },   // <- AARAV'S
    { name: 'Refraction at Plane Surfaces & TIR', completed: true }, // <- AARAV'S
    ...
  ],
}
```

The seed carries `status: 'Completed'` on 3 chapters, `'In Progress'` on 3,
`'Needs Revision'` on 1, and **21 topics flagged `completed: true`**. A newly
registered user inherited all of it — and because the syllabus tracker, the
study-plan suggestions and the weak-topic analytics all read those fields, the
app would plan their preparation around somebody else's finished chapters. That
is exactly the "wrong decision from mixed data" failure mode.

## The other two were genuinely safe (verified, not assumed)

* `NCERTResource` — `src/types.ts` declares only `subject`, `standardClass`,
  `chapterNumber`, `chapterTitle`, `readTimeMinutes`, `keyPoints`,
  `importantFormulas`, `exemplarProblems`, `pdfDownloadUrl`. **No progress
  field exists on the type**, so there is nothing user-specific to strip.
* `DEFAULT_EXAMS` / `DEFAULT_CLASSES` — plain string arrays (`'JEE Main'`,
  `'Class 12'`, …). No per-user state.

## Fix

`resetSyllabusProgress()` in `src/lib/userScope.ts` — keeps the curriculum,
wipes the state:

```ts
chapters.map((chapter) => ({
  ...chapter,
  status: 'Not Started',
  topics: chapter.topics.map((t) => ({
    ...t,
    completed: false,
    lastRevisedDate: undefined,
    confidenceLevel: undefined,
  })),
}));
```

Pure, non-mutating. Deleting the chapters outright was rejected: it would empty
the syllabus tracker for every real user.

Wired in three places in `AppContext.tsx`:
* the `useState` initializer, so the first paint is already clean;
* the DATA ISOLATION effect, so switching user re-resets;
* storage moved to a per-user key (`syllabus_${id}`), because the rows now hold
  progress — the shared key would have handed the next user this user's
  completions.

The `deleteCurrentUserData` guest-reset path still restores `INITIAL_SYLLABUS`
unchanged, which is correct: it also resets `currentUser` to the demo profile,
so that session *is* a demo session.

## How verified

`npx vitest run` → **72 tests / 5 files PASS** (4 new). The new tests assert the
seed genuinely contains progress *before* asserting the reset removes it, so
they cannot silently pass against a seed that was cleaned separately:

```ts
expect(INITIAL_SYLLABUS.some((c) => c.status !== 'Not Started')).toBe(true);
expect(INITIAL_SYLLABUS.some((c) => c.topics.some((t) => t.completed))).toBe(true);
```

plus structure-preservation, non-mutation and nullish-input cases.
`tsc --noEmit` PASS · `npm run build` PASS · dev server serves
`resetSyllabusProgress` (userScope 1, AppContext 3) and the `syllabus_` scoped
key (2) · prod bundle retains the curriculum (`Ray Optics` → 4 occurrences).

Not exercised here: the browser-level tracker render. No browser in this sandbox.

---

## Still open (from `BUG_REPORT.md`, not in this request)
* **#8** `deleteCurrentUserData` misses the user-scoped `sc_*_${id}` keys, deletes nothing from
  Supabase, and re-upserts demo seed data (GDPR right-to-erasure).
* **#13** Password policy: `validatePassword` wants 8 chars + letter + digit, while
  `signup` / `updatePassword` / the reset endpoint accept 6. Left alone deliberately — changing it
  alters auth behaviour you didn't ask about. Say the word and I'll align everything on one policy.
* **#18** `.env` is tracked by git despite being in `.gitignore` (`git rm --cached .env`).

---

## Round 4 — "delete my data" deleted the demo seed, not the user's data

`deleteCurrentUserData()` removed only shared `sc_*` keys. Those belong to the
**demo** session. Real users own `sc_<key>_<uid>` namespaces, and none were
cleared — so the account survived intact while the demo seed was wiped. The
function then restored `INITIAL_TEST_ATTEMPTS` / `INITIAL_BOOKMARKS` /
`INITIAL_DAILY_GOALS` / `INITIAL_SYLLABUS` into memory, re-seeding the very data
the caller asked to delete.

**Fix.** A `SCOPED_COLLECTIONS` list (tests, testAttempts, questions, bookmarks,
dailyGoals, syllabus, studentSyllabusRecords, marketplaceItems, channels,
chatMessages) is cleared under `sc_<key>_<uid>` for a real user, or under
`sc_<key>` for a demo session. Plus `sc_currentAttempt`, `sc_onboarded_<uid>` and
`sc_currentUser`. The session is torn down via `signout()` — it owns the session
key and also ends the Supabase session, which a direct key removal would miss.

**Why this only surfaced now.** The isolation work moved real users onto
per-user keys. Scoping the read and write paths without scoping the cleanup path
turns a GDPR gap into a wrong-target deletion.

**Verified:** `tsc --noEmit` exit 0 · `npx vitest run` 72 tests / 5 files ·
`npm run build` PASS · dev server HTTP 200 · patch re-applied on a pristine
`origin/main` worktree (`41d7b4f`): apply PASS, tsc PASS, vitest 72/72.

---

# 2026-09-08 — audit items #1–#34 + fresh re-audit (branch `arena/01a0815d-school-connect-4`)

Earlier entries in this file cover auth/demo-isolation work. Everything below
landed today, each as its own commit, all pushed.

**Honesty fixes (fake → real):** #11 NCERT counts · #12 institution test stats
from attempts · #13 teacher batches (real names/counts, Assign-Drill prefill) ·
#14 booster/tutor prompts (no 'undefined'/'Physics' fallback) · #15 StudyHub
tabs/counts · #16 class-directory suggestions demo-only · #17 teacher subject
picker (validated, persisted) + fake batch name dropped · #18 teacher syllabus
records scoped to own batches (empty set sees nobody) · #19 marketplace
ownership (remove own items only) + file/link URL on publish · #20 faculty
routing (exact-subject DM, labeled reroute, loud failure; results surfaced) ·
#21 roster accuracy/tests/last-active from attempts (Attendance % + Percentile
columns removed) · #22 null-safe percentiles + real target-exam line · #25
chat header presence-aware · #28 PYQ exam filter added, years derived · #29
role-switcher real identities · #31 PYQ launcher real counts/chapters · #32
sidebar PYQ count badge, real institution, current-year AI copy.

**Consent/safety:** #23 blind direct parent-link removed (verified
request→accept is the only path) · #30 scripted chat replies demo-only · #33
link accept/decline awaited with busy+result UI · #34 change-password needs
current-password proof · #26 dead-button sweep (only the active OTP tab, now
disabled) · #27 timer storage re-validated (NaN-proof) · #24 real unread pills
+ sidebar total surfaced.

**Fresh re-audit (found + fixed today):** A. attachments without a real
file/link error out instead of posting stock photos/phantom PDFs/fake
durations/sample equations · B. dropped false '15,000+ PYQ' claim · C.
per-test marking scheme (`marksPerQuestion`/`negativeMarks`, JEE +4/−1
defaults; teacher papers `negativeMarks: 0`, server clamps 0–10).

**Verified:** `tsc --noEmit` exit 0 · `npx vitest run` **479/479 (39 files)** ·
`npm run build` PASS · dev smoke: `/api/health` 200, OTP round-trip OK.

---

# 2026-09-11 — "website apne aap logout ho jaata hai" (auto-logout loop) — branch `arena/01a091f2-school-connect-4`

**Reported console output (live site, after a deploy):**

```
[auth] no Supabase session behind the signed-in shell, tick 1/3
[auth] no Supabase session behind the signed-in shell, tick 2/3
[auth] server rejected this session (No local session) — signing out
Cross-Origin-Opener-Policy policy would block the window.closed call.
Cross-Origin-Opener-Policy policy would block the window.close call.
[auth] no Supabase session behind the signed-in shell, tick 1/3   ← loop restarts
```

## Root cause — two independent defects, one symptom

**(1) The signed-in shell and the session watchdog disagreed about what a
session IS.** A Google/phone (and email-OTP) sign-in whose server bridge could
not mint a Supabase token leaves the app signed in with a *device-only* session
(`sc_auth_session`, `mode:'local'`, no Supabase JWT). The boot effect restores
that session on purpose. The revalidation watchdog then asked
`revalidateSession()`, which answered `{valid:false, reason:'No local session'}`
— a true statement that is **not** a rejection — and after 3 ticks called
`hardSignOutDeadSession()`. The next load restored the same session, so the
visitor was logged out on a timer, forever. The "3-tick patience" never helped:
`noSessionTicks` lived in the effect closure, so every reload/focus storm reset
it, and `AppContext` even documented the two readings as opposites (the
`isAuthenticated` initializer said a `mode:'local'` session "is NOT
authentication" while the boot effect set `isAuthenticated = true` for exactly
that session).

**(2) `Cross-Origin-Opener-Policy` broke the Google popup, which is how users
kept landing in that state.** `helmet()`'s default sends
`Cross-Origin-Opener-Policy: same-origin` (this Express app also serves the
SPA), and `vercel.json` added a second COOP header on every route. COOP severs
the opener ↔ popup channel once the popup navigates cross-origin, so Firebase's
popup poller could not see the window (`…would block the window.closed call`)
and Google sign-in came back with no usable session.

## Fix

* **`vercel.json`** — COOP header removed. **`server.ts`** — helmet now sets
  `crossOriginOpenerPolicy: false` (documented inline; nothing here needs
  cross-origin isolation — COEP was already off).
* **`AppContext.tsx`** — an explicit `sessionBacking: 'supabase' | 'local' |
  'none'` (+ `isSessionDegraded`) records WHAT backs the signed-in shell, set in
  one place (`noteSessionBacking`) by every path that signs in or out.
  `confirmSessionIsDead()` now returns a THIRD verdict, `unsupported`, for "no
  Supabase session exists AND the shell is device-backed" — never `dead`. The
  watchdog answers `unsupported` with a background repair attempt instead of a
  sign-out; a genuine server rejection (deleted account, revoked JWT) or a
  session that vanished with nothing on the device still signs out exactly once.
* **Silent repair** — `upgradeLocalSessionToSupabase()` (authService) takes the
  still-persisted Firebase identity (`getPersistedFirebaseUser()`, new in
  firebaseClient, which waits for Firebase's own async storage read), posts a
  FRESH ID token to the existing bridge (`/api/auth/google-session` or
  `/api/auth/phone-session`) and exchanges the single-use magic-link token for a
  real Supabase session. Attempted at boot, on every watchdog tick (max 1/5 min)
  and from the new banner's "Connect now" button. On success supabase-js fires
  SIGNED_IN and the normal hydration path takes over.
* **No more half sessions** — the phone (`verifySmsOtp`) and email-OTP
  (`verifyLoginOtp`) paths now persist a device session via the shared
  `writeFallbackSession()` when the bridge mints nothing, matching Google;
  before, those users were signed in with *nothing* stored, so a refresh or a
  watchdog tick dropped them. `markSessionSupabaseBacked()` overwrites the marker
  whenever a real session hydrates, so a healthy session can never be re-read as
  device-only. `signout()` also ends the persisted Firebase identity, and
  `origin:'supabase-fallback'` markers are excluded from local mode's legacy
  any-password recovery path in `signin()`.
* **`SessionNoticeBanner`** (new, wired in `App.tsx`) tells a device-only session
  the truth — signed in, sync limited, retry button — instead of letting every
  server-backed feature fail mysteriously.

## Unchanged on purpose

Deleted-account detection still signs out (`getUser()` 401/403 → `dead`, not
`unsupported`), transient/network failures are still never fatal, INITIAL_SESSION
recovery and StrictMode double-mount behaviour are untouched.

**Verified:** `tsc --noEmit` exit 0 · `npx vitest run` **787/787 (70 files)** —
including the new `src/lib/__tests__/autoLogoutLoop.test.tsx` (12 tests: the loop
itself, the repair path, the still-works sign-out cases, and source-level guards
on both COOP headers so neither can be reintroduced silently) · `npm run build`
PASS.

---

## Follow-up: the two remaining ways the same logout came back

### 1. A replayed OAuth callback URL (`?code=` / `#access_token=`)

`LoginPage` cleaned the address bar, but only when `LoginPage` was mounted — i.e.
only while signed out. A user who came back from a Google redirect **with a
session** never rendered `LoginPage`, so `?code=…` stayed in the URL forever
(bookmarks, share links, and the service worker's `controllerchange` reload all
replay it).

What auth-js does with that URL is the problem: `_initialize()` sees a callback,
tries to exchange the code, the code is already spent, and the failure branch
returns **before `_recoverAndRefresh()`**. For the whole page lifetime the app
then has no `INITIAL_SESSION` event (`subscribeAuth` stays silent — the shell only
learns of the session from a manual `getSession()` read) and **no token
auto-refresh timer**. The JWT quietly ages out; the next `revalidateSession()`
tick reads "server rejected this session" for somebody who never signed out — the
exact log line this bug was reported with.

* **Fix:** `consumeOAuthCallbackParams()` (`src/lib/oauthErrors.ts`) removes every
  callback param from search *and* hash via `history.replaceState`, keeping the
  app's own params (`?view=…`, `?topic=…`) and `history.state` untouched, and
  stashes what it removed in `sessionStorage` (`sc_oauth_callback`, 5-minute TTL)
  so `readOAuthErrorFromUrl()` can still explain a `redirect_uri_mismatch` after
  the bar is clean.
* **Wiring:** a one-shot effect in `AppContext` runs it as soon as boot has
  decided a shell exists (`isAuthLoading === false && isAuthenticated`). While
  signed out `LoginPage` keeps doing its own cleanup, because it still needs the
  params for the handshake UI and the Firebase fallback.
* **Tests:** `src/lib/__tests__/oauthCallbackCleanup.test.ts` (9) — code/state
  removal, hash-token removal, "our own params survive", no-op on a plain URL,
  stashed error still readable, stashed `redirect_uri_mismatch` still readable,
  live URL wins over the stash, explicit args bypass the stash, plus a source
  guard that the effect stays behind both flags.

### 2. Diagnostics couldn't answer "sessions device-only kyun hain?"

The other three channels explained Google/Email/SMS sign-in, but the thing that
actually produces this bug report is the **bridge**: `mintSupabaseSession()` needs
`SUPABASE_SERVICE_ROLE_KEY`, and without it every sign-in returns
`supabaseTokenHash: null` — the browser keeps a device-only session, RLS/chat/
scoring fail, and the owner has no way to see why.

* **Fix:** a fourth channel, `session`, in `GET /api/auth/diagnostics`
  (`checkSessionChannel`, `src/server/authDiagnostics.ts`):
  no Supabase on the server → `missing-config` ("accounts browser-only");
  Supabase present but no service key → `missing-config` naming the exact env var
  and the Vercel path to set it; key present → verified with a **read-only** admin
  call (`GET /auth/v1/admin/users?per_page=1`), because a revoked, rotated or
  wrong-project key looks identical in the dashboard; Supabase unreachable →
  `unknown`, never a guess. The service key is never echoed back (asserted).
* **UI:** `GoogleLoginDoctor` renders it with a key icon and auto-opens when it is
  broken, so the live site answers the question in one click.
* **Tests:** 6 new cases in `src/lib/__tests__/authDiagnostics.test.ts` (36 total),
  and both branches were checked end-to-end against a running server.

**Verified:** `tsc --noEmit` exit 0 · `npx vitest run` **802/802 (71 files)** ·
`npm run build` exit 0 · `npm run build:vercel` exit 0.

---

## Follow-up 2: a circuit breaker, so no future trigger can loop again

Every fix so far removes one *trigger*. None of them stopped a new trigger from
producing the same visible symptom, because the symptom was never the trigger — it
was the repetition: signed in → tick → signed out → boot restores → signed in → …

So the decision to sign somebody out **without them asking** is now budgeted:
`src/lib/autoSignoutGuard.ts` allows **2 automatic sign-outs per browser per 30
minutes**.

* A genuine "this account was deleted" verdict still signs the user out
  immediately — that is budget entry one, and `deletedAccountLogout` behaviour is
  untouched (its tests still pass).
* The third automatic sign-out inside the window is **refused**: the device
  session is put up (`restoreLocalSession()`), `sessionBacking` becomes `local` so
  `SessionNoticeBanner` explains the limited sync, the verify clock backs off, and
  `attemptSessionUpgrade('signout-guard')` keeps trying to repair in the
  background. `console.error` says exactly what was refused and when automatic
  sign-out resumes.
* The budget resets **only on a server-confirmed healthy session**
  (`revalidateSession()` → `valid && !transient`). Deliberately *not* on
  hydration: a loop re-hydrates the same session on every boot, so resetting there
  would let the loop run forever. A transient/network answer is not proof either.
* Fails **open**: blocked or corrupt storage behaves as "no history", so the
  breaker can never trap someone in a signed-out state.

Audit that went with it — every `setIsAuthenticated(false)` in `AppContext` is now
either user-initiated (sign-out button, signup pending, account deletion, stale
demo artifact) or gated by the breaker (`hardSignOutDeadSession`). The remaining
automatic paths (subscribeAuth's "no session, no device fallback, no raw token")
fire only when there is genuinely nothing to restore, so they cannot repeat.

**Tests:** `src/lib/__tests__/autoSignoutGuard.test.ts` (9) plus a behavioural
test in `autoLogoutLoop.test.tsx` — *a rejection that keeps repeating cannot loop,
the budget runs out first* (three boots with the same "account is gone" verdict:
the first two sign out, the third refuses and keeps the degraded shell up).

**Verified:** `tsc --noEmit` exit 0 · `npx vitest run` **812/812 (72 files)** ·
`npm run build` exit 0 · `npm run build:vercel` exit 0.

# QA Report — Student role (`School-Connect-4`)

**Repo:** `School-Connect-4` @ `2dc220d` · branch `arena/01a09a24-school-connect-4`
**Role under test:** `student` (other roles only where a student can reach their UI)
**Date:** 2026-09-14
**Mode tested:** `local` / demo-data mode — no `.env` in the checkout, so `getStorageMode()` (`src/lib/config.ts`) returns `local` and the Express API in `server.ts` is still live (the Vite dev server proxies `/api/*`). Findings say explicitly which ones are local-mode-only vs mode-independent.

**Status: FIXED and merged clean onto the current `main` (`db6788e`), which moved twice while this work was open.** Parallel sessions landed the same role-guard idea upstream (`F2`), a password-label fix, an institution-bucket fix, a rate limiter and a `prefix denylist` for views — so the *interesting* part of this pass became the reconciliation itself: `main` ended the day with **three** different answers to "may this role open this view" (QA-STU-20), and one map in `src/lib/viewRoute.ts` is now the answer. Upstream copy is adopted where it is better, everything unique to this pass is kept, and the whole merge is documented in **§Reconciling with `main`** at the end.

Originally: **FIXED.** The first version of this file was a report only. On the follow-up turn I implemented the fixes — see **§✅ What I fixed** at the bottom for the per-finding change, the file it touched and the regression test that now pins it. **20 numbered findings; nothing open.** 16 produced a change in this branch — 15 of them pinned by a test that is new or extended here; only QA-STU-12 (the phone field) ships without one. Of the remaining four: 09 needed no separate change once the guard landed, 13 shipped in **upstream's better form** (a switch with a real producer instead of my deletion), 15 is deliberate product behaviour that must not be touched (its Hinglish copy is pinned by the repo's own tests), and 08 was **my own error** and is withdrawn rather than hidden. Rows 09 and 11 were over-stated by me and are restated below, with the real half fixed. Findings 17, 18, 19 and 20 were found *while merging* — 18 is a Critical regression that would have broken every AI call over 30 s, and 20 is the reason the role guard now lives in exactly one module.

Every claim below is either (a) read from the source at the cited `file:line`, or (b) reproduced with Vitest+jsdom through the project's own QA harness (`src/lib/__tests__/sweepUtils.tsx`).

> **Which tree the line numbers point at.** The findings in §🔴/§🟠/§🟡 cite **`2dc220d`**, the commit the sweep was run against, so a number there may sit a few lines off after `main` moved — each finding also names the function or string to search for, which is the durable anchor. §✅ What I fixed and §Reconciling with `main` cite the **shipped** tree (`db6788e` + this branch) and were re-checked against it.

---

## Baseline (so you know what was already green)

| Gate | Command | Result |
|---|---|---|
| Types | `npx tsc --noEmit` | ✅ 0 errors |
| Repo test suite | `npx vitest run` | ✅ **90 files / 1030 tests passed** (701 s) — includes the project's own `viewCoverageSweep` (every role × every view × every button click) and `bugSweep` |
| Build | `npm run build` | ✅ `tsc` + vite build + esbuild server bundle, exit 0 (~43 s) |

Because the repo already ships a click-through sweep, "button does nothing / dead link / `href="#"` / error-boundary text" came out **clean** on the surfaces it covers — I did not re-litigate those; see *Verified good*.

> **How to read this file now.** Each finding keeps its original **Suggested fix:** line from the report pass — that was the *recommendation*, written before any code changed. What actually shipped is **§✅ What I fixed** near the end; where the two differ (QA-STU-04's key, QA-STU-05's both-ends fix, QA-STU-06's pinned sentence, QA-STU-14's single listener instead of per-component `onError`, QA-STU-15 not being "fixed" at all), the fix section says why.

## Findings summary

| # | Severity | Area | One line | Status |
|---|---|---|---|---|
| 01 | 🔴 Critical | Permissions / buttons | No role check on URL-driven navigation: a student can open the **teacher question composer and hit "Publish to Question Bank"**, plus 10 other teacher/institution/parent views | ✅ fixed + tested |
| 02 | 🟠 Major | Login/session | Password policy contradicts itself in the same form (min 6 in two places, min 8+letter+digit live hint and server rule); signup submit is not blocked, so students get a late red error | ✅ fixed + tested |
| 03 | 🟠 Major | Login/session | Local-mode `updatePassword()` enforces **no** policy → a 5–6 char / letter-only password is accepted and works on next sign-in | ✅ fixed + tested |
| 04 | 🟠 Major | API/backend | `POST /api/auth/forgot-password` and `POST /api/auth/resend-verification` have **no rate limiter** (their siblings do), and the resend route passes Supabase's error text through → account-existence oracle | ✅ fixed |
| 05 | 🟠 Major | Forms / API | 10 MB client cap vs `express.json({limit:'10mb'})` → a "valid" 8–10 MB image dies with a raw HTML 413 body pasted into the AI chat error bubble | ✅ fixed |
| 06 | 🟠 Major | AI / content honesty | With no AI provider configured, an uploaded question image gets a fabricated "📸 [Image Received & Analyzed] … 1. Concept Identification 2. Governing Formula 3. Step-by-Step Approach" reply | ✅ fixed |
| 07 | 🟠 Major | Dashboard / data | The demo institution ("Apex Science Academy", `inst_apex_1`) is left in a **real** student's `sc_institution` bucket forever (the UI itself showed the account's own org — corrected below) | ✅ fixed + tested |
| ~~08~~ | — | Signup / onboarding | ~~Onboarding step 2 asks a student nothing~~ — **my error**: step 2 does collect Target Exam + Class for students | Ↄ withdrawn |
| 09 | 🟡 Minor | Permissions | `?view=` for a foreign portal root left a blank panel — **mostly a jsdom transition artifact**; the card + redirect make it moot | Ↄ restated + fixed |
| 10 | 🟡 Minor | Notifications | Notification prefs live in one device-global key (`sc_notification_prefs`) while every other user bucket is per-user → shared-device bleed | ✅ fixed + tested |
| 11 | 🟡 Minor | Logout / privacy | Sign-out leaves **demo** rows in the shared `sc_*` buckets; the real account's own writes were already scoped — except `currentExam` / `activeChannelId`, which were not (I over-stated this originally) | Ↄ restated + fixed |
| 17 | 🟡 Minor | Login/session (found while reconciling with `main`) | A refused `?view=` left the **address bar** advertising the foreign portal and stacked a history entry per attempt (the state guard never changed `currentView`, so the URL-sync effect never re-ran) | ✅ fixed + tested |
| 20 | 🟠 Major | Permissions / navigation (found while merging) | `main` carried **three different answers** to "may this role open this view" — a prefix denylist (`canAccessView`), a per-role allowlist (`isViewAllowedForRole`) and three hand-copied `Set`s in `App.tsx` — and its own comment admitted popstate used one while the correction effect used the other | ✅ consolidated + tested |
| 19 | 🟡 Minor (background jobs) | `jobQueue.flush()` returned "flushed" while a job sat in its retry backoff (and never mentioned an in-flight one), so shutdown silently dropped receipt emails / upload audit rows, and `/api/health` under-reported the backlog | ✅ fixed + tested |
| 18 | 🔴 Critical (regression, introduced by `main`) | API / AI | `requestTimeout()` was mounted on `/api/` with a 30 s default and `extendTimeout()` was imported but **never used** — while the client waits 60 s for chat and 120 s for study tools, so every AI request over 30 s died as `503 REQUEST_TIMEOUT` | ✅ fixed + tested |
| 16 | 🟡 Minor | AI / buttons | `suggestedActions` that `/api/ai/chat` returns are **never rendered** by the assistant, so the CTAs the server bothers to compute are dead data | ✅ fixed + tested |
| 12 | 🟡 Minor | Profile / validation | "10-digit mobile" field accepts `abc` — no validation in the input, in `updateUserProfile`, or on the local patch path | ✅ fixed |
| 13 | 🟡 Minor | Notifications | A **"Low attendance alert"** toggle sits in the *parent's* profile (not the student's) for a feature that does not exist anywhere in the app | Ↄ replaced upstream |
| 14 | 🟡 Minor | UI / assets | 121 hard-coded third-party image URLs (113 Unsplash + 8 DiceBear) → broken avatars/logos offline or behind a school firewall | ✅ fixed + tested |
| 15 | 🟡 Minor | Translations | ~~English UI peppered with Hinglish strings~~ — the Hinglish error voice is **deliberate and pinned by tests**; what's missing is a locale layer, not a translation of those strings | Ↄ not a bug |

---

# 🔴 Critical

### QA-STU-01 — No role check on URL-driven navigation: a student can open the teacher/institution portals and publish into the shared question bank

**Area:** permissions/roles (8), buttons (4), CRUD (6) · **Mode:** both `local` and `supabase` (the guard is missing in the render path, not in the backend)

**Exact place:** the view switch `useActiveViewElement` — `src/App.tsx:110-231` (parent block `:169-182`, teacher `:183-205`, institution `:206-228`, `default: <NotFoundView/>` `:229`) — fed by `currentView`, initialised straight from the URL at `src/context/AppContext.tsx:645` (`useState<AppView>(() => viewFromUrl() ?? 'dashboard')`) and updated on Back/Forward at `src/context/AppContext.tsx:2515-2522`. `viewFromUrl()` (`src/lib/viewRoute.ts:43-47`) validates only that the string is *a known view*, never that it belongs to *this* role.

**Steps to reproduce (jsdom probe; same in a browser):**
1. Sign up as a student (e.g. `student` / `wr.stu@probe.test`), confirm the 6-digit code, finish onboarding → you are on the dashboard as `SC-STU-####`.
2. Put this in the address bar and press Enter (or use Back/Forward through such a URL — `onPopState` has the same hole):
   `/?view=teacher-create-question`
3. Wait for the lazy chunk, then look at the main panel.
4. Also try: `?view=teacher-create-test`, `?view=teacher-batches`, `?view=teacher-doubts`, `?view=teacher-marketplace`, `?view=institution-batches`, `?view=institution-students`, `?view=institution-faculty`, `?view=institution-tests`, `?view=institution-settings`, `?view=parent-reports`, `?view=parent-link`, `?view=parent-tests`.

**Expected:** a student must never render the faculty authoring UI or the institution admin panel; a disallowed view should redirect to the student home with a message.

**Actual:** the portals render, with their controls live. Captured body text for the student session:

```
?view=teacher-create-question  → "Faculty & Content Creator Portal … Curate New CBT Exam / PYQ Question
   Subject[Physics|Chemistry|Mathematics|Biology] Target Exam[…] Difficulty[…] Chapter Name[…]
   Specific Micro-Topic[…] Question Type[Single Correct (MCQ)|Numerical Value|Assertion–Reason]
   Option 1..4  Correct Option[…]  Key Formula Used[…]  Detailed Step-by-Step Solution & Teacher Notes
   [Publish to Question Bank]"                      ← button present and enabled
?view=institution-students     → "Coaching Institute … Create New Batch / Add Student by Unique
   School-Connect ID [input placeholder "Student ID (e.g. SC-STU-4821)"] [Enroll Student]"  (enabled)
?view=parent-link / parent-reports / parent-tests → Parent Mirror Portal renders for a student
```

`grep -rn "role ===" src/App.tsx` → **no matches**: there is no role condition anywhere in the render path, and `TeacherDashboard.tsx` / `InstitutionDashboard.tsx` / `ParentDashboard.tsx` do not self-guard either. The only role logic in navigation is `routeToRoleHome()` (`src/context/AppContext.tsx:2791-2797`), which picks a *landing* view at sign-in and returns early when `?view=` is present (`:2792`) — i.e. it deliberately defers to the URL.

**Console / network:** no errors — that is the point; the app happily renders it.

**Note on what I did *not* prove:** I verified the composer renders with an enabled *Publish to Question Bank* button and the admin panel with an enabled *Enroll Student* button. I did **not** complete a submit, so I cannot claim a row was written; in `local` mode a write would land in the shared `sc_questions` bucket (which every role reads), and in `supabase` mode it would depend on RLS. Treat "student publishes a question into the bank other students practise on" as the risk to test first.

**Suggested fix:** put the ownership map next to the view list it belongs to and enforce it at all three entry points.
1. `src/lib/viewRoute.ts` (after `ALL_APP_VIEWS`, `:23-31`) — add the allow-list and export a checker, e.g. `const ROLE_VIEWS = { student: [...], parent: [...], teacher: [...], institution_admin: [...] }` + `canView(role, view)` (default-deny for anything unlisted, so a future view isn't public by accident).
   *(shipped as `VIEW_ROLES` + `isViewAllowedForRole(view, role)` in `src/lib/viewRoute.ts:95-145`, with `canAccessView` / `canRoleView` / `homeViewForRole` / `roleHomeView` kept as aliases so no importer had to change — QA-STU-20 explains why the map had to move out of `AppContext` first)*.
2. `src/App.tsx:110-113` — pass `currentUser` into `useActiveViewElement()` and short-circuit before the switch: disallowed → render a "You don't have access to `<view>`" card (reuse `src/components/layout/NotFoundView.tsx`) instead of the component.
3. `src/context/AppContext.tsx:645` and `:2515-2522` — run the same check when reading the URL at boot and inside `onPopState`, falling back to `routeToRoleHome(currentUser.role)` so the address bar cannot outrun the guard.
4. Keep `Publish to Question Bank` / `Enroll Student` server-side guarded too (the API routes in `server.ts` currently have no per-view authorisation for these writes), because the UI gate is only defence #2.

---

# 🟠 Major

### QA-STU-02 — Password policy contradicts itself inside the same login/sign-up form

**Area:** sign-up/profile (1), forms & validation (7) · **Mode:** both

**Exact places:**
- `src/components/auth/AuthCard.tsx:646` — placeholder `Password (min 6 chars)`
- `src/components/auth/AuthCard.tsx:657` — hint when the box is empty: `At least 6 characters.`; once you type, the *same line* shows `strength.message` = "Password must be at least 8 characters." (from `validatePassword`, called at `:141`)
- `src/components/auth/AuthCard.tsx:195-213` — `handleSignup` checks only *name* and *confirm match*; it never looks at `strength.valid`
- `src/components/AuthForm.tsx:533` `minLength={6}` + `:539` `<p>At least 6 characters.</p>` (the standalone form `src/components/auth/LoginPage.tsx:22` mounts in non-Supabase mode)
- the real policy: `src/lib/validate.ts:36-47` (≥8 + one letter + one digit), enforced by the service (`src/services/authService.ts:733-736`) and by the server (`server.ts:2264-2266`, `src/server/authCore.ts:258`)

**Steps:**
1. Open the app, switch to **Sign up**, keep the default *Student* role.
2. Fill name + email, type `abcdefgh` (8 letters, no digit).
3. Click **Sign Up**.
4. Repeat with `abc123` in the same form.

**Expected:** one rule, stated once, applied before submit — the submit button or the field should say "min 8 with a letter and a number" and block anything weaker.

**Actual:**
- Step 3: the amber live hint *does* say "Password must contain at least one letter and one number.", yet the form still submits and only then shows the red service error.
- Step 4: HTML `minLength={6}` lets `abc123` through the browser, then `authService.signup` returns "Password must be at least 8 characters." — after the user pressed the button.
- Nothing in `AuthCard` blocks submit on `!strength.valid`, so the two hints ("min 6") actively lie to the user.

**Console / network:** `POST /api/auth/local/signup → 400 {"ok":false,"code":"WEAK_PASSWORD","error":"Password must be at least 8 characters."}` (no uncaught rejections).

**Suggested fix:** make `validatePassword` the single source of truth in the UI — drop the hardcoded "min 6" strings (`AuthCard.tsx:646,657`; `AuthForm.tsx:533,539` should read `validatePassword('').message`-style copy or the literal "At least 8 characters, with a letter and a number"), and gate submit: in `AuthCard.tsx:195` return early with `strength.message` when `!strength.valid`.

---

### QA-STU-03 — "Change password" in local mode accepts passwords the app itself calls invalid

**Area:** login/session (2), forms (7) · **Mode:** local/demo (Supabase mode forwards to the provider)

**Exact places:** `src/components/modals/ProfileModal.tsx:321-345` (`handleChangePassword`, floor = `newPassword.length < 6`), `src/components/auth/AuthCard.tsx:283-289` (reset flow, same `< 6` floor), `src/services/authService.ts:2264-2277` (`updatePassword` — the non-Supabase branch just re-hashes whatever string it is given, no policy check).

**Steps (probe, exact form):**
1. Create a student account, sign in, open **Profile → change password**.
2. Current password = your own; new password = `abcdef` (6 chars, no digit) → **Save**.
3. Sign out, sign in with `abcdef`.

**Expected:** the app's own policy (≥8 + letter + digit, `src/lib/validate.ts:36-47`) is enforced on every path that creates a credential, so `abcdef` is rejected with the standard message.

**Actual:** accepted. Probe output, same code path called directly:

```
updatePassword('abc12')            → {"ok":true}
validatePassword('abc12')          → {"valid":false,"message":"Password must be at least 8 characters."}
signin('p4.stu@probe.test','abc12') → ok=true
```

So an account can end up with a password that the *same build* refuses to create. The reset flow is the mirror image: the UI promises 6 (`AuthCard.tsx:287`) but the server refuses <8 (`src/server/authCore.ts:320-323`) — the student is told "at least 6", types `abcdef`, and gets bounced at the last step.

**Suggested fix:** enforce the policy once, in the service: in `authService.ts:2264` (`updatePassword`) call `validatePassword(newPassword)` first and return its message; same in `performPasswordResetAsync`'s client counterpart. Then replace the two `< 6` UI floors (`ProfileModal.tsx:327`, `AuthCard.tsx:287`) with `validatePassword(...).message`, so no screen ever promises 6.

---

### QA-STU-04 — `forgot-password` and `resend-verification` are the only auth routes without a rate limiter, and one of them leaks account existence

**Area:** API/backend (9), login/session (2) · **Mode:** both

**Exact places:**
- `server.ts:2992` `app.post('/api/auth/forgot-password', async (req, res) => {` — no limiter
- `server.ts:4023` `app.post('/api/auth/resend-verification', async (req, res) => {` — no limiter
- for contrast, the sibling routes all carry one: `checkVerifiedLimiter` (`:577`), `phoneSessionLimiter`, `googleSessionLimiter`, `loginOtpSendLimiter` (`:603`), `loginOtpVerifyLimiter` (`:610`), `devLoginLimiter` (`:581`), `submitLimiter` (`:569`)
- enumeration at `server.ts:4063-4067` — `Supabase refused to resend the verification email: ${resendError}`

**Steps:**
1. `curl -s -X POST localhost:3000/api/auth/forgot-password -H 'content-type: application/json' -d '{"email":"nobody@example.com"}'` in a loop (no `429` ever appears; each accepted call burns a fresh OTP and one upstream email send).
2. With Supabase configured, repeat `resend-verification` for (a) a registered address and (b) an unregistered one.

**Expected:** every credential-touching route throttles per IP/account, and a resend never reveals whether the address exists.

**Actual:** the two routes answer unlimited times; case (b) returns `502 Supabase refused to resend the verification email: Email rate limit exceeded` *vs* `… User with an account does not exist for this email address` — a free registration oracle for students' email addresses. (Correct handling already exists elsewhere in this file: `/api/auth/forgot-password` deliberately returns an opaque 200 — see the comment at `server.ts:2670`.)

**Suggested fix:** reuse the existing factory — `const emailSendLimiter = makeLimiter('rl:mail', 60 * 1000, 3, 'Too many emails requested. Please try again in a minute.')` (`server.ts:569` block) and attach it at `:2992` and `:4023`; collapse the resend failure into one honest generic message and keep `resendError` for `console.warn` only (the pattern at `:4041-4042` already does that).

---

### QA-STU-05 — The 10 MB "limit" cannot actually upload a 10 MB image; the failure text is raw HTML

**Area:** inputs (5), forms (7), API (9) · **Mode:** both (demo mode: preview only; Supabase mode: upload)

**Exact places:** `src/components/ai/ConnectAIAssistant.tsx:220-243` (accepts any image ≤ 10 MB, reads it to a **base64 data URL**), `server.ts:312` `app.use(express.json({ limit: '10mb' }))`, `src/services/aiService.ts:100-110` (non-JSON body → `{ error: <first 300 chars of the body> }`), `src/services/uploadService.ts:13-19` (same 10 MB promise for chat attachments, which go out as `multipart` and therefore *are* fine).

**Steps:**
1. As a student open the AI assistant (floating **Connect AI** button).
2. Attach an 8 MB PNG photo (`dd if=/dev/urandom bs=1M count=8 | base64 > big.png` then convert, or any phone photo in that range).
3. The client accepts it (no warning). Send the message.

**Expected:** either the request succeeds, or the client refuses with "image must be under ~7 MB because uploads are base64-encoded".

**Actual:** `JSON.stringify({image:{data:"data:image/png;base64,…"}}` inflates ~4/3, so the body is ~10.7 MB and express rejects it **before** the route runs. `aiService.ts:100-110` then can't parse the HTML error page and shows the first 300 chars of it in the chat, e.g. `<!DOCTYPE html>…<h1>PayloadTooLargeError</h1>…`.
Note the two limits disagree by construction: any image over ~7.5 MB fails even though `ConnectAIAssistant.tsx:225` says up to 10 MB is fine.

**Suggested fix:** make the client cap derive from the transport — `const MAX_BYTES = Math.floor(10 * 1024 * 1024 * 3 / 4) - 64 * 1024` in `ConnectAIAssistant.tsx:225` and `uploadService.ts:13`, with the message "Images must be under 7 MB"; or raise `express.json({limit:'14mb'})` at `server.ts:312`. Separately, in `aiService.ts:106` don't forward an HTML body: when the response isn't JSON, throw a fixed sentence that includes `res.status` (e.g. "The server rejected the upload (413) — the image is too large").

---

### QA-STU-06 — With no AI key configured, an uploaded question gets a fabricated "analysis"

**Area:** API/backend (9), dashboard/AI cards (3) · **Mode:** any deployment without `GEMINI_API_KEY` / a `FREEAI_*` provider — which is the default here

**Exact place:** `server.ts:6036-6070` — `withoutProvider()` inside `POST /api/ai/chat`. For `hasImage` the student branch returns

```
reply: `📸 **[Image Received & Analyzed]**\n\nI have reviewed your uploaded question for **${targetExam}**:\n\n
 1. **Concept Identification**: This problem evaluates core principles in ${targetExam} syllabus with dimensional and sign conventions…
 2. **Governing Formula**: Apply standard SI parameters and establish algebraic equations.
 3. **Step-by-Step Approach**: Simplify by resolving vectors/components…
 4. **Exam Pro-Tip**: …`   , source: 'fallback'
```

…followed by `*(AI vision is not available on this server right now, so this is general exam technique — not a worked solution of your uploaded image.)*`

**Steps:** sign up as a student → open **Connect AI** → attach any photo of a question (e.g. `x²+5x+6=0`) → send.

**Expected:** either nothing ("image analysis isn't set up on this deployment — ask a teacher / try again later"), or an honest plain-text notice. The header comment above the function literally says *"it never invents a score or a solution"* (`server.ts:6036-6039`), and this path numbers four pseudo-analytical steps for a problem it never read.

**Actual:** the student sees a structured "Concept Identification / Governing Formula / Step-by-Step Approach / Exam Pro-Tip" answer that looks like a worked solution, plus two CTA buttons ("Practice Similar PYQs", "Generate AI Booster Test") that push them into another provider-less flow. The disclaimer is a small italic line at the end of the same bubble.

**Suggested fix:** in `withoutProvider()` (`server.ts:6036-6070`, all three role branches) drop the numbered anatomy and return a single honest notice with the actionable alternative; keep `source:'fallback'` so the client can badge it. If you want to keep guidance, label it explicitly (`⚠️ No AI provider is configured on this server, so I could not read your image. Generic approach for ${subject}:`).

---

### QA-STU-07 — The demo institution leaks into a real student's own state and is presented as theirs

**Area:** dashboard/data (3), permissions (8) · **Mode:** local/demo

**Exact places:** `src/context/AppContext.tsx:593-595` (`bootIsDemo = !bootProfile || isDemoUser(bootProfile)`; `seedIfDemo`), `:651` (`loadLocal('institution', seedIfDemo(INITIAL_INSTITUTION, EMPTY_INSTITUTION))`), `:1111` (`saveLocal('institution', institution)`), the scrub at `:950-965` (tests / attempts / bookmarks / goals / channels / questions / marketplace are demo-stripped for a real user — **`institution` is not**), and the re-mint at `:974-990` which only runs for `currentUser.accountType === 'institution'`.

**Steps (probe):**
1. Clear site data, sign up a *real* student (`fin.stu@probe.test`, `accountType: 'independent'`), finish onboarding.
2. Read `localStorage.getItem('sc_institution')`.

**Expected:** an independent student has no institution record (or their own), never the seed org.

**Actual:**
```
name=Apex Science Academy id=inst_apex_1 (student is independent, demo org leaked=true)
val={"id":"inst_apex_1","name":"Apex Science Academy","type":"Coaching Institute",
     "schoolConnectId":"SC-INS-9001","logo":"https://images.unsplash.com/photo-1546410531-…","banner":…
```
and the leaked admin panel (QA-STU-01) then renders *"Coaching Institute — Org ID: SC-INS-9001"* as if it were the student's org, while `ProfileModal.tsx:759` (`ReadOnlyField label="Institution" value={institution?.name}`) shows **Apex Science Academy** on their own profile.
Everything else about demo isolation *is* handled here (`stripDemoRecords` on hydrate and on write; `isDemoUser` keyed on `DEMO_USER_IDS`/`DEMO_EMAILS`, `src/lib/userScope.ts:18-40`) — I verified a fresh real student sees no demo test, no demo attempt, and "0-Day Streak / 0 attempts / Syllabus 0%", so this one is a gap in an otherwise-good mechanism, not a systemic leak.

**Suggested fix:** include `institution` in the demo scrub: at `src/context/AppContext.tsx:965` add `setInstitution((prev) => (isDemoRecord(prev) && currentUser.accountType !== 'institution' ? EMPTY_INSTITUTION : prev));` and make `:1111`'s effect skip writing a demo institution for a non-institution account.

---

### ~~QA-STU-08 — Onboarding asks a student nothing~~ → **WITHDRAWN: my error**

> **This one is wrong and I am leaving it in, marked, rather than quietly deleting it:** step 2 of the wizard *does* collect `Target Exam` and `Class / Standard` for a student (`src/components/auth/OnboardingPage.tsx:226-240`) and submits them (`:113-114`). I had grepped for `label=` attributes and missed the `<label htmlFor=…>` form, then reported the empty grep as an empty screen. No fix needed — the original text is kept below only to show how the mistake happened.

**Area:** sign-up (1), buttons (4) · **Mode:** both

**Exact places:** `src/components/auth/OnboardingPage.tsx` — step 2 (role details) renders inputs only for teacher (`:254`, `:258`), parent (`:268-270`) and institution (`:290-315`); there is **no** student field in that block. The wizard is a hard gate: `src/App.tsx` shows it whenever `needsOnboarding` is true — gate comment at `src/App.tsx:281` ("Full-screen gates take over the whole window (no sidebar/navbar chrome)"), legal-pages exception at `src/App.tsx:291-294`.

**Steps:** sign up as a student → the wizard opens → **Next** on step 1, **Next** on step 2 (an empty step for students), then *Continue to Dashboard*.

**Expected:** either students skip step 2 (the wizard knows there is nothing to ask), or it collects the things the product later shows (`Class`, `Target Exam`, `Attempt Year` — all of which today can only be set afterwards in Profile, and the sign-up form only asks for `Target exam`, `src/components/AuthForm.tsx:494-509`).

**Actual:** a 3-step "profile setup" in which the student's middle step is an empty panel with a working Next button; a student who wants Class/Attempt-Year must find them under Profile → edit (`src/components/modals/ProfileModal.tsx:944-983`). Nothing is broken, but "so we can show the right dashboard" is over-promised: the dashboard needs nothing else, so the step is pure friction.

**Suggested fix:** either hide step 2 for `role === 'student'` (`TOTAL_STEPS` becomes 2) or add the two student selects there and pre-fill `standardClass`/`attemptYear` from it — the labels/option sources already exist in `ProfileModal.tsx:955-983` and can be lifted into a shared field set.

---

# 🟡 Minor

### QA-STU-09 — foreign portal roots left a blank content area → **mostly a jsdom artifact**

> **Restated after the fix pass:** `AnimatePresence mode="wait"` holds the outgoing view until its exit animation ends, and jsdom never advances those frames — so a probe that measures ~0.9 s after navigation sees the *previous* screen, not the new one. That is why the same view measured "blank" in one run and "the full portal" in another. In a browser the portals do render. The finding is still worth its row because the URL-level hole (QA-STU-01) is real, and the guard now guarantees a *refusal + notice* instead of whatever the component happened to paint.

**Repro:** as a student, `/?view=institution-portal` → the shell (navbar + sidebar + footer) paints and the main panel stays empty (probe body text: 682 chars, i.e. navigation only; for the *admin* the same URL renders 976 chars of portal). No "no access" message, no redirect to the dashboard.
**Expected:** either the redirect to the role home, or an explicit `NotFoundView`-style card.
**Actual:** blank panel; the URL keeps claiming `?view=institution-portal`, so Back/Forward then looks like a broken page.
**Fix:** this disappears with the QA-STU-01 guard (fall back to `routeToRoleHome(currentUser.role)`, `src/context/AppContext.tsx:2791`). If you keep per-component behaviour, make the dashboards render the shared "no access" card instead of nothing when the role doesn't match.

### QA-STU-10 — Notification preferences are stored per *device*, not per student

**Area:** settings/notifications (5) · **Place:** `src/services/notificationService.ts:49` `const PREFS_KEY = 'sc_notification_prefs'`, written at `:112-116`, read at `:102-104`; consumed by `src/components/settings/NotificationSettings.tsx:29,34`.
**Steps:** student A turns off *Achievements* and sets quiet hours 21:00–08:00 → sign out → student B signs in on the same browser → open Settings → Notifications.
**Expected:** B gets defaults (every other user bucket is keyed per user — e.g. `sc_forumThreads_user_…`, `sc_bookmarks_user_…`, `sc_dailyGoals_user_…`).
**Actual:**
```
key=sc_notification_prefs raw={"daily_reminder":true,…,"achievements":false,"quiet_hours_start":"21:00","quiet_hours_end":"08:00"}
```
B silently inherits A's muting, including "don't ping me at 21:00".
**Fix:** scope the key like the others: `sc_notification_prefs_${userId}` (pass the id into `getPreferences`/`updatePreferences`, `src/services/notificationService.ts:102-116`, and thread it from `NotificationSettings.tsx:29`).

### QA-STU-11 — what actually sits in the shared buckets after sign-out → **over-stated, real part fixed**

> **Restated after the fix pass:** the app is stricter than I claimed. `StudyContext` scopes its own buckets (`src/context/StudyContext.tsx:284`) and the isolation effect strips demo rows, so the unscoped `sc_forumThreads` / `sc_bookmarks` / `sc_testAttempts` entries a probe sees are the **demo** seed, not the previous student's work, and `sc_currentUser` is rewritten to the guest template on sign-out (`src/context/AppContext.tsx:3099`). Two real-user writes genuinely were unshared — `currentExam` and `activeChannelId` — and those are now per-account.

**Area:** logout/session (2), account deletion (12) · **Mode:** local/demo only
**Places:** `src/services/authService.ts:1419-1434` (`signout` → Supabase + Firebase teardown → `clearSession()`), `src/services/authService.ts:121-131` (`clearSession` removes `sc_auth_session` from **both** storages and then `clearStoredServerSession()` drops the API credential ✓), `src/context/AppContext.tsx:1030,1111,…` (`saveLocal('<collection>', …)` effects, unscoped).
**Steps:** student signs in, creates a bookmark / goal / forum post → **Log out** → DevTools → Application → Local Storage.
**Expected:** either everything that identifies the previous student is wiped or moved under a per-user key.
**Actual (probe, right after `signout()`):**
```
session=null
scKeys=sc_demo_accounts,sc_pending_confirmation,sc_flashcards,sc_mindMaps,sc_studySessions,sc_friends,
sc_studyGroups,sc_forumThreads,sc_focusTimer,sc_aiChat_user_stu_1,sc_currentUser,sc_institution,sc_tests,
sc_questions,sc_testAttempts,sc_bookmarks,sc_dailyGoals,sc_marketplaceItems,… (+ per-user copies)
```
So `sc_forumThreads`, `sc_flashcards`, `sc_bookmarks`, `sc_currentUser` and the demo account registry survive a sign-out on this device. Session restore itself is correct (`restoreLocalSession → null`, no auto re-login ✓, and Back after logout cannot get back in ✓) — this is a shared-device privacy/footprint issue, and it is arguably the documented "local mode keeps your work" trade-off; if so, say it in the UI.
**Fix:** on `signout()`, run the existing per-user purge for the *unscoped* keys too — `purgeLocalAccountRecords` (`src/services/authService.ts`, used by deletion at `src/context/AppContext.tsx:3079-3087`) already knows how to clear buckets; either call a "clear unscoped buckets" subset of it, or write those collections under `sc_<key>_<userId>` like the others.

### QA-STU-12 — "10-digit mobile" accepts `abc`

**Area:** profile/inputs (1, 5, 7) · **Places:** `src/components/modals/ProfileModal.tsx:910-919` (`placeholder="10-digit mobile"`, `onChange={(e) => set('phone', e.target.value)}` — no `pattern`, no `maxLength`, no `type="tel"`), `src/context/AppContext.tsx:2765-2776` (`updateUserProfile` spreads any `Partial<UserProfile>` and, in local mode, patches the on-device registry with it — no validation), while the app *does* own a phone helper: `src/lib/phoneE164.ts`.
**Steps:** Profile → Edit → Phone = `abc` (or `1`) → Save → reopen Profile.
**Expected:** "Enter a 10-digit Indian mobile number" (or normalised to `+91…`), and no save until valid.
**Actual:** saved verbatim; shown back as `Phone: abc` in view mode (`ProfileModal.tsx:708`) and shipped to teachers/parents wherever the profile is mirrored.
**Fix:** validate at the boundary — in `ProfileModal.tsx:291-299` (`handleSave`) run `normalizePhone(draft.phone)` (`src/lib/phoneE164.ts`) and set a field error; keep the raw value out of `updateUserProfile` when invalid.

### QA-STU-13 — A "Low attendance alert" switch for a feature that does not exist

> **Role correction:** the toggle is in the **parent** block (`ProfileModal.tsx:1058-1060` `isParent && … 'Notification Preferences'`), not the student's — I mis-read the enclosing condition. `grep -rn "lowAttendance" src` still shows zero producers, so removing it stands.

**Area:** CRUD (6), notifications (5) · **Place:** `src/components/modals/ProfileModal.tsx:1020` — `['lowAttendance', 'Low attendance alert']` in the student's notification-preference list.
**Steps:** Profile → Notifications → toggle *Low attendance alert* → save → wait forever.
**Expected:** no toggle for a data type the app never records.
**Actual:** the switch persists and does nothing. The repo has **no** attendance/notice/marks feature at all: the whole API is 43 routes (`server.ts`) — `/api/auth/*`, `/api/ai/*`, `/api/freeai/*`, `/api/tests/:testId/{start,submit}`, `/api/pyq/check`, `/api/parent-link/*`, `/api/uploads/signed`, `/api/chat/health`, `/api/public-config`, `/api/health` — and no `notices`, `attendance`, `marks`, `timetable`, `classes` or `students` route (those live only as Supabase tables read through `dataService`, with no student-side write path).
**Fix:** drop the entry at `ProfileModal.tsx:1020` (and any sibling switch without a producer), or gate the list on a capability map so an option can't exist without a sender.

### QA-STU-14 — 121 hard-coded third-party image URLs (Unsplash + DiceBear)

**Area:** UI / broken images (10) · **Count in this checkout:** `grep -rhoE "https://(images\.unsplash\.com|api\.dicebear\.com)" src | sort | uniq -c` → **113 Unsplash, 8 DiceBear**.
Representative sites: `src/services/authService.ts:580` (avatar on every built profile), `src/context/AppContext.tsx:989` (institution logo), `src/context/StudyContext.tsx:1328` (mentor avatars), `src/components/chat/DoubtChatSystem.tsx:1555` and `src/components/chat/MediaLightboxModal.tsx:90` (attachment fallbacks), `src/components/chat/AddTeacherModal.tsx:68` (DiceBear bot avatar).
**Steps:** load the app with no internet (or behind a school firewall that drops `images.unsplash.com`).
**Expected:** placeholders, never a network dependency for chrome imagery.
**Actual:** empty/broken image slots; the fallback chain (`src/lib/avatar.ts`) handles missing initials but not the failed fetch, and nothing in the console is grouped to say why.
**Fix:** local assets or generated SVG for decorative content, and keep remote URLs only for *user-uploaded* media; `src/lib/avatar.ts` is already the single choke point for the DiceBear ones.

### QA-STU-15 — mixed-language error copy → **not a bug, do not "fix" it**

> **Retracted as a defect after the fix pass:** the Hinglish copy is deliberate and *pinned by tests* — `src/lib/__tests__/rawErrorRender.test.ts` asserts specific `…nahi ban paya…` call sites stay wrapped in `forViewer()`, and `src/services/__tests__/{aiService,freeaiService,freeaiStudyService}.test.ts` assert `/thodi der baad/`, `/60 second me jawab nahi diya/`. My first instinct (translate them) broke three of those tests, which is the tell. What is genuinely missing is a locale layer at all — a feature, listed in the "does not exist" table.

**Area:** translations (10) · **Places (student-visible, sample):** `src/services/aiService.ts:118` `'Bahut saare requests ho gaye — thodi der baad try karein.'` (429 in the AI chat), `src/components/settings/NotificationSettings.tsx:46` — the *Send a test* notification body `'Yeh raha aapka test notification — sab sahi kaam kar raha hai. ✅'`, `src/components/ai/AIStudyTools.tsx:719` `` `Audio nahi ban paya — ${rawTts}` ``, plus files where both languages mix: `src/components/auth/AuthCard.tsx`, `src/components/auth/LoginPage.tsx`, `src/components/auth/PhoneOtpForm.tsx`, `src/components/chat/DoubtChatSystem.tsx`, `src/components/pyq/PYQExplorer.tsx`, `src/components/ai/AITools.tsx`.
**Steps:** as a student, hit the AI rate limit, or open Settings → Notifications → *Send a test*, or generate TTS with no provider.
**Expected:** one language per locale, from one catalogue.
**Actual:** Hindi-in-Latin-script sentences inside an otherwise English UI, hard-coded in services and components; there is no i18n dependency at all (`grep -E "i18next|react-intl" package.json` → nothing, no `src/lib/i18n*`).
**Fix:** short term, pick one register for user-facing strings (the codebase already concentrates fallback copy in `src/lib/userFacingError.ts`); long term add `react-i18next` and move these ~6 strings first, since they are the ones every student eventually sees.

---

# Verified good (I looked, they work)

| Area | What I checked | Evidence |
|---|---|---|
| Sign-up form fields | name/email/password/confirm, role cards (student·parent·teacher), Target-exam select for students | `src/components/AuthForm.tsx:460-509`, `src/components/auth/AuthCard.tsx:195-213` |
| Duplicate email | clear, actionable message, not a generic 500 | `src/services/authService.ts:775-780` → "An account with this email already exists. Sign in instead." |
| Password policy single-source | signup, server signup, reset all use `validatePassword` | `src/lib/validate.ts:36-47`, `server.ts:2264-2266`, `src/server/authCore.ts:258,320` |
| OTP brute force | capped per code, 429 with "Too many incorrect attempts. Please request a new code." | `src/server/authCore.ts:103-110,159-167` |
| Demo OTP not leaked in prod | `devOtpForResponse()` returns the code only when `!IS_PROD && !hasEmailProvider()`-style check passes; otherwise the deployer gets a console warning | `server.ts:2911-2918` |
| Resend honesty (no silent success) | 503 when `SUPABASE_SERVICE_ROLE_KEY` missing, 502 on refusal — never a fake "sent ✅" | `server.ts:4044-4067` |
| Remember-me | flag switches stores and clears the other one; session read order sessionStorage→localStorage; `clearSession` removes both + the API credential | `src/services/authService.ts:84-93,100-131` |
| Back button after logout | `restoreLocalSession()` → `null` after `signout()`; login page shown, no cached-data flash | probe: `P6 restoreLocalSession after signout → null` |
| Session refresh path | stale access token silently re-mints from the 30-day refresh token before anything is dropped | `src/lib/appSessionClient.ts:105-117,286-290` |
| Garbage `?view=` | `viewFromUrl()` returns null for unknown ids, URL is normalised, no crash | `src/lib/viewRoute.ts:37-47`; probe: `P7 url=?view=dashboard crash=false` |
| tos / privacy | real views in the list (`src/lib/viewRoute.ts:25-26`) and reachable *before* login/onboarding (`src/App.tsx:290-295`), linked from the footer ("Terms • Privacy" in every probe body text) | static + probe |
| Dashboard stats real for a fresh student | 0-Day Streak, `0 attempt{s}`, Syllabus Tracker 0%, Bookmarks 0; the old hardcodes are gone and the guard comments say so | `src/components/dashboard/StudentDashboard.tsx:155-210`; probe body text |
| `mockTest` / AI-booster fallbacks | `tests.find(t => t.testType==='Full Mock') \|\| tests[0]` guarded by `if (mockTest)` before `startCBTTest` | `src/components/dashboard/StudentDashboard.tsx:204-211` |
| Chat attachment uploads | 10 MB + type check on the client (`multipart`, so no base64 inflation) and `multer` limit on the server, both default 10 MB | `src/services/uploadService.ts:13-29`, `server.ts:5711-5714` |
| Search boxes really filter | PYQ explorer (1 search input, 3 `.filter(` sites), Test series list, Study hub | `src/components/pyq/PYQExplorer.tsx`, `src/components/test-engine/TestSeriesList.tsx`, `src/components/study/StudyHub.tsx` |
| Class dropdown has options | `classes` state seeded from `DEFAULT_CLASSES`, not from user data | `src/context/AppContext.tsx:824`, `src/components/modals/ProfileModal.tsx:971` |
| Dark mode | persisted, `html.dark/.light` classes applied, `index.css` override set for the light palette | `src/context/ThemeContext.tsx:38-72`, `src/index.css:48-89` |
| Account deletion (area 12) | full verify-then-wipe wizard (password **or** emailed/SMS code), server wipe with single-use delete token, local purge, honest partial-failure logs | `src/components/modals/ProfileModal.tsx:363-380` (`resetDeleteFlow`/`pickDeleteMethod`), `src/context/AppContext.tsx:3079-3087`, routes `server.ts:4165` (`delete-account/send-code`) and `server.ts:4466` (`DELETE /api/auth/account`) |
| `?view=` + popstate architecture | each view change pushes a real history entry, popstate re-reads the URL without double-pushing | `src/context/AppContext.tsx:2495-2522` |
| Dev-only login can't be abused | `POST /api/dev-login` → 404 in production, rate limited, requires `DEV_TEST_EMAIL`/`DEV_TEST_PASSWORD` | `server.ts:2154-2162` |
| Demo-record isolation (the big one) | `isDemoUser` / `DEMO_RECORD_IDS` / `stripDemoRecords` applied on hydrate *and* on write for tests, attempts, bookmarks, goals, channels, chat, marketplace, questions; syllabus progress reset | `src/lib/userScope.ts:18-155`, `src/context/AppContext.tsx:940-970,1124-1162,1236,1420` |
| Repo's own sweeps | `viewCoverageSweep` (all roles × all views × all buttons) and `bugSweep` pass → no dead-end copy, no `href="#"`, no error boundary | `npx vitest run` → 90 files / 1030 tests |

### QA-STU-16 — the AI reply's suggested actions are never rendered (found while fixing QA-STU-06)

**Area:** buttons (4), AI. **Mode:** both.
**Places:** the type declares them (`src/types.ts:354` `suggestedActions?: { label; action; payload? }[]`), the server returns them on every fallback path (`server.ts` `withoutProvider()` → `OPEN_PYQS`, `OPEN_DOUBTS`, `OPEN_PARENT_REPORTS`…), and `AppContext` puts two on the greeting (`src/context/AppContext.tsx:878-881`, `START_AI_DRILL` / `VIEW_REVISION`).
`grep -rn "suggestedActions" src --include=*.ts --include=*.tsx` → **only those three places**: no component reads `msg.suggestedActions`, and no `action` string is dispatched anywhere.
**Steps:** ask the assistant anything with no AI key → the reply is honest, but the buttons it advertises do not exist on screen.
**Expected:** either chips that work (dispatching `OPEN_PYQS` → `setCurrentView('pyq')` etc.) or the field removed from the contract so the server stops shipping dead payload.
**Actual:** silently dropped; a "quick action" a student never sees.
**Fixed.** `src/lib/aiActions.ts` *(new)* is the one place that decides what each action means; `ConnectAIAssistant` renders up to 3 chips per AI reply and hides any action with no destination for that role. `launchAIFormulaSheet()` is the one action that runs an in-app helper instead of navigating; a navigation also closes the floating panel, so the student sees the screen the chip promised. `src/lib/__tests__/aiSuggestedActions.test.ts` scans `server.ts` + `AppContext` for every `action: 'NAME'` and fails if one is neither mapped nor listed in `AI_ACTIONS_WITH_NO_DESTINATION` with a reason — that is what keeps this from rotting back into invisible payload. The reply text keeps its own guidance, so hiding the two unmappable actions (`OPEN_PARENT_TIPS`) creates no "tap the button below" contradiction.

---

# ✅ What I fixed (this pass)

Verification after the changes, on the **merged** tree (`db6788e` + this commit): `npx tsc --noEmit` → **0 errors** · `npm run build` → **ok** (vite client + esbuild server bundle) · `npx vitest run` → **105 files / 1140 tests, all passing** (441 s). The tree this started from was 90 files / 1030 tests, and `main` itself had grown to 96/1072 by the time of the rebase — the delta is the 9 test files added here plus upstream's own new suites.

The first full run after the merge had exactly **one** failure — `accountScopedBuckets.test.tsx`, on the scoped exam/channel buckets — and that failure is what exposed the lost QA-STU-11 / QA-STU-10 code described in §Reconciling with `main`. It is not a flake and it is not the test being wrong; the fix was to restore the shipped behaviour, not to relax the assertion.

**Conflict check against `main`:** the branch is now **`origin/main` (`db6788e`) + one commit**, so `git merge-base --is-ancestor origin/main HEAD` is true by construction and GitHub cannot show a conflict unless `main` moves again in the meantime. The replay is documented in **§Reconciling with `main`** at the end (one 3-way patch instead of six conflict rounds, and why).

**Delivery:** `gh auth` works again, so this ships as PR #68 (`arena/01a09a24-school-connect-4` → `main`, squash-merged). One honest caveat, recorded here because it explains the shape of the branch: midway through the reconciliation the sandbox was re-cloned, which threw away the local commit graph (`git reflog` went back to two entries) while the files on disk survived. The work was rebuilt by re-pointing the branch at `origin/main` and restoring the delta commit-by-file, then checked with `git diff --name-status db6788e <restored>` → **exactly the 30 files of this change, no strays**. Every fix below is pinned by a test unless marked *(no test)*.

| # | Change | Files |
|---|---|---|
| 01 | Role guard on URL navigation, **one map in one module**: `VIEW_ROLES` / `ROLE_HOME` / `canRoleView()` / `isViewAllowedForRole()` in `src/lib/viewRoute.ts` (default-deny; an unknown role sees only the legal pages). Enforced at three points that must agree — the guarded `setCurrentView` setter, the correction effect (redirect to the role home + rewrite the URL), and the render gate in `App.tsx` — and `BlockedViewNotice` explains the refusal instead of snapping back in silence. A test fails if a new `AppView` is added with no owner | `src/lib/viewRoute.ts`, `src/components/layout/BlockedViewNotice.tsx` *(new)*, `src/App.tsx`, `src/context/AppContext.tsx` — tests `studentRoleGuard.test.ts` (matrix + ownership coverage), `studentRoleGuardApp.test.tsx` (real App: student refused + told; admin still gets its own portal) |
| 02 | One password copy everywhere: both sign-up forms now say 8 + letter + digit, `minLength` follows the policy for signup only (login keeps no floor so a legacy short password is still typeable), and submit is gated on `validatePassword` instead of bouncing off the service afterwards | `src/components/auth/AuthCard.tsx`, `src/components/AuthForm.tsx`, `src/components/auth/AuthForm.tsx`, `src/lib/__tests__/loginFlow.test.tsx` — test `passwordPolicyParity.test.ts` |
| 03 | The policy now lives in the **service**: `updatePassword()` refuses anything `validatePassword` rejects (local *and* Supabase mode), and the two `< 6` floors in the change/reset forms were replaced by the shared validator's own message | `src/services/authService.ts`, `src/components/modals/ProfileModal.tsx`, `src/components/auth/AuthCard.tsx` |
| 04 | Both email-costing routes sit behind `authMailLimiter` (5 per 5 min, keyed IP + the addressed email — upstream landed this while the sweep was open, and it is better than the two per-route buckets I first wrote, so mine were dropped in favour of it); a refused resend now logs `console.warn('[resend-verification] upstream refused …')` and answers with one generic sentence, so the route stops being a registration oracle | `server.ts` — test `src/server/__tests__/authEmailRouteLimits.test.ts` |
| 05 | Inline attachments are capped where the transport actually breaks (`10 MB × 3/4 − 128 KB` ≈ 7.4 MB of raw image inside the 10 MB JSON limit, message says why and points at the doubt chat, which has no such limit). In `aiService`, only a body that **looks like a framework HTML page** is swapped for `transportErrorMessage(status)`; a plain-text body from our own route is still forwarded, because `aiService.test.ts:64` pins that ("keeps a plain-text error body rather than dropping it") | `src/components/ai/ConnectAIAssistant.tsx`, `src/services/aiService.ts` — tests `passwordPolicyParity.test.ts`, `src/services/__tests__/aiService.test.ts` |
| 06 | The provider-less image reply is honest in **all six** places that fabricated one — "📸 Image received — but I could not read it", no invented Concept-Identification / Governing-Formula / Step-by-Step anatomy, and only actions that work without a key (the `GENERATE_TEST` CTA, which would have hit the same missing provider, is gone). The literal sentence `AI vision is not available on this server right now` is **kept verbatim in all three branches**: `src/server/__tests__/apiResponseBody.test.ts:376-383` pins it as the proof the reply admits it did not read the image, and my first rewrite broke that test | `server.ts` (`withoutProvider()`) |
| 07 | The shipped mechanism is stronger than my line-level deletion: a real account's institution now lives in its **own** bucket (`institution_<id>`, read at boot and written by its own effect), while the shared `sc_institution` key belongs to the demo seed and is never written for a real user — so the demo org cannot be inherited AND a real admin's batches/rosters survive a reload. The demo path is untouched, because the loader's fallback still re-seeds it | `src/context/AppContext.tsx` (`institution_${bootProfile.id}` read, the per-account save effect, `suppressInstitutionSaveRef` for the post-wipe window) — test `accountScopedBuckets.test.tsx`, which **poisons `sc_institution` with Apex and re-boots**, then asserts the student never sees it while their own row survives |
| 10 | Notification prefs and the "already fired today" map are per account (`sc_notification_prefs_<id>`), with a one-time read of the legacy device-wide key so nobody's settings reset; `AppContext` sets the scope whenever the signed-in profile changes, and demo profiles keep the unscoped keys | `src/services/notificationService.ts`, `src/context/AppContext.tsx` |
| 11 | The two real-user writes that were still unscoped are now bucketed per account (`currentExam_<id>`, `activeChannelId_<id>`) — read at boot with the same fallback as before, **re-read in the isolation effect on every account switch** (otherwise switching accounts left the previous student's exam in state and the save effect wrote it into the *new* account's bucket on the first render — a leak in the opposite direction), and added to the account-wipe `SCOPED_COLLECTIONS` list so a deletion clears them | `src/context/AppContext.tsx` — test `accountScopedBuckets.test.tsx` (asserts the scoped key exists after a real signup) |
| 12 | The phone field normalises through the app's own E.164 helper (`normalizePhoneE164`) on blur and on save, shows the validator's message inline, and refuses to store garbage; the placeholder now matches what it accepts | `src/components/modals/ProfileModal.tsx` |
| 13 | The dead "Low attendance alert" switch: upstream replaced it with a switch that has a producer (`linkUpdates` — link requests accepted/declined, which the parent-link flow really does emit), which beats deleting the row, so that version is what ships and my deletion was dropped | `src/components/modals/ProfileModal.tsx` (upstream), `src/lib/__tests__/ProfileModal.test.tsx` |
| 14 | One capture-phase `error` listener swaps any failed remote image for a local inline SVG tile (alt text preserved, once per element, only for `http(s)` sources), wired at boot; the two chat sites that used an Unsplash photo as their "missing preview" fallback now use that tile directly | `src/lib/remoteImageFallback.ts` *(new)*, `src/main.tsx`, `src/components/chat/DoubtChatSystem.tsx`, `src/components/chat/MediaLightboxModal.tsx` — test `remoteImageFallback.test.ts` |
| 15 | **Not changed on purpose.** The Hinglish failure copy is the app's own voice and is asserted by tests (`src/lib/__tests__/rawErrorRender.test.ts`, `src/services/__tests__/freeaiService.test.ts`, `aiService.test.ts`); translating it would fight the maintainers' decision, not fix a defect. The real gap — no locale layer for *UI* copy — is a feature request. Worth knowing: the AI answers **do** have one (`STUDY_TOOLS` tone selector, `src/lib/studyTools.ts:121-123`: Hinglish / English / हिंदी), so the missing piece is a catalogue for static strings, not a from-scratch i18n design | — |
| 05b | Oversized requests now fail *as JSON*: `express.json`/`urlencoded` share one `JSON_BODY_LIMIT_MB`, and a body-parser `entity.too.large` (or any `status === 413`) is converted by the server's existing error middleware — the one that already translates multer's codes, right after the `/api/*` catch-all — into `ApiError.payloadTooLarge` naming both the JSON limit and the multipart alternative — so even if a client over-sends, `aiService` has a real sentence to show and no HTML ever reaches a bubble | `server.ts` *(no test: the shape is asserted by `aiService.test.ts`'s body handling + the client cap in `passwordPolicyParity.test.ts`)* |
| 02b | The standalone demo form gained the show/hide password toggle its two siblings already had (`aria-label` "Show password" / "Hide password") | `src/components/AuthForm.tsx` |
| 16 | see QA-STU-16 above — chips render, resolver + refusal list are enforced by a source scan | `src/lib/aiActions.ts` *(new)*, `src/components/ai/ConnectAIAssistant.tsx` — test `aiSuggestedActions.test.ts` |
| 17 | A refusal now **rewrites the address bar** (`syncViewToUrl(home, { replace: true })`) instead of only the state, so the bogus `?view=` entry is overwritten rather than stacked; the notice is cleared by the next *allowed* navigation, not by the correction effect (which would wipe it in the same batch, so nobody read it) | `src/context/AppContext.tsx` (`setCurrentView`, the URL-sync effect) — test `studentRoleGuardApp.test.tsx` |
| 18 | The budgets moved **into the middleware** as `LONG_RUNNING_PATHS` — `/api/freeai/study` 130 s, `/api/freeai/image` 95 s, `/api/freeai/tts` 75 s, `/api/ai/*` 75 s, each sitting just above the client's own deadline, with `MAX_TIMEOUT_MS` raised to 150 s — because per-route `extendTimeout()` **cannot work here**: `app.use('/api/', requestTimeout())` is mounted ~6 000 lines before the routes register, so the timer is already armed by the time such a middleware would run (that ordering is the actual reason #65's imported-but-never-called helper hid the bug instead of fixing it). `server.ts` no longer imports the dead helper, and the doc on `extendTimeout()` says when it *would* be the right tool | `src/server/requestTimeout.ts`, `server.ts` — test `src/server/__tests__/requestTimeoutBudgets.test.ts` (per-path budgets, client deadline < server budget for both client timeouts, mount-before-routes, a real 503 at the budget, no leaked timers) |
| 19 | `flush()` now drains the queue, the in-flight job **and** anything parked in a retry backoff (a new `deferred` counter), bounded by its `maxWaitMs` deadline, and if work is still stranded it logs exactly how much (`N queued, M retrying, K in flight — they will not run`) instead of returning a number that let shutdown say "flushed". `getStats()` reports `pending + deferred`, so `/api/health` (`server.ts:1625`, which just calls `getStats()`) counts the deferred jobs without a second edit | `src/server/queue.ts` — test `src/server/__tests__/jobQueueFlush.test.ts` |
| 20 | The three rules became one: `VIEW_ROLES` / `ROLE_HOME` / `isViewAllowedForRole` in `src/lib/viewRoute.ts`, with `canAccessView` / `canRoleView` / `homeViewForRole` / `roleHomeView` as aliases and `AppContext` re-exporting them. `App.tsx`'s three copied `Set`s deleted; `onPopState` sends a foreign entry through the guarded setter instead of `return`ing; the "three layers, weakest to strictest" comment replaced by the single-rule note | `src/lib/viewRoute.ts`, `src/context/AppContext.tsx`, `src/App.tsx` — tests `studentRoleGuard.test.ts` (aliases agree, every view owned), `sidebarNavMatchesViewRoles.test.tsx`, `studentRoleGuardApp.test.tsx` |

**Corrections to my own report, because the fix pass re-read the code:**

* **QA-STU-08 was wrong.** Onboarding step 2 *does* ask a student for Target Exam and Class/Standard (`src/components/auth/OnboardingPage.tsx:226-240`, submitted at `:113-114`); I had grepped for `label=` attributes and missed the `htmlFor` labels. Nothing to fix; the wizard earns its keep.
* **QA-STU-11 was over-stated.** StudyContext and the AppContext isolation layer already scope real users' buckets (`src/context/StudyContext.tsx:284`), so the unscoped keys hold *demo* rows, not the previous student's content. The genuine part of it — `currentExam` / `activeChannelId` — is now scoped; the demo residue in shared keys is the sandbox's own design and I left it alone.
* **QA-STU-13's role was wrong.** The toggle is in the **parent** block (`isParent`), not the student's; `grep -rn "lowAttendance" src` showed zero producers either way, so removing it was still correct.
* **QA-STU-09 was mostly my harness.** `AnimatePresence mode="wait"` keeps the outgoing view mounted until its exit animation finishes, and jsdom never runs those frames — which is why some views measured "blank" in one probe and "rendered" in another. In a browser the portal roots do render; with the QA-STU-01 guard there is now an explicit refusal + notice either way, so the symptom is covered without a separate change.

**Note on the new limiters behind a proxy:** `makeLimiter` keys on the socket address with `trustProxy: false` (the repo's existing rule — `X-Forwarded-For` is spoofable), so on a shared hostel/school IP the *only* thing that could have been a lockout is the per-account bucket — and `emailBodyKey` includes the addressed email, so a hundred students requesting resets for their own addresses get a hundred buckets. One attacker still cannot burn through anyone else's quota, and cannot rotate past the limit either. Nothing to verify in a browser; the 413 path and the AI chip rendering are the two things worth a real click.

**Still worth a human/browser pass:** push-notification permission on a real device, actual email/SMS delivery for the OTP and reset flows, and one look at the AI chips on a small screen (the wrapper wraps to multiple lines by design, but density is a taste call).

---

# Features a student asked me about that do not exist (reported, not bugs)

| Requested check | Reality in this build |
|---|---|
| Photo / avatar upload | No control anywhere: `ProfileModal.tsx:494` only *renders* `avatarSrc(currentUser.avatar)`. `grep -rn "Change photo\|uploadAvatar\|profile picture" src/components src/services` → 0 hits. Avatars come from DiceBear/initials (`src/lib/avatar.ts`). |
| Student CRUD on notices / attendance / marks / timetable / classes | No views, no routes, no service methods (see QA-STU-13). The only student-side writes are: daily goals, bookmarks, notes/flashcards (study), test attempts, forum threads, chat/doubt messages, marketplace purchases, profile edits, notification prefs. |
| "Remember me" + token expiry UI | Refresh is silent (`src/lib/appSessionClient.ts:286-290`); there is no "session expiring soon" notice. `SessionNoticeBanner` (`src/components/layout/SessionNoticeBanner.tsx:18`, mounted `src/App.tsx:319`) covers device-only sessions, not expiry. |
| Password reveal on both forms | Present on the Supabase-side card (`AuthCard.tsx:649-655`) — the standalone demo form (`AuthForm.tsx:526-539`) has no show/hide toggle, so typing a long password on a phone is blind. |
| i18n / language switcher | None. |
| Export/printer view for a student marksheet | No marks data model; the PDF exports that do exist are progress/report cards (see `cleanPdfArtifacts` in `src/lib/__tests__/sweepUtils.tsx:29-38`). |

# Needs a real device (could not be judged from jsdom)

1. Camera / mic paths — `DoubtChatSystem.tsx:390` logs `[voice] mic unavailable:` on denial; the graceful-degrade copy must be eyeballed on Android Chrome + iOS Safari.
2. WebRTC calls (`src/lib/webrtc.ts`, `callService.ts`) — TURN behaviour on 4G, mute/hold on a phone call interruption.
3. Notification permission UX (`NotificationSettings.tsx:38-43` `requestAccess`) — denied-forever state, quiet hours across timezones.
4. The 413 path in QA-STU-05 with a real 8 MB photo, and whether iOS HEIC uploads pass `file.type.startsWith('image/')` sanity at all.
5. `input type="date"`/`time` on iOS (quiet-hours inputs, `NotificationSettings.tsx:143,150`) and 320 px viewport / iOS auto-zoom on <16 px fonts.
6. Password managers in the two different sign-up forms (one uses a text `identifier` field, the other `auth-email`) — autofill may pick the wrong one.
7. `prefers-reduced-motion` and 120 Hz animation cost (`App.tsx` AnimatePresence page transitions).
8. Print stylesheet (the student dashboard's "Download report" PDF path is exercised by tests, but not print-to-PDF).

# How to re-run this (fast)

The project already ships the harness I used: `src/lib/__tests__/sweepUtils.tsx` (`signupConfirmed`, `boot`, `completeOnboarding`, `goToView`, `assertCleanScreen`, `clickEveryButton`, `EVERY_VIEW`). To reproduce QA-STU-01 in 3 lines:

```tsx
/** @vitest-environment jsdom */
await signupConfirmed('student', 'x@y.test', 'X'); await boot(); await completeOnboarding('student');
await goToView('teacher-create-question');
screen.getByText('Publish to Question Bank');   // ← should never exist for a student
```

and in a browser: sign up as a student, then visit `/index.html?view=teacher-create-question`. For the server-side items, `npm run dev` and:

```bash
for i in $(seq 40); do curl -s -o /dev/null -w '%{http_code} ' -X POST localhost:3000/api/auth/forgot-password \
  -H 'content-type: application/json' -d '{"email":"nobody@example.com"}'; done; echo   # QA-STU-04: no 429s
```

**One process note:** my first draft of this report was written against a stale view of the tree (several cited files/identifiers — `StudyMaterialsSection.tsx`, `studentDataBrowse`, `needsPhoneVerification`, `/api/local/db`, `AuthExpiredModal.tsx` — do not exist in `2dc220d`). Every finding above was re-derived from the current files and, where it is behavioural, re-reproduced by probe; anything I could no longer substantiate was deleted rather than reworded.

---

# §Reconciling with `main` (what the merge pass actually did)

`origin/main` moved **twice** while this work was open: the sweep ran against `2dc220d`, the first rebase target was `32e4cfd`, and by the time this branch was ready `main` was `db6788e` — the merge of PR #66, which itself carried PR #65 (request-timeout / graceful-shutdown work), PR #67 (institution-role QA) and its own teacher-audit commits. Eight new commits, several of them in the exact files this pass touches (`App.tsx`, `AppContext.tsx`, `viewRoute.ts`, `ProfileModal.tsx`, `AuthCard.tsx`, `server.ts`, `notificationService.ts`).

**Method — one patch, not six conflict rounds.** `git rebase origin/main` stopped with conflicts in 6 places across 6 commits, and each stop needed the same reasoning again with only the mid-state in front of me. Since a squash-merge was the delivery anyway, I replayed the whole change as a single patch instead:

```bash
git branch backup/pre-rebase2                                   # nothing lost
git checkout -B wip origin/main
git diff 32e4cfd..backup/pre-rebase2 > /tmp/mywork.patch        # 30 files, +2150/−130
git apply -3 /tmp/mywork.patch                                  # 3-way, against NEW main
```

Two files conflicted — `src/App.tsx` and `src/context/AppContext.tsx` — both inside the role-guard region, which is exactly the region that needed thinking about rather than mechanically merging. Everything else applied clean, which is also the evidence that the two "unrelated" upstream fixes (the resend limiter, the `linkUpdates` toggle) had already replaced my versions of them.

### QA-STU-20 — three predicates answering one question (found while merging, then consolidated)

**Area:** permissions (8), UI/navigation. **Severity:** Major — not a leak, but a UI that argues with itself.
**Where:** `src/lib/viewRoute.ts` held `canAccessView` (a **prefix denylist**: deny any view whose name starts with `teacher-`/`institution-`/`parent-`), `src/context/AppContext.tsx` held `VIEW_ROLES` + `isViewAllowedForRole` (a per-role **allowlist** plus `SHARED_TOOLS`), and `src/App.tsx` kept three **hand-copied `Set`s** of role-prefixed views for its render gate. `AppContext`'s own comment admitted the split: *"onPopState gates with canAccessView (prefix rule), this effect corrects with isViewAllowedForRole (a per-role allowlist)."*
**Repro (parent or student):** as a **parent**, visit `/?view=student-marketplace`.
- the prefix rule **allows** it (the name does not start with `teacher-`/`institution-`/`parent-`) → `onPopState` accepts the entry;
- the allowlist **denies** it → the correction effect bounces state to `parent-mirror`;
- `App.tsx`'s `Set` **allows** it → the student marketplace paints for the frame before the effect lands.
**Expected:** one rule, evaluated identically by the address bar, the state setter, popstate and the render gate.
**Actual:** a flash of another role's screen, a history entry that re-runs the argument on **Back** (so Back looks broken twice), and a URL/state pair that never agree. For a student typing `institution-settings` the three happened to agree — by luck, not by construction.
**Fix (shipped):** the **allowlist is the single rule**, and it moved to `src/lib/viewRoute.ts:95-145` next to `ALL_APP_VIEWS`, because that is the only module both `App.tsx` and `AppContext.tsx` can import without a cycle. It is the strictly stronger rule: it also denies shared student screens (`study`, `forum`, `ai-tools`) to a staff role where the prefix rule waved them through, and — being a *list* — a view added tomorrow is unreachable until someone assigns it an owner (`VIEWS_WITH_AN_OWNER` asserts that assignment in a test). The prefix rule survives only as **`canAccessView`, an alias of the allowlist**, alongside `canRoleView` / `homeViewForRole` / `roleHomeView`, so every importer from #66 and #67 compiles unchanged and *cannot* disagree. `App.tsx`'s three `Set`s are deleted and its gate calls `canAccessView`; `onPopState` no longer `return`s on a refusal but routes the foreign entry through the guarded setter, so a Back/Forward navigation gets the same URL replace + `BlockedViewNotice` as a typed link (that silent divergence was QA-STU-17's popstate twin); the stale "three layers, weakest to strictest" comment in `AppContext.tsx` is replaced by the note that there is now one rule and four call sites.
**Tests:** `studentRoleGuard.test.ts` — the student matrix, that the three exported spellings agree for every role × every view, and that no `AppView` is left without an owner; `sidebarNavMatchesViewRoles.test.tsx` (upstream) — the map vs the Sidebar's own menus; `studentRoleGuardApp.test.tsx` — a real `<App/>`: a student typing `?view=institution-students` lands on their dashboard, reads the notice, the address bar is corrected by `replace`, and an institution admin still gets its own portal.
**Not touched (deliberate):** `main` also carries other sessions' throwaway probe suites — `zzprobe.test.tsx`, `zzprobe3-6/8/9/10`, `passwordProbe.test.ts` — committed into `src/lib/__tests__/`. They pass, they cost CI time, and they assert nothing a maintainer wants pinned. Cleaning them is someone else's follow-up, not a student-role defect, so I left them alone rather than widen this diff.

### What upstream won, and what this pass still adds

| Region | Outcome |
|---|---|
| `forgot-password` / `resend-verification` limiting (QA-STU-04) | **Upstream's `authMailLimiter`** (5 / 5 min keyed IP + addressed email) replaced the two per-route buckets I had written — better, because one bucket covers both email-costing routes. My generic-refusal wording + `console.warn('[resend-verification] upstream refused …')` stayed. |
| "Low attendance alert" toggle (QA-STU-13) | Upstream **repurposed** it into a `linkUpdates` switch that has a real producer (link requests accepted/declined). That beats deleting the row, so their version ships and my deletion was dropped. |
| Role guard (QA-STU-01, 09, 17, 20) | **Consolidated here.** Upstream's `<NotFoundView/>` posture for a cold-loaded foreign link is kept (a 404 does not confirm the other role's screen exists); the setter, popstate and the correction effect now share its allowlist and the `BlockedViewNotice` explains the refusal. |
| Password labels, `institution` bucket (02, 07) | Upstream touched the same lines; my policy-in-the-service (`authService.updatePassword`), the submit gate, and `removeLocal('institution')` were re-applied around it rather than over it. |
| `requestTimeout` (QA-STU-18) | Introduced by #65 with `extendTimeout()` imported but never called → 30 s cap on every AI route. Fixed + `requestTimeoutBudgets.test.ts` pins that each AI route's budget ≥ its client timeout. |
| `jobQueue.flush()` (QA-STU-19), delete-account permit order, `apiResponseBody` | Merged clean, then re-verified — `apiResponseBody.test.ts` and `accountScopedBuckets.test.tsx` are the two suites whose fixtures sit directly on the changed regions, and both pass against the consolidated guard. |

**One merge casualty, recorded because it is the interesting part.** Replaying the patch as a single diff is faster than six conflict rounds, but anything that landed in the *same* hunk as an upstream edit gets resolved by hand and can be lost quietly. Two things were: the `setNotificationScope(...)` call (the QA-STU-10 mechanism shipped, nothing invoked it) and the QA-STU-11 key scoping. The second was caught by `accountScopedBuckets.test.tsx` failing; the first was caught only by reading the file after that failure — the test exercises the *service* directly, so a missing call site in `AppContext` is invisible to it, which is worth knowing before anyone trusts a green suite on its own. Both are back in the tree now, and the account-switch re-read in the isolation effect is new (it was not in the pre-merge version, and without it per-account scoping would have introduced a reverse leak).

**If `main` moves again before merge:** `git fetch origin && git checkout -B tmp origin/main && git cherry-pick -n <this branch's tip> && git diff` — the only files worth re-reading on conflict are `src/lib/viewRoute.ts`, `src/context/AppContext.tsx` (guard + view-sync regions) and `src/App.tsx` (the gate). Then `npx tsc --noEmit && npx vitest run src/lib/__tests__/{studentRoleGuard,studentRoleGuardApp,sidebarNavMatchesViewRoles,accountScopedBuckets,aiSuggestedActions,passwordPolicyParity}.test.* src/server/__tests__/{apiResponseBody,jobQueueFlush,requestTimeoutBudgets,authEmailRouteLimits}.test.ts && npm run build`. A full `npx vitest run` before pushing is still the cheapest way to be sure.

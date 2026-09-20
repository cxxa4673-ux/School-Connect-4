# Full-Stack Audit — 12 areas, all 4 roles (Student · Parent · Teacher · Institution)

- **Date:** 2026-09-19 · **Branch:** `arena/01a0b95c-school-connect-4` @ `a14ccce` (HEAD)
- **Mode:** local/demo (default, koi `.env` nahi) + Supabase-mode code paths + SQL/RLS migrations ka static review
- **Method:** poori `docs/` + `README.md` + `CLAUDE.md` + saari audit/QA reports padhi; phir **aaj ke code par fresh re-verify** — har purana issue (F1–F13, NM1) dobara check kiya ki actually fix hua ya nahi; saath hi naya sweep (buttons, inputs, forms, roles, RLS, API, delete-flow, PWA, landing, deploy files)
- **Runtime evidence:** dev-server live (`tsx server.ts`) — signup/signin/OTP/delete/parent-link/institution/enroll/AI routes curl se probe kiye; security probes (traversal, `.env`, dev-login); `npm run build` alag se chalaaya

## Gate results (aaj, is checkout par — sab MERE machine par chalaye gaye, kisi purani report se copy nahi)

| Gate | Command | Result |
|---|---|---|
| Types | `npx tsc --noEmit` | **PASS** — 0 errors |
| Tests | `npx vitest run` | **PASS — 135 files / 1490 tests, 0 failures** (19:30 min) |
| Build | `npm run build` | **PASS** (vite + esbuild `dist/server.cjs` 459.8 KB) |
| Schema drift | `npm run check:schema` | **CLEAN** — har frontend-written column DB me |
| Dev server | `PORT=3000 npm run dev` | Boot clean, `[DEVELOPMENT]`, startup par sirf 2 expected config-notice |
| Live API | `/api/health` `/api/public-config` `/` `/landing.html` | 200, honest JSON |
| Bad path | `/api/nope` | 404 JSON + correlationId |
| Auth | signup → signin → wrong-pw (`BAD_PASSWORD`) → `whoami` → parent-link/institution/enroll (honest `BACKEND_NOT_CONFIGURED`) → delete `verify-password` (honest) | Sab expected shapes |
| Traversal | `/.env` `/server.ts` `/.git/config` = 404; `--path-as-is /../../etc/passwd` = SPA shell (no leak); `dev-login` = 403/404 jab tak `DEV_TEST_EMAIL` set na ho | ✅ |
| Password policy | client `validate.ts:36-46` (8+, letter+digit) = server `authCore.ts:237` = OTP `MAX_OTP_ATTEMPTS=5` | ✅ parity |

## Scorecard

| Severity | Count | IDs |
|---|---|---|
| 🔴 Critical | **0** | (auth/RLS ka koi aisa chhed nahi jo bina-login data de; par S-1 ko apni multi-school SaaS me tum Critical maan sakte ho) |
| 🟠 Major | **5** | S-1, S-2, S-3, S-4, S-5 |
| 🟡 Minor | **12** | N-1 … N-12 |
| ⚪ Deployment/ops (code nahi, par live site ko chhu raha hai) | 4 | OPS-1 … OPS-4 |
| 📌 Purane issues ka status | 14 | neeche "Round-3 re-verify" table |

---

# 🟠 MAJOR (5)

## S-1. RLS: tests/questions par "koi bhi staff, koi bhi school" — 016 ka ownership-scope later migrations ne silently undo kar diya
- **Kahan (evidence):**
  - `supabase/migrations/016_deep_audit_fixes.sql:69-110` — `test_update_scoped` / `test_delete_scoped`: *author ya same-institution staff* (sahi rule)
  - `supabase/migrations/017_database_linter_performance_fixes.sql:444-453` + `022_clear_security_performance_advisories.sql:131-152` — `test_write_auth` / `test_delete_auth`: **sirf role check, author/institution check ZERO**
  - `022:342-357` (`question_update_staff`), `005:113-120`, `022:123-128` (`question_delete_auth`) — wahi role-only pattern
  - Postgres RLS permissive policies ko **OR** karta hai → `test_update_scoped` zinda hai par broad `test_write_auth` ke aage be-asar. Koi `RESTRICTIVE` policy repo me kahin nahi (grep-verified).
- **Reproduce (Supabase mode):** School-A ka teacher, apne valid session JWT se seedha REST: `PATCH /rest/v1/tests?id=eq.<school-B-ka-test>` `{"title":"hacked"}` → **204**. Isi tarah kisi aur school ke `questions` row ka `correct_option_index` badal do.
- **Expected vs Actual:** Expected — staff apne institution ke (ya apne authored) content ke bahir likh na sake. Actual — cross-institution UPDATE/DELETE khula hai. Iska matlabs: **exam integrity** — koi bhi staff live paper ka answer-key edit kar sakta hai, aur `/api/tests/:id/submit` wahin se score karta hai.
- **Console/network:** koi error nahi — exactly yehi problem hai.
- **Fix (suggested):** ek nayi migration `031_tighten_staff_write_scoping.sql`:
  1. `test_write_auth`, `test_delete_auth`, `question_update_staff`, `question_delete_auth` ko **DROP** karo;
  2. 016 ka scoped predicate `security definer` helper (`public.is_staff_writer(uid)` + institution compare) se dobara likho — linter/advisory dono satisfy;
  3. ya simply `ALTER POLICY ... AS RESTRICTIVE`-style second gate laga do.
  Client side `updateTest`/`deleteTest` ke owner-checks sahi jagah rahenge (dekho S-2).

## S-2. `updateTest` ownership **display-name** se — same-name user doosre ka paper edit kar sakta hai (F10 half-fixed)
- **Kahan:** `src/context/AppContext.tsx:4619` — `const isOwner = target.authorName === currentUser.name || target.authorId === currentUser.id || role==='institution_admin'`
- `deleteTest` is pattern se theek hua (Abhir `:4600-4603` sirf `authorId`/admin), **`updateTest` me purana name-clause bacha hai**. Comment (line 4612-4614) kehta hai "Ownership mirrors deleteTest exactly" — aaj jhooth hai.
- **Reproduce (local/demo):** do student accounts banao, dono ka naam "Rahul" rakho. A se teacher-portal path se test publish (local me kisi bhi authored test) → B login → `updateTest(id, patch)` kisi bhi wrapper se (dev console / future UI edit path) → **A ka title/duration badal jata hai**.
- **Expected:** sirf `authorId === currentUser.id` (+ admin). **Actual:** naam match kaafi.
- **Fix:** `AppContext.tsx:4619` ka name-clause hatao — 1 line.

## S-3. Account delete: parent-link toh scrub hota hai, par chat/calls/groups/roster me ghost data orphan rehta hai
- **Kahan:** server wipe `server.ts:4840-4856` — `test_attempts, daily_goals, bookmarks, tests, questions, chat_messages, marketplace_items, flashcards, mind_maps, study_sessions, study_friends×2, study_groups, forum_threads, student_syllabus_records, ai_usage_log` + `institution_profile, profiles, storage` (`:4908-4930`) + link-JSON scrub (`:4860-4905`)
- **MISS:** `chat_channels` (DM card — deleted user ka `participant_ids`, title/naam row me saved), `calls` / `call_participants` / `call_signals` (025 voice calls), **joined** study groups ka `member_ids`/`members` JSONB (owner-only `user_id` wipe hai), `institution_profile.facultyRoster` + `batches[].teacherId` (deleted teacher campus page me "faculty" bana rehta hai).
- **Reproduce:** Parent P ↔ student S link; P–S family chat + P↔teacher chat bana lo. S delete (password verify). P login → chat list me **"S" ka channel ab bhi hai**; message likho → server accept karta hai (RLS: P member hai), par deliver kisi ko nahi. Call history bhi same. Admin ke Campus→Faculty me deleted teacher ki entry dikhti hai.
- **Expected:** delete ke saath counterpart rows se uid hat-ta (ya channel band ho jata). **Actual:** sirf parent-link JSON scrub hua (2026-09-13 ke F5 fix ka scope) — baaki counterpart cleanup nahi.
- **Asar:** (a) left-behind row me deleted user ka naam/id = GDPR erasure adhoora; (b) user-facing ghost chat.
- **Fix:** `DELETE /api/auth/account` ke wipe me add: for each `chat_channels` row where `participant_ids @> ARRAY[uid]` → `participant_ids := array_remove(...)`, aur 1:1 DM channels (2 participants) jisme dusra side mar gaya optionally `deleted_at` stamp; `delete from calls where ...` + `call_participants`/`call_signals`; `study_groups` rows jisme `member_ids ? uid` scrub; `institution_profile` ke `facultyRoster`/`batches[].teacherId` se hatana. Local mode me isi ka twin `purgeLinkCounterparts` (authService.ts:2932) me karo.

## S-4. `/api/ai/chat` per-user token cap **request body ke `userId`** par — quota poisoning
- **Kahan:** `server.ts:6742` `const userId = sanitizeString(req.body?.userId, 120)` → `:6853` `aiUserOverTokenCap(userId)` → `:7238` `recordAiTokenUsage(userId, result.tokens)`. Doosre AI routes theek hain (`aiBudgetKey` `server.ts:1061-1066` session `req.user.id` prefer karta hai).
- **Reproduce:** koi bhi authenticated (ya local-mode me anon) client `POST /api/ai/chat {"message":"...","userId":"<target-uid>"}` bheje → saare tokens **target** ke din par likhe jaate hain → 50k (`:1120`) hit hote hi target ko har AI call 429. Ulti taraf attacker apna usage khud ke bina-id requests se bacha sakta hai.
- **Expected:** meter hamesha session ke uid se; body ka `userId` ignore/mismatch-reject. **Actual:** body hi authority.
- **Fix:** `const userId = req.user?.id ?? ''` jab credential authenticated ho (requireAiAuth ke baad `req.user` milta hi hai), warna sirf local-demo me body allow; supabase mode me `userId && req.user && userId !== req.user.id → 400`.

## S-5. Fresh-install SQL **stale**: `/setup.html` jo 4 parts batata hai wo migration **014 par ruke hue** hain — 20+ migrations missing
- **Kahan:**
  - `public/setup.html:51-55` → users ko `/setup_part1..4.sql?v=6` paste karne ko kehta hai; `public/setup_part4.sql` ka last bundled file **`014_study_layer_features.sql`** (grep `-- FILE:` se verified).
  - `public/dashboard_setup.sql` bhi peeche hai — usme `join_study_group` **zero** occurrences.
  - Current single-file **`supabase/dashboard_setup.sql`** sahi hai (`20260919090000` + `20260919100000` tak).
  - Guard `scripts/audit-schema-drift.mjs --setup` **sirf `supabase/dashboard_setup.sql`** check karta hai (`:34`), isliye public/ wali purani copy kabhi fail nahi hoti.
- **Reproduce:** naya Supabase project → `/setup.html` follow karo → app chalao → study-group "Join" karo → `PGRST202 could not find the function public.join_study_group`; `questions` writes par `column questions_safe.deleted_at does not exist` (dataService khisi warning yahi scenario hai, `src/services/dataService.ts:78-93`); voice-call tables missing (025), exam/class restrict policies (029), chat membership lockdown (20260919090000) aur delivery guard (023) gayab.
- **Expected:** jo file UI serve karti hai wahi latest ho. **Actual:** do alag copies, ek aaj ki, teen kal ki.
- **Fix:** build-time ek script `sync-setup-sql` jo `supabase/dashboard_setup.sql` se `public/dashboard_setup.sql` + parts regenerate kare; `check:schema --setup` me dono public copies bhi compare karo; ya direct `setup.html` ko `/supabase`-copy serve karne par point karo.

---

# 🟡 MINOR (12)

## N-1. Profile photo upload abhi bhi Nahi (user ki mangi hui "photo upload" feature exist hi nahi karti)
- `uploadService.ts:43-44` docstring "profile avatar" kehta hai par uska **koi caller nahi** — `uploadImageFile` sirf `ProfileModal.tsx:195` (institution logo/banner, `:1471,:1499`). Signup DiceBear seed par unique hai (`authService.ts:577-580`, Round-3 F8 ka short-term fix ✅) lekin user apni asli photo **kabhi set nahi kar sakta** — edit-mode form me bhi koi avatar control nahi (`ProfileModal.tsx:619` sirf `<img>`).
- **Fix:** ProfileModal edit section me `type=file` → `uploadImageFile` → `updateUserProfile({avatar:url})` (service + server route already ready; local mode data-URL fallback bhi hai).

## N-2. PWA "installable" claim jhoothi — koi `manifest.webmanifest` nahi
- README (Design & UX): "PWA (`public/sw.js`) — installable on phone/tablet/laptop". Reality: `index.html` me **`<link rel="manifest">` nahi**, `public/` me manifest file nahi, `beforeinstallprompt` koi handle nahi karta (grep-verified). SW register hota hai (`src/main.tsx:42-62`) but install prompt Android/Chrome par manifest ke bina fire hi nahi karta.
- **Fix:** `public/manifest.webmanifest` (name, icons 192/512, `start_url:"/"`, theme `#020617`) + `<link rel="manifest">`; install-prompt CTA chahiye to `Navbar` me.

## N-3. Mobile bottom-nav ka "Syllabus" tab institution_admin ke liye dead-end
- `MobileBottomNavigation.tsx:83` non-students ko `setCurrentView('syllabus')` bhejta hai, par `viewRoute.ts:107-115` ke `VIEW_ROLES.institution_admin` me `syllabus` **nahi** → admin tab dabate hi BlockedViewNotice + wapas portal. `sidebarNavMatchesViewRoles.test.tsx` invariant Sidebar ke liye pin karta hai — bottom-nav us test ke bahir hai (grep-verified).
- **Reproduce:** phone-width viewport, institution-admin login → bottom "Syllabus" tap → koi screen nahi, "blocked" notice.
- **Fix:** admin ke liye tab hide karo ya label/destination role-wise karo; test ko bottom-nav tak badhao.

## N-4. Teacher → Batch link ka "assignment" hissa hi nahi bana — aur saare teachers ko poora campus dikhta hai
- Batch create karte waqt `teacherId/teacherName = currentUser` **admin** stamp hota hai (`InstitutionDashboard.tsx:377-378`); `saveEditBatch` (`:277-305`) me faculty assign ka koi field nahi. Result:
  - Teacher ka "Assigned Batches" tab literally `institution.batches.map(...)` chalata hai (`TeacherDashboard.tsx:858`) — heading "Assigned Batches & Student Performance Roster", par **koi assignment filter nahi**: har faculty ko campus ke saare batches + enrollment counts dikhte hain (card me `Verified enrollments` count bhi — `:876-880`).
  - `SyllabusTracker.tsx:496-501` me bhi `myBatchIds = enrolledBatches + saare institution batches` — cross-teacher student rosters visible.
- **Expected:** ya to sach me per-teacher scoping, ya UI copy ("All campus batches — your admin assigns...") — abhi copy promise karti hai filter jo exist nahi karta.
- **Fix:** (a) batch form me faculty dropdown (roster se) + `batch.teacherId === me` filter; (b) tab tak heading copy honest karo.

## N-5. Free-text length caps adhoore (F12 ka bacha-kucha)
- Chat 2000 ✅, name 80 ✅, bio 300 ✅, batch 60 ✅. **Par:** `TeacherDashboard.tsx` — **34 inputs, 0 maxLength** (question text, options, test title, resource title/description, schedule…); `ForumView.tsx` 5 inputs 0 caps; `MindMapView.tsx` 9/0; `BookmarksView.tsx` 3/0; group-name/announcement. DB columns `text` hain → lambi string seedha store; local mode me ek hi user ka localStorage quota kha sakti hai; layout `truncate` wale jagah theek hain, bina-truncate jagah tut-te hain.
- **Fix:** server par already `sanitizeString` clamps hain input ke; UI par `maxLength` (question 2000, title 120, body 5000) daal do — pattern same repo me maujood hai.

## N-6. Onboarding `Established year` par range check nahi — ProfileModal wala check yahan apply nahi hota
- `OnboardingPage.tsx:148` `Number(instYear)` as-is; `validateInstitutionContact()` (`:68-76`) sirf email/phone dekhta hai. Doosri taraf **same field** `ProfileModal.tsx:355-359` par `1800…currentYear` validate hota hai → do write paths, do rules.
- **Reproduce:** institution signup → onboarding step 2 "Established" me `9999999` → finish → `InstitutionDashboard.tsx:734` "9999999 • Enrolled Aspirants".
- **Fix:** ek shared `validateEstablishedYear()` dono jagah call kare.

## N-7. "Launch Live CBT Mock Test" button bina Full Mock ke **koi bhi** test launch kar deta hai
- `StudentDashboard.tsx:221` `tests.find(t => t.testType === 'Full Mock') || tests[0]` — agar student ke paas sirf chapter-test hai, CTA (`:332`) wahi launch karta hai "Mock" bolkar. Theek neeche line `:222-223` pehle se yahi lesson likha hai ("No fallback: starting a Full Mock while calling it an 'AI Booster' is a mislabel") — Booster card fix ho gaya (`:400` "Browse Test Series" fallback), Mock card nahi.
- **Fix:** `mockTest?.testType === 'Full Mock' ? startCBTTest(mockTest) : setCurrentView('test-series')` + label switch.

## N-8. Copy jhoote features promise karti hai — "attendance" har jagah, feature kahin bhi nahi
- Koi attendance/notice/timetable/assignment module app me **exist nahi karta** (Round-3 ✓, `docs/PROBLEMS_2026-09-08.md` §3 "No attendance system exists — by design"). Par UI copy abhi bhi:
  - `AddParentModal.tsx:104` "share performance, **attendance** & progress updates"
  - `AppContext.tsx:6115` teacher→parent seed message "Reaching out regarding … class **attendance** and performance"
- **Fix:** copy se "attendance" hatao ya module roadmap par ho to "(soon)" mat — sirf honest rakho.

## N-9. GitHub workflow: `npm-publish.yml` dead template — har GitHub release par `npm publish` attempt (hamesha fail, `"private": true`)
- `.github/workflows/npm-publish.yml` AI-Studio/GitHub ka boilerplate hai; `on: release` → `npm ci && npm test && npm publish` → private package reject. Doosri taraf **PR/branch CI bhi nahi** (tsc/vitest gate manually chalane padte hain).
- **Fix:** ya delete, ya replace with `ci.yml` (push+PR par `tsc --noEmit`, `vitest run`, `vite build`) — repo ke apne "gate before handoff" rule ko machine-enforce karega.

## N-10. Study-group join code length ka message logic se match nahi karta
- `StudyContext.tsx:1376` `if (wanted.length < 4) return …'Join codes are 6 characters.'` → 4–5 char input length-check **pass** karke lookup miss par jaata hai; code 6-char hai hi nahi to phir bhi "check the code" round-trip.
- **Fix:** `< 6` (ya generator `joinCode` length constant se compare).

## N-11. Scheduled reminders sirf tab tak zinda hain jab StudentDashboard mounted ho
- `StudentDashboard.tsx:207-218` interval mount/unmount se chalu/band hota hai — shaam ko chat/analytics/pyq par baithe student ka 20:00/22:00 reminder us din miss (60s tick dashboard unmounted hone par khatam). Parent/teacher/admin ko to bilkul nahi (by design).
- **Fix:** interval `AppShell` (App.tsx) par shift karo, view-gating `show` ke andar.

## N-12. Auth surface teen baar duplicated hai (maintenance hazard — F1-type regressions isi se aate hain)
- `LoginPage.tsx:448/455` → `StandaloneAuthForm` (root `src/components/AuthForm.tsx`) aur `AuthCard`; `AuthModal` → `auth/AuthForm.tsx`. Teenos me alag prefill (`?signup=1`), alag validation call-paths; password-hint bug (Round-3 F1) exactly is duplication ki wajah se 5 jagah fix karna pada tha.
- **Fix (refactor):** ek `<AuthForm variant="page|card|modal">`; `loginFlow.test.tsx` + `standaloneAuthForm.test.tsx` guard rahenge.

---

# ⚪ OPS — code theek hai par LIVE site aaj bhi in 4 cheezon ke bina adhoora hai
`docs/LOGIN_AUTH_CHECK_2026-09-17.md` ke mutabik (Vercel `school-connect-4-bvtv`), aur mera `/api/public-config` probe aaj bhi yahi dikha raha hai (dev): `channels.email:false, sms:false` + `phoneOtpProvider` absent.
1. **OPS-1** Vercel env: `EMAIL_PROVIDER=brevo` + `EMAIL_API_KEY` + `EMAIL_FROM_EMAIL` — iske bina Gmail OTP Supabase ke 2/hour mailer par atka hai ("OTP nahi aata" ka root cause).
2. **OPS-2** Supabase Email Templates (signup/magic-link/reset) me `{{ .Token }}` line — 6-digit code warna email me hota hi nahi.
3. **OPS-3** `PHONE_OTP_PROVIDER=sms` + `SMS_PROVIDER=twofactor` + key → number par pakka SMS (varna Google call-fallback India me SMS block kar deta hai).
4. **OPS-4** `APP_SESSION_SECRET` (openssl rand -hex 48) + `REDIS_URL` + custom domain par `VITE_APP_URL` — serverless instances ka OTP/session aapas me match hona isi par hai. **Har env change ke baad Redeploy (VITE_* bake hote hain).**

---

# 📌 Round-3 (2026-09-13) ke issues — aaj ka re-verify

| ID | Issue | Status aaj |
|---|---|---|
| F1 | Password hint 6 vs 8 | ✅ **FIXED** — `AuthCard.tsx:673`, `AuthForm.tsx:572` "At least 8…" |
| F2 | Role→view guard missing | ✅ **FIXED** — `viewRoute.ts:95-116` `VIEW_ROLES` + `App.tsx:132` render-gate + BlockedViewNotice + `sidebarNavMatchesViewRoles` test (bottom-nav chhoota: N-3) |
| F5 | Delete par ghost parent-link | ✅ **FIXED** — local `purgeLinkCounterparts` (`AppContext.tsx:3529`), server scrub (`server.ts:4860-4905`) — **par baaki counterparts abhi bhi orphan: S-3** |
| F6 | Empty question-attach bubble | ✅ FIXED — guard `DoubtChatSystem.tsx:853-858` + backstop `AppContext.tsx:4976-4978` |
| F7 | Empty batch name silent | ✅ FIXED — `InstitutionDashboard.tsx:352-356` |
| F8 | Photo upload / same stock photo | ⚠️ **HALF** — unique DiceBear ✅; user photo upload ✗ (N-1) |
| F9 | Dead `UserPreferencesSettings` + placebo language pref | ✅ FIXED — file hat gaya, `preferences.ts:481` pe marker |
| F10 | deleteTest ownership by name | ⚠️ **HALF** — delete fixed (`AppContext.tsx:4600-4603`); **updateTest:4619 abhi bhi name-based** (S-2) |
| F11 | Publish double-click | ✅ FIXED — `isPublishing` guard (`TeacherDashboard.tsx:506,522,1739-1742`) |
| F12 | Length caps | ⚠️ PARTIAL — chat/name/bio/batch par ✅; 60+ inputs abhi bhi uncapped (N-5) |
| F13 | No process crash handler | ✅ FIXED — `server.ts:8115-8116` |
| NM1 | test-result galat attempt | ✅ FIXED — `TestResultView.tsx:19` `currentAttempt || testAttempts[0]` + comment; `attemptsNonce` deep-link resolve |
| — | `server.ts` request-level 500s / startup | ✅ aaj bhi clean |

---

# 12-Area Scorecard (user ki list par ek-ek)

1. **Signup/Profile** — saare fields wired; email/phone regex, role-wise required, verify-gating (`check-verified` + `resend-verification` + rate-limiters `server.ts:3480,4316`), password policy parity client↔server, Google/Firebase auto-route ✅. ⚠️ N-1 photo upload, N-6 year, S-2-adjacent. Submit→onboarding→role-home ✅ (`OnboardingPage.tsx:125-155`).
2. **Login/Logout/Session** — wrong-pw `401 BAD_PASSWORD` (live-tested) ✅; remember-me localStorage↔sessionStorage with read-order ✅ (`authService.ts:84-111`); appToken 12h + refresh 30d + `autoSignoutGuard` + deleted-uid revalidation (`autoSignoutGuard.ts`, tests `deletedAccountRevalidation`) ✅; back-button: viewRoute history sync + login-gate ✅. Local sessions never expire — demo design.
3. **Dashboard** — charo portals real-derived (streak/accuracy/due/goals); NaN guards (`Number.isFinite` 11 sites, 0/0 guards, honest `—` — dash counts 39/60/21/16 cards me); loaders/empty states wired ✅. ⚠️ N-7 (Mock fallback mislabel). Koi hardcoded stat nahi mila.
4. **Har button wired** — multiline-aware `<button>` sweep: 7 hits, sab justified (resend cooldown / active tab / future-date cell / motion wrapper). `href="#"` = **0**. TODO/FIXME/'coming soon' = **0**. Landing ke saare `data-open-signup` wired ✅.
5. **Har input** — 55 `<select>` sabke options (dynamic catalog `exam_options`/`class_options` + empty-state guards); date/time native inputs with defaults (`NotificationSettings.tsx:148,158`); file-upload real (`uploadService.ts` 10MB/type guards + server multer `6413-6415` + 413 mapping); search boxes filter karte hain (chat, marketplace haystack topics+sections tak) ✅. ⚠️ N-5 caps, N-3 admin tab.
6. **CRUD** — tests/questions (create,edit,withdraw + ownership+audit log), batches (create/rename/delete — enrolled-batch par delete **blocked hone ke baad**), enroll/move/unenroll (server-verified), attendance/notice/timetable/assignment **app me hain hi nahi** (unke CRUD ka sawal N/A — dekho N-8), marks = server-side scoring `POST /api/tests/:id/submit` (answer key browser tak nahi, DB marking scheme `M1`, overtime flag), parent-link request/accept/reject/cancel/unlink ✅, marketplace publish/edit/unpublish ✅, forum/friends/groups/flashcards/mindmaps/goals/bookmarks ✅ — 1490/1490 tests green isi claim ka saboot hain. ⚠️ S-1/S-2 write-scoping, N-4 teacher-batch.
7. **Forms & validation** — empty-submit guards har jagah (F7-type silent-return nahi mila), email/phone/SC-ID validators shared (`validate.ts`), negative numbers `min=` + `Math.max(1,…)` clamps (`StudyTimer.tsx:438-441`), duplicate guards (batch name case-insensitive, class list dupe, friend-request, enroll), XSS: React escaping + KaTeX `trust:false` + marketplace link scheme-allowlist + multer filename sanitize ✅. ⚠️ N-5, N-6.
8. **Permissions/Roles** — view-guard ✅ (F2), data scoping: `filterScopedTests/Attempts/Channels` + institution stamps (021) + RLS select-side tight; local mode me `switchRole` sirf preview-jagah (Supabase me pura hidden `canSwitchRoles()`), demo content `isDemoUser`-gated (auto-replies `AppContext.tsx:5067`, directories `userScope.ts:153`) ✅. ⚠️ **S-1** (server write-scoping), S-2 (client name-ownership), N-4 (cross-teacher visibility within institution).
9. **API/Backend** — 53 routes; har auth/limits route par limiter (IP+identifier keys), `requireAppAuth/requireAiAuth` gates, honest 503+deployerDetail when service-role missing (live-tested), 404-catchall JSON, CORS allowlist (evil origin → no ACAO), helmet+nosniff+HSTS, `Cache-Control: no-store` on `/api/*`, prototype-pollution guard (200, key dropped), multer 413→400 mapping, unhandledRejection/uncaughtException handlers, graceful shutdown + queue flush ✅. ⚠️ S-4 (`/api/ai/chat` quota attribution).
10. **UI/Responsive** — shell `100dvh`, sidebar scroll, mobile bottom bar 44px targets, chat pinned (`FULL_HEIGHT_VIEWS`), tables `overflow-x-auto`, `overflow-x:hidden` guard, dark-first + light remap (index.css tokens), broken images → boot-time capture-phase fallback (`remoteImageFallback.ts`, QA-STU-14) ✅. ⚠️ N-2 (install), N-3 (admin mobile tab). App English+Hinglish copy — koi i18n framework nahi (by design, "translations missing" N/A).
11. **Console/Network** — server log aaj zero warnings/errors (2 expected notices); dev HTML shell me no-flash theme script; koi React controlled-input warning site nahi (sweep: 0 `value=`-without-`onChange`); build me sirf chunk-size advisory (main bundle 931 KB — lazy-split theek, par `index` heavy: consider manualChunks for katex/jspdf/recharts); real-browser capture is sandbox me possible nahi — 1490-test suite + dev-server logs hi evidence substitute hain.
12. **Account delete** — password **ya** OTP proof (single-use permit, expiry, burn-before-wipe ordering `server.ts:4786-4800`), 16-table owned-row wipe + storage objects + auth-user delete, local registry+bucket purge, re-login blocked, login page par landing, parent/child link scrub ✅. ⚠️ **S-3** — chat/calls/groups/roster counterparts orphan (ghost chat cards).

---

# Roles ek-duse se link ho rahe hain? (haan — verified)

| Link | Mechanism | Verified |
|---|---|---|
| Parent → Student | `SC-STU` request → student **accept** (blind link impossible) → mirror sync (Supabase `parentLink.ts` / local `linkedChildMirror`) → cancel/reject/unlink/refresh | ✅ routes `server.ts:4975-5191` + `parentLink.test.tsx`, PARENT_ACCOUNT_RETEST |
| Student → Parent chat | `openParentChat` → accepted-link se real `student_parent` channel (pehle silent no-op tha — ab create+message) | ✅ `AppContext.tsx:5430-5512` |
| Institution → Student | enroll/move/unenroll by verified `SC-STU`, `institution_id` stamp, batch id sync | ✅ `server.ts:5341-5524` + QA tests (enrol stamps, removal clears) |
| Institution → Teacher | faculty roster add/remove `SC-TCH`; batch→teacher **assignment UI nahi** (N-4) | ⚠️ roster ✅, assignment ✗ |
| Teacher → Student/Parent | doubt queue = real `isDoubt` count; `addStudentChatByUniqueId`/`addParentChatByUniqueId` role+existence verified | ✅ `AppContext.tsx:6134-6290` |
| Peer friends | send/accept/decline/cancel, badge | ✅ `FriendsView.tsx:337-398` |
| Study groups | atomic `join_study_group` RPC (owner-only nahi), local cross-bucket join | ✅ (fresh-install par S-5 ki wajah se RPC missing ho sakta hai) |
| Chat role types | `student_teacher`/`student_parent`/`parent_teacher`/`peer_student`/`class_group` — galat role ka ID galat channel me nahi jata (role checks live dekhe) | ✅ |

---

## Sabse pehle kaunsa fix lagaoon?
1. **S-1** (RLS scoping — nayi migration `031`) → **S-2** (1-line)
2. **S-3** (delete me counterpart scrub extend) + **S-4** (session uid)
3. **S-5** (public SQL sync script)
4. N-1 (avatar upload — backend ready, ~40 lines UI) → N-3/N-7/N-8 (chhote UX fixes)
5. N-5 (caps) + N-9 (CI workflow)

Bolo to in sab ko implement kar doon — har fix ke baad same gate loop: `tsc --noEmit` + `vitest run` (1490) + `npm run build` + dev smoke, commit-per-fix ke saath.

---

# ✅ APPLIED FIXES — 2026-09-19 (post-report implementation round)

User bol diya "ye sb thik kro" — poora report implement hua. Gates (apply ke baad, final run):
`npx tsc --noEmit` clean · `npx vitest run` **1491/1491 green** · `npm run build` clean · dev-smoke:
`/`, `/manifest.webmanifest`, `/icons/*`, regenerated `/setup_part4.sql` (031 present) — sab 200.

| # | Status | Kya laga |
|---|--------|----------|
| **S-1** | ✅ FIXED | Nayi migration `supabase/migrations/031_tighten_staff_write_scoping.sql`: role-only `test_write_auth`, `test_delete_auth`, `question_update_staff`, `question_delete_auth` + orphan `question_delete_staff` DROP; `test_update_scoped`/`test_delete_scoped` + naye `question_update_scoped`/`question_delete_scoped` recreate — author (`author_id`, questions me legacy `teacher_id` bhi) OR staff-jisaki-institution row par match (questions ka reach parent `tests.institution_id` se). 016 ka legacy carve-out (`is_public AND author_id IS NULL`) tests me retained. INSERT policies untouched. **PGlite-par live verify**: pre-fix foreign-teacher UPDATE leak (1 row), post-fix 0 rows; 15-case matrix (owner-allow, cross-inst block, legacy-bank allow, standalone-question safe, WITH-CHECK) sab pass. Migration `dashboard_setup.sql` me fold ki (naya `-- FILE: 031…` section) → fresh-project path bhi covered. |
| **S-2** | ✅ FIXED | `updateTest` (AppContext) ka `authorName === name` clause hataya — edit bhi ab delete jaisa id-only ownership. |
| **S-3** | ✅ FIXED | server.ts delete-account wipe extended: **chat_channels** (shared channels se `participant_ids` scrub + `moderator_id` null; ≤2-member DMs unke messages ke saath delete), **calls/call_participants/call_signals** (caller/participant/from/to rows), **study_groups** (joined groups ke `member_ids`+`members` se phantom removal), **institution_profile** (doosre admins ke `enrolled_teachers` se row filter, `batches[].teacherId→''/Unassigned`, `enrolled_students` + legacy `teachers[]` bhi). Sab best-effort, per-table failure baaki ko abort nahi karta; `wiped`/`failures` counters extend. **Local parity**: `authService.purgeLinkCounterparts` ab `scrubSelfFromPeerBuckets` bhi chalata hai — peers ke mirrored `sc_channels_*`/`sc_chatMessages_*`/`sc_studyGroups_*`/`sc_institution_*` buckets se deleted-account ka har reference. |
| **S-4** | ✅ FIXED | `/api/ai/chat` quota-key ab `req.user.id` (session) priority — body.userId sirf tab jab session na ho; spoofable key ka race khatam. |
| **S-5** | ✅ FIXED | `scripts/sync-setup-sql.mjs`: `supabase/dashboard_setup.sql` (canonical) se `public/dashboard_setup.sql` + `setup_part1..4.sql` regenerate; `--check` mode drift par exit 1. Parts **rebalanced** (purane anchors se part4 = 165 KB paste ban raha tha — ab max 83 KB; naye anchors `006 / 015 / 021`). Preamble-SQL guard, anchor-missing guard. `npm run check:schema` me wire + naya `npm run sync:setup-sql`. Stale copies (dashboard 70 KB peeche thi) regenerate; `setup.html` ke `?v=` cache-bust v6→v7. 32/32 sections round-trip verified. |
| **N-1** | ✅ FIXED | ProfileModal edit-view me real photo upload: `uploadImageFile` (2 MB image validation, Supabase `/api/uploads`; local mode data-URL) — choose/change/remove, live header-card preview, busy + inline error/OK states; `avatar` already persisted-field tha. |
| **N-2** | ✅ FIXED | `public/manifest.webmanifest` (name/start_url/standalone/theme+bg #020617/192+512+maskable icons/2 shortcuts) + `<link rel="manifest">` in index.html + PNG icons ImageMagick-generated (`public/icons/`, brand mortarboard, no external hosts) + `sw.js` precache me manifest/icons, `CACHE_VERSION` v3→v4, real 180px apple-touch-icon. "PWA installable" ab sach me true. |
| **N-3** | ✅ FIXED | Mobile bottom-nav: institution_admin ka "Syllabus" tab dead tha (view allow-list reject → home bounce); ab admins ko "Tests" label se `institution-tests` khulta hai; teachers ka `syllabus` behavior unchanged. |
| **N-4** | ✅ FIXED | (a) Batch create **aur** edit forms me "Class Teacher" picker (`enrolledTeachers` roster se, dedup) — admin ab sach me faculty assign kar sakta hai, `'— Unassigned —'` = sab faculty ke liye visible; create ab admin ko silently teacher nahi banaata. (b) TeacherDashboard "Assigned Batches" + SyllabusTracker `myBatchIds` ab real filter (`teacherId===me || !teacherId`) — poora campus har teacher ko nahi dikhta. Bonus: `saveEditBatch` ka duplicate `name,` object key bhi clean. |
| **N-5** | ✅ FIXED | 38 `maxLength` attrs: TeacherDashboard 20 (question 2000/options 400/test+resource titles 120…), ForumView 4, MindMapView 4, BookmarksView 1, StudyGroupsView 3 (name/announcement), InstitutionDashboard 6 (batch/exam-fields). Ek duplicate-attr collision (batchName) pakad ke resolve. |
| **N-6** | ✅ FIXED | Onboarding establishment-year range check (1800…current-year) — ProfileModal ke rule se align. |
| **N-7** | ✅ FIXED | StudentDashboard: `mockTest` fallback (`|| tests[0]`) removed — Full Mock na ho to CTA "Browse Test Series" karta hai, galat label ke saath galat paper launch nahi. |
| **N-8** | ✅ FIXED | Seed copy honest: "attendance bhi yahi se" jaisa jhooth (feature hai hi nahi) AddParentModal + AppContext seed message se hata. |
| **N-9** | ✅ FIXED | `npm-publish.yml` (release par private app ko npm par publish karne wala ghanta) DELETE; naya `.github/workflows/ci.yml`: push/PR → `npm ci` → `tsc --noEmit` → `vitest run` → `build`, node 22, concurrency-cancel, Vars-based optional Supabase env. |
| **N-10** | ✅ FIXED | StudyContext join-code guard ab exactly-6 check karta hai (`.length !== 6`). |
| **N-11** | ✅ FIXED | Scheduled-reminder tick StudentDashboard se **AppShell** me shift (student-role gated, 60 s); streak calc `lib/dailyGoals.currentStreakDays()` me extract — ab view switch par reminders nahi marte, aur card/scheduler ek hi implementation padhte hain. |
| **N-12** | ⏸ SKIPPED (deliberate) | TeacherDashboard/InstitutionDashboard mega-file split refactor-only hai; is round ka scope behavioral fixes tha. Split ka koi bhi adhoora karna risk zero-benefit — future PR ke liye flagged. |

Ops items (OPS-1…4: Vercel env vars, Supabase `{{ .Token }}` mail/SMS templates, `APP_SESSION_SECRET`/`REDIS_URL`) code-side nahi hain — deployer-side pending, status unchanged.

# Full-App Audit Report — Round 3 (12 areas)

- **Date:** 2026-09-13 · **Branch:** `arena/01a09989-school-connect-4` @ `0bdbd09` (NC1/NC2 + NH1–NH8 fixes included)
- **Mode:** local/demo (default, no Supabase) + Supabase-mode code paths jahan relevant
- **Method:** static code-chain analysis + **runtime probes** (real app, jsdom, zero mocks except analytics) + **live API smoke** (`tsx server.ts` + curl)
- **Scorecard:** tsc 0 errors · vitest 1030/1030 (fix-commit par) · `vite build` OK · server log me zero 500/crash

## Summary

| Severity | Count | IDs |
|---|---|---|
| 🔴 Critical | **0** | — (is round me koi naya data-loss bug nahi; NC1/NC2 pichhle round me fix) |
| 🟠 Major | **2** | F2 (role-guard poori tarah missing), F5 (delete par ghost link) |
| 🟡 Minor | **9** | F1, F6–F13 |
| 📌 Pichhle report se still-open (re-verified) | 1 | NM1 |

---

## 🟠 MAJOR

### F2. (runtime-PROVE) Role→view guard poore app me MISSING — student teacher/institution portal khol kar PUBLIC test publish kar sakta hai
- **Kahan:** `src/App.tsx` view-switch (~117-213, koi role check nahi) → `TeacherDashboard.tsx` (poori file me `currentUser.role` ka 1 bhi check nahi) → `createTest` (`AppContext.tsx:3862`, koi role guard nahi). Same family: `updateInstitution` (`AppContext.tsx:3211`), `addStudentToInstitution` (role/existence check hai, caller-role guard nahi), `InstitutionDashboard.tsx` (koi guard nahi).
- **Reproduce (student se):**
  1. Student signup → onboarding → dashboard.
  2. Address bar me `?view=teacher-create-test` kholo → **"Compose a Test from the Question Bank" form render hota hai, koi "not authorized" nahi.**
  3. Title + 1 question select → "Publish Test to Test Series" → `✅ "…" published! Find it in Test Series.`
  4. `?view=test-series` → student ka paper list me, teacher-authored jaisa.
- **Proof (runtime):** probe `F2: a student opens the teacher-only create-test view and publishes a PUBLIC test` — **PASS**. Bucket forensics: paper `isPublic: true, authorId: <student-uid>` ke saath persist hua. (`isPublic: test.isPublic ?? !currentUser.institutionId` — independent student hamesha public publish karta hai; `filterScopedTests` public paper sabko dikhata hai.)
- **Expected vs Actual:** Expected — teacher-only views par student ko access-denied + wapas bhejo; `createTest`/`updateInstitution` caller role enforce karein. Actual — poora teacher + institution portal (create-test, create-question, batches, students, faculty, tests, settings) har role ke liye khula hai.
- **Asar:** Local mode me student ka paper usi device par sabke Test Series me (`isPublic` + shared read path); Supabase mode me RLS (migration 022, staff-only) server par rokegi, par UI tab bhi jhootha `published!` dikhayega → silent client/server divergence. Institution side: koi bhi role batches bana / students enroll kar sakta hai (real user ke liye in-memory, reload par gaya; demo ke liye persisted).
- **Suggested fix:** (1) `App.tsx` switch ya `setCurrentView` wrapper me `VIEW_ROLES: Record<AppView, UserRole[]>` guard + galat role par role-home redirect; (2) `createTest`/`updateInstitution`/`addStudentToInstitution` me `currentUser.role` check; (3) Supabase mode me RLS reject par `published!` ki jagah error (sync-error path already hai — `SyncErrorBanner`).
- **Console/network:** koi error nahi — yehi dikkat hai, sab "successfully" hota hai.

### F5. (runtime-PROVE) Account delete karne par doosri side ka link zinda rehta hai — Parent Mirror par GHOST child
- **Kahan:** client wipe (`AppContext.tsx:3039-3180`, phase 2b) + `purgeLocalAccountRecords` (`authService.ts:2534`) + server wipe (`server.ts:4466-4560`, `DELETE /api/auth/account`) — teeno sirf **departing account ki rows** mitate hain; **counterpart profile ke `sentChildRequests`/`linkedChildIds`/`incomingChildRequests` ko koi haath nahi lagata.**
- **Reproduce:**
  1. Parent P + student S banao, link accept karwao (P ke mirror par S dikhe).
  2. S se Profile → Delete My Account (password verify) → S ka signin fail (delete sahi hua ✅).
  3. P se dobara login → **mirror par ab bhi "F5 Student (SC-STU-…)" — 0% progress, chat kabhi deliver nahi hoga.** Hamesha ke liye atka ghost.
- **Proof (runtime):** probe `F5: deleting the linked student leaves a ghost child on the parent mirror` — **PASS** (delete `ok:true`, student re-login `ok:false`, parent mirror par naam phir bhi maujood).
- **Expected vs Actual:** Expected — delete ke waqt counterpart ke link-fields se entry hate (local: registry patch; server: parent/child profile rows ka JSON update) ya roster dead-code ko filter kare. Actual — roster sirf link-state se banta hai, kabhi existence check nahi (`ParentDashboard` roster + `SyllabusTracker` roster).
- **Note:** baaki delete-flow solid hai — buckets purge, registry purge, server owned-rows + storage wipe, re-login blocked. Kami **sirf link-counterpart cleanup** ki hai (dono modes).
- **Suggested fix:** local — `deleteCurrentUserData` me `patchLocalProfileById` se har counterpart row se meri entries nikalo (mere `sentChildRequests[].childId` + mujhe point karne wale `incomingChildRequests` scan karke); server — wipe me `profiles` rows ka link-JSON cleanup (service role se) profile row delete se pehle.
- **Console/network:** koi error nahi.

---

## 🟡 MINOR

### F1. (runtime-PROVE) Password hint "min 6 chars" vs asli policy 8 chars + letter + digit
- **Kahan:** labels — `AuthCard.tsx:636,641`, `AuthForm.tsx:1265,1267,1548,1550`, `ProfileModal.tsx:1429,1431`; policy — `validate.ts:36-48`.
- **Reproduce:** Signup par 6-char password (`abcdef`) bharo → `Password must be at least 8 characters.` Probe `F1` — **PASS** (label render + rejection dono runtime me pakde).
- **Expected:** hint me real policy (`8+ characters, letter + number`) — khaas taur par reset-password (1265) aur change-password (1429) par jahan user phas sakta hai.
- **Suggested fix:** 5 labels me copy badlo; `loginFlow.test.tsx:109,114` bhi wahi galat label assert karta hai — test update karo.

### F6. (code-PROVE) Khali question-bank se "question attach" → attach gayab ya BILKUL KHALI message bubble
- **Kahan:** `DoubtChatSystem.tsx:591-600` — `const q = … || questions[0]`; `if (q)` fail hone par koi attachment nahi banta, **koi error nahi**, seedha `sendMessage()` (~603). `sendMessage` me empty-guard hai hi nahi (`AppContext.tsx` ~4400).
- **Reproduce:** fresh student (bank khali) → kisi chat me Attach → Question → (a) kuch type karke bhejo → text jayega par **manga hua reference gayab, bina bataye**; (b) bina text bhejo → **khali bubble** post hoga.
- **Expected:** baaki attach-types jaisa guard (`image`/`file`/`formula` me hai — "…first — nothing to send yet."): `if (!q) { setFileError('Your question bank is empty — add a question first.'); return; }`.
- **Suggested fix:** `DoubtChatSystem.tsx:591` ke baad `!q` guard + defense-in-depth ke liye `sendMessage` me `if (!text.trim() && !attachments?.length) return`.

### F7. (code-PROVE) Create-batch me khali naam → chup-chaap return, zero feedback
- **Kahan:** `InstitutionDashboard.tsx:125` — `if (!batchName.trim()) return;` (submit button kaam karta *lagta* hai).
- **Expected:** `setBatchMsg('⚠️ Enter a batch name.')` jaise baaki forms karte hain (`handleCreateTest` me warning hai).
- **Suggested fix:** 1-line — return se pehle `batchMsg` set karo.

### F8. (code-PROVE) Photo upload hai hi nahi; har local-signup user ko EK HI stock photo milti hai
- **Kahan:** `authService.ts:580,1714` (fixed Unsplash URL), Google-login par `photoURL` (975); `ProfileModal.tsx` me avatar sirf **display** hota hai (`avatarSrc`, :494) — edit/upload control poore app me kahin nahi.
- **Asar:** har parent/teacher/student ki photo ek random aadmi ki — profile/hero/chat me galat pehchan. (Area-1 "photo upload" check ka natija: feature exists hi nahi.)
- **Suggested fix:** short-term — signup par DiceBear seed (jaise chat avatars me hota hai) taaki photo unique ho; long-term — ProfileModal me file-upload (uploadService already hai) ya preset picker.

### F9. (code-PROVE) Language preference write-only placebo + poora preferences panel DEAD UI
- **Kahan:** `preferences.ts:481-482` (`getLanguage`/`setLanguage`) ke **zero readers**; `applyAll()` theme+fontSize lagata hai, language kabhi apply nahi hoti; `UserPreferencesSettings.tsx` (theme/fontSize/language dropdowns) ko **koi import/render nahi karta** (grep: 0 usages).
- **Asar:** user-facing nuksan abhi zero (panel unreachable hai), par (a) dead code future dev ko bhatkayega, (b) agar panel kabhi wire hua to language dropdown placebo hoga.
- **Suggested fix:** ya to panel ko Settings me wire karo + `applyLanguage` implement karo, ya file hatao. (Theme sahi kaam karta hai — `ThemeContext` + Navbar toggle alag se wired hai ✅.)

### F10. (code-PROVE) `deleteTest` ownership naam se — display-name spoof se delete
- **Kahan:** `AppContext.tsx:3881-3890` — `target.authorName === currentUser.name ||` pehla check hai.
- **Asar:** local/demo me same-name user doosre ka paper uda sakta hai. (Server par RLS + `author_id` sahi hai, isliye Minor.)
- **Suggested fix:** naam-wala clause hatao, sirf `authorId === currentUser.id` (+ admin) rakho.

### F11. (code-PROVE) "Publish Test" double-click → duplicate paper (koi submitting-guard nahi)
- **Kahan:** `TeacherDashboard.tsx:180-210` (`handleCreateTest` sync, button kabhi disable nahi hota).
- **Asar:** tez double-click par 2 paper (`test_fac_<Date.now()>` — same-ms par same id → React duplicate-key warning + delete dono ko ek saath udata hai).
- **Suggested fix:** `isPublishing` state + `disabled={isPublishing}` (wahi pattern `handleEnrollStudent` me hai ✅).

### F12. (code-PROVE) Free-text par koi length-cap nahi (sirf OTP codes par `maxLength` hai)
- **Kahan:** `maxLength` grep — sirf 6-digit code inputs par hai (`AuthForm`, `AuthCard`, `PhoneOtpForm`); naam/chat-message/bio/goals par kuch nahi.
- **Asar:** bahut lamba naam layout tod sakta hai (kahin `truncate` hai, kahin nahi); unbound chat history per-user localStorage quota kha sakti hai.
- **Suggested fix:** naam 80, chat message ~2000, bio/goals par sane caps + DB `varchar` check.

### F13. (observation) Server par process-level crash-handler nahi
- **Kahan:** `server.ts` — `unhandledRejection`/`uncaughtException` handlers zero (grep-verified). Request-level handling solid hai (central `ApiError` middleware :6922, multer mapping, `/api/*` 404 :6910).
- **Asar:** request-context ke bahar ka throw process girayega (PM2/systemd restart par bharosa). Express apps me aam, isliye observation.
- **Suggested fix:** dono handlers + graceful shutdown (log + `process.exit(1)` taaki orchestrator restart kare).

---

## 📌 Pichhle report se still-open (is round me re-verified: 1)

| # | Mudda | Status |
|---|---|---|
| NM1 | `test-result` refresh/deep-link par `currentAttempt \|\| testAttempts[0]` galat attempt dikha sakta hai (`TestResultView.tsx:17` — line aaj bhi waisi hai) | **Still open** |

> NM2–NM9 is round me dobara verify nahi kiye — na fix kiye gaye hain, na assert kiya ja raha hai. Chaho to agle round me unka targeted re-test kar dunga.

---

## ✅ Area-wise — jo SAHI paya gaya (12 areas ka coverage proof)

1. **Signup/Profile** — email regex, role-wise required fields, institution flow, verify-gating, skip-patterns sab wired; post-signup redirect (verify → auto-signin → onboarding → role-home) sahi. Sirf F1 (hint copy) + F8 (photo) mile.
2. **Login/Logout/Session** — galat password par sahi error (`NO_ACCOUNT`/401, runtime-parखा); remember-me (localStorage vs sessionStorage) + read-order sahi; logout par server-credential bhi clear; back-button popstate + login-gate sahi (logout ke baad back dabane par LoginPage, kyunki `isAuthenticated=false`). Local sessions kabhi expire nahi hote — demo-mode design, bug nahi mana.
3. **Dashboard** — student/parent/teacher/institution cards real derived data; NaN-guards maujood (`InstitutionDashboard` avg-ternary :612, syllabus `0/0` guards); empty-states honest. Koi hardcoded stat nahi mila.
4. **Har button wired** — `<button>` sweep (multiline-aware): 6 hits, sab justified (cooldown-disabled resend, active-tab, future-date cells, motion wrapper). `href="#"` — **zero**. Dead-link sweep (`EVERY_VIEW` suite) green.
5. **Har input** — saare `<select>` sources check kiye: sabke paas options ya empty-state hai (question-attach F6 exception hai — select khali + send unguarded); date-picker native; file-upload real (Supabase Storage + object-URL fallback) with type/size guards; search boxes filter karte hain (chat search-verified).
6. **CRUD** — goals/bookmarks/marketplace/forum/mindmap/flashcard/friends/groups/tests/questions/batches: create+read+update/delete sab wired; dupe-guards (friend-request, enroll, batch dupe) maujood; delete-confirmations (`window.confirm`) maujood. **Scope note:** attendance/notice/timetable/assignment modules app me hain hi nahi (sirf text-mentions) — isliye unka CRUD test N/A.
7. **Forms & validation** — empty-submit guards (F7 ek exception), email/phone/ID validators, negative-number `min` attrs + `|| default`, XSS-safe (React escaping + KaTeX `trust:false` pin — `mathRenderer.tsx:24-29`), duplicate-entry guards. F12 (length caps) chhoota hua hai.
8. **Permissions** — **F2 yahi fail hai** (view-layer guard zero). Data-layer scoping (institution/teacher/student, `filterScopedTests`, RLS staff-gates migration 022) sahi design hai — par view khula hone se UX jhooth bolta hai. Cross-institution leak nahi mila.
9. **API/Backend** — runtime smoke (neeche table) sab green: status codes, JSON shape, 404-catchall, CORS evil-origin reject, rate-limit (45s reset), OTP TTL (10–15 min) + attempt-caps (local 5, server `MAX_OTP_ATTEMPTS`), `devOtp` prod-gated (`devOtpForResponse`), no-enumeration (forgot-password har email par same). Server log: zero 500, zero crash.
10. **UI/Responsive** — tables `overflow-x-auto` me; grids `sm:/md:/lg:` breakpoints par; viewport-meta + `100dvh` shell; dark/light theme real (`ThemeContext` + Navbar toggle + no-flash script); images par fallbacks (`avatarSrc` sanitiser, logo conditional). App single-language (EN + kuch Hindi strings) — i18n framework N/A.
11. **Console/Network** — server startup + 10-request smoke me koi error/warning nahi (sirf config notices: no AI key, no service-role — expected); probe-runs me koi React warning/error-boundary trip nahi. (Real-browser console capture is sandbox me possible nahi — jsdom probes + build uske substitute ke taur par.)
12. **Account delete** — verification-gated (password/OTP, single-use token, expiry), owned-rows wipe (16 tables + storage + auth user), local buckets + registry purge, re-login blocked (probe me verify: `ok:false`), login-page landing. **Sirf F5 (link counterparts) chhoota hai.**

### Live API smoke (2026-09-13, `PORT=3211`)

| Request | Result |
|---|---|
| `GET /api/health` | 200 |
| `GET /api/public-config` | 200, sane JSON |
| `GET /api/auth/whoami` (bina token) | 401 `SESSION_MISSING` + correlationId |
| `GET /api/nope-nothing` | 404 JSON + correlationId |
| `POST /api/auth/local/signup` `{}` | 400 `BAD_EMAIL` |
| `POST …/signup` weak pw | 400 `WEAK_PASSWORD` ("at least 8 characters" — F1 se consistent) |
| `POST …/signin` unknown | 401 `NO_ACCOUNT` |
| `Origin: evil.com` | koi ACAO header nahi (reject ✅) |
| `POST /api/auth/forgot-password` (no-backend) | 200 + dev-gated `devOtp` (dev me by-design) |

---

## Fix priority (suggested)

1. **F2** — view-guard (1 map + 1 wrapper) + `createTest`/`updateInstitution` role-check (game ka sabse bada chhed).
2. **F5** — delete me counterpart-link cleanup (dono modes).
3. **F1 + F7 + F6** — chhote, high-visibility (copy + 2 guards).
4. **F10 + F11 + F12** — hardening.
5. **F8 + F9 + F13 + NM1** — backlog.

*Bolo to main in fixes ko bhi implement kar dunga — F2+F5 pehle, phir baaki, wahi verify-loop (tsc + vitest + build) ke saath.*

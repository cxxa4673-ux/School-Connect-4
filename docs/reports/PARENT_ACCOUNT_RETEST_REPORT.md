# Parent Account — Full-Scale RE-TEST Report (Round 2)
**Date:** 2026-09-13 | **Branch:** arena/01a09989-school-connect-4 | **Tester:** Arena Agent (code + runtime audit)
**Pichhli report:** `PARENT_ACCOUNT_TEST_REPORT.md` (42 issues: 8 Critical + 20 High + 14 Med/Low) — uske baad bahut saare fix lage. Ye round-2 hai: **har puraane issue ka re-verification + naye bugs ki poori sweep.**

## Test method (kya-kya chalaya)
1. **Static wiring audit** — parent ki HAR screen ka HAR button/input/select/CTA dobara trace: `ParentDashboard` (4 tabs + header), `SyllabusTracker` (parent branch), `DoubtChatSystem` + `AddTeacherModal`, `AITools` + `AIStudyTools`, `StudyGroupsView`, `ForumView`, `TestResultView`, `TestSeriesList`, `TestHistoryView`, `CBTTestEngine`, `ProfileModal` (parent sections), `Navbar`/`Sidebar`/`MobileBottomNavigation`/`NotFoundView`/`RoleSwitcherBottomSheet` (parent role), `ConnectAIAssistant` (parent prompts), `OnboardingPage` + `AuthForm` (parent signup), `AppContext` (link/chat/scoping/persist), `StudyContext`, `notificationService`, RLS migrations, server `parentLink.ts` + `/api/ai/progress-report`.
2. **TypeScript:** `tsc --noEmit` — **CLEAN (0 errors).**
3. **Automated tests:** **1030/1030 PASS (90 files)** — isme parent portal click-through sweep + har-role har-view coverage sweep bhi hai. Koi crash nahi.
4. **Build:** `vite build` — **SUCCESS (~12.6s).**
5. **Live server smoke:** `/` 200, `/api/ai/progress-report` 200 (honest local fallback; array-syllabus shape sahi parse — "1 of 2 topics"), `/api/parent-link/request` bina auth par clean 401 (`SESSION_MISSING`, actionable message).
6. **Naye runtime probes (scratch UI test, real local accounts, same-device link — baad me delete kiya):** linked parent boot → dashboard mirror check → syllabus screen check → chat-button click → bucket forensics → student re-login leg. **3 bugs runtime me PROVE hue** (neeche NC1, NC2, NH1).

**Bottom line:** Crash kahin nahi, aur pichhle round ke **30/42 issues fix-verified** hain. Lekin **2 NAYE Critical (silent data-loss)** mile + **syllabus mirror local mode me ab bhi toota** + notification/placebo aur dead-end issues ke kuch hisse baaki hain.

**Count is round: 2 Critical (naye) + 8 High + 10 Medium + 2 Low = 22 issues (12 baaki-puraane + 10 naye). Ek bhi miss nahi — har ek ke saath file + line-area + proof.**

---

## CRITICAL (silent data-loss — sabse pehle fix karo)

### NC1. (NAYA, runtime-PROVE) Dobara sign-in karne par accepted link REGISTRY se hamesha ke liye mit jaata hai — dono sides par sannata
- **Kahan:** `src/services/authService.ts` → `signin()` lines ~888-901 (stale-session write-back path).
- **Mechanism:** Sign-in ke waqt agar usi profile-id ka session pehle se storage me hai, to code `saveDemoAccount(email, session.profile, …)` chala kar **puraane session profile se registry row OVERWRITE** kar deta hai aur wahi stale profile lauta deta hai.
- **Asar parent par:** Student ke accept karne ke baad link sirf **registry row** me hota hai (`linkedChildIds` + accepted `sentChildRequests`); session me nahi. Is path se sign-in = registry wipe = **link dono taraf se gayab** (student ki incoming bhi accept ke waqt mit chuki hoti hai). Koi error, koi toast — parent ko bas "pending"/unlinked dikhega, wajah kabhi nahi pata chalegi.
- **Proof (differential, runtime):** Probe run-1 (patch → signIn bina session clear): `registry-after-onboarding: undefined, []` — link mit gaya. Probe run-2 (sign-out simulate karke signIn): `["SC-STU-…"], ["accepted"]` — link barkarar. Sirf sign-in path ka farq tha.
- **Realistic trigger:** Signed-in rehte hue AuthModal se dobara sign-in (Navbar role-dropdown → "Create Custom Account" par **koi auth-gate nahi** — modal signed-in state me bhi khulta hai), ya "session expired" ke baad re-login jab session file bachi ho. Family shared-device par ye edge itna rare nahi.
- **Expected:** Sign-in kabhi session-profile ko registry par blindly na likhe — registry (fresh) jeete, ya kam se kam link-fields merge hon.

### NC2. (NAYA, runtime-PROVE) Local mode me har login/refresh par us user ka syllabus progress 0% ho jaata hai — aur bucket me wapas likh kar PERMANENT kar diya jaata hai
- **Kahan:** `src/context/AppContext.tsx` → DATA ISOLATION effect (~line 970): `setSyllabus((prev) => resetSyllabusProgress(prev))`, deps `[currentUser.id]` + persist effect (~line 1059-1067).
- **Actual:** Ye effect `testAttempts`/`bookmarks`/`dailyGoals`/`channels` ko to per-user bucket se **RELOAD** karta hai, lekin `syllabus` ko reload karne ke bajaye **RESET** kar deta hai — har `currentUser.id` change par (matlab har login, har account-switch, har fresh boot jahan id guest→real badle). Phir persist effect wahi 0%-state bucket me likh deta hai. **Bachche ki mehnat har login par vaporize.**
- **Proof (runtime):** Parent bucket `11100` → boot ke baad `00000`; student re-login leg me student bucket `11100` → `00000`. Dono forensics logs me darj.
- **Parent impact (direct):** Local-mode parent mirror ka syllabus source **bachche ka bucket** hai (`childMirror` → `readLinkedChildLocalSnapshot`). Bachcha jab bhi login karega, source rows mit jayengi → parent ko 0% dikhega, chahe bachcha kitna bhi padhe. Ye wali "khaali mirror" C2-fix ke baad bhi bani rahegi jab tak NC2 zinda hai.
- **Scope:** Local/demo mode (default jab Supabase configure na ho). Supabase mode me server hydration baad me state ko wapas bhar deti hai (phir bhi offline-boot par local copy 0% ho sakti hai).
- **Expected:** Effect me `setSyllabus(loadLocal(\`syllabus_${currentUser.id}\`, resetSyllabusProgress(INITIAL_SYLLABUS)))` — jaise bagal wali collections karti hain. Reset sirf tab jab bucket khaali ho.

---

## HIGH (bada feature toota / galat data / dead button-box)

### NH1. (C1-local BAAKI, runtime-PROVE ×4) "Child Syllabus Progress" screen local mode me TOOTI: parent ka apna syllabus bachche ke naam par + child-selector khaali + "Chat with Child" linked hone par bhi error
- **Kahan:** `src/components/syllabus/SyllabusTracker.tsx` parent branch — `childChapters = activeChildRecord?.chapters || syllabus`; `linkedChildRecords` sirf `studentSyllabusRecords` (parent ka apna per-user bucket) se.
- **Actual (local mode, accepted link ke bawajood — sab runtime-prove):**
  1. `monitoring-selector-has-child-button: false` — "Monitoring Student:" ke saamne **koi button nahi** (roster se nahi, khaali bucket se list banti hai).
  2. Header me `0/5 topics completed by [blank]` — naam blank kyunki `activeChildRecord` undefined; chapters parent ke apne `syllabus` state se (Dashboard ne yehi bug `childMirror` se fix kiya tha — C1/C2/C6 — par SyllabusTracker me fix **kabhi laga hi nahi**).
  3. Subject cards `0% / Not started yet` jabki neeche chapters alag % — **ek hi screen andar se inconsistent.**
  4. `Chat with Child` dabao → `Link a child first — there is nobody to chat with yet.` — **linked parent ko bhi yehi error** (button roster nahi, `activeChildRecord` dekhta hai). Dashboard wala Chat button sahi kaam karta hai — dono me inconsistent behavior.
- **Supabase mode:** FIXED (migration `027_parent_syllabus_mirror.sql` me `ssr_select_parent` policy hai; client filter bhi sahi). **Par dhyan rahe: policy file me hai — live DB par migration APPLY hona ab bhi deploy-step hai.**
- **Expected:** Parent branch `childMirror` (local) padhe jaise Dashboard padhta hai; selector roster se bane; chat roster se khule; koi record na ho to honest empty-state ("No syllabus data shared yet") — parent ka apna curriculum kabhi na dikhe.

### NH2. (H8 ka aadha BAAKI) ProfileModal me "Low attendance alert" toggle PLACEBO hai; "linkUpdates" ka toggle GAYAB hai
- **Kahan:** `src/components/modals/ProfileModal.tsx` ~1019-1021 vs `src/context/AppContext.tsx` `notifyParentEvent` (~3372-3379).
- **Actual:** UI me 3 toggles: `testScore` ✅ (padha jaata hai), `lowAttendance` ❌ (codebase me **koi reader nahi** — grep me sirf ProfileModal + persist; attendance ka data source hai hi nahi), `doubtRaised` ✅. Aur `notifyParentEvent` teesra kind `linkUpdates` chalata hai (link accept/decline notification) jiska **koi toggle UI me hai hi nahi** — parent ise kabhi band nahi kar sakta.
- **Expected:** `lowAttendance` toggle hatao (ya jab tak source na ho, disabled + wajah ke saath); `linkUpdates` ("Link requests accepted/declined") ka toggle jodo.

### NH3. (H8 ka aadha BAAKI) NotificationSettings parent ke liye UNREACHABLE — browser permission + quiet hours ka koi rasta nahi
- **Kahan:** `NotificationSettings` sirf `StudentDashboard.tsx:853` me render hota hai; parent sidebar/menu me kahin nahi.
- **Actual:** Parent-mirror events (`test_score`/`link_update`/`child_doubt`) quiet-hours (default 22:00–08:00) ka lihaaz karte hain, par parent quiet-hours **badal hi nahi sakta**; browser permission "Enable" button tak parent ki pahunch nahi (sirf in-page toast milta hai); "Test" button bhi nahi. Navbar me notification bell bhi kisi role ke liye nahi hai.
- **Expected:** Parent Mirror me (overview ya profile me) wahi panel lagao, ya parent ke liye chhota "Alerts & quiet hours" section.

### NH4. (H9-partial BAAKI) `?view=test-series` / `?view=history` parent ke saamne student-CTAs dikhate hain jo chup-chaap bounce karte hain
- **Kahan:** `TestSeriesList.tsx` + `TestHistoryView.tsx` (dono me **zero** parent/role handling — grep: 0 matches) + `startCBTTest` guard (`AppContext.tsx:3826` — parent ko bina message `parent-mirror` bhej deta hai).
- **Actual:** Sidebar me nahi hai par URL se khul jaata hai. Parent "Start CBT Test" / "Take New Test" dabata hai → bina ek shabd kahe dashboard par wapas. Button kaam karta *lagta* hai, karta kuch nahi, batata kuch nahi. (Engine-guard + start-guard sahi hain — kami sirf in 2 screens par parent-framing/message ki hai.)
- **Expected:** Parent ke liye ya to role-note ("Tests are taken from your child's login") + results ka link, ya bounce ke saath toast.

### NH5. (NAYA) TestResultView me sahi option kabhi HIGHLIGHT nahi hota (Supabase mode) — parent ko pata hi nahi chalta sahi jawab kya tha
- **Kahan:** `src/components/test-engine/TestResultView.tsx` — verdict logic snapshot (`resp?.correctOptionIndex ?? q.correctOptionIndex`) use karti hai ✅, par options-render `const isRight = optIdx === q.correctOptionIndex` — **sirf local key** ❌.
- **Actual:** Supabase mode me question bank answer-keys ke bina aati hai (safe view, migration 004) — `q.correctOptionIndex` undefined → **koi option kabhi green nahi**. Galat chunav laal dikhta hai, sahi jawab adrishya. Parent bachche ka paper review kare to "sahi kya tha" poori screen me kahin nahi (solution text ho tabhi pata chale).
- **Expected:** Highlight bhi `correctIdx` (snapshot-first) se ho — 1-line fix.

### NH6. (NAYA) Forum ka parent-wala guidance GALAT jagah bhejta hai — wo button Parent Mirror par hai hi nahi
- **Kahan:** `src/components/forum/ForumView.tsx` — *"open your teacher chat from the Parent Mirror dashboard."*
- **Actual:** ParentDashboard header me sirf 3 buttons hain: Live Syllabus / Chat with Child / AI Guard Report. **Teacher-chat ka koi button Parent Mirror par nahi hai** (teacher chat Chat → "Add Teacher" se khulta hai). Parent instructions follow kare to bhatkega.
- **Expected:** Copy badlo ("open Chat → Add Teacher") ya Dashboard par teacher-chat shortcut jodo.

### NH7. (H14 BAAKI) Institution-entry parent ko signup par child-ID box HI NAHI milta
- **Kahan:** `src/components/auth/AuthForm.tsx:1489` — `{entryType==='independent' && selectedRole==='parent'}`.
- **Actual:** `entryType==='institution'` parent signup me box gayab (sirf independent me hai). Onboarding/dashboard me hai — inconsistent. Pichhle round se unchanged.
- **Expected:** Entry-type se independent karo (validation wahi format-check).

### NH8. (H13b/M14 BAAKI) "Child ID saved — press Link ID…" message kabhi dikhta hi nahi (dead UI, 2 jagah)
- **Kahan:** `AuthForm.tsx` (~339-343 `setParentMsg`) + `OnboardingPage.tsx` (same pattern).
- **Actual:** Message set hote hi screen badal jaati hai — AuthForm me hamesha `verify_email` mode (local me bhi confirmation mandatory hai), Onboarding me finish → dashboard. `parentMsg` render jis screen par hai, user wahan **kabhi rukta hi nahi**. Dashboard ka apna pre-fill message kaam karta hai (wo alag hai, wo sahi hai).
- **Expected:** Ya to message usi screen par dikhao jo user dekhta hai (verify/onboarding-review par summary line), ya dead state hatao. (Copy wala hissa H13a fix ho chuka hai — "Saved for now" honest hai ✅.)

---

## MEDIUM (galat-framing / chhote toot / UX gaps)

| # | Issue | Kahan | Proof |
|---|-------|-------|-------|
| NM1 | (NAYA) `test-result` par refresh/deep-link: `currentAttempt \|\| testAttempts[0]` — parent ke liye `testAttempts[0]` **doosre bachche ka ya galat attempt** ho sakta hai (multi-child, Supabase). Normal row-click flow sahi hai; sirf reload/deep-link edge galat. | `TestResultView.tsx` (`latestAttempt`) | code |
| NM2 | (NAYA) AddTeacherModal ko `existingTeacherIds` **kabhi pass hi nahi hota** (`DoubtChatSystem` modal wiring me prop gayab) → teacher card par "Open Chat" state kabhi nahi dikhti, hamesha "Message" (duplicate nahi banta — `openChatWithTeacherForParent` reuse karta hai — sirf label galat). | `DoubtChatSystem.tsx` ~2127-2137, `AddTeacherModal.tsx` (`hasChat`) | code |
| NM3 | (NAYA) Bina link wale parent ka teacher ko pehla message ajeeb padhta hai: *"I am X (Parent of your child). Connecting… regarding your child's academic progress…"* (`childDisplayName` unlinked par `'your child'`). | `AppContext.tsx` `openChatWithTeacherForParent` (~5109) | code |
| NM4 | (NAYA) Onboarding step-3 review me **child ID nahi dikhta** (sirf name/role) — parent finish se pehle typed ID verify nahi kar sakta (typo seedha dashboard stash me jaata hai). | `OnboardingPage.tsx` step-3 block | code |
| NM5 | (NAYA) Navbar "Monitoring: {child}" + teacher-chat subtitle hamesha **pehla** linked child dikhate hain (`linkedChildIds[0]`); Dashboard ka multi-child switcher (H19-fix ✅) inhe follow nahi karta. | `Navbar.tsx` pill, `childDisplayName` (`AppContext` ~2528), teacher subtitle (~5083) | code |
| NM6 | (M7 BAAKI) **Relationship** (Father/Mother/Guardian…) signup/onboarding me kabhi poocha hi nahi jaata — sirf ProfileModal edit me. Parent ka core field onboarding se missing (pichhle round se unchanged). | `AuthForm.tsx`/`OnboardingPage.tsx` (grep: 0 matches) vs `ProfileModal.tsx` | grep |
| NM7 | (NAYA) Parent ka PDF export me **Target Exam row gayab** (`buildPdfInput` me `currentUser.targetExam` — parent profile me hota hi nahi; bachche ka exam use nahi hota). | `ParentDashboard.tsx` `buildPdfInput` | code |
| NM8 | (M13 BAAKI) Parent "Teachers" tab filter me `student_teacher` clause dead code (parent kabhi us type me participant nahi). Harmless, par misleading — pichhle round se waise ka waisa. | `DoubtChatSystem.tsx` ~183 | code |
| NM9 | (NAYA) Overview/Tests tab par child-data ka **manual refresh nahi** — mirror navigation par auto-refresh hota hai, par "Refresh status" button sirf link/pending sections me hai. Bachcha isi device par test de to parent ko pata chalane ka koi button overview par nahi (tab-switch karna padta hai). | `ParentDashboard.tsx` | code |
| NM10 | (INFO) Student-only views (`dashboard/history/daily-goals/study/revise/pyq/ncert/mind-maps/analytics/friends/bookmarks/marketplace`) parent ke liye URL se khul jaate hain — **koi crash nahi** (sweep-verified ✅), par student-framing + parent ka apna khaali data dikhta hai. Sidebar sahi hai (sirf parent items); ye URL-tampering edge hai. Mobile bottom-nav me reports/tests/link ka shortcut nahi (sirf sidebar drawer se) — chhota mobile gap. | har student view (0 role-guards — grep-verified) | grep + sweep |

## LOW (design-smell / notes)
- **NL1.** (M12 NOTE) Optimistic link-request (`req_Date.now`) vs server-id ka last-writer-wins shape ab bhi hai; server ka code-match fallback zyada-tar bacha leta hai. Koi live data-loss is round me is se nahi mila — design-smell ke roop me darj.
- **NL2.** (NOTE) Link input me lowercase type hota hai (sirf CSS uppercase); submit par `toUpperCase()` hota hai — **koi bug nahi**, bas note ki display-value aur bheji-value me farq hai by-design.

---

## FIX-VERIFIED (pichhle round ke 30/42 — dobara test karke sahi paaya)
- **C1-Supabase** ✅ `028_parent_syllabus_mirror.sql` → `ssr_select_parent` policy; client filter sahi. (⚠️ live DB par migration apply karna deploy-step hai.)
- **C2** ✅ `childMirror` local snapshot (`linkedChildMirror.ts` + `refreshChildMirror`) — **runtime-prove: dashboard par `Probe Mock One` + `Scorecards (1)` dikha.**
- **C3** ✅ Dashboard `getProgressReport(childName, attempts, childSyllabus)` — bachche ka data.
- **C4** ✅ `openDirectChat` me accepted-link check — ghost chat nahi banta (unlinked par saaf error).
- **C5** ✅ Family pairing par `student_parent` channel type — dono sides ki sahi list/tab me.
- **C6** ✅ Scorecards + sidebar badge `childMirror`/scoped attempts se.
- **C7** ✅ Attendance card honest (`— / isn't available`); assistant parent-prompts me attendance ka jhootha vaada nahi.
- **C8** ✅ Unlink + cancel + resend + refresh + 60s poll + auto-refresh — sab wired, dono modes.
- **H1** ✅ Overview par report-fail alert + Retry.
- **H2** ✅ Table empty-state + row-click → `viewAttemptResult` + diagnosis `—` (jhootha "Good balance" gaya).
- **H3** ✅ `expectedQuestions != null` guard — "undefined Qs" gaya.
- **H4** ✅ Biology: 4 subject cards + filter tabs.
- **H5** ✅ "Not started yet" (jhootha "Today" gaya).
- **H6** ✅ "Sync/Mirror" badges; spinner static.
- **H7** ✅ Real teacher directory dono modes me (local registry / Supabase directory) + honest empty-state.
- **H9-engine** ✅ `CBTTestEngine` parent-guard + `startCBTTest` guard (engine tak parent kabhi attempt nahi bana sakta).
- **H10** ✅ Parent filter me participant `class_group` clause — group chat gayab nahi hoti.
- **H11** ✅ Local cross-bucket join (`scanLocalGroupBuckets`) — doosre user ka code kaam karta hai.
- **H12** ✅ Forum "Push to chat" parent ke liye hidden (chup-chaap bekaar wala behavior gaya).
- **H13a** ✅ Copy honest ("Saved for now…").
- **H15** ✅ Exam switcher: local single-child par child profile update + baaki cases me honest "view only" caption.
- **H16** ✅ Server array-syllabus parse (smoke-prove: "1 of 2") + `syllabusNote`/`attendanceAndEffort`/`source` badge render.
- **H17** ✅ `childNameFor` — naam dikhta hai, sirf ID nahi.
- **H18** ✅ Institution Status card linked-state subtitle.
- **H19** ✅ Dashboard multi-child switcher (roster pills).
- **H20** ✅ Pending/declined/linked sections me Refresh/Cancel/Resend/Unlink.
- **M1** ✅ Calendar red-dot gaya; parent calendar prompt attempts-grounded.
- **M2** ✅ Booster prompt parent-persona ("my child… guide my child").
- **M3** ✅ `AIStudyTools` parent ke liye child-mirror attempts + parent copy.
- **M4** ✅ `selectedChildId` sync effect.
- **M5** ✅ Unlinked header ("none yet / No child linked yet").
- **M6** ✅ Navbar Monitoring pill clickable → `parent-link`.
- **M8** ✅ `reconcilePeerOnChannel` fail-path + retry + `chatSyncError` surface.
- **M9** ✅ Report ke andar Regenerate button.
- **M10** ✅ PDF export + WhatsApp share (report + scorecard dono).
- **M11** ✅ Chapter headers keyboard-accessible (`role=button` + Enter/Space); Biology tab.

## Verify kiya — SAHI kaam kar raha hai, koi bug nahi (is round me dobara chhua)
- Parent signup/login/OTP/Google/phone + email-verify + onboarding finish → `parent-mirror`; role pills me parent; format/self/duplicate/role checks client+server; server `ALREADY_LINKED`/`REQUEST_PENDING` dedup; student accept/reject dono sides + `childName` stamp.
- Link form submit, pending/declined/linked lists, pre-fill stash (`sc_pending_child_link`) + dashboard message, auto-refresh + poll.
- Dashboard: Live Syllabus nav, tabs, stat cards, AI report success-render + source badge, CBT table populated render, row → TestResultView, PDF/Share.
- Chat: parent_teacher + student_parent send/edit/recall/reactions/reply/attachments/voice/calls/typing/search/unread; Add Teacher search/filter/by-ID validation; empty-state CTA; tabs.
- AITools (TTS/image/translate + StudyTools) parent role me; StudyGroups create/join/announce/chat/delete; Forum read-only parent (vote/reply/post/push gated + wajah-batao copy).
- ProfileModal: view/edit/save, relationship dropdown, linked-children list + "Link a child"/"View Full Report" deep-links, contact-OTP, institution-link, password, delete wizard, copy-ID, sign-out.
- Navbar (logo/home/copy-ID/theme/ConnectAI/avatar/signout/role-pill), Sidebar 9 parent items + badges, Mobile bottom-nav 5 tabs (home→mirror, study→syllabus, AI, chat, profile), NotFoundView → parent-mirror, Legal pages, CallOverlay mount, Session/Sync/Offline banners.
- `tsc` clean, **1030/1030 tests**, `vite build` OK, server smoke OK — **koi crash anywhere.**

## Fix priority (suggested order)
1. **NC2** (1-effect fix: syllabus reload-instead-of-reset) — sabse zyada blast radius; NC1 ke saath dono data-loss ek saath band karo. NC1 (signin stale-session write-back band/merge).
2. **NH1** (SyllabusTracker parent branch ko `childMirror`/roster par lao — Dashboard wala pattern copy karo).
3. **NH2 + NH3** (notification toggles theek karo + parent tak Settings pahunchao).
4. **NH5** (1-line highlight fix) + **NH4** (2 screens par parent-framing/message).
5. **NH6, NH7, NH8, NM1–NM10** polish order me.

---
*Report ke saath koi code-change nahi kiya gaya (sirf ye file jodi gayi hai). Scratch probe test chalane ke baad delete kar diya gaya; working tree me uska koi nishan nahi. Agar chaho to next step me main inhi 22 me se priority order me fix laga sakta hoon — bolo kahan se shuru karun.*

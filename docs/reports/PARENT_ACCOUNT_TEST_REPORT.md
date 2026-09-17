# Parent Account — Full-Scale Test Report
**Date:** 2026-09-13 | **Branch:** arena/01a098eb-school-connect-4 | **Tester:** Arena Agent (code + runtime audit)

## Test method (kya-kya chalaya)
1. **Static wiring audit** — parent ki har screen ka har button/input/select/CTA trace kiya gaya: `ParentDashboard`, `SyllabusTracker` (parent branch), `DoubtChatSystem` + `AddTeacherModal`, `AITools` + `AIStudyTools`, `StudyGroupsView`, `ForumView`, `ProfileModal` (parent sections), `Navbar`/`Sidebar`/`MobileBottomNavigation` (parent role), `ConnectAIAssistant` (parent prompts), `OnboardingPage` + `AuthForm` (parent signup), `TestSeriesList`/`CBTTestEngine`/`TestResultView`/`TestHistoryView` (parent via URL), `AppContext` (link/chat/scoping), `StudyContext`, RLS migrations (016/018/006/017/022), server `parentLink.ts` + `/api/ai/progress-report`.
2. **TypeScript:** `tsc --noEmit` — CLEAN (0 errors).
3. **Automated tests:** 86/86 PASS — isme `parent: all 40 views render without dead-ends` sweep bhi hai (koi crash nahi).
4. **Build:** `vite build` — SUCCESS (13.9s).
5. **Live server smoke test:** `/` 200, `/api/ai/progress-report` 200 (honest local fallback, no crash), `/api/parent-link/request` 401 bina auth (saaf message).

**Bottom line:** App crash nahi hoti, lekin parent mirror ka **data-layer aadha toota hai** — kai jagah **galat data** (parent ka apna data bachche ke naam par), aur kai buttons **dead-end / placebo** hain.

**Count: 8 Critical + 20 High + 14 Medium/Low = 42 issues. Sabse critical C1, C2, C4, C5 (galat data + gayab chats).**

---

## CRITICAL (galat data / poori feature tooti)

### C1. Syllabus mirror GALAT data dikhata hai (Supabase mode) — parent ka apna syllabus bachche ke naam par
- **Kahan:** `SyllabusTracker.tsx` parent branch (`childChapters = activeChildRecord?.chapters || syllabus`) + RLS `ssr_select_own` (migrations 006/017/022 — owner-only, **koi parent policy nahi**; jabki `test_attempts` par `attempt_select_parent` HAI).
- **Actual:** Parent ko child ke `student_syllabus_records` rows RLS kabhi deta hi nahi → `linkedChildRecords` hamesha `[]` → fallback parent ke **apne** `syllabus` copy par → header me "{child} ka tracker", % sab parent ke apne 0%-curriculum se. **Bachche ka naam, kisi aur ka data.**
- **Expected:** Ya to parent policy (`ssr_select_parent`, attempt wali jaisi) ya fallback hata kar "No syllabus data shared yet" empty-state.

### C2. Local mode me poora mirror khaali — same device par bhi parent ko child ka kuch nahi dikhta
- **Kahan:** `AppContext.tsx` — `testAttempts_${uid}`, `studentSyllabusRecords_${uid}`, `channels_${uid}`, `chatMessages_${uid}` per-user buckets; parent kabhi child ki key read nahi karta. (Shared `channels` key par save hota hai lekin real user use read hi nahi karta.)
- **Actual:** Scorecards 0, syllabus fallback (C1 jaisa), chats one-sided. Local/demo parent account practically andha hai.

### C3. AI Guard Report bachche ke syllabus par nahi, PARENT ke apne syllabus par banti hai
- **Kahan:** `ParentDashboard.tsx` → `getProgressReport(childName, testAttempts, syllabus, 'parent')` — `syllabus` yahan parent ka apna curriculum state hai.
- **Actual:** Dono modes me report ka syllabus-half galat source se. (Attempts Supabase me RLS se sahi aa sakte hain, local me 0.)

### C4. "Chat with Child" ghost chats banata hai (local mode) — bina child ke bhi "chat" khul jaati hai
- **Kahan:** `AppContext.openDirectChat` — `else if (!displayName) return {not found}` — lekin `ParentDashboard` hamesha `childName` bhejta hai (jo unlinked par `'your child'`/code hota hai) → not-found check **skip** → `participantIds: [parent]` only wala channel ban jaata hai jo child tak **kabhi pahunch hi nahi sakta** (C2 buckets).
- **Actual:** Aise chats jo sirf parent ko dikhti hain, samne koi hai hi nahi. Koi error nahi.

### C5. Parent→child DM galat channel-type me banta hai → parent ki apni list se GAYAB
- **Kahan:** `openDirectChat` hardcoded `type: 'peer_student'`; `DoubtChatSystem` parent filter sirf `parent_teacher` / `student_parent` (+participant wala `student_teacher`) dikhata hai — `peer_student` **exclude**.
- **Actual:** (a) Chat banne ke baad left list me nahi dikhti — view badalte hi gayab. (b) Student side par ye DM **Classmates** me dikhta hai, **Family** tab me nahi. Parent↔child ko `student_parent` type hona chahiye tha.

### C6. CBT Scorecards table + badge count galat/khaali
- **Kahan:** `ParentDashboard` tests tab + Sidebar badge `totalAttempts` — sab `testAttempts` (context) se jo local me parent ke **apne** (0) hain.
- **Actual:** "CBT Test Scorecards (0)", "Showing last 0 tests" — linked child ke tests hone par bhi local me 0.

### C7. "Study Attendance" card hamesha khaali + AI prompt jhootha vaada karta hai
- **Kahan:** `ParentDashboard` stat card hardcoded `— / No attendance data yet`; `ConnectAIAssistant` parent prompt: "Check daily study hours and attendance consistency".
- **Actual:** Attendance/study-hours ka **koi data source hai hi nahi** (server `localProgressReport` khud kehta hai "Attendance is not part of the data"). Card permanent dead placeholder; prompt aisa data maangta hai jo exist nahi karta → AI ko hallucinate karna padega.

### C8. Unlink / cancel / resend / refresh — kuch nahi; accept ke baad re-login must
- **Kahan:** `AppContext` me **koi unlink function hi nahi**; pending list static text (cancel/resend/refresh button nahi); profile/link-status ka **koi polling/refetch nahi** (120s interval sirf session check karta hai).
- **Actual:** (a) Galat child link ho gaya → hataane ka koi tareeqa nahi, hamesha ke liye atka. (b) Bachche ne accept kiya → parent ko tab tak "pending" dikhega jab tak **logout-login** na kare. Local me bhi accept registry me hota hai, signed-in parent ke in-memory state me nahi.

---

## HIGH (bada feature toota / misleading / dead button-box)

### H1. AI Report fail ho to Overview tab par KOI message nahi — spinner rukta hai, sannata
- **Kahan:** `ParentDashboard` — `reportError` wala `<p role="alert">` sirf `{!aiReport && activeTab==='reports'}` block ke andar hai. Header "AI Guard Report" button Overview par fail ho → error state set hoti hai par render kahin nahi hoti.

### H2. Scorecard table me (a) empty-state nahi, (b) row click/detail nahi, (c) JHOOTHA default diagnosis
- **Kahan:** `ParentDashboard` CBT table.
- **Actual:** (a) 0 rows par sirf headers + "Showing last 0 tests", koi guidance nahi. (b) Row par click kuch nahi karta — `viewAttemptResult` **wired hi nahi** (student history me hai) → parent kabhi `TestResultView` (solutions/analysis) khol hi nahi sakta. (c) Bina `aiAnalysis` wale attempt par `Good balance across sections` — matlab bina analysis ke hi "sab badhiya" certificate.

### H3. Har chapter header me "(undefined Qs)"
- **Kahan:** `SyllabusTracker` parent branch (student branch me bhi) — `{ch.expectedQuestions} Qs`, lekin seed (`mockData.ts`) me **koi chapter me `expectedQuestions` nahi hai**.
- **Actual:** "8% (undefined Qs)" render hota hai.

### H4. Biology gayab — subject cards + filter tabs sirf PCM
- **Kahan:** `SyllabusTracker` parent: `(['Physics','Chemistry','Mathematics'])` hardcoded; seed me **Biology chapters maujood** hain.
- **Actual:** NEET/Biology wale bachche ke parent ko Biology card kabhi nahi dikhta (sirf 'All' list me chapters).

### H5. "Active: Today" jhootha default
- **Kahan:** `SyllabusTracker` parent subject cards — `{subData?.lastActiveDate || 'Today'}`.
- **Actual:** Bina kisi activity data ke "aaj active" dikhata hai.

### H6. "Live Synced" spinner + 'Live'/'Live Sync' badges misleading
- **Kahan:** `SyllabusTracker` parent header (`animate-spin` RefreshCw, hamesha ghoomta), Sidebar (`Live`, `Live Sync` static badges).
- **Actual:** Parent mirror data ka **koi realtime sync nahi** (SSR to RLS par milta hi nahi — C1). Hamesha-ghoomta spinner = fake liveness.

### H7. "Add Teacher" modal real parents ke liye KHALI — search + subject tabs bekaar, teacher IDs milte hi nahi
- **Kahan:** `AddTeacherModal` — `directory = isDemoUser(currentUser) ? TEACHERS_DIRECTORY : []`.
- **Actual:** Real parent ko list hamesha empty ("No teachers found…"), search box aur subject tabs khaali list ko filter karte hain (dead controls), aur "Connect by ID" ke liye teacher ka SC-TCH-ID app me **kahin se discover nahi hota**. Dead-end.

### H8. Notification Preferences (3 toggles) PLACEBO — kahin read hi nahi hote
- **Kahan:** `ProfileModal` parent edit — `testScore`/`lowAttendance`/`doubtRaised` save hote hain (`notificationPrefs`) par codebase me **koi reader nahi** (grep: sirf ProfileModal + persist + test). `notificationService` alag student-centric types (`daily_reminder`…) chalata hai jo kabhi trigger hi nahi hote parent data par; `NotificationSettings` UI sirf `StudentDashboard` me render hota hai (parent ke liye **unreachable**); uske prefs bhi global key (`sc_notification_prefs`, per-user nahi).
- **Actual:** Toggle ON/OFF ka zero effect. Parent ko koi notification kabhi nahi aata.

### H9. Parent rok-tok ke bina CBT de sakta hai (URL se) → parent ke naam par attempts
- **Kahan:** `TestSeriesList`, `CBTTestEngine`, `TestHistoryView`, `TestResultView` me **zero role-gating**; `startCBTTest` me koi role check nahi. Sidebar me nahi hai par `?view=test-series` se khul jaata hai.
- **Actual:** Parent khud mock de kar attempts banata hai (parent userId par) — data pollution + "Take New Test"/"Take a CBT Mock Test" CTAs parent ko bhi dikhte hain.

### H10. Study-Group chat parent ki chat list me INVISIBLE
- **Kahan:** `StudyContext.openGroupChat` `class_group` channel banata hai; `DoubtChatSystem` parent filter `class_group` ko **exclude** karta hai.
- **Actual:** "Open chat" dabane par group pane khulta hai, par left list me channel nahi → switch karte hi wapas aane ka rasta nahi.

### H11. Local mode me "Join with code" toota + "Browse public" sirf apne groups
- **Kahan:** `StudyContext.joinGroupByCode` sirf **apne bucket** (`studyGroups` state) me code dhoondhta hai; buckets per-user hain.
- **Actual:** Local me doosre user ka valid code bhi "No group with that code". Browse-public me sirf khud ke banaye groups.

### H12. Forum "Push to chat" parent ke liye chup-chaap bekaar
- **Kahan:** `ForumView.askInChat` — `channels.find(class_group)` → parent ke paas kabhi nahi → bina post kiye, **bina toast** sirf `doubt-chat` par navigate.
- **Actual:** Button dabao → chat khulti hai, message post nahi hota, koi explanation nahi.

### H13. Signup/onboarding copy jhootha + "saved" message kabhi dikhta nahi
- **Kahan:** `AuthForm` ("A link request is sent") + `OnboardingPage` ("A link request will be sent") — jabki request **bheji hi nahi jaati**, sirf `localStorage.sc_pending_child_link` me stash hoti hai; asli request dashboard par "Link ID" dabane par jaati hai.
- **Actual:** (a) Copy jhooth bolta hai. (b) `parentMsg` ("Child ID saved — press Link ID…") set hote hi screen badal jaati hai (verify/onboarding-finish) → message **kabhi visible hi nahi hota** (dead UI). (Dashboard ka apna pre-fill message kaam karta hai.)

### H14. Institution-entry parent ko signup par child-ID box HI NAHI milta
- **Kahan:** `AuthForm` — child box sirf `{entryType==='independent' && selectedRole==='parent'}` par.
- **Actual:** `entryType==='institution'` parent ke liye signup me box gayab (onboarding/dashboard me hai) — inconsistent.

### H15. "Child's Target Exam" switcher bachche ka exam NAHI badalta
- **Kahan:** `ConnectAIAssistant` exam dropdown — label parent ke liye "Child's Target Exam:" par action sirf global UI-state `setCurrentExam` (parent ke labels/prompts). Child ke profile `targetExam` par zero effect.
- **Actual:** Label kehta hai bachche ka exam, badalta hai sirf parent ki screen ke labels. (Parent ka default `JEE Main` NEET bachche ke liye waise bhi galat shuru hota hai.)

### H16. AI report me syllabus hamesha ignore + 3 sections + source-indicator render hi nahi hote
- **Kahan:** Client `syllabusProgress` **array** bhejta hai, server `localProgressReport` object-map expect karta hai (`Object.values(...Number(v?.status ?? v?.pct))` → chapters se NaN) → hamesha "No syllabus tracker entries were supplied".
- **Actual:** (a) Poora syllabus hone par bhi local report me ignore. (b) `attendanceAndEffort`, `institutionRating`, `syllabusNote`, `source:'local'` — **koi bhi ParentDashboard me render nahi hota** → parent ko pata hi nahi chalta report AI ne banayi ya offline fallback ne.

### H17. ProfileModal "Linked Children" me sirf IDs, NAAM nahi
- **Kahan:** `ProfileModal` parent read-view + "Linked Children" section — `childId` codes render hote hain; `sentChildRequests[].childName` (server accept par stamp hota hai) **kahin use nahi hota**.
- **Actual:** `SC-STU-4821` dikhta hai, "Aarav" nahi — jabki naam available hai.

### H18. "Institution Status" card ka subtitle linked hone par bhi "Link child to view details"
- **Kahan:** `ParentDashboard` 4th stat card — subtitle static hai, `linkedId` hone par bhi nahi badalta.

### H19. Multi-child support aadha: dashboard hamesha SIRF pehla child
- **Kahan:** `ParentDashboard` — `linkedChildIds[0]` header/chat/AI-report/stats sab me; **koi child switcher nahi** (sirf `SyllabusTracker` me hai).
- **Actual:** "Link Another Student" se doosra link ho sakta hai par dashboard use dekhne ka koi tareeqa nahi deta.

### H20. Pending requests par Refresh/Retry button nahi
- **Kahan:** `ParentDashboard` pending box — static text only. (C8 ka hissa, par standalone dead-end: user atka rehta hai, re-login hi ek rasta.)

---

## MEDIUM / LOW (chhote bugs, UX gaps, a11y)

| # | Issue | Kahan |
|---|-------|-------|
| M1 | ConnectAI **calendar red dot hamesha ON** (static, koi real notification nahi); calendar button AI se "upcoming mock calendar + daily revision schedule" maangta hai jiska **koi data source nahi** → hallucination pakki | `ConnectAIAssistant.tsx` |
| M2 | ConnectAI exam-dropdown "Diagnose" prompt **first-person** ("Analyze MY performance… I scored") — parent ke liye galat persona (bolna chahiye "my child scored") | `launchAIBoosterPractice`, exam dropdown |
| M3 | AIStudyTools ke subject/level defaults **curriculum copy se**, bachche ki class/exam se nahi (parent profile me class/exam hoti hi nahi) — galat personalization | `AIStudyTools.tsx` subjects/levels useMemo |
| M4 | Syllabus child-selector highlight stale: mount ke baad link accept ho to `selectedChildId` (`useState` initial only) `''` rehta → koi button highlight nahi (data `records[0]` se sahi dikhta hai) | `SyllabusTracker.tsx` |
| M5 | Unlinked par "Linked Child: " (khaali) + "Tracking: your child" — aadha-toota header text | `ParentDashboard.tsx` |
| M6 | Navbar "Monitoring: {child}" pill **clickable nahi** — `parent-link` ka natural shortcut hona chahiye | `Navbar.tsx` |
| M7 | **Relationship** signup/onboarding me kabhi poocha hi nahi jaata (sirf ProfileModal edit me) — parent ka core field onboarding se missing | `AuthForm`/`OnboardingPage` vs `ProfileModal` |
| M8 | Supabase `reconcilePeerOnChannel` fire-and-forget: fail ho to peer (child/teacher) ko chat kabhi nahi milti, **koi error nahi** | `AppContext.tsx` |
| M9 | AI report ke andar **Regenerate button nahi** (sirf header button se dobara banti hai) — report padhte waqt refresh ka rasta nahi | `ParentDashboard.tsx` |
| M10 | Scorecard/AI-report ka **koi Export/Share** (PDF/WhatsApp/print) parent ke paas nahi — aur parent `TestResultView` tak pahunch hi nahi sakta (H2b) | Parent views (vs student `ExportButton`) |
| M11 | Chapter expand **div onClick** (button nahi) — keyboard/touch-a11y; subjects filter me Biology tab nahi (H4 se juda) | `SyllabusTracker.tsx` |
| M12 | Optimistic link-request vs server patch **last-writer-wins race** (full-row upsert) — server ka code-match fallback mostly bacha leta hai, par do IDs (`req_Date.now` vs server id) ka duplicate-risk design-smell hai | `sendChildLinkRequest` + `parentLink.ts` |
| M13 | `student_teacher` clause parent chat-filter me **dead code** (parent kabhi us type me participant nahi hota) — harmless par misleading | `DoubtChatSystem.tsx` |
| M14 | `parentMsg` AuthForm me bhi dead (H13b): set hote hi `verify_email` mode — same root cause | `AuthForm.tsx` |

---

## Verify kiya — SAHI kaam kar raha hai (no bug)
- Login/signup/OTP/Google/phone flows (parent role option ke saath); email-verify flow; onboarding finish → `parent-mirror`.
- Link request bhejna (format/self/duplicate/role checks client+server dono par; server `ALREADY_LINKED`/`REQUEST_PENDING` dedup).
- Student accept/reject dono sides par record (server `childName` stamp karta hai → Supabase parent ko naam milta hai).
- `Live Syllabus`, tab-switching, link form submit, pending list display, AI-report success render, CBT table populated render (Supabase, linked).
- Chat: message send/edit(recall)/reactions/reply/attachments/voice-note/calls/typing/search/unread — parent_teacher channels me wired.
- AddTeacherModal "Connect by ID" validation (unknown-ID / non-teacher reject, dono modes).
- ProfileModal: edit/save, relationship dropdown, contact-link OTP, institution-link validation, password change, delete-account wizard, copy-ID, sign-out.
- Sidebar 9 items, mobile bottom nav 5 tabs, navbar (hamburger/logo/copy-ID/theme/ConnectAI/avatar/signout), NotFoundView role-home, Legal pages.
- `tsc` clean, 86/86 tests pass, `vite build` OK, live server smoke OK — **koi crash anywhere**.

## Fix priority (suggested order)
1. C1 (SSR parent RLS policy) + C3 (child syllabus bhejo) + C6 (attempt scoping verify) — mirror ka data-src.
2. C5 (student_parent channel type) + C4 (displayName bypass band) + C2 (local cross-account read ya honest "same-device sync nahi" message).
3. C8 (unlink + cancel/resend + link-status refresh) + H20.
4. H2 (row→detail view), H1 (overview error), H3 (`expectedQuestions` default), H9 (CBT role-guard), H7 (teacher discovery), H8 (notif prefs ya hatao ya chalao).
5. Baaki H/M polish.

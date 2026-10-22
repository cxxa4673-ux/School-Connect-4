# Institution Admin Portal — Registrar Theme Plan

> Status: **SHIPPED — this document is now the design record, not a to-do.**
> Built as `src/components/institution/InstitutionPortalShell.tsx` (+
> `InstitutionPortal.tsx`, `InstitutionUi.tsx`, one component per tab) under the
> `.inst-portal` scope, with the timetable migration
> `20261022090000_institution_timetable.sql`. The console owns the whole window;
> a fees page was **not** built (no data model) — `docs/PLAN_PART_G_ATTENDANCE_FEES.md`
> is where that would live.
> Theme source committed at `docs/design/institution-template/` (uiCookies *Registrar*, Bootstrap 5.3.8 + vanilla JS, free commercial licence, attribution optional — credit in `CREDITS.txt`).
> Design intent: `institution_admin` gets the same depth the teacher portal got — shell, every tab, dark mode, motion, print, tests, gates.

---

## 0. Ek line me

Registrar theme ka **shell + design layer** leke `.inst-portal` scope me daalenge, `InstitutionDashboard.tsx` (2097 lines, 9 tabs) ko 12 theme-based components me tod denge, aur jo cheez theme dikhata hai par data model nahi hai (timetable) uske liye ek chhoti migration add karenge. Fees page **nahi** banega (koi model nahi, payments parked). Sab kuch **ek hi phase** me deliver hoga.

---

## 1. Theme me kya mila (inventory)

| File | Lines | Kya hai |
|---|---|---|
| `style.css` | 1109 | Poora design layer: tokens, shell, topbar, panels, KPI, tables, filters/pager, charts, forms, offcanvas/modal/toast, sign-in, print, dark mode |
| `bootstrap.min.css` | — | 5.3.8 grid + reset + `.btn/.form-*` bridge (scoping ke baad hi use hoga) |
| `main.js` | 1688 | Demo school + `data-render` templates (API seams) + 46 event handlers |
| `index.html` | — | Dashboard: greeting, KPI tiles, attendance trend, fee collection, attendance-by-grade, admissions, notices, upcoming exams |
| `students.html` | — | Directory: search, batch/class filter, sortable columns, pager, CSV, add form (offcanvas) |
| `student.html` | — | Profile: identity card, attendance calendar, guardians, fee ledger |
| `attendance.html` | — | Register: class + date picker, Present/Absent/Late segmented buttons, week grid, "needs follow-up" |
| `fees.html` | — | Invoices + record-payment modal |
| `timetable.html` | — | Weekly grid per class: period × day, teacher/room, load summary |
| `login.html` | — | Split-photo sign-in (campus.jpg) |
| `classes.html`, `assignments.html`, `gradebook.html`, `lesson-plans.html`, `reports.html` | — | Teacher-facing pages, **same** stylesheet — inhe sirf visual reference ke liye rakha hai (admin inhi objects ko oversee karta hai) |
| `campus.jpg` | 300 KB | CC0 photo (Memorial Hall) — sign-in aside / empty-state me use hoga |

### 1.1 Design tokens (`style.css` §1)

```
--rg-primary  #0e5e61   deep teal      dark: #5cc2ba
--rg-accent   #e3a52b   amber
--rg-bg       #f2f5f6                  dark: #0c1316
--rg-surface  #ffffff
--rg-ink      #15222b   headings
--rg-muted    #5c6a75   body/secondary
--rg-line     #e2e7eb   hairlines
--rg-good / --rg-warn / --rg-bad / --rg-info   (text + soft bg + border triples)
--viz-1..5    chart series
--rg-radius   14px / 10px      --sidebar-w 256px (collapsed 76)
--topbar-h    64px
```

Type: **Figtree** (Google Fonts `@import`), fallback `system-ui, -apple-system, "Segoe UI", sans-serif`.
Yehi pattern `src/styles/teacherPortal.css` already use karta hai (IBM Plex Sans + Newsreader), to koi naya font-loading mechanism nahi chahiye.

### 1.2 Shell anatomy

```
.app (grid: sidebar + main)
 ├ #sidebar.offcanvas-lg        → brand crest SVG, institution name, nav groups, term card
 │    nav groups: Overview · School office (Students, Attendance, Fees, Timetable) · Account
 └ .app-main
      ├ header.topbar (64px)    → hamburger, collapse toggle, search w/ "/" kbd,
      │                            date chip, theme toggle, notifications, user menu
      └ main.app-content        → page-head + panels
```

Boot script `localStorage['registrar-theme']` (`light|dark`) aur `localStorage['registrar-sidebar']` (`collapsed`) padhta hai. Mobile pe sidebar `.offcanvas-lg` ban jaata hai — CSS me already hai, React se sirf class toggle karni hai.

**Shell integration (2026-10-21, fix):** `.inst-portal` poora window leta hai.
`App.tsx` me `INSTITUTION_PORTAL_VIEWS` ke liye ek alag branch hai — exactly
jaise teacher desk ke liye hai — kyunki template ka `.app` **apna** sidebar,
topbar aur page frame laata hai. Pehle console standard `Navbar` + `Sidebar` ke
andar render hota tha: do sidebars, do topbars, aur ek `min-height:100vh`
template ek scrolling column ke andar (screenshot me yahi toota dikh raha tha).
Global notices (`SyncErrorBanner`, `SessionNoticeBanner`, `BlockedViewNotice`,
`OfflineIndicator`), `ProfileModalDesk`, `RoleSwitcherBottomSheet` aur assistant
console ke upar hi render hote hain — chrome hatta, app ke bhookhe messages nahi.

Do cheezein isse follow hui:

* **Profile editor** ab console ke user menu me hai (`Edit profile`). Pehle wo
  sirf navbar ke avatar button se khulta tha — jo console me hai hi nahi, to
  campus ka logo/contact/founding year reachable nahi rehta.
* **Rail ke aakhir me "School tools"** — Library (`ncert`), Book store, AI tools,
  Explore institutes. Ye shared screens hain (campus record nahi), is liye
  console se nikalte hain aur app ke apne frame me chalte hain; designation
  matrix se filter hote hain taaki dead link na bane.

### 1.3 Demo data (jo hum **nahi** use karenge)

`Harbourview Academy`, 2026–27, 35 `TEACHERS` (T01–T35), 24 `CLASSES` (7A–12D), 6 periods × Mon–Fri `PATTERNS`, 652 generated `STUDENTS`, `INVOICES`, "today = 2026-10-15". Ye sirf layout ko realistic dikhane ke liye hai. Hamare paas asli data hai — poora demo block discard, sirf `data-render` seams ko React props se replace karenge.

---

## 2. Reuse / discard — saaf faisla

| Theme ka hissa | Faisla | Kyun |
|---|---|---|
| Tokens, shell, panels, KPI, tables, badges, avatars, filters, pager, charts, forms, modal/offcanvas/toast, motion, print | **Reuse (scoped)** | Yehi "theme" hai |
| Dark mode section | **Reuse** | Teacher portal me nahi tha; yahan free me mil raha hai |
| `.auth*` split-photo layout | **Partial** | `login.html` app-level auth hai, chhua nahi. `campus.jpg` ko join-request / empty states me illustration ki tarah use karenge |
| `main.js` demo data + render functions | **Discard** | React state already hai; duplicated source of truth nahi chahiye |
| Bootstrap **JS** (`bootstrap.bundle.min.js`) | **Discard** | Dropdown/modal/offcanvas sab React se; sirf CSS chahiye |
| `fees.html` | **Discard** | `Invoice`/`Fee` model hi nahi hai. Payments R2/B2 waale phase me parked hai |
| `attendance.html` | **Reuse as read-only** | `teacher_attendance` (migration 1, already pending batch me) me data hai — admin ko aggregate dikhayenge, naya register nahi |
| `timetable.html` | **Reuse + chhoti migration** | `Batch.schedule` free-text hai (`"Mon/Wed 6-8 PM"`), period grid nahi. Section 6 dekho |

---

## 3. CSS ingestion (2 command, phir committed artefact)

```bash
node scripts/scope-teacher-portal-css.mjs \
  docs/design/institution-template/bootstrap.min.css \
  docs/design/institution-template/style.css \
  --scope=.inst-portal \
  --out=src/styles/institutionPortal.css \
  --label="institution portal"
```

Script already ye kaam karti hai (teacher ke liye `.gb-portal`):

* `:root / html / body` → `.inst-portal`
* `[data-bs-theme="dark"] …` → `.inst-portal[data-bs-theme="dark"] …`
* `html:not(.js) …` → drop
* har selector `.inst-portal` ke neeche

Phir `src/main.tsx` / chunk me import — **teacher ki tarah lazy**: `InstitutionPortal.tsx` ke andar `import '../../styles/institutionPortal.css'`, taaki student/parent screens pe Bootstrap reset leak na ho.

Extra layer `src/styles/institutionPortalExtras.css` — sirf wo cheezein jo template me nahi hain:
`.inst-portal` ke andar React-specific wrappers, CSV/pager controls ka layout, skeleton loaders, `.inst-empty`, `.inst-error`, aur ek `.inst-legacy` fallback wrapper (Section 5.2).

> **Gate:** `src/lib/__tests__/portalScope.test.ts` ki `sheets` array me `['src/styles/institutionPortal.css', '.inst-portal']` + extras add karna hoga, warna ek bhi unscoped rule dusre role ka screen repaint kar sakta hai.

---

## 4. Shell — `InstitutionPortalShell.tsx`

`TeacherPortalShell.tsx` (1295 lines) ko skeleton ki tarah copy karke theme ke markup pe utaarenge. Props:

```ts
interface InstitutionPortalShellProps {
  activeTab: InstitutionTab;
  activeView?: AppView | null;        // community/library/store open ho to rail wahi highlight kare
  onTabChange(tab: InstitutionTab): void;
  onOpenView(view: AppView): void;
  institution: Institution;
  batches: Batch[];
  students: EnrolledStudent[];
  tests: Test[];
  pendingJoinRequests: number;
  isFounder: boolean;
  children: React.ReactNode;
}
```

Rail (cap-aware, wahi `C1..C6` rules jo aaj `allInstitutionSections` me hain):

| Group | Items | Cap |
|---|---|---|
| Overview | Dashboard | — |
| Campus | Students, Faculty, Batches | C2, C4, C1 |
| Academics | Tests & ranks, Attendance, Timetable | C3, —, — |
| School office | Public profile, Join requests, Settings, Activity log | C5, C5, C6, C6 |

* **Jo cap nahi hai wo item render hi nahi hoga** — aaj ka rule (`visible-but-dead tab is worse than an absent one`) jas ka tas.
* Deep link forbidden tab pe → `overview` pe fallback (existing effect, waisa hi).
* Sidebar collapse `.is-collapsed` class + `localStorage['sc-institution-sidebar']` (theme ka original key rename, warna teacher portal se clash).
* Theme toggle → `localStorage['sc-institution-theme']`, default **light**, `document.documentElement` pe nahi — sirf `.inst-portal` container pe `data-bs-theme` set hoga.
* Topbar search: student / batch / question — ek command palette (theme ka `.topbar-search` + `kbd`), `/` shortcut.
* Notifications dropdown: pending join requests, unanswered verification-queue items, low storage quota.
* User menu: profile, `PortalSwitcher` (jo aaj hai), sign out.
* Term card (sidebar footer) → **institution card**: crest, SC-ID, designation, "Term 2026–27", seat/strength count.

---

## 5. Tab → page → build map

Har tab ek component, theme ke ek page se. Sab `src/components/institution/`.

| # | Tab | Theme source | Naya component | Data (already exists) |
|---|---|---|---|---|
| 1 | `overview` | `index.html` | `InstitutionOverview.tsx` | `institution`, `batches`, `enrolledStudents`, `tests`, `testAttempts`, `pendingJoinRequests` |
| 2 | `students` | `students.html` | `InstitutionStudents.tsx` | `institution` roster + `profiles` |
| 3 | (profile) | `student.html` | `InstitutionStudentProfile.tsx` | `testAttempts`, `teacher_attendance`, parent link |
| 4 | `faculty` | `students.html` (table/card pattern) | `InstitutionFaculty.tsx` | `facultyRosterWithOwner` |
| 5 | `batches` | `classes.html` (card + table) | `InstitutionBatches.tsx` | `institution.batches` |
| 6 | `tests` | `gradebook.html` + `reports.html` | `InstitutionTests.tsx` | `tests`, `testAttempts`, question bank |
| 7 | **naya** `attendance` | `attendance.html` | `InstitutionAttendance.tsx` | `teacher_attendance` (read-only) |
| 8 | **naya** `timetable` | `timetable.html` | `InstitutionTimetable.tsx` | **naya table** (Section 6) |
| 9 | `public-profile` | `index.html` form panels | `InstitutionPublicProfile.tsx` | `PublicProfilePanel` logic re-skinned |
| 10 | `join-requests` | `students.html` table + row actions | `InstitutionJoinRequests.tsx` | `JoinRequestsPanel` logic re-skinned |
| 11 | `settings` | forms / offcanvas | `InstitutionSettings.tsx` | Section 5.2 |
| 12 | `audit` | `students.html` filter/pager/CSV | `InstitutionAudit.tsx` | `AuditEntry[]` |

### 5.1 Kya-kya dikhega (theme page → hamara content)

**Overview** — 4 KPI tiles: Enrolment (C2 roster), Faculty (C4 count), Active batches (C1), Tests published (C3). Neeche 2 panels: *Attendance trend* (last 4 weeks, `teacher_attendance` se present% — theme ka inline-SVG sparkline), *Test performance* (avg score per batch, `testAttempts`). Sidebar pe: pending join requests (CTA → tab 10), upcoming exams (scheduled tests), recent activity (audit ke last 6 rows), aur "needs attention" list (unanswered verification queue + storage quota bar).

**Students** — theme ka directory table exactly: avatar + name + SC-ID, class tag, batch, guardian, attendance %, row actions (profile / message / remove). Search, batch filter, class filter, sortable columns, pager (25/page), **CSV export** (client-side, same columns). "Add student" offcanvas → existing `addStudentToInstitution` flow.

**Student profile** — theme ka `student.html` 1:1: identity card (avatar, SC-ID, class, batch, joined date), attendance calendar (theme ka heat-grid) `teacher_attendance` se, **test history table** (`testAttempts`: test, date, score, rank), guardian card (linked parent ya "not linked" — jhooth nahi), aur quick actions (message, move batch, remove).

**Faculty** — theme ke directory pattern me card + table toggle: photo, name, designation chip, subjects, batches, "assign batch" action. Add-by-SC-ID form (aaj ka `facultyIdInput` flow, wahi validation), remove with confirm, designation change (C4 ke andar).

**Batches** — theme ke `classes.html` cards: batch name + exam tag, standard/class, faculty (ya *Unassigned*), strength vs `capacity`, fee (agar published), schedule text, assigned tests count. Actions: edit, assign faculty, assign tests, archive. Create-batch form theme ke offcanvas me (aaj ka inline form replace).

**Tests** — do-hissa: (a) exam list table — title, subject, audience, questions, marks, status (draft/scheduled/live/published), attempts; (b) select karte hi side panel — attempts table (student, score, %, rank), publish/unpublish, duplicate (published papers not editable — duplicate & edit only, jo rule already hai), aur "Create test" → existing composer. Question bank + PDF import yahan se entry (already built, sirf entry point).

**Attendance** — *read-only by design*: batch + date picker → wahi register grid jo teacher bharta hai, par admin ke liye non-editable, plus week summary aur "needs follow-up" (jo students 3+ absences pe hain). Teacher hi attendance likhta hai; admin oversights dekhta hai. Isliye koi naya write path nahi.

**Timetable** — theme ka grid: rows = periods (08:50–15:10 default, configurable), columns = Mon–Fri, cells = subject + teacher + room. Batch selector upar, teacher-load summary side me. Editable sirf C6 (settings) cap pe; C1 pe read-only.

**Public profile / Join requests** — aaj ke panels ka *behaviour* wahi (services, validations, optimistic updates), sirf chrome theme ka: `.panel`, `.form-label`, `.btn`, `.badge`, `.table`. Join requests ko theme ke directory table me daalenge — avatar, requester, class, requested-at, Approve/Reject row actions.

**Settings** — sub-sections (theme ke panel + tabs):
`Exams & classes` (`ExamClassManager`) · `Syllabus` (`SyllabusStudio` + `SyllabusMappingPanel`) · `Bulk content` (`BulkContentUpload`) · `Question bank` (`QuestionBankManager`) · `Affiliation` (`AffiliationPanel`) · `Campus profile` (name, type, city, contact, logo/banner).

**Activity log** — theme ka table: time, actor, action, target, before→after diff (collapsible `<details>`). Filter by action type + actor + date range, pager, CSV.

### 5.2 Sabse bada chunk: existing admin widgets

Aaj ye panels Tailwind ke **dark slate** cards hain (`bg-slate-900 border-slate-700 text-white`). Light teal theme ke andar ye bilkul alien lagenge.

| Component | Lines | Approach |
|---|---|---|
| `SyllabusStudio.tsx` | 1164 | Full re-skin — 3 files me todna padega (chapter list / chapter editor / mapping panel) |
| `BulkContentUpload.tsx` | 781 | Full re-skin — wizard steps theme ke panels me |
| `ExamClassManager.tsx` | 329 | Full re-skin (sabse aasan) |
| `QuestionBankManager.tsx` | 347 | Full re-skin + `SyllabusMappingPanel` (180) merge |
| `PublicProfilePanel.tsx` | 323 | Full re-skin |
| `JoinRequestsPanel.tsx` | 174 | Full re-skin |
| `AffiliationPanel.tsx` | 116 | Full re-skin |

**Rule:** in panels ka *logic* (service calls, validations, cap gates, optimistic updates) **byte-for-byte** rahega — sirf JSX/className badlega. Isliye har ek ke saath ek behaviour test likhenge jo pehle bhi pass hota tha (same call counts, same error strings), taaki re-skin se koi regression na aaye.

**Status (2026-10-21).** `PublicProfilePanel` aur `JoinRequestsPanel` (plus hosted
`discoveryService` inbox) **native re-skinned** ho gaye — service calls, validations,
cap gates aur approval rules bilkul wahi, sirf chrome theme ka. Baaki paanch authoring tools (SyllabusStudio,
BulkContentUpload, ExamClassManager, QuestionBankManager, SyllabusMappingPanel)
shared hain platform admin console ke saath, isliye unka JSX nahi badla: unke
liye `.inst-legacy` bridge ab **complete token map** hai (surfaces, ink ramp,
hairlines, 10/14 radii, inputs + focus ring, attribute-driven button intents,
tables, code blocks) aur sirf `.inst-portal` ke andar lagta hai. Iska matlab:
wahi component admin console me dark rehta hai, campus console me Registrar
theme ka. Bridge ke saath `badge-*` / `notice-*` variants bhi define hue, jo
screens pehle se emit kar rahe the par stylesheet me maujood nahi the.

Account sheet (`ProfileModalDesk`) bhi cover hai: wahi component sab roles ke
liye hai, isliye uske desk-tokens `.inst-modal-skin` ke andar Registrar palette
pe re-point hote hain — class sirf `institution_admin` ke liye lagti hai, baaki
roles ka sheet jaisa tha waisa hi rehta hai.

---

## 6. Data layer: sirf ek gap

| Theme feature | Model | Faisla |
|---|---|---|
| Attendance register | `teacher_attendance` ✅ (migration 1) | Read-only aggregate, koi naya table nahi |
| Timetable periods | ❌ (`Batch.schedule` sirf text) | **Naya table** (neeche) |
| Fees / invoices | ❌ | **Skip** — payment phase me |
| Guardians | partial (`parent` link) | Read-only card; link na ho to "not linked" |
| Notices | ❌ | Audit log ke recent rows se replace |
| Admissions funnel | ❌ | Join requests se replace |

### 6.1 Naya migration — `20261022090000_institution_timetable.sql`

```sql
CREATE TABLE IF NOT EXISTS public.institution_timetable_slots (
  id             text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  institution_id text NOT NULL,
  batch_id       text NOT NULL,
  day_of_week    smallint NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
  period_no      smallint NOT NULL CHECK (period_no BETWEEN 1 AND 12),
  subject        text NOT NULL DEFAULT '' CHECK (char_length(subject) <= 40),
  teacher_id     text NOT NULL DEFAULT '',
  room           text NOT NULL DEFAULT '' CHECK (char_length(room) <= 24),
  start_time     time,
  end_time       time,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT institution_timetable_once UNIQUE (batch_id, day_of_week, period_no)
);
CREATE INDEX IF NOT EXISTS idx_institution_timetable_batch
  ON public.institution_timetable_slots (batch_id, day_of_week, period_no);
```

RLS: server-only, exactly `teacher_*` tables jaisa (`REVOKE ALL FROM anon, authenticated`, `GRANT ALL TO service_role`) — kyunki school boundary server pe lagti hai, client `institution_id` pe bharosa nahi.

Iske saath:

* `src/services/institutionService.ts` → `listTimetableSlots(batchId)`, `saveTimetableSlot(...)`, `deleteTimetableSlot(id)`
* `server.ts` → `GET/POST/DELETE /api/institution/timetable`, `requireAppAuth` + campus cap C6 (write) / C1 (read), institution **session se** resolve, body se nahi
* Pending batch **7 → 8** (`docs/MIGRATIONS_TO_RUN.md`, `supabase/RUN_PENDING_MIGRATIONS.sql`, `CHECK_PENDING_MIGRATIONS.sql`, `dashboard_setup.sql` sync) — user sab ek saath chalayenge, koi individual migration nahi

**Agar aap timetable nahi chahte:** tab ye ek table + API + component hat jaata hai aur baaki 11 tabs jaise hain waise chalte hain. (Section 9, Q1.)

### 6.2 Pure logic layer

`src/lib/institutionPortalData.ts` — koi React nahi, sirf functions (testable):

```
portalKpis(institution, students, batches, tests) -> {enrolment, faculty, batches, published}
attendanceTrend(records, weeks) -> Array<{weekLabel, presentPct}>
batchAttendance(records, batchId, date) -> {present, absent, late, marked}
studentAttendancePct(records, studentId) -> number | null
filterRoster(students, {query, batchId, classId}) -> EnrolledStudent[]
sortRoster(rows, column, dir) / paginate(rows, page, size)
rosterToCsv(rows) -> string
teacherPeriodLoad(slots) -> Array<{teacherId, periods}>
auditFilters(entries, {action, actor, from, to}) -> AuditEntry[]
```

Tests: `src/lib/__tests__/institutionPortalData.test.ts` (~18 cases) — empty data, missing fields, boundary pagination, CSV escaping (comma/quote/newline).

---

## 7. File layout

```
docs/design/institution-template/          ← committed theme source (18 files, 1.3 MB)
docs/INSTITUTION_PORTAL_THEME_PLAN.md      ← ye document
src/styles/institutionPortal.css           ← generated, scoped (.inst-portal)
src/styles/institutionPortalExtras.css     ← our additions (bridge, badges, embedded slot)
src/styles/institutionModalSkin.css        ← account sheet, scoped (.gb-portal.inst-modal-skin)
src/styles/institutionDeskSheets.ts        ← loads the desk sheet for the embedded tools only
src/components/auth/institutionOnboardingSkin.css  ← sign-up wizard, scoped (.inst-onboarding-skin)
src/components/institution/
    InstitutionPortal.tsx                  ← new entry (tab state + lazy sections)
    InstitutionPortalShell.tsx             ← rail + topbar
    InstitutionPageHead.tsx                ← title/breadcrumb/actions (teacher ke PageHead jaisa)
    InstitutionOverview.tsx
    InstitutionStudents.tsx
    InstitutionStudentProfile.tsx
    InstitutionFaculty.tsx
    InstitutionBatches.tsx
    InstitutionTests.tsx
    InstitutionAttendance.tsx
    InstitutionTimetable.tsx
    InstitutionPublicProfile.tsx
    InstitutionJoinRequests.tsx
    InstitutionSettings.tsx
    InstitutionAudit.tsx
src/lib/institutionPortalData.ts
src/lib/__tests__/institutionPortalData.test.ts
src/lib/__tests__/institutionAudit1Shell.test.tsx   (…2 Screens, 3 Forms, 4 Crud, 5 Theme)
supabase/migrations/20261022090000_institution_timetable.sql
```

`InstitutionDashboard.tsx` (2097 lines) **delete** — uske saare service calls/validations naye components me migrate honge. `src/App.tsx` ka lazy import `InstitutionPortal` pe shift hoga. `viewRoute.ts` allowlist me do naye ids (`institution-attendance`, `institution-timetable`) add honge, aur `institutionAdmin` role map me bhi.

---

## 8. Tests + gates

### 8.1 Naye tests

| File | Kya pin karta hai |
|---|---|
| `institutionPortalData.test.ts` | KPIs, percentages, filter/sort/pager, CSV escaping, empty data |
| `institutionAudit1Shell.test.tsx` | Rail me sirf cap-allowed items; deep link forbidden → overview; collapse persist |
| `institutionAudit2Screens.test.tsx` | 12 components empty data pe crash na karein; loading/empty/error states |
| `institutionAudit3Forms.test.tsx` | Batch/student/faculty/timetable form validation + success path |
| `institutionAudit4Crud.test.tsx` | Create/edit/delete calls (mock service) exact payload |
| `institutionAudit5Theme.test.tsx` | `data-bs-theme` toggle, localStorage key, `.inst-portal` scope class |
| `institutionTimetable.test.ts` (server) | Dusre school ka teacher write na kar sake; C6 gate; unique(batch,day,period) 409 |
| `portalScope.test.ts` (extend) | Naye 2 sheets fully scoped |

### 8.2 Gates jo pass karne hain

```bash
npx tsc --noEmit                                     # ~52 s
npx vitest run <paths> --maxWorkers=1                # full run kabhi nahi
npm run check:buttons                                # naye files ki budget entries
npm run check:design                                 # view map me institution add
npm run check:pending-batch                          # 9 migrations, 9× OK
npm run check:schema                                 # drift + setup coverage
npm run check:sql-applies
```

`scripts/button-budget.json` me har naye component ki entry (theme ke `.btn` use karne se counts kam honge — achha hai), aur `buttonVocabularyRatchet.test.ts` ka baseline update.

---

## 9. Build order (ek hi delivery)

Sab kuch **ek phase** me, par andar se is order me — kyunki har step pichle pe khada hai:

1. **Ingest** — theme copy ✅, scope script run, `institutionPortal.css` + extras, `portalScope` test extend, fonts verified.
2. **Shell** — `InstitutionPortalShell` + `InstitutionPortal` + `viewRoute`/`App.tsx` wiring. Tab khali ho par rail chalta ho — yahan pehla visual checkpoint.
3. **Data helpers** — `institutionPortalData.ts` + tests (UI se pehle, taaki numbers pe bharosa ho).
4. **Overview** — pehla poora screen, real numbers ke saath.
5. **Students + profile + faculty + batches** — roster-heavy hissa, theme ka directory pattern 4 baar reuse.
6. **Tests** — exam list + attempts/ranks panel + composer entry.
7. **Attendance (read-only)** — `teacher_attendance` aggregate.
8. **Timetable** — migration + service + API + grid (agar approved).
9. **Public profile + join requests + settings + audit** — purane panels ka re-skin + full re-skin of the 4 admin widgets (sabse bhaari step).
10. **Gates + cleanup** — purana `InstitutionDashboard.tsx` delete, button budget, design audit, docs (`CREDITS`, `MIGRATIONS_TO_RUN`), final tsc/vitest.

Har step ke baad `tsc` + uske tests; commit step-wise usi branch pe, PR #… update ek baar end me.

---

## 10. Risks

| Risk | Mitigation |
|---|---|
| Re-skin se behaviour toot jaaye (optimistic updates, cap gates) | Har panel ke saath behaviour test pehle likhna, phir JSX badalna |
| Bootstrap reset Tailwind screens pe leak | `portalScope.test.ts` + `.inst-portal` scope, lazy CSS import |
| Dark mode dono themes me uljh jaaye | Alag storage keys, default light, ek hi container pe `data-bs-theme` |
| Figtree Google Fonts pe depend | Already-existing pattern; fallback stack explicit; preview me system font chalega |
| `InstitutionDashboard.tsx` delete karte waqt koi export bhool jaana | Pehle `grep -rn "InstitutionDashboard"` se poora surface, phir delete, `tsc` gate |
| Timetable scope creep (rooms, conflicts, teacher clash) | Phase 1 = sirf slots CRUD + grid; conflict detection baad me |

---

## 11. Aapse 4 confirmations

1. **Timetable** — naya table + API include karun? (Ha = 12 tabs, theme ka poora page use hoga. Nahi = 11 tabs, `timetable.html` sirf reference.)
2. **Fees tab** — skip theek hai? (Model nahi hai; payments phase me bharega.)
3. **Admin widgets** (`SyllabusStudio` 1164 + `BulkContentUpload` 781 lines) — full re-skin karun (zyada kaam, ek jaisa look) ya pehle `.inst-legacy` wrapper se chalayen (kam kaam, thoda mixed look)?
4. **Attendance** — admin ke liye read-only theek hai, ya admin bhi teacher ki tarah mark/edit kare? (Read-only recommend, kyunki teacher hi class lekar jaata hai.)

---

## 12. Delivery status (jo bana, aur jo aage bacha)

| # | Surface | Status |
|---|---|---|
| 1 | Console shell (rail, topbar, palette, dark mode, drawer) | ✅ owns the whole window — `App.tsx` renders it outside the shared chrome |
| 2 | 11 campus tabs (overview → audit log) | ✅ native Registrar bodies, cap-gated (`capForTab`) |
| 3 | Account sheet (Edit profile) | ✅ `inst-modal-skin` token remap, no fork of the 2,400-line sheet |
| 4 | Sign-up wizard | ✅ `inst-onboarding-skin` once the role is a school (other roles keep the dark sheet) |
| 5 | School tools — Library, Book store, AI tools, Explore institutes, Institute profile | ✅ render **inside** the console (`gb-portal inst-embedded`), desk bodies, `--rg-*` remap, `?view=` deep links intact |
| 6 | Dead jumps inside those tools (`Study / Meri Study`) | ✅ hidden when the viewer's own allowlist does not contain `study` |
| 7 | Console account menu | ✅ Sign out added; the “Leave the campus console” item (pointed at `dashboard`, which an institute account cannot open) removed |
| 8 | School-tools **skin** | ✅ follows the **designation**, not the screen: owner / teacher / director keep the desk sheet (`designationTeaches`), principal / coordinator / administrator get `.inst-campus` — campus tokens, campus page head, campus chips, Figtree |

**Deliberately still dark:** the learner-only screens an admin can only reach by
typing a URL (`?view=pyq`, `chat`, `forum`, `seller-panel`, the legal pages).
They are not part of the campus console — the rail never links them — and they
render in the shared frame exactly as they do for every other role. Pulling a
full-height practice engine or messenger into the console's page slot would
break it, not theme it.

**Next, if asked:** those shared screens would need their own `gb-embedded`
desk variants (the pattern used for the five School tools) before they can join
`INSTITUTION_EMBEDDED_VIEWS`.

### 12.1 School tools ka skin — kaun kya dekhta hai

Ek hi body, do skin, aur faisla **viewer ki designation** se:

| Designation | Teaching caps (`DESIGNATION_CAPS`) | School tools ka look |
|---|---|---|
| owner | T1–T5 | desk sheet (paper/cream) — ye unke roz ke tools hain |
| teacher | T1–T5 | desk sheet — tuition ka malik teacher bhi isi me aata hai |
| director | T1–T3 | desk sheet |
| principal | — | **console skin** (`.inst-campus`) |
| coordinator | — | console skin |
| administrator | — | console skin |
| legacy admin, `instituteDesignation` khaali | — | console skin (`designationOf` ⇒ `principal`) |

Kaise: `InstitutionEmbeddedScreen` `designationTeaches(currentUser?.instituteDesignation)`
dekhta hai aur `.inst-campus` tabhi lagata hai jab teaching role **na** ho.
`.inst-campus` (in `institutionPortalExtras.css`) hi wo block hai jo `--rg-*`
tokens re-point karta hai — plain `.inst-embedded` par kuch bhi re-point nahi
hota, warna teaching designation apna desk kho deti.

Us skin me jo cheezein alag se theek ki gayi (desk sheet unhe hard-code karti
thi): page head ka letterhead, 3rem serif `h1`, `.eyebrow`/`.lede`/`.card-title`
ka display scale, `.chip-emerald` + `.chip-marking` ke literal rang, Bootstrap
inputs ka blue focus ring, `--bs-link-color-rgb`, aur 19 subject/pastel tokens
(`--chem*`, `--phys*`, `--sci*`, `--s1…--s5`).

Guards: `institutionThemeCoverage.test.ts` (source-level: class sirf teaching
role par nahi lagta, plain `.inst-embedded` par koi token re-point nahi hota) +
`institutionEmbeddedSkin.test.tsx` (render-level: saat designations).

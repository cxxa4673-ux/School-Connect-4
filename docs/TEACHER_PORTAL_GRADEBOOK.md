# Teacher portal — faculty design (role 1 of 4)

> **Status (v2.1.6): shipped.** The rail is **8 tabs** — Dashboard, My Batches,
> CBT Studio, Gradebook, Attendance, Assignments, Lesson plans, Class
> performance — plus the shared screens from the rail: Chat, Syllabus tracker,
> Library, Meri Books / Bikri, Book Store, Study Groups, Discussion Forum,
> AI Tools, Explore Institutes and (for a teacher who also runs the office)
> Campus console. The old “Create Test / My Tests / Question bank” entries are
> now one **CBT Studio** tab.

The teacher portal uses the School-Connect faculty design layer (the shared
design system plus hand-written Bootstrap-token CSS — `--bs-*` variables under
`data-bs-theme`, no Bootstrap package) while keeping School-Connect's own data
and features. Nothing is a mock: every number, button and link is wired to the
same app state the old faculty dashboard used.

The other three roles (student, parent, institution) are untouched. This is the
first role in the role-by-role redesign.

---

## 1. What was built

| Screen | What it is now |
| --- | --- |
| **Shell** | Forest-green sidebar (collapsible rail on desktop, drawer on mobile), cream topbar with real search, batch filter, theme toggle, notifications and account menu. |
| **Dashboard** | Template's page head, 4-stat strip and the 7/5 + 5/7 card grid, filled with real teacher data: students on batches, open doubts, authored questions, published tests, batch list, doubt queue grouped by subject, question-bank difficulty mix, published tests, teaching tools, and the template's last row — class-averages chart (5/12) beside the quick-attendance register (7/12). |
| **My Batches** | Template's class-card grid with a real roster table. Topbar batch filter and the in-page exam/sort/search filters all work. "Assign drill" seeds a test title and opens the composer. |
| **Gradebook** | The template's marks grid, fed by real submitted test attempts: one column per assessed test, per-student and per-test averages, a five-band scale, sticky name column and CSV export. Nothing is typed in by hand, so a cell can never drift from the student's own result screen. |
| **Attendance** | The template's register, to the card: eyebrow `Quick attendance · <time> · <class>`, tallies (present / absent / late), a 4-across grid of learner pills, tap-to-cycle Present → Absent → Late, "Mark all present" and "Save register". Batch and date pickers sit in the card head. |
| **Lesson plans** | The template's Mon–Fri week board: one column per weekday, plans per batch, done/undo and delete, week navigation and a batch filter. A plan is the teacher's own note — no period slot, because no timetable model exists. |
| **Assignments & rubric** | The template's assignment list with a real rubric builder (criteria, points, weights), per-student status / marks / feedback, and the same create → mark flow as Add Question and Create Test. Students submit **real work** (note + file) against the assignment; the teacher's marking sheet shows that submission. |
| **CBT Studio** | One place to compose a paper (class-wise / batch-wise), attach the question set, set duration/marking, publish or keep it a draft, and read results — replaces the old separate Create Test and My Tests entries. |
| **Class performance** | Class-level report built from the same submitted attempts the Gradebook reads. |
| **Doubts** | Template queue/assignment styling: subject filters, search, real open threads, reply opens the actual chat thread. |
| **Question Bank / Add Question / Create Test / Marketplace** | Same features and handlers as before, inside the new shell and palette, with the template's form vocabulary (`gb-form-*`, Bootstrap controls). |

### No fake controls

- The brand is a real navigation button, not `href="#"`.
- Every sidebar item, page-head action, card action, topbar control and footer
  link does something real.
- Attendance, assignments, the gradebook, CBT Studio and class performance are
  filled from real records (§5). Lesson plans are real rows the teacher writes
  (they are the teacher's own week board, not an empty template screen).
- The desk's original in-page tab bar is back at the top of every portal
  screen (§5), on top of the sidebar, exactly as the old faculty desk had it.

### Theme

Light is the template's cream/green look; dark is the template's own dark
palette. The topbar toggle is wired to the app's existing `ThemeContext`, so the
choice persists across the whole product (`sc_theme_v2`).

---

## 2. Where the design lives

```
scripts/scope-teacher-portal-css.mjs   one-time scoper (Bootstrap + style.css → .gb-portal)
src/styles/teacherPortal.css           generated, committed — DO NOT hand-edit
src/styles/teacherPortalExtras.css     shell glue (mobile drawer, dropdowns, legacy bridge)
src/components/teacher/TeacherPortalShell.tsx
src/components/teacher/TeacherPageHead.tsx
src/components/teacher/TeacherOverview.tsx
src/components/teacher/TeacherBatches.tsx
src/components/teacher/TeacherGradebook.tsx
src/components/teacher/TeacherPerformance.tsx
src/components/teacher/TeacherAssignments.tsx
src/components/teacher/TeacherAttendance.tsx
```

Why scoped: the template is built on Bootstrap, while the rest of the app is
Tailwind. Every selector in the generated file is prefixed with `.gb-portal`
(`:root` / `html` / `body` → `.gb-portal`; `[data-bs-theme="dark"]` →
`.gb-portal[data-bs-theme="dark"]`), so it is impossible for Bootstrap or the
template's `.btn` / `.card` rules to leak into the student, parent or campus
screens.

To regenerate after editing a template file:

```bash
node scripts/scope-teacher-portal-css.mjs \
  path/to/bootstrap.min.css path/to/style.css
```

Fonts: **Newsreader** (display serif) + **IBM Plex Sans** (UI/data), loaded by
`teacherPortal.css` itself — not by `index.html` — so only the desk downloads
the face.

`TeacherDashboard` is rendered full-bleed for all six `teacher-*` views in
`App.tsx`; the shared Navbar/Sidebar/MobileBottomNavigation are skipped because
the Gradebook shell owns the window. Role gating is unchanged
(`canUserAccessView`).

### Role isolation (hard rule)

The sheet belongs to the TEACHER role. Nothing a student, parent, institution
admin or guest renders was touched for this redesign:

- A screen the desk embeds keeps its **original component at the plain
  filename** (`study/Library.tsx`, `store/BookStore.tsx`, `chat/DoubtChatSystem.tsx`,
  …). That file is the pre-redesign code, byte for byte; no consumer other than
  the desk was edited.
- The template body lives beside it as `…Desk.tsx` (`LibraryDesk`,
  `BookStoreDesk`, `DoubtChatSystemDesk`, …). Only `App.tsx` and other desk files
  may import a `…Desk` module; `portalScope.test.ts` fails the build otherwise.
- `App.tsx` switches with `opensFacultyDesk(currentUser)` — the same predicate
  that decides the desk frame, so body and frame cannot disagree:
  `isFacultyDesk ? <LibraryDesk /> : <Library />`.
- Shared modals follow the same split: the desk opens `ProfileModalDesk`; the
  rest of the app keeps `ProfileModal`. The floating assistant is
  `ConnectAIAssistantDesk` inside the desk and `ConnectAIAssistant` elsewhere.
- `Button`/`Chip` only gained inert `data-*` attributes so `aiAssistant.css`
  (desk-only) can target them; no default class changed.

---

## 3. Template page → School-Connect screen

| Gradebook page | Used for | Notes |
| --- | --- | --- |
| `index.html` (dashboard) | Faculty dashboard | Timeline → batches; marking queue → doubts; class-averages chart → the same bar chart, built from real submitted attempts; register → the Attendance tab, same card, one class at a time. |
| `classes.html` | My Batches | Class cards carry the real batch, size, roster and assigned tests. No fake average/trend. |
| `assignments.html` | Assignments & rubric | Assignment list, due dates and the criteria/points/weight rubric builder, all real. |
| `gradebook.html` | Gradebook | Spreadsheet grid, sticky columns, per-student and per-test averages, CSV export. Cells are submitted attempts only. |
| register (dashboard / gradebook) | Attendance | Tap-to-cycle register, tallies, mark-all, save. The template pre-filled every learner as present; School-Connect starts unmarked, because a register it invented would be a lie. |
| `lesson-plans.html` | — | No lesson-plan data. Not rendered. |
| `reports.html` | — | Needs a term/marks model School-Connect does not have. Not rendered. |

---

## 4. Template features: built in the second pass

The first pass deliberately left the template's gradebook, attendance and
assignment screens out, because rendering them without data would have meant
fake screens. They are now built on real records — no invented numbers.

### A. Faculty desk — built

Spreadsheet grid: batches down the header selector, learners down the side,
one column per **assessed test**, keyboard-navigable cells, sticky name column,
five-band scale, per-student and per-test averages, CSV export.

- **Where the numbers come from:** every cell is a submitted `TestAttempt`.
  There is no manual mark entry, so the grid can never disagree with the
  student's own result screen.
- **What is deliberately missing:** columns for offline/pen-and-paper tests.
  That needs a manual-marks table; see §6.

### B. Class averages — built to the template chart

The dashboard's "Class averages" panel is the template's own chart: the
scoped `.chart-plot` / `.bar` / `.grid-line` / `.target-line` / `.chart-facts`
rules from `index.html`, drawn as an SVG at the template's 270px frame.

- Bars are the mean of each student's average on **your** tests, per batch,
  computed only from submitted attempts by that batch's roster.
- A batch with no attempt is drawn as a dash on the baseline — never a bar at
  0%, and never a made-up average. The caption says so.
- The target line starts at the desk's default 70%, and can be changed from
  the "Show table" view; the choice is stored with the teacher records
  (`settings.classTarget`) and the line, the facts and the table all follow it.
- Highest / lowest / at-or-above-target are computed from the same numbers.
- The chart sits at the template's 5/12 width in the dashboard row; the card
  ratio and bar geometry therefore match the reference, not a stretched guess.

### C. Attendance register — built

Tap-to-cycle Present / Absent / Late, per-status tallies, mark-all-present,
one pill per learner on the selected batch — four across at `≥768px`, three at
`≥576px`, two below, exactly the template's `register-grid`. The pill carries
the template's avatar tone, `First S.` name and uppercase state line. The card
head also selects the batch and the register date; the footer saves.

- **Where it lives:** the same card is the dashboard's 7/12 "Quick attendance"
  panel (one batch, today, no extra chrome in the head) and the full Attendance
  tab (batch + date pickers in the head). Same component, same records.
- **What it needs:** a `teacher_attendance` row per batch + learner + date.
  See §5 for where that is stored.
- **Nothing is pre-filled:** an unmarked day reads "Not marked", never an
  assumed present.

### D. Assignments + rubric — built

Assignment list with due dates and statuses, a criteria/points/weight rubric
builder, and a per-student marking sheet (status, marks, feedback). The flow is
deliberately the same create → list → edit shape as **Add Question** and
**Create Test**, so a teacher learns it once.

### E. CSV export — built

The gradebook exports the current batch × tests grid. The roster and question
bank do not export yet; the same helper is reusable when they do.

### F. Still not built, and why

- **Lesson periods / timetable slots:** the week board records a plan per day,
  not per period — a bell schedule is not modelled, so no slot is invented.
- **Reports (distribution, top/at-risk, term comparison):** needs a term model
  and manual marks; the gradebook already answers "who is behind" per test.
- **Term selector ("Autumn term · Week 4 of 15"):** a UK school concept. The
  same topbar slot holds the **batch filter**, which does something real.
- **Today's timetable / "lessons today":** needs a timetable; batches already
  carry their schedule string.

---

## 5. Status of every teacher screen

| Screen | State |
| --- | --- |
| Faculty Dashboard | Template-native + class-averages bar chart (target line, facts, table view) + priority strip |
| My Batches | Template-native |
| Question Bank | Template-native table, toolbar, inline editor, student preview |
| Add Question | Template form vocabulary (`gb-form-*`, Bootstrap controls) |
| Create Test | Template form vocabulary + question picker list |
| Gradebook | **New.** Students × assessed tests, derived from submitted attempts, CSV export |
| Attendance | **New.** Per-account register, mark-all, weekly percentage |
| Lesson plans | **New.** Mon–Fri week board, batch filter, done/undo, account-scoped records |
| Assignments & rubric | **New.** Rubric builder, per-student status/marks/feedback |
| Doubts | Template-native |
| Marketplace | Template form/card vocabulary |

Every one of those is reachable twice, on purpose: from the **in-page tab bar**
at the top of the portal (the old desk's nav, restored in the template's
segmented-control styling) and from the **sidebar** (the shell's own nav). The
tab bar follows the teaching caps, so an institute account only sees the halves
its designation grants; a plain `teacher` sees all ten.

### Where the new records live

Attendance and assignments are **server-backed**, with the browser bucket kept
only as an offline cache:

| Piece | Path |
| --- | --- |
| Schema | `supabase/migrations/20261018090000_teacher_classroom_records.sql` |
| Submissions | `supabase/migrations/20261022110000_assignment_submissions.sql` (`teacher_assignment_submissions`, one row per assignment + student) |
| Same SQL, self-serve installs | `supabase/dashboard_setup.sql` → `supabase/setup/*.sql` |
| API | `src/server/teacherClassroom.ts` (registered in `src/server/server.ts`) |
| Client | `src/services/teacherClassroomService.ts` |
| Cache + fallback | `src/lib/teacherRecords.ts` (`sc_teacher_records_<uid>`) |

Contract:

```
GET    /api/teacher/classroom
PUT    /api/teacher/attendance                          { batchId, date, entries[] }
POST   /api/teacher/assignments                         { batchId, title, dueDate, rubric }
DELETE /api/teacher/assignments/:assignmentId
PUT    /api/teacher/assignments/:assignmentId/marks     { marks[] }

# The learner side of the same records (a student is always themselves; a
# parent may name a LINKED child and nothing else — staff get LEARNER_ONLY).
GET    /api/learner/classroom[?child=SC-ID]
POST   /api/learner/assignments/:assignmentId/submit    { note, filePath, fileName, fileSize }
DELETE /api/learner/assignments/:assignmentId/submission
```

Error codes are explicit (`BACKEND_NOT_CONFIGURED`, `MIGRATION_MISSING`,
`DB_ERROR`, `TEACHER_ONLY`, `BATCH_NOT_YOURS`, `BAD_DATE`, `BAD_ENTRIES`,
`STUDENT_NOT_ON_BATCH`, `BAD_STATUS`, `BAD_TITLE`, `BAD_RUBRIC`,
`ASSIGNMENT_NOT_FOUND`), and only the offline-shaped ones fall back to the
browser cache: `BACKEND_NOT_CONFIGURED`, `MIGRATION_MISSING`,
`NETWORK_ERROR`, `UNAVAILABLE`. A real refusal (403/400) is surfaced to the
teacher instead of being silently written to localStorage.

Consequences, stated plainly:

- The register and the marking sheet **survive a device change** once the
  migration is applied — that is the point of the API.
- With no backend configured (the default local app), they still persist in
  `sc_teacher_records_<uid>` and the UI says so.
- Nothing is pre-filled: an unmarked register shows "Not marked", and an
  untaken test shows "—", never a zero.
- Students and parents read them through the dashboard card (`Meri class` /
  `<child> ki class`): attendance percentage, today's periods from the campus
  timetable, and the homework list. A student hands work in from the same card;
  the row keeps the note and the object PATH of the uploaded page.

The Gradebook deliberately stores nothing — every cell is a real submitted
attempt.

## 6. Remaining, honestly

1. **Manual assessment columns** in the gradebook (offline tests). Needs a
   marks table that is not a `TestAttempt`; only CBT attempts appear today.
2. **Roster / question-bank CSV export**, reusing the gradebook helper.
3. **Term comparisons** still have no data model (§4F).

Delivered since this list was written:

- **Student/parent visibility** of attendance and assignments — the dashboard
  card reads `/api/learner/classroom`; no new tab was added.
- **Student submission** — done is not a tick any more. A student attaches a
  PDF/photo (presigned upload, path stored, never a URL) or writes a note; the
  teacher's marking sheet grows a **Work** column that mints a fresh signed
  link on every open, and a `N of M submitted` line above the rubric.
- **Lesson-period slots / timetable** — the office sets the campus grid
  (`institution_timetable_slots`), and the learner card reads the batch's
  slots from it. The timetable is not a copy: one source of truth.

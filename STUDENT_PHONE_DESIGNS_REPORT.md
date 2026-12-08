# Phone designs — student, teacher and institute

## 0. What this branch now covers

| Role | Supplied designs | Phone surface | Status |
|---|---|---|---|
| Student | 12 files | every student view | done |
| Teacher | 36 files | desk, batches, roster, doubts + every other desk screen | done |
| Institute | 27 files | campus dashboard, batches, students, register + every other console screen | done |

Phone means **below 768px** (`useIsMobilePortal`, the same breakpoint Tailwind's
`md:` uses). Above it, every desktop layout on `main` renders exactly as before:
the phone branches sit behind their own guard and the phone-only wrappers are
`display: none` from 768px up.

Nothing in this work invents data. Every figure on a phone screen is measured
from rows the signed-in account can already read — and where there is nothing to
measure the screen says so ("No attempts yet", "Attendance not marked today",
"No batches yet") instead of printing a mockup number.

## 1. Student — the 12 supplied designs

| Design file | Where it landed |
|---|---|
| `StudentProfileAcademic.tsx`, `ProfileNotifications.tsx`, `StudentProfileAppearance.tsx` | `modals/StudentProfileSettings.tsx` — the design's three pills over the existing draft, prefs and permission state |
| `CallHistoryDrawer.tsx` | `chat/CallHistoryPanel.tsx` |
| `ConnectIDAndCall.tsx` | `chat/CallOverlay.tsx` — the connected-call card; the design's Connect-ID half has no matching screen, so it was not invented |
| `ConnectAIMentor.tsx` | `ai/ConnectAIAssistant.tsx` — context strip from real attempts, hidden when the account has none |
| `VideoLectures.tsx`, `VideoLecturesDark.tsx` | `study/StudyVideoLectures.tsx` via `StudyShelfMobile` |
| `RevisionNotesDark.tsx` | `study/StudyRevisionNotes.tsx` |
| `PracticeWorksheetsDark.tsx` | `study/StudyPracticeWorksheets.tsx` |
| `CustomMockBuilder.tsx` | `preparation/CustomTestBuilder.tsx` — the 15/30/75 presets patch the real `count`/`minutes` |
| `SearchAndReminders.tsx` | `pyq/PYQMobile.tsx` — instant chapter search over the real directory |
| `AddToDoubtChatModal.tsx` | `chat/StudentAddChatModal.tsx` — already matched |

Earlier batches built the phone surfaces for the dashboard, daily goals,
institutes, friends / groups / forum, book store, scorecard and test history, AI
study tools, chat and doubts, mistake notebook, revise hub, rapid drill and the
PYQ solver.

## 2. Student — the two screens with no design

Both were written to the student phone theme (`studentMobilePortal.css`
tokens), which is what "no design supplied" should mean — not "leave the
desktop page on a phone".

**Legal pages** (`tos`, `privacy`, `contact`, `refund`) — `layout/LegalPages.tsx`.
The desktop page is a dark slate column; opened from the phone drawer it
switched palette under the reader's thumb. The phone layout keeps the page's
actual content (both languages, section anchors, support address, the contact
form, the analytics preferences on Privacy) and adds the phone shape: a sticky
back bar and the four documents as a switcher.

**School Library shelf** — `study/Library.tsx`. It rendered a dark gradient hero
and desktop chips below 768px. It now uses the shared `StudyShelfMobile` with
class chips and shelf chips, one card per material row, and the **same**
`ItemSheet` reader on tap — the paid-school check and the file hand-off stay in
one place.

## 2b. Route frames — the bug class that hid phone screens

A phone design can be mounted and still never reach the screen: `<App />` wraps
some routes in a **desktop** container, and that container was rendered at every
width. Three screens were affected, all found by booting the real app on a
390px viewport rather than by reading the components:

| Route | Desktop wrapper | What a phone saw | Fix |
|---|---|---|---|
| `?view=pyq` | `<main class="pyq-workspace">` — dark, 24px padding, dead hamburger | `PYQMobile` *inside* the desktop frame, looking like the desktop page | `App.tsx` → `PyqWorkspace`, which switches on `useIsMobilePortal()`; desktop markup unchanged |
| `?view=ncert` (Library) | `StudentLibrary`'s `.sl-workspace` — 248px sidebar, six-column grid | the laptop hub | `study/StudentLibraryHubMobile.tsx` (new phone entry screen) + the supplied NCERT and School Library phone screens behind it |
| `?view=test-series` | flat paper list | no series picker at all: the desktop's "Explore collections" browse had no phone counterpart | real series chips on `ClassroomTestsMobile`, grouped by `seriesTitle || testType` — the same rule the desktop catalogue uses |
| `?view=friends`, `study-groups`, `forum` | `.th-page` community shells (own sidebar + `.fr-/sg-/sf-workspace`) | the desktop community page; the supplied designs sat unused behind it | each wrapper returns `FriendsView` / `StudyGroupsView` / `ForumView` on a phone — the components that already draw `FriendsPeersMobile`, `StudyGroupsMobile`, `ForumMobile` |
| `?view=book-store` | `StudentBookStore`'s `.bs-shell` (wallet sidebar + `.bs-workspace`) | the desktop store on a 390px screen | the shell steps aside on a phone and `BookStore`'s phone branch (which was vetoed by `studentDesign`) now renders `BookStoreMobile` |
| `?view=institutes` | `.ei-page` desktop directory | the laptop list | `PublicInstitutesView` (→ `ExploreInstitutesMobile`) on a phone |
| `?view=mind-maps` | desktop deck studio | desktop workspace | `MindMapFlashcards` now honours its phone design on a phone (its `!workspace` gate blocked the `mind-maps` route, which passes `startInWorkspace`) |
| `?view=pyq` (no exam track) | route guard rewrote the URL to the dashboard | the dashboard, with no explanation — "PYQ kholta hoon to dashboard khulta hai" | `PyqBankExamGate`: the phone frame, what the bank needs, and the real exam list (`enrollExam`) or the class's own study material. Desktop keeps the redirect |

Also fixed: `StudentSecondaryPage` stacked a second `StudentMobileTabs` bar under
screens that already draw a full `StudentNavigationPortal` (Chat, AI Tools,
Classroom Tests showed two bottom bars). Views whose phone layout is a complete
portal now get the whole screen.

Two latent crashes surfaced while doing this, both real and both fixed:

- **`NCERTHub`** read its search needle `q` from below the phone branch that uses
  it, so every phone render threw `Cannot access 'q' before initialization` and
  the supplied NCERT phone design never actually reached a screen.
- **`TeacherDashboard`**'s phone branch read `currentView`, which the component
  never destructured — every phone load of the faculty desk landed on the error
  boundary. Both are pinned by tests now.

## 3. Teacher — the 36 supplied designs

Palette from `TeacherDesk.tsx`: cream canvas `#F3EDE1`, cards `#FAF6F0`, forest
`#195E3D`, rust `#B84A24`, serif display face. Tokens live in
`layout/teacherMobilePortal.css`.

**Bespoke phone screens** (built to the design, real data):

- **Faculty desk** (`TeacherDesk.tsx`) — greeting, "aaj ka kaam", class
  averages chart, doubt queue by subject, question bank / store cards.
- **My batches** (`MyBatches.tsx`) — per-batch seats, schedule, average and a
  roster entry; **batch roster** reads today's register status per student.
- **Chat & doubts** (`TeacherDoubtsInbox.tsx`) — search over the real open
  channels; a thread opens the desk's own chat.

Numbers: `src/lib/teacherPhoneStats.ts` (14 tests) computes the per-batch class
average from attempts on the teacher's own tests (matched through the student's
School-Connect ID), the overall average, batches below the teacher's target,
today's attendance from the register the Attendance tab writes, and the doubt
queue by subject. `null` — never `0` — when nothing has been measured.

**Every other desk screen** opens from the **More** tab inside the same phone
frame, mounting the component the desktop tab mounts: Attendance (register),
Gradebook, Class performance, Lesson plans, Assignments. Same for the shared
screens the desk hosts — School library, Book store & payouts, AI co-teacher,
Syllabus tracker, Study groups, Forum — which keep their own phone layouts and
are reached through their real view ids.

**Not yet a designed phone flow:** the paper composer (WriteQuestion,
CbtComposePaper, QuestionPicker, ImportQuestionPdf, StaffPaperPreview,
PublishedPapers, GradingQueue). A 47-field paper form needs a deliberate phone
layout, not a squeezed one, so "Compose test" opens the desk's existing
composer instead of a dead end. This is the one surface still on a desktop
layout on a phone.

## 4. Institute — the 27 supplied designs

Palette from `BatchesOverview.tsx`: `#F4F7F5` canvas, white cards, `#146348`
green, slate text, sans headings. Tokens live in
`layout/instituteMobilePortal.css` and share the faculty primitives.

**Bespoke phone screens:**

- **Campus dashboard** (no design supplied — written to the palette) — enrolment,
  batches, published papers, pending joins, today's register, batch list.
- **Batches** (`BatchesOverview.tsx`) — seats filled vs `totalSeats`, fees,
  assigned faculty.
- **Students** (`StudentsDirectory.tsx`) — search over `buildRoster`, with the
  per-child attendance percentage the desktop directory computes.
- **Attendance** (`CampusAttendance.tsx`) — present / late / absent / marked for
  the latest register day, plus the last six days, from `attendanceByDate`.

**Every other console screen** opens from **More**: Faculty, Examinations,
Timetable, Student payments, Join requests, Public profile, Settings, Activity
log. Each mounts the console's own tab body; the phone layer supplies the frame
and the back path. Tabs stay behind the same designation caps (C1–C6) as the
desktop rail. The 12 remaining design files are the modals and drawers those
screens already open (NewBatchModal, EnrollStudentModal, TimetableSlotModal,
StudentPaymentsDrawer, StudentPapersDrawer, StudentDetailDrawer, JoinRequestDetailModal,
DeletePaperModal, Settings*Studio/Panels, PublicProfileEditor).

## 5. Breakpoints, now explicit

| Width | Faculty | Campus |
|---|---|---|
| < 768px | phone desk (bottom bar) | phone console (bottom bar) |
| 768–991px | rail in a drawer | rail in a drawer |
| ≥ 992px | rail | rail |

`TeacherShellRail.test.tsx` pins all three; its `matchMedia` stand-in used to
answer every query with one boolean, so it now answers the query it was asked.

## 6. Gates

- `npm run typecheck` — clean, apart from two pre-existing errors inside
  `study/__tests__/StudyVideoLectures.test.tsx` (literal fixtures older than
  strict `ResourceItem` typing).
- `npm run check:buttons` — no file grew; zero unlabelled icon-only controls.
- `responsiveViewports.test.tsx` — no arbitrary sub-12px font classes (the new
  portals use `text-xs`).
- `browserKeyPolicy.test.ts` — every `sc_*` key classified.

## 7. Commits on this branch

```
aa972a7  faculty phone desk (designs + stats + breakpoint tests)
e60ca8d  campus console phone (designs + real KPIs)
7c2cc5d  student legal pages + School Library shelf
1661e92  More tabs: the rest of the desk and the console
1f2532a  phone frames for shared screens
d4df2a1  authoring screens stay on the desktop composer
c950e94  campus "More" designation gate
4f82ece  PYQ route shows the phone design; teacher desk phone crash
cf3768b  Library phone hub, series chips, two crashes behind them
2ca9740  community, book store and PYQ stop opening the desktop screens
8e34ac8  one bottom bar per screen, mind-map phone design
```

## 8. Known gaps (deliberate)

- **Library → Reference Books / Plans / Notifications on a phone** keep their
  existing panels: the supplied design set has no phone layout for those three
  utility screens, and inventing one would have put a half-designed screen in
  front of a paid flow. The hub links to them, so nothing is unreachable.
- **Teacher authoring screens** (create test / create question) stay on the
  desktop composer on a phone — a 47-field paper form needs a deliberate layout,
  not a squeezed one.

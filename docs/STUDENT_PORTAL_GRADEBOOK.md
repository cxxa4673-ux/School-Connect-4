# Student side — the portal experiment, and its rollback

The student role was the second role converted to the Gradebook language
(`85a7bcf` … `6854509`): a cream rail (`StudentPortalShell`), a scoped copy of
the template stylesheet (`.stu-portal`), and every student screen rewritten in
the template's vocabulary.

That conversion is **rolled back**. The student side renders its pre-portal
bodies inside the shared `Navbar` + `Sidebar` again, exactly as it did before
`85a7bcf`. The Gradebook template stays where it was asked for: on the teaching
desk.

## What was removed

- `src/components/student/StudentPortalShell.tsx` and its test.
- `STUDENT_PORTAL_VIEWS` / `CONVERTED_STUDENT_VIEWS` and the dashboard-only
  cream branch in `App.tsx`. No student view is wrapped in a portal frame.
- The template bodies of every student screen: dashboard, syllabus, study,
  library, PYQs, tests, history, bookmarks, daily goals, analytics, AI tools,
  friends, study groups, forum, mind maps, revision, discovery, legal pages,
  prep and test-builder surfaces. Each file is back to its pre-`85a7bcf`
  content; handlers and data flow were never rewritten.
- The three stylesheet rules that only the template dashboard used
  (`page-head-card`, `gb-alert-ic`, `gb-request-row`).

## The shared screens (why two bodies)

Ten screens are embedded *inside* the teaching desk and are also reachable by
students, parents, institution admins and guests. The template is teacher-only,
so those screens keep both bodies and pick by role in `App.tsx`:

| Screen | Template body (teacher) | Classic body (everyone else) |
| --- | --- | --- |
| Syllabus | `SyllabusTracker` | `SyllabusTrackerClassic` |
| Classroom Tests | `TestSeriesList` | `TestSeriesListClassic` |
| Library / NCERT | `Library` + `NCERTHub` | `LibraryClassic` + `NCERTHubClassic` |
| AI Tools | `AITools` | `AIToolsClassic` |
| Friends | `FriendsView` | `FriendsViewClassic` |
| Study Groups | `StudyGroupsView` | `StudyGroupsViewClassic` |
| Forum | `ForumView` | `ForumViewClassic` |
| Explore Institutes | `PublicInstitutesView` | `PublicInstitutesViewClassic` |
| Institute profile | `PublicInstituteProfileView` | `PublicInstituteProfileViewClassic` |
| Book Store | `BookStore` (+ seller desk) | `BookStoreClassic` |
| Meri Books / Bikri | `SellerPanel` | `SellerPanelClassic` |

Inside those screens the same rule continues one level down, because the desk's
sub-cards are cream and would otherwise sit on a classic dark page (or the other
way round): `AIStudyTools`, `LibraryManage`, `ExamScopeNotice`,
`ChapterLibraryStrip`, `ChapterLinks`, `StructuredSeries` and `CustomTestBuilder`
each keep a `…Classic` twin too.

The switch is `currentUser.role === 'teacher'` (`isFacultyDesk` in
`useActiveViewElement`) — one predicate, no runtime flags, no CSS tricks. Guests
on the public discovery pages still get the template body, because those pages
render on their own paper scope.

## What still wears the student scope

`src/styles/studentPortal.css` + `studentPortalExtras.css` stay for the
surfaces that share the palette with the desk and self-scope with `.stu-portal`:
the messenger, profile/auth modals, the seller panel and the public discovery
pages. `src/main.tsx` loads the sheets once; every selector is still scoped to
`.stu-portal` (`portalScope.test.ts`).

## Verification

- `tsc --noEmit` — 0
- `portalScope` 10/10 · `designSystemGuard` 54/54 · `StudentDashboardCopy` 2/2
- `dailyTargetsPage` 8/8 · `analyticsReadinessMerge` 7/7 · `viewRoute` ·
  `Sidebar` · `appShellScroll`
- `npm run check:buttons` — no file grew (19 files / 178 raw buttons, the
  classic bodies included)
- `npm run build` — ✓

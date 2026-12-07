# Student phone designs — final report

## 1. What shipped

This batch closed the 12 design files that were downloaded into
`design-references/student/`. All 12 are wired; none of their mock numbers,
timers or ratings were copied into the app — every screen reads the same store
the desktop screen reads.

| Design file | Where it landed | Notes |
|---|---|---|
| `StudentProfileAcademic.tsx`, `ProfileNotifications.tsx`, `StudentProfileAppearance.tsx` | `modals/StudentProfileSettings.tsx` | batch 7f — the design's three pills (Academic / Notifications / Appearance) over the existing draft, prefs and permission state |
| `CallHistoryDrawer.tsx` | `chat/CallHistoryPanel.tsx` | batch 7e — bottom sheet, missed/incoming/outgoing icons, privacy footer |
| `ConnectIDAndCall.tsx` | `chat/CallOverlay.tsx` | batch 7e — the design's connected-call card (initials, peer line, Mute/Camera/End). The design's Connect-ID half has no matching screen in the app, so it was not invented |
| `ConnectAIMentor.tsx` | `ai/ConnectAIAssistant.tsx` | batch 7g — personalised context strip built from real attempts + the design's three composer shortcuts; hidden when the account has no attempts |
| `VideoLectures.tsx`, `VideoLecturesDark.tsx` | `study/StudyVideoLectures.tsx` via `StudyShelfMobile` | batch 7h |
| `RevisionNotesDark.tsx` | `study/StudyRevisionNotes.tsx` via `StudyShelfMobile` | batch 7h |
| `PracticeWorksheetsDark.tsx` | `study/StudyPracticeWorksheets.tsx` via `StudyShelfMobile` | batch 7h — the phone shelf leaves the desktop filters, reader dialog and PDF hand-off untouched |
| `CustomMockBuilder.tsx` | `preparation/CustomTestBuilder.tsx` | batch 7h — the 15/30/75 preset row patches the real `count`/`minutes`; the embedded builder is the one `PYQExplorer` already mounts |
| `SearchAndReminders.tsx` | `pyq/PYQMobile.tsx` | batch 7i — live instant chapter search over the real directory. The reminders half already existed as the profile's notification tab, so it was not duplicated |
| `AddToDoubtChatModal.tsx` | `chat/StudentAddChatModal.tsx` | already matched the design (3 role tabs, search field, Connected/Connect states) — verified, no change needed |

Earlier batches (1–7d) built the phone surfaces for the dashboard, daily goals,
institutes, friends/groups/forum, book store, scorecard/test history, AI study
tools, chat & doubts, mistake notebook and revise hub, rapid drill and the PYQ
solver; those carried their own design files from the same folder.

Commits (all pushed to `arena/dadac26f-school-connect-4`):

```
700ef38  batch 7e: call history sheet and in-call card
9cc9339  batch 7f: profile tabs
110ddcd  batch 7g: mentor context strip
622ec99  batch 7h: study shelves and mock presets
e6b4af0  batch 7i: instant chapter search
598beaf  final report
c4d9eef  batch 7j: phone theme pills
ab64183  fix the two repo-wide gates
```

Gates: `npm run typecheck` clean (apart from two pre-existing errors inside
`study/__tests__/StudyVideoLectures.test.tsx`, whose literal fixtures predate
strict `ResourceItem` typing); `npm run check:buttons` reports no file grew;

Full `vitest run src/components src/lib` — 412 files — is the real gate, and it
caught two repo-wide violations this batch had introduced, now fixed:

- `responsiveViewports.test.tsx` — arbitrary sub-12px font classes. The shelves,
  the instant-search card and the preset row now use `text-xs`.
- `browserKeyPolicy.test.ts` — the phone chat's one-shot `sc_ai_prefill`
  sessionStorage key was unclassified; it is now listed as device-wide
  (a draft prompt, cleared as the assistant reads it).

Targeted suites: study 103, pyq 139, ai 29, modals 106, mobile batches 6/7 all
green, incoming call 10.

## 2. Design gaps (no design supplied)

These student surfaces exist in the app but never had a phone design in the
folder, so they were left on their existing responsive desktop layout:

1. **School Library shelf** — `NcertLibraryMobile` covers NCERT; the school's own
   library shelf has no design.
2. **Global search & reminders as a standalone screen** — delivered as the PYQ
   instant-search card plus the profile notification tab (designs are split
   across two screens); there is no dedicated "search" view in the app.
3. **Formula sheets / flashcards deck** — `MindMapFlashcardsMobile` and
   `FormulaBrowser` exist but no student design file was supplied for a phone
   formula sheet.
4. **Legal pages** (TOS / privacy / refund / contact) — no design; they stay
   responsive text pages.

## 3. Needs your go-ahead

- **Teacher designs — 36 files** in the teacher Drive folder.
- **Institute designs — 27 files** in the institute Drive folder.

Both folders are scoped but untouched. Say the word and I start with the teacher
set (larger, and the institute admin console reuses several of its screens).

## 4. Known non-blockers

- `npm run check:chat` fails with "SUPABASE_URL + SUPABASE_ANON_KEY mile" — that
  gate reads live credentials from the environment, not from app code.
  Unrelated to these changes.
- `npm run check:design` needs a `dist/` build first; it was not run.

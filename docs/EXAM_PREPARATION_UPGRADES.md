# Exam preparation upgrades

Nine extensions to existing School-Connect pages, inspired by the supplied flow maps and screenshots. No ExamGOAL branding, question bank, credentials, or private content was copied.

## Where to find them

| Upgrade                | Existing destination                  | Behaviour                                                                                                                                                                         |
| ---------------------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Guided PYQ navigation  | Previous Year Questions (`?view=pyq`) | Exam/subject → chapter/topic; counts, actual coverage and accuracy; 20-question pagination; timed selection tests; numerical self-check                                           |
| Automatic daily goals  | Daily Goals & Targets                 | Recurring per-exam question/test targets, computed from recorded checks and submitted attempts. Manual goals live in the **same card** and the same row/progress design — see "One Daily Targets page" below. |
| Four-stage preparation | Syllabus Tracker (student)            | Theory, practice and revision checkboxes per exam/subject/chapter; automatic PYQ coverage from the available bank                                                                 |
| Custom-test builder    | Test Series                           | Multi-subject/chapter filters, difficulty/type, 1–200 questions, 1–360 minutes; reusable saved setups and shuffled questions                                                      |
| Structured test series | Test Series; teacher Compose Test     | Named teacher series (scoped by author) or exam/type collections; topic/chapter/part/full filters, instructions/syllabus, optional recommended dates, attempt status and progress |
| Bookmark collections   | Bookmark Questions                    | Create/rename/delete, copy or move selected questions, collection-based practice, exam filter. Deleting a collection retains bookmarks.                                           |
| History controls       | My Tests History                      | All/PYQ/Mock/Custom/Other, exam/name/date filters, sorting, ten results per page                                                                                                  |
| NCERT reading          | NCERT Hub                             | English book/part catalog; official chapter-file links, optional embedded PDF, manually saved page and chapter completion                                                         |
| Exam readiness         | Study Analytics                       | 7/30/90-day coverage, latest checked-answer accuracy, test speed, low-accuracy chapters, next action. No invented readiness score, percentile, or rank.                           |

## Persistence and security

- `PreparationContext` is mounted inside `AppProvider`. It resets its data synchronously on account changes **without remounting the login form**. Late hydration/writes are guarded by account ownership and effect cancellation.
- Device cache: `sc_preparation_v1_<user-id>`. Failed writes keep their dirty IDs for retry/reconnect/remount. Device storage failure has a visible warning. Account deletion removes this cache.
- Cloud: `preparation_records` through strict, paginated transport that throws on read failures and requires returned database rows to acknowledge writes, with owner-only RLS. Kinds: practice, stages, goal, collection, template, reading. No answer keys are uploaded by this store.
- First checked answer per question/local day is persisted; opening a solution is not activity. Questions are deduplicated across direct checks and tests for daily targets. Sample scorecards and another user's attempts are excluded.
- Custom drills use an explicitly disclosed **+4/−1 practice scheme**, not an official pattern for every exam. A drill may contain only one exam.
- Questions with existing answer keys can be scored locally. Keyless questions use the authenticated test-submit endpoint: 1–200 unique IDs, public-question visibility validation before privileged answer-key lookup, one exam, fixed server-side scheme, no percentile. Client-provided answer keys/marking rules are not trusted.
- Cloud jobs read before writing and serialize saves, keep unacknowledged changes dirty, refresh on focus/reconnect, and adopt database conflict winners. The database preserves the first daily checked answer and newer mutable records/tombstones. The UI distinguishes device-only, loading, saving, confirmed cloud and error states.
- AppContext gates persistence while account buckets transition and boots from owned keys, preventing transient cross-account writes and shared demo-row contamination.
- Server-scored teacher papers use the saved question selection, not only the legacy question `test_id`. Missing keys/questions fail explicitly; private-paper access is checked before privileged scoring.
- Custom test definitions remain device-local; submitted snapshots make history/solutions readable without the original paper.
- Recommended series dates are a study schedule, **not release-time access control**. No paid subscriptions or checkout were added.

## Deployment

1. Apply `supabase/migrations/20260920090000_preparation_records.sql`, then `supabase/migrations/20260920100000_preparation_sync_guard.sql` to the existing Supabase project. They create owner-scoped storage/series columns and guard stale writes. Follow the exact steps in [PRODUCTION_PREPARATION_CHECKLIST.md](PRODUCTION_PREPARATION_CHECKLIST.md), including the read-only verification SQL.
2. New projects can use the updated canonical `supabase/dashboard_setup.sql` or its synchronized public setup copies.
3. Use the existing Supabase anon/browser configuration and server-only service-role configuration. Server-scored custom drills need both a public reader and privileged scoring service. Never place service-role credentials in a `VITE_` variable.
4. Deploy the frontend and Express backend together; the browser uses relative `/api` requests.

Without Supabase the new account-scoped data survives reloads **on that device only**. No migration was applied to a live database during development; production cloud sync/scoring still needs verification against that deployment.

## NCERT limitations

Books are linked to NCERT, not hosted or scraped into the repository. PDFs can change with editions; their availability was not verified from this network. File numbering may differ from printed chapter numbers. If embedding or a file is unavailable, the official catalog/new-tab link is the fallback. PDF scroll/page events are cross-origin, so users explicitly save a page rather than the app claiming automatic tracking.

## Validation

- New unit and component tests cover activity deduplication, exam/user isolation, latest-answer statistics, filters/random selection, malformed custom scoring requests, storage merge/tombstones, numerical checks, persistent targets/stages/templates/reading, collections, history pagination and readiness empty states.
- TypeScript check, production build and schema drift/setup-copy checks.
- Desktop browser route checks for all eight affected destinations and a 390px mobile custom-builder check (no page overflow or JavaScript page errors). A real local custom-test flow reached a persisted 4/4 result after answering and submitting. A local isolated QA fixture was used; no question inventory was added to real accounts.
- The exam catalogue is derived from real content (admin options ∪ bank questions ∪ published papers), so new exams added by teachers appear everywhere automatically; practice drills cannot introduce phantom exams and case-insensitive duplicates merge. Covered by `examCatalog`, `examAvailability` and `teacherNewExam` tests.
- Final complete default regression suite: **144 files, 1,579 tests passed**, `npx vitest run --maxWorkers=2` (285 seconds). Optional teacher audit suites remain outside the default configuration as before. React act warnings from existing test fixtures remain non-fatal.
- `npm run test:preparation-db`: isolated PostgreSQL/PGlite checks pass for idempotent migrations, owner RLS read/insert/update/delete denial, anonymous access denial, first-answer preservation, stale tombstone protection, and profile-deletion cascade. This does **not** connect to production Supabase.
- New real-provider tests demonstrate cloud read/write failures, acknowledgments, read-before-write merge, late responses/edits, account switching, quota errors and device persistence. Both account-bucket regression tests were also run against the pre-fix AppContext and failed, then passed against the fix.
- Final browser rerun: eight routes pass; saved custom setup → answer → submit persists **one actual 4/4 attempt**, mobile viewport 390/390 (no overflow), zero JavaScript page errors. Uses an isolated device-local QA fixture, not live cloud content.
- TypeScript, production build, schema drift/setup-copy synchronization and `git diff --check` pass. Production build has the existing large-chunk advisory.
- NCERT availability probes were attempted but this sandbox's TLS connection to ncert.nic.in failed; live PDF availability remains unverified.
- `npm run check:preparation` correctly reports **NOT READY** here because no cloud environment is configured. No production SQL or live scoring claims are made.

## One Daily Targets page (merge)

`Daily Goals` par pehle do alag designs the — `Automatic daily targets` (app khud
ginta hai: checked questions + submitted tests) aur `Daily Study Goals & Streak`
(student khud tick karta hai). Dono ek doosre se alag dikhte the, isliye ek page
me merge kar diya:

| Pehle | Ab |
| --- | --- |
| Alag blue panel (PrepUI `Panel`) + amber banner | Ek hero card (`#daily-targets-page`) + ek merged card (`#daily-targets-card`) |
| Do alag progress bars/grids | `GoalRow` + `ProgressBar` + `RadialProgress` (`src/components/goals/GoalUI.tsx`) |
| Do "kitna hua" numbers | Ek overall % = auto targets + aaj ke manual goals |

- Farq sirf itna dikhaya jaata hai ki **kaun ginta hai**: auto targets par `auto`
  pill aur cyan tone, manual goals par amber tone.
- Streak aur din ka hisaab `src/lib/dailyGoals.ts` se — dashboard card aur
  reminder scheduler bhi wahi use karte hain, isliye kabhi disagree nahi karte.
- Dashboard ka "Today's Preparation Goals" preview bhi ab `todaysGoals()` par
  hai, yaani kal ke adhoore goals wahan nahi dikhte.
- `fireGoalConfetti` pehle canvas 2D na hone par async frame me
  `Cannot read properties of null (reading 'clearRect')` throw karta tha —
  goal save hota tha par console me error aata tha. Ab canvas support pehle
  check hota hai; na ho to celebration skip, goal completion normal.

## One Study Analytics page (readiness merge)

`Study Analytics` par bhi do designs the: upar **PrepUI ka blue `Panel`
"Exam readiness overview"**, aur uske neeche indigo hero + slate tiles. Dono ek
hi baat ke do shakal the. Ab:

| Pehle | Ab |
| --- | --- |
| Alag blue panel (readiness) + indigo banner (analytics) | Ek hero: `Study Analytics` + `Exam Readiness` pills, exam/badges ek hi line me |
| Chaar readiness numbers apne box me, chhe study numbers apne grid me, do design | `analytics/AnalyticsUI.tsx` ka ek `StatTile`/`TileGroup`: `#readiness-tiles` (4) + `#study-time-tiles` (6) |
| Readiness ka reporting period alag panel me chhupa | Wahi selector page ke hero ke paas, dono groups ko chalata hai |
| Readiness ke chapters/next-action apne blue card me | Wahi `card` design (AnalyticsCard) — page ke baaki cards jaise |

- Readiness ka hisaab `src/lib/readiness.ts` (`computeReadiness`) me — coverage
  sirf available bank ke against, accuracy latest verdict per question, koi
  predicted percentile/rank nahi. `null` values UI me "—" dikhte hain.
- `ReadinessTiles` / `ReadinessDetails` (`preparation/ReadinessOverview.tsx`) ko
  Study Analytics compose karta hai; `ReadinessOverview` wrapper akela bhi
  use ho sakta hai.
- Storage/sync ki halat (`PrepSyncNotice`) analytics page par bani rahti hai.
- Footnote ("Coverage refers only… Small samples are not proof of mastery.") ab
  `ReadinessDetails` ke andar hai, isliye dono jagah same line.

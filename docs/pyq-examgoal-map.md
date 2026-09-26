# PYQ → ExamGoal "Explore chapters" flow: understanding map + build plan

Status: **UNDERSTANDING ONLY — no code yet.** Await user confirmation on the
open questions at the bottom before implementing.

Source: 18 screenshots of room.examgoal.com (subject card → Explore chapters →
chapter page → practice session sheet), captured 2026-09-23.

---

## 1. Screen map (what ExamGoal shows)

```
PYQ HOME  (already rebuilt in School-Connect)
├─ tabs: [Subjects & Papers | Mock Tests]
├─ SUBJECT CARD (Physics / Chemistry / …)
│   ├─ icon · title · "Chapter wise Questions with Solutions" · Years: lo - hi
│   ├─ 📊 icon → STATISTICS POPOVER ................ (SS 155259)
│   │     ├─ Overall Progress 6%  (green/red segmented bar)
│   │     ├─ ✓ Correct Answers 225      (green tint tile)
│   │     ├─ ✗ Wrong Answers 108        (red tint tile)
│   │     ├─ ◎ Accuracy Rate 68%        (blue tint tile)
│   │     ├─ 🕐 Time Spent 49 m 26 s    (blue tint tile)
│   │     ├─ [🗑 Reset Progress]        (red button)
│   │     └─ ⚠ warning: resetting also resets chapters/topics/buckets
│   ├─ ⋯ menu → "View Statistics" .................. (SS 155306)
│   └─ footer link: "Explore chapters →" ........... (SS 155306)
│
└─► SUBJECT PAGE (after Explore chapters) .......... (SS 155328 / 155333)
    ├─ tabs: [Chapters | Analytics]
    ├─ CHAPTERS tab
    │   ├─ hero: eyebrow "PREVIOUS YEAR QUESTIONS" + subject name
    │   ├─ search: "Search chapters…"
    │   ├─ pills: [All | Out of Syllabus | Syllabus Reduced]
    │   ├─ sort dropdown: Default · Weightage (H→L) · Weightage (L→H) ·
    │   │                 Alphabetically (A→Z) · Alphabetically (Z→A)
    │   └─ chapters GROUPED BY UNIT headings (e.g. "MECHANICS")
    │        └─ chapter card: title · chips [Topic-wise Qs][Must Do Qs]
    │           · right "230 Qs" + chevron · bottom green/red progress bar
    ├─ ANALYTICS tab (subject-level, same pattern as chapter analytics)
    │
    └─► CHAPTER PAGE (chapter card click) .......... (SS 155352…155614)
        ├─ header card: chapter title + SUBJECT eyebrow
        │   ├─ chips: [N questions] [N years]
        │   └─ buttons: [Take Test]solid  [Resume Practice Session]outline
        ├─ YOUR PROGRESS panel
        │   ├─ range pills: [All years | Last 3 | Last 5 | Last 10]
        │   ├─ ↺ Reset Progress (red link)
        │   ├─ tiles: CORRECT · WRONG · ACCURACY · TIME SPENT
        │   ├─ stacked green/red bar
        │   └─ meta: N Questions · A Attempted · U Unattempted · Covers lo–hi
        ├─ tab row: [All Questions | Mistakes | Topics | Must Do | Analytics | More]
        │   ├─ ALL QUESTIONS ....................... (SS 155352-155431)
        │   │   ├─ "QUESTIONS BY YEAR" + 3 icon dropdowns:
        │   │   │    Difficulty  → Easy (155) / Moderate (74) / Difficult (1)
        │   │   │    Evaluation  → Correct (23) / Wrong (6) / Not Attempted (201)
        │   │   │    Type        → MCQ Single (210) / MCQ Multiple (1) / Numerical (19)
        │   │   ├─ [All Filters] → FILTER SHEET:
        │   │   │    Question Types · Difficulty · Question Structure
        │   │   │    (Matching Table / Odd one Out / Table Data /
        │   │   │     Assertion Reason / Multiple Statements)
        │   │   │    Evaluation · Years (expandable rows, counts)
        │   │   │    each section: "x of y selected" + [Select all]
        │   │   │    footer: [Reset] [Apply Filters]
        │   │   └─ question list grouped by year
        │   ├─ MISTAKES ............................ (SS 155453)
        │   │   └─ wrong-attempted list · empty: 🏆 "No mistake questions"
        │   ├─ TOPICS .............................. (SS 155510)
        │   │   ├─ "TOPICS N" + search + sort (Syllabus order …)
        │   │   ├─ topic rows: name · count chip · bar · "x of y attempted" ·
        │   │   │   accuracy % right · "Not started yet"
        │   │   └─ selected topic card: questions chip · year weightage line
        │   │       ("2026: 2 Qs · avg · 6.67% weightage ↑73.2%") ·
        │   │       [📊][Take Test][Practice] · progress
        │   ├─ MUST DO ............................. (SS 155528)
        │   │   ├─ "MUST DO QS · N sets": per-year sets
        │   │   │   ("2026 Important Questions (14)") + bar + % (100% green / 0% red)
        │   │   └─ selected set card: [📊][Take Test][Practice] · progress
        │   ├─ ANALYTICS ........................... (SS 155535)
        │   │   └─ "Question Analytics" + [Daily|Weekly|Monthly] +
        │   │      empty: "No analytics yet — start practicing…"
        │   └─ MORE ................................ (SS 155542)
        │       ├─ rows: Bookmarked Questions (last saved · count) ·
        │       │        Special Notes (count · empty text) ·
        │       │        Statistics (count · weightage line · year mini-bars)
        │       └─ selected detail: bookmarked → [n questions][Practice all]
        │            + question cards (index · paper title · chapter·subject ·
        │              text preview · type chip · [Open →] · bookmark icon)
        └─ PRACTICE SESSION SHEET .................. (SS 155611 / 155614)
            ├─ header: [X] chapter — "Configure your session" · [Practice Mode]
            ├─ filter icon row + [All Filters]
            ├─ Question Order: radio cards Newest first / Oldest first / Random
            ├─ Continue or Restart? (chip "Previous session found"):
            │     Resume (Recommended) / Don't Restore / Start Fresh (will clear)
            ├─ validation warnings (e.g. "No subjects selected")
            └─ sticky CTA: [Resume Practice Session]
```

## 2. What we already have (reuse, don't rebuild)

| ExamGoal piece | Our existing building block |
| --- | --- |
| correct/wrong/accuracy/coverage | `questionStats()` + `ownAttempts()` (lib/preparation) |
| time spent | `testAttempts[].timeSpentSeconds` + `questionResponses[].timeSpentSeconds` |
| daily/weekly/monthly analytics | `dailyActivity()` + recharts (already a dependency) |
| bookmarks | `toggleBookmark` / `isBookmarked` (AppContext) |
| Take Test / Practice | `startPractice(questions, title, minutes?)` (PreparationContext) |
| answer checking, AI breakdown | existing question card + `/api/pyq/check` flow |
| filters state | existing chapter/topic/year/difficulty/search state in PYQExplorer |
| animations | ui/animations (StaggerList/AnimatedCard/AnimatedButton/springs) |
| saved setups | prep rows (`put(kind,key,data)`) — also hosts session resume + notes |

## 3. Data-model gaps (all OPTIONAL fields — no Supabase migration needed)

- `Question.unit?: string` — the MECHANICS-style grouping header.
- `Question.mustDo?: boolean` — feeds "Must Do Qs" chip + year sets
  (fallback: tag `'Must Do'`).
- `Question.syllabusStatus?: 'in' | 'out' | 'reduced'` — the two extra pills.
- `Question.structure?: string` — Matching Table / Odd one Out / Table Data /
  Assertion Reason / Multiple Statements (fallback: derive from
  `questionType` + tags where possible).
- Practice-session persistence: prep row kind `session`
  `{ questionIds, cursor, order, mode, savedAt }` → Resume / Don't Restore /
  Start Fresh.
- Special Notes: prep row kind `note` `{ questionId, text, at }`.

## 4. Demo subject plan

Seed a fully-populated demo subject in `src/data/mockData.ts` (demo/local mode
only) so every tab has real content on first open:
3 units · ~6 chapters · ~10-15 topics · ~120 questions spanning 2019-2026 ·
mix of single_correct / numerical / assertion_reason · Easy/Medium/Hard ·
must-do sets per year · a few `syllabusStatus: 'out' | 'reduced'` chapters.
Progress panels stay HONEST (zeros / "Not started yet") until the user
practises — no invented numbers, per repo philosophy.

## 5. Build order (once confirmed)

1. types.ts optional fields + demo seed (+ unit/mustDo/structure helpers)
2. `pyq/SubjectPage.tsx` — Chapters tab (search, pills, 5 sort modes,
   unit-grouped chapter cards) + Analytics tab
3. home-card statistics popover parity (Overall Progress, 4 tiles,
   Reset Progress + warning)
4. `pyq/ChapterPage.tsx` shell — header card + YOUR PROGRESS panel + tab row
5. AllQuestions tab + icon dropdowns + FiltersSheet (Select all / Reset / Apply)
6. Topics / Must Do / Mistakes / More / Analytics tabs
7. PracticeSessionSheet (order radios, resume/restart, sticky CTA) +
   session persistence via prep rows
8. tests (contract + sweep), a11y labels, light-mode QA, animations pass

## 6. Open questions for the user

1. Unit grouping: add a real `unit` field in demo data (ExamGoal-jaisa), ya
   chapters ko topic-prefix se auto-group karein?
2. Demo subject: kaunsa? Suggestion — Biology ko rich demo banana (abhi thin
   hai), ya bilkul naya "Demo" subject add karein (type union badlega)?
3. Special Notes: chhoti notes feature banayein (per-question text), ya filhal
   honest empty state rehne dein?
4. "Out of Syllabus / Syllabus Reduced" pills: demo flags ke saath include
   karein ya drop karein?
5. Reset Progress (subject/chapter): hamara progress events/attempts me hai —
   reset ka matlab un chapter-keys ke prep events delete karna hoga; confirm
   karein ki yahi behaviour chahiye (ExamGoal jaisa warning ke saath).

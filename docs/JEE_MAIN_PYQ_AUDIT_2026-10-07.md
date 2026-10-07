# JEE Main PYQ — per-question verification report

Verified **2026-10-07** by walking every question object in
`data/question-banks/jee-main-pyq-examgoal/{physics,chemistry,mathematics}.json`
with a script (`scripts/verify-jee-bank.mjs`,
`scripts/breakdown-by-type.mjs`, `scripts/deep-verify.mjs`,
`scripts/final-audit.mjs`). No manifest/README numbers were trusted; counts
come from iterating the actual records.

## 1. Data integrity of the 15,194 questions

| Check | Result |
| --- | --- |
| Total question rows iterated | **15,194** |
| Duplicate IDs | **0** |
| Missing ID / year / subject / chapter / topic / shift | **0** |
| Missing question text | **0** |
| MCQ questions with no / <2 options | **0** |
| MCQ questions with empty-string option | **0** |
| MCQ questions with `correctOptionIndex` out of range | **0** |
| Numerical questions missing `numericalAnswer` (number) | **0** |
| Numerical questions with bad `numericalTolerance` | **0** |
| `examType` other than `JEE Main` | **0`** |
| `difficulty` outside {Easy, Medium, Hard} | **0** |
| `shiftOrSet` whose year tag disagrees with `q.year` | **0** |
| Questions with placeholder / missing explanation (length < 2) | **1** (id `jee-eg-Hxw4qb6KjT5MlmwSyyNmL` — 2017 Physics EM Induction, fig-only, explanation is a single ".") |

**Question types:** 11,882 single-correct MCQs (4 options each) + 3,312
numerical/integer-answer questions (`questionType: "numerical"`, answer in
`numericalAnswer`, default tolerance 0). The app's `QuestionCard` already has a
numerical-answer input path (see `src/components/pyq/QuestionCard.tsx` lines
62–127) with the verdict computed against `numericalAnswer ±
numericalTolerance`, so these are renderable, not silently dropped.

**Subject distribution (iterated, not declared):**

| Subject | Questions |
| --- | ---: |
| Physics | 5,083 |
| Chemistry | 5,074 |
| Mathematics | 5,037 |
| **Total** | **15,194** |

## 2. Year × type × shift breakdown

"Shifts tagged" counts distinct `Paper: …` entries in each question's
`tags` array for that year (i.e. how many sittings the bank covers for that
year).

| Year | MCQ | Numerical | Sittings tagged | With image | With LaTeX | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2002 | 225 | 0 | 1 | 13 | 147 | 225 |
| 2003 | 217 | 0 | 1 | 5 | 150 | 217 |
| 2004 | 221 | 0 | 1 | 7 | 155 | 221 |
| 2005 | 220 | 0 | 1 | 14 | 156 | 220 |
| 2006 | 144 | 0 | 1 | 11 | 111 | 144 |
| 2007 | 118 | 0 | 1 | 7 | 90 | 118 |
| 2008 | 105 | 0 | 1 | 10 | 82 | 105 |
| 2009 | 89 | 0 | 1 | 10 | 69 | 89 |
| 2010 | 90 | 0 | 1 | 10 | 75 | 90 |
| 2011 | 92 | 0 | 1 | 0 | 67 | 92 |
| 2012 | 88 | 0 | 1 | 6 | 58 | 88 |
| 2013 | 88 | 0 | 1 | 8 | 73 | 88 |
| 2014 | 99 | 0 | 5 | 10 | 72 | 99 |
| 2015 | 91 | 0 | 3 | 12 | 69 | 91 |
| 2016 | 266 | 0 | 3 | 32 | 167 | 266 |
| 2017 | 270 | 0 | 3 | 37 | 172 | 270 |
| 2018 | 360 | 0 | 4 | 50 | 252 | 360 |
| 2019 | 1,439 | 0 | 16 | 243 | 908 | 1,439 |
| 2020 | 957 | 240 | 16 | 183 | 796 | 1,197 |
| 2021 | 1,557 | 779 | 26 | 334 | 1,623 | 2,336 |
| 2022 | 1,377 | 689 | 23 | 221 | 1,559 | 2,066 |
| 2023 | 1,437 | 720 | 24 | 260 | 1,684 | 2,157 |
| 2024 | 1,197 | 600 | 20 | 225 | 1,473 | 1,797 |
| 2025 | 1,135 | 284 | 19 | 197 | 1,153 | 1,419 |
| **Total** | **11,882** | **3,312** | — | **1,905** | **11,161** | **15,194** |

**Pattern check.** Numerical-type questions first appear in 2020 (240), grow to
779 in 2021 and then stay in the 284–720 range — matches the public record of
NTA introducing Section-B (numerical-value) from JEE Main 2020 onward. 2019 and
earlier have **0** numericals, which is also correct for that exam pattern.
So the 3,312 no-options rows are NOT corrupt data — they are legitimate
integer/numerical PYQs the app already knows how to mark.

## 3. 2025 coverage detail

The ExamGOAL large bank contains **1,419** 2025 questions (471 Phy / 473 Chem /
475 Maths) spanning **19 sittings**:

- Jan session: 22, 23, 24, 28, 29 (morning + evening) = 10 shifts
- Apr session: 2, 3, 4, 7 (morning + evening); 8 (evening) = 9 shifts

Each fully-captured sitting has 73–75 questions in the bank — around 25 per
subject per shift, which matches the JEE Main paper layout (25 MCQ + 10
numerical per subject is the modern 90-question paper, but here per-subject
figures vary ~24–25, consistent with the community source).

There is **no 2026 coverage in the large bank**. The separate curated
`data/question-banks/jee-main-pyq.json` holds 224 questions across three 2026
shifts (2 Apr shift 1/2, 4 Apr shift 1) plus 146 questions for the two 22 Jan
2025 shifts; these are NOT merged into the 15k archive (they carry different
IDs and duplicate-shift coverage; do not blindly sum them).

## 4. What the "chapter practice" tests actually contain

The 92 bank `tests` (28 Physics + 32 Chemistry + 32 Mathematics) are
**per-chapter practice packs**, not full-year papers. Each one's
`questionIds[]` lists a curated 25 questions (the in-pack set that ships
inside the test row for CBT mode). All **15,194** questions still carry a
`testId` pointing at the chapter practice pack for their chapter, so they are
attached to a chapter and visible in the PYQ explorer under that chapter — but
only the curated 25 are embedded inside each test for the Test Series.

Earlier verification flagged "4,383 / 4,274 / 4,276 questions not attached to
any test" — that message was misleading; every question has a `testId`, the
`tests.questions[]` embed is just the curated 25-per-chapter subset, and the
PYQ explorer reads the `questions` table directly (chapter grouping is done
client-side from `q.chapter`), so no records are hidden there.

## 5. Fetch/read path (why a truncated read used to hide questions)

`src/services/dataService.ts`:

- Default `fetchCollection` cap: 5 pages × 1,000 = **5,000 rows**.
- `fetchQuestionsSafe(exam, subject)` raises the cap to **10 pages = 10,000
  rows** whenever an exam (and optionally subject) filter is provided.
- `src/components/pyq/PYQExplorer.tsx` detects `isCollectionTruncated('questions')`
  after boot and re-reads the selected exam **subject-by-subject** (3 × 10k),
  plus one exam-wide pass for any subjectless rows. Each subject's 5,037–5,083
  rows fits inside the 10k cap, so the explorer can hold all 15,194.

Therefore: **once the bank is installed in Supabase, the explorer is capable
of loading every question**, as long as the student/client can reach Supabase.
In local/demo mode the large banks are marked `supabaseOnly` and are not
seeded, which is why local previews look empty for these PYQs.

## 6. UI discoverability fix

On `src/components/pyq/ChapterPage.tsx` the "All Questions" tab grouped
questions by year but every year accordion started **collapsed** — so even
with a fully-loaded bank, students saw zero questions until they clicked each
year manually. Added:

- **Expand all (N years) / Collapse all** button next to "Questions by Year"
  (`toggleAllYears`, `allYearsOpen`).
- New component test `src/components/pyq/__tests__/ChapterPage.test.tsx`
  verifies that the button shows/hides every year's cards in one click.

## 7. What is NOT provable from the repo alone

- The upstream source is the community ExamGOAL dataset
  `HostServer001/jee_mains_pyqs_data_base` (commit `da6d0b9`, per repo docs).
  The repo stores 15,194 clean, well-formed PYQs from it. We have **no
  official NTA question paper key** loaded here to assert "every question
  ever asked is present"; the source itself is community-curated.
- The only data-quality blemish found inside the 15,194 is **one** 2017
  Physics question whose explanation is literally "." (fig-only question).
- This sandbox has **no Supabase service credentials**, so I could not query
  the production database to confirm the three banks are installed. To verify
  on the live site: open Admin → Question Bank Manager and check each large
  ExamGOAL bank reports **installed.questions ≥ 5,083 / 5,074 / 5,037** and
  that all of its chapter tests are installed; if not, press **Install all**.

## 8. Validation run

- `npm run lint` → passes.
- PYQ-focused tests:
  - `src/lib/__tests__/pyqWiring.test.ts` — 9 passing
  - `src/components/pyq/__tests__/QuestionCardVerifiedSolution.test.tsx` — 2 passing
  - `src/components/pyq/__tests__/ChapterPage.test.tsx` (new, expand/collapse all) — 1 passing
- Regression checks (`checklistPatterns`, `preparationFlow`, `studentRoleGuardApp`) — 33 passing.
- Verification scripts in `scripts/verify-jee-bank.mjs`,
  `scripts/breakdown-by-type.mjs`, `scripts/deep-verify.mjs`,
  `scripts/final-audit.mjs`, `scripts/list-bank-tests.mjs`,
  `scripts/check-testid-links.mjs` — all run against the bank JSON directly.

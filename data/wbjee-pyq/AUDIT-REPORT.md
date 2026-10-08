# WBJEE PYQ Data Audit — School-Connect-4

**Date**: 2026-10-07
**Scope**: Every GitHub repo I could find for WBJEE previous-year questions was cloned and
its question files enumerated question-by-question. I did NOT trust README star-counts.

---

## 1. WBJEE format and inclusion rule

WBJEE uses Paper I (Mathematics) and Paper II (Physics & Chemistry). The exam has single-correct categories and a multi-correct Category III (one or more correct options); category mix and counts can vary by year. The School-Connect question schema now supports both — `single_correct` and, since the multi-select work, `multi_correct` with a `correctOptionIndices` answer set — so **every repository record is in the installable bank**. The exact counts *found in the source repository* and the subset added to the app are shown below; the repository totals should not be read as an independent official-paper count.

| Category | Answer format | This bank |
|---|---|---|
| I / II | One correct option | Included (`questionType: "single_correct"`) |
| III | One or more correct options | Included (`questionType: "multi_correct"`, `correctOptionIndices`) |

Category III marking (WBJEEB pattern): full 2 marks for the complete correct set, partial `2 × (correct options ticked / total correct options)` for a correct subset, **0 and no negative marking** if a wrong option is ticked. Single-correct questions keep the paper's normal +2 / −0.5 scheme (`src/lib/multiCorrect.ts` is the one scorer both the client and the server call).

## 2. GitHub repos scanned (clone karke, har question file count karke)

| Repository | What's inside | Real WBJEE PYQs found |
|---|---|---|
| `baibhavtibrewal/College-Rank-Explorer` | React rank-explorer tool | **0** |
| `crine-in/rankr` | Rank predictor web app | **0** |
| `monugourab/inditubedb-…-wbjee-preparation-2026` | YouTube channel list | **0** |
| `darthvadersuncle-blip/free-pyq-resources` | Sirf README (pyqbox.com ad), data nahi hai | **0** |
| `azeezv/Neet-PYQ-App` | Flutter UI shell, data embed nahi hai | **0** (NEET ka bhi nahi) |
| `ramanathanapa/the-neet-prep-for-champions` | NEET PDF-only links index | **0** (WBJEE ka nahi hai) |
| `Fire162/pyqbox` | Flask + scraper; DB committed nahi | **0** (repo mein) |
| `raghavendra-exp/neet-master` | NEET prep app | **0** (NEET ka hi adhura tha) |
| **`medriid/pyq`** | Full chapter-wise PYQ export (JEE Main/Adv/WBJEE/BITSAT/NTA Abhyas). Har question `payload.json` file mein, options + correct_answer + solution + chapter/year metadata + image assets bhi. | **2,750** records enumerated |

---

## 3. medriid/pyq dataset — source counts vs imported counts

Repo ke `pyq_export/wbjee__868013/` mein Physics, Chemistry aur Mathematics ke chapter folders hain. Har year-wise `payload.json` ko count karke source totals ko archive aur installer se reconcile kiya; the table now distinguishes the two question shapes the bank carries (both are imported — §5 and §7).

| Year | Math found | Physics found | Chemistry found | **Total found in repo** | **Single-correct added** | **Category III added** |
|---|---:|---:|---:|---:|---:|---:|
| 2009 | 80 | 40 | 40 | **160** | 160 | 0 |
| 2010 | 80 | 40 | 40 | **160** | 160 | 0 |
| 2011 | 80 | 40 | 40 | **160** | 160 | 0 |
| 2012 | 80 | 40 | 40 | **160** | 160 | 0 |
| 2013 | 80 | 60 | 60 | **200** | 185 | 15 |
| 2014 | 80 | 60 | 60 | **200** | 185 | 15 |
| 2015 | 80 | 40 | 40 | **160** | 140 | 20 |
| 2016 | 75 | 40 | 40 | **155** | 135 | 20 |
| 2017 | 75 | 40 | 40 | **155** | 135 | 20 |
| 2018 | 75 | 40 | 40 | **155** | 135 | 20 |
| 2019 | 75 | 40 | 40 | **155** | 135 | 20 |
| 2020 | 75 | 40 | 40 | **155** | 135 | 20 |
| 2021 | 75 | 40 | 40 | **155** | 135 | 20 |
| 2022 | 75 | 40 | 40 | **155** | 135 | 20 |
| 2023 | 75 | 40 | 40 | **155** | 135 | 20 |
| 2024 | 75 | 40 | 40 | **155** | 134 | 21 |
| 2025 | 75 | 40 | 40 | **155** | 135 | 20 |
| **TOTAL** | **1310** | **720** | **720** | **2,750** | **2,499** | **251** |

The two "added" columns sum to the exact per-year question count in `data/question-banks/wbjee-pyq.json` and the install bundle; this is not a claim that the source repository contains every official question for each exam year.

## 4. School-Connect-4 mein pehle se kya tha?

| File | Count | Real WBJEE PYQ? |
|---|---|---|
| `data/question-banks/jee-main-pyq.json` | 370 | ❌ JEE Main hai, WBJEE nahi |
| `data/question-banks/jee-main-pyq-examgoal/*.json` | ~15k | ❌ JEE Main hai (2002-2025) |
| `data/question-banks/neet.json` / `neet-pyq-verified.json` | 144 + 363 | ❌ NEET hai |
| **WBJEE bank before this audit** | **0** | 0% coverage |

---

## 5. Ab kya add kar diya hai

### 📄 `data/question-banks/wbjee-pyq.json` (ab 2,750 questions)
- **2,750 PYQs = 2,499 single-correct + 251 Category III multi-correct**
- Year range: **2009 – 2025 (17 years)**
- Subjects: Physics 720, Chemistry 720, Mathematics 1310
- Schema existing `neet.json` / `jee-main-pyq.json` se match karta hai:
  `id`, `testId`, `subject`, `chapter`, `topic`, `examType: "WBJEE"`, `year`,
  `shiftOrSet`, `questionText`, `questionType: "single_correct" | "multi_correct"`,
  `options[4]`, `correctOptionIndex`, `correctOptionIndices` (multi only),
  `explanation`, `difficulty`, `tags`, `source`, `addedAt`

### 🖼️ Assets: `public/question-assets/wbjee/<year>/*.png`
- 1,187 diagram/image files copy kar diye (17 MB total)
- Question text mein `![fig](/question-assets/wbjee/<year>/<file>.png)` format mein reference hai

### ✅ Admin Question Bank Manager integration
- Bank id `wbjee-pyq-2009-2025` is registered in `data/question-banks/install-bundle.json` as 17 year-wise papers.
- `QuestionBankManager` now labels and lists WBJEE along with the other bundled banks; install goes through the existing `/api/question-banks/:bankId/install` flow.
- Supabase mode writes the papers and questions as shared public content. Local/demo mode returns them to the current browser; this workspace has no Supabase service-role key, so it cannot perform a shared database write here.
- WBJEE was also added to the default target-exam picker and the app's exam type so students can select it.

### QA checks and correction
- The bank has 2,750 questions, 17 papers, four options per question, in-range answer keys (single index or Category III set), resolved paper references, and non-empty explanations. All image references resolve to files on disk.
- Follow-up repo-wide asset check (2026-10-08): restored 55 missing Category III option PNGs already referenced by the bank from the cited `medriid/pyq` export. The WBJEE bank now has 1,370 unique image paths, all resolving to 1,370 committed files under `public/question-assets/wbjee/`; no referenced WBJEE diagram is missing.
- Final solution-consistency check caught a source-data typo: `wbjee-pyq-2009-phys-0001` keyed option C, while the source text said `1969.68 V` and the solution computed `169.68 V`. Corrected option C to `169.68 V` in both the question archive and install bundle; key remains C.
- This validates the stored structure and the noted manual correction; repository-provided keys are not an independently certified WBJEEB answer key.

### ✅ Category III (multiple-correct) questions — ab included
Multi-select support ab end-to-end hai (`multi_correct` question type, `correctOptionIndices` answer set, admin editor, CBT engine + partial-credit scoring, `/api/pyq/check`, installer). Isliye saare **251 Category III** questions bank aur `install-bundle.json` mein add ho gaye hain:

- Import script: `scripts/import-wbjee-multi-correct.mjs` (idempotent; `sourceFile` se re-run pe duplicate nahi banta)
- Existing 2,499 question **IDs bilkul nahi badle** — sirf naye records append hue; naya id us saal ke sequence ko continue karta hai
- Har record ke liye source ke `options[].is_correct` flags aur `correct_answer` letters cross-check hue — **251/251 match**, koi mismatch nahi
- Answer-set sizes (source se verify): 1 correct option = 64, 2 = 143, 3 = 41, 4 = 3
- Solution diagrams (128 references) `public/question-assets/wbjee/<year>/` mein copy hue aur single-correct jaisa hi `![fig](...)` markdown reference mila

---

## 6. Coverage summary — source repository vs app

| Years | Found in the source repo (all categories) | Added to the app | Category III included |
|---|---:|---:|---:|
| 2009–2012 | 640 | 640 | 0 |
| 2013–2014 | 400 | 400 | 30 |
| 2015–2025 | 1,710 | 1,710 | 221 |
| **2009–2025 total** | **2,750** | **2,750** | **251** |

**Important:** these are source-repository counts, not an independently verified census of every question printed in every official WBJEE paper. Every record the repository classifies as `singleCorrect` or `multipleCorrect` is now in the installable bank.

**Gaps in this source-backed bank:**
- 2026 questions are not included in this extraction.
- WBJEE 2008 and earlier were not found in the scanned source repository.

**Conclusion:** `data/question-banks/wbjee-pyq.json` contains 2,750 questions from 2009–2025 — 2,499 single-correct and 251 Category III multiple-correct, each with a verified answer key (set), explanation and chapter tags. The Admin Question Bank Manager installs all 2,750 questions across 17 year-wise papers; the follow-up asset check confirms all 1,370 unique question, option and solution image paths resolve to committed assets.

## 7. Multi-correct re-import — per-year found vs added

Source: `medriid/pyq` → `pyq_export/wbjee__868013/` (`git clone --filter=blob:none --sparse --depth 1`, sparse paths `pyq_export/wbjee__868013/**/*.json`, `pyq_export/wbjee__868013/*`, `pyq_export/wbjee__868013/**/assets/*`). Each question lives in `q_NNNN/payload.json`; the 251 records with `type: "multipleCorrect"` are the Category III set.

| Year | Found `multipleCorrect` | Added to bank | Skipped (already present) |
|---|---:|---:|---:|
| 2009–2012 | 0 | 0 | 0 |
| 2013 | 15 | 15 | 0 |
| 2014 | 15 | 15 | 0 |
| 2015 | 20 | 20 | 0 |
| 2016 | 20 | 20 | 0 |
| 2017 | 20 | 20 | 0 |
| 2018 | 20 | 20 | 0 |
| 2019 | 20 | 20 | 0 |
| 2020 | 20 | 20 | 0 |
| 2021 | 20 | 20 | 0 |
| 2022 | 20 | 20 | 0 |
| 2023 | 20 | 20 | 0 |
| 2024 | 21 | 21 | 0 |
| 2025 | 20 | 20 | 0 |
| **TOTAL** | **251** | **251** | **0** |

Reproduce with:
```bash
node scripts/import-wbjee-multi-correct.mjs --source /tmp/medriid/pyq_export/wbjee__868013 --dry-run
node scripts/import-wbjee-multi-correct.mjs --source /tmp/medriid/pyq_export/wbjee__868013
node scripts/build-question-banks.mjs --wbjee-only   # refresh just WBJEE inside install-bundle.json
```
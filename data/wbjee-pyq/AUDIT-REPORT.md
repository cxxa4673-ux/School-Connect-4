# WBJEE PYQ Data Audit — School-Connect-4

**Date**: 2026-10-07
**Scope**: Every GitHub repo I could find for WBJEE previous-year questions was cloned and
its question files enumerated question-by-question. I did NOT trust README star-counts.

---

## 1. WBJEE format and inclusion rule

WBJEE uses Paper I (Mathematics) and Paper II (Physics & Chemistry). The exam has single-correct categories and a multi-correct Category III; category mix and counts can vary by year. The current School-Connect question schema supports `single_correct`, not multi-select, so this installable bank includes only repository records classified as single-correct. The exact counts *found in the source repository* and the subset added to the app are shown below; the repository totals should not be read as an independent official-paper count.

| Category | Answer format | This bank |
|---|---|---|
| I / II | One correct option | Included when the source marks it single-correct |
| III | One or more correct options | Excluded until multi-select is supported |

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

Repo ke `pyq_export/wbjee__868013/` mein Physics, Chemistry aur Mathematics ke chapter folders hain. Har year-wise `payload.json` ko count karke source totals ko archive aur installer se reconcile kiya; the table distinguishes *all records found in the repo* from the *single-correct subset shipped to School-Connect*.

| Year | Math found | Physics found | Chemistry found | **Total found in repo** | **Single-correct added** | **Multi-correct excluded** |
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

`Single-correct added` is the exact per-year question count in `data/question-banks/wbjee-pyq.json` and the install bundle; it is not a claim that the source repository contains every official question for each exam year.

## 4. School-Connect-4 mein pehle se kya tha?

| File | Count | Real WBJEE PYQ? |
|---|---|---|
| `data/question-banks/jee-main-pyq.json` | 370 | ❌ JEE Main hai, WBJEE nahi |
| `data/question-banks/jee-main-pyq-examgoal/*.json` | ~15k | ❌ JEE Main hai (2002-2025) |
| `data/question-banks/neet.json` / `neet-pyq-verified.json` | 144 + 363 | ❌ NEET hai |
| **WBJEE bank before this audit** | **0** | 0% coverage |

---

## 5. Ab kya add kar diya hai

### 📄 New file: `data/question-banks/wbjee-pyq.json` (about 3.2 MB)
- **2,499 single-correct PYQs** — ye app directly render kar sakta hai (QuestionType `single_correct` already supported hai)
- Year range: **2009 – 2025 (17 years)**
- Subjects: Physics 655, Chemistry 654, Mathematics 1190
- Schema existing `neet.json` / `jee-main-pyq.json` se match karta hai:
  `id`, `testId`, `subject`, `chapter`, `topic`, `examType: "WBJEE"`, `year`,
  `shiftOrSet`, `questionText`, `questionType: "single_correct"`, `options[4]`,
  `correctOptionIndex`, `explanation`, `difficulty`, `tags`, `source`, `addedAt`

### 🖼️ Assets: `public/question-assets/wbjee/<year>/*.png`
- 1,187 diagram/image files copy kar diye (17 MB total)
- Question text mein `![fig](/question-assets/wbjee/<year>/<file>.png)` format mein reference hai

### ✅ Admin Question Bank Manager integration
- Bank id `wbjee-pyq-2009-2025` is registered in `data/question-banks/install-bundle.json` as 17 year-wise papers.
- `QuestionBankManager` now labels and lists WBJEE along with the other bundled banks; install goes through the existing `/api/question-banks/:bankId/install` flow.
- Supabase mode writes the papers and questions as shared public content. Local/demo mode returns them to the current browser; this workspace has no Supabase service-role key, so it cannot perform a shared database write here.
- WBJEE was also added to the default target-exam picker and the app's exam type so students can select it.

### QA checks and correction
- The bank has 2,499 questions, 17 papers, four options per question, in-range answer indices, resolved paper references, and non-empty explanations. All 1,188 image references resolve to the 1,187 files on disk.
- Final solution-consistency check caught a source-data typo: `wbjee-pyq-2009-phys-0001` keyed option C, while the source text said `1969.68 V` and the solution computed `169.68 V`. Corrected option C to `169.68 V` in both the question archive and install bundle; key remains C.
- This validates the stored structure and the noted manual correction; repository-provided keys are not an independently certified WBJEEB answer key.

### ⚠️ Skipped: 251 multiple-correct questions (Category III)
App abhi multiple-select support nahi karta (`questionType` type-def mein sirf `'single_correct' | 'numerical' | 'assertion_reason'` allowed hai). Isliye 251 Category-III questions are excluded from the checked-in app bank because the app does not yet support multi-select. They are not included in `install-bundle.json`.

---

## 6. Coverage summary — source repository vs app-supported subset

| Years | Found in the source repo (all categories) | Added to the app (single-correct) | Excluded multi-correct |
|---|---:|---:|---:|
| 2009–2012 | 640 | 640 | 0 |
| 2013–2014 | 400 | 370 | 30 |
| 2015–2025 | 1,710 | 1,489 | 221 |
| **2009–2025 total** | **2,750** | **2,499** | **251** |

**Important:** these are source-repository counts, not an independently verified census of every question printed in every official WBJEE paper. 2,499 single-correct records are in the installable bank; 251 multi-correct records are excluded because the current app question type does not support multiple selected answers.

**Gaps in this source-backed bank:**
- 2026 questions are not included in this extraction.
- Multi-correct Category III questions are not installable until the app supports multi-select.
- WBJEE 2008 and earlier were not found in the scanned source repository.

**Conclusion:** `data/question-banks/wbjee-pyq.json` contains 2,499 single-correct questions from 2009–2025. Per-year counts above show exactly what was found in the source repo and what is included in the app. The Admin Question Bank Manager installs those same 2,499 questions across 17 year-wise papers; 1,187 diagram assets are included.
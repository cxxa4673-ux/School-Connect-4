# PYQ work excluding JEE Main, WBJEE and NEET

## Source comparison

The script `audit_other_exam_source.py` compares BITSAT, JEE Advanced and MHT CET against `vaibhav25bcs10507-pixel/prj3` commit `6a10c55ca0e1d2048e507af01d1849c857a194ef`. Matching requires the same source subject and paper ID and normalized question text; images are stripped for this match. This is a partial community source, not an official key, and the matching process does not prove image, option formatting, scientific correctness, or complete-paper fidelity. The source contains no PCB papers for several installed shifts and is not the only source used to build the installed banks.

| Exam | Installed records | Unique source/text/paper matches | Unmatched | Ambiguous |
| --- | ---: | ---: | ---: | ---: |
| BITSAT | 2,495 | 556 | 1,939 | 0 |
| JEE Advanced | 3,135 | 3,065 | 69 | 1 |
| MHT CET | 9,800 | 8,986 | 806 | 8 |

The Advanced match count fell by one after restoring a formula into TeX: the normalizer now sees a formatting difference, not a newly missing question.

For matched questions, answer sets differ for one BITSAT and three MHT questions because the source lists multiple correct options and the installed single-select key held only the first. The source has no usable choice key for 30 matched MHT questions and one Advanced question; their existing stored keys have not been verified against official keys. The remaining normalized option-text differences (2 BITSAT, 16 Advanced and 1 MHT) are review leads, not automatically proven errors. Exact IDs and source locations are in `other-exams-source-findings.csv`.

For Advanced numerical questions matched by text, 39 source ranges agree with the stored midpoint and tolerance. Nine questions with source-listed alternatives were identified: seven matched by the automatic comparison, and two more were manually matched to the same source paper (`2014-paper-1` rocket and `2025-paper-1` electrolysis). One of those two has two disjoint ranges of equal width. The source alternatives are not independently checked against official keys.

## Changes

- Server-side test submission and PYQ checking accept either source-listed single option for the one BITSAT and three MHT questions, without changing them to multi-select. The review snapshot and PYQ card show the accepted alternatives after checking/submission; keys do not enter the public safe question feed.
- The server numerical scorer accepts the community-source alternatives for the nine Advanced questions, including both source ranges for the electrolysis question, without accepting values between disjoint answers. It only applies the override to those IDs when the stored primary key is unchanged. Seven explanatory notes and the two separately matched notes now say the source is not independently verified.
- BITSAT and Advanced bank descriptions no longer claim full verified coverage; MHT explicitly warns that some source keys are missing or ambiguous.
- Focused scoring, snapshot and PYQ card tests and typecheck were run. The live server/database were not deployed, installed or checked; old attempts are not rescored. To apply changed source explanations, install/update the relevant bank after deploying.

## Still incomplete

These results do not verify every question or source image. BITSAT, Advanced and MHT unmatched or ambiguous records require additional source alignment; other exam banks have the unresolved issues in `prj3-source-reconciliation.md`, `additional-source-reconciliation.md` and `KCET-status.md`. Source keys can themselves be wrong. CDN images are not independently reachable from this environment, and visual correctness has not been established. Official papers and keys are needed before calling these banks fully correct.

## Additional image and explanation audit

Using `medriid/pyq` commit `4f05620e88b76e1ce0c5a2e5587b8e745ce1d02b`, restored two BITSAT question diagrams (`bitsat-2015-036`, `bitsat-2016-008`). These were embedded PNGs in uniquely matched community-source records with the same year, subject, normalized question and all options and matching answer key. Both images were visually inspected for relevance; the restoration script checks the source commit, record fields and exact image hashes and is idempotent. This establishes source agreement, not official verification. Fixed the physics explanation for `bitsat-2024-paper-1-121` to use the solid cube's centre-axis moment and the parallel-axis theorem; its stored answer remains unchanged.

A strict source comparison also flagged one JEE Advanced question whose source has two image files but the shipped bank has one (`jee-adv-jee-advanced-2013-paper-2-offline-026`); visual inspection of the bank image showed both reactions and all compounds together, so no extra image was added. Other image discrepancies in explanations remain unresolved: explanation text can differ between sources, so source images cannot safely be copied solely by count.

After these changes, `check:question-assets` passed (12,859 local assets, 11,549 allowlisted remote references; remote reachability not checked). The restoration script passed an idempotence rerun, and 40 focused question-bank, grading and card tests passed. Live installation and browser rendering remain unverified.

## Further repairs and client refresh

Three malformed source explanations had been truncated at literal less-than signs. Restored the AP EAPCET triangle ordering and TG EAPCET drain-time ordering from their context and corrected the KCET inside-wire inequality to `r<R` (the upstream fragment says `r<r`, an apparent source typo). These are editorial corrections, not official-source verification. `repair_malformed_explanations.py` reapplies them with exact-ID and text guards; it does not alter question keys. The earlier repair CSV remains the record of the original automated run, not a current unresolved list for these three.

In cloud mode, the question directory now refreshes when the same session installs a bank or the app regains focus. When the server supplies a new directory version, older hydrated question text is discarded so it can be fetched again rather than masking corrected content. Other devices do not receive an instant push; refresh occurs on focus/reload, and relies on the deployed database's version/updated-at machinery. This does not re-score old attempts. Verified the merge behavior with unit tests, plus 15 focused client/admin/status tests, typecheck, build, and local asset-reference check. This is not a live end-to-end Supabase or student-browser test; no database or Drive writes were performed.

## Further source-guided math repairs

A further inspection found that the BITSAT and JEE Advanced imports lost superscript positioning where the prj3 HTML used nested math markers inside `<sup>`. This changed powers and units, e.g. a source `10` to the power `−6` appeared as `10−6`. For uniquely matched records with the same paper, subject, normalized stem and all options, the guarded restoration script uses the source superscript and its exact alphanumeric position, and requires the entire individual field to match. It restored 379 negative exponents in 223 fields across 125 questions (36 BITSAT and 89 Advanced), and 10 negative charge superscripts in nine additional fields. The CSVs `community-negative-exponent-repairs.csv` and `community-negative-charge-repairs.csv` contain before/after fields and source locations. Images and official correctness are not checked by this method; it does not cover other superscript patterns or unmatched records. Both passes were idempotent and 14 migration tests passed.

Manually restored additional source-confirmed superscripts in the 2018 Advanced differentiable-functions question, 2020 Advanced exponential functions and dimensional-analysis questions, and 2019 Advanced inverse cosine; corrected two erroneous intermediate explanations while retaining their keys. Restored source-specified chemical charge formatting in several additional BITSAT and Advanced fields and corrected the description of the antifluorite lattice in BITSAT 2022.

For `bitsat-2021-125`, restored the missing superscript in option A. The community explanation's A compares the final droplet with the *combined* energy of both original droplets, while the printed question can be read as comparison with *one* small droplet (B). Both selections are accepted pending original-paper/key review, with the ambiguity explained after submission. This alternate is an editorial safeguard, not a source-listed or official key. The grading change requires deployment; the updated question content requires bank reinstall. No live installation was performed.

After the main negative-exponent pass, 39 focused bank/grading tests, typecheck, 14 migration tests and the local asset-reference check passed. No claim of 100% official verification is made.

## Additional targeted source and figure checks

- Restored 70 lost negative-charge superscripts in 47 BITSAT/Advanced fields using pinned prj3 markup with the same matching and full-field guards as the exponent pass. Details: `community-negative-sign-repairs.csv`; idempotent rerun found zero further repairs. This is still not a full typography or image audit.
- `audit_community_image_counts.py` compared image counts for 556 BITSAT, 3,065 Advanced and 8,986 MHT uniquely stem/paper-matched questions. Two count differences were found in Advanced: one **missing question figure** in `jee-adv-iit-jee-2006-009` and one missing explanation figure in `jee-adv-iit-jee-2006-052`; see `community-image-count-differences.csv`. The 2006 question's source points at `cdn.mathpix.com`, which this environment cannot download, and has no figure in the shipped question. It has not been silently guessed or claimed fixed. The Admin bank description now warns that at least one 2006 diagram is missing. No image-count differences were detected in the matched BITSAT/MHT sets. Equal counts do not prove the diagrams are correct and unmatched questions remain out of scope.
- Examined JEE Advanced 2025 Paper 1 Chemistry questions and transcribed the 16 answer entries from a [third-party PDF labelled final answers](https://competishun.com/wp-content/uploads/2025/11/03.-CHEMISTRY_PAPER-1-WITH-ANSWERS.pdf), cross-referencing question wording with the question paper in `yatharth1011/jee-adv-paper` commit `27fac56eb9ffc1d9a813b04e98c34a1438b5876f`. `audit_advanced_2025_chemistry.py` matches each by distinctive stem, checks primary stored indices or numerical ranges, and produces `advanced-2025-paper1-chemistry-crosscheck.csv`: all 16 primary keys match the republished entries. The 11th question's alternate range was already implemented separately and tested. Source question 7 is a multi-answer-format question with one keyed choice; this bank represents it as single-choice, which may differ from official exam scoring. This is a third-party replication, not a direct official key, and the script does not establish figure or option-content fidelity.
- The same GitHub mirror's 2021 and 2022 PDFs could not be read as valid documents here (zero pages); the 2023–2025 PDFs do contain readable pages. Merely locating a paper does not establish a question-by-question match.

## Direct official 2025 Advanced source

The official JEE Advanced archive at https://jeeadv.ac.in/past_qps/2025_1_English.pdf includes the questions with answer entries. Direct extraction confirmed the 2025 Paper 1 Chemistry answers for paper questions 1–15 against the recorded indices/ranges. The extractor's 30-page cap omitted Chemistry Q16, which remains checked only against the third-party reproduction. The script checks answer positions and numeric intervals after manually matching question identity; it is **not** a complete visual/text/option verification of those questions.

The official paper also exposed a missing accepted interval for Physics Q12 (`jee-adv-jee-advanced-2025-paper-1-online-015`): it accepts **75–79 or 94–95**, while the bank/scorer previously accepted only 75–79. Server-side checking and submission now accept the second, differently sized range only with exact question ID, expected primary 77 and tolerance 2. They do not accept the gap. Fixed obvious equation and exponent transcription errors in that question's explanation and listed both intervals. Tests cover each endpoint, the gap and the guards. Deploy the server and reinstall the Advanced bank to apply the scorer and explanation; old attempts are not rescored. This still does not establish all-paper verification or live installation.

After these changes 51 focused bank/scorer tests, typecheck, 15 migration tests and the asset-reference check passed. The script's use of a source mirror or count checks never implies that a missing diagram was recovered.

### Official JEE Advanced 2025 Paper 2 selected checks

Official source: https://jeeadv.ac.in/past_qps/2025_2_English.pdf. The manual identity/key audit (`audit_advanced_2025_paper2.py`) now matches 24/24 selected records: Chemistry Q1–16 and Physics numerical Q9–16. This checks the transcribed keys, not complete wording or visual equivalence. Chemistry Q7 was corrected to A,C; Q11 now accepts the full inclusive interval 15.5–16.5. Floating-point endpoint handling was fixed and regression-tested.

Physics Q4 (bank ID `jee-adv-jee-advanced-2025-paper-2-online-006`) is officially “MARKS TO ALL”, not the previously presented B key. Its misleading explanation was replaced; server submission now awards full configured marks even if unanswered, and review marks it as an official bonus. The legacy B field remains solely as a guard because the storage model requires a key. This special handling requires the updated server; offline/local-only evaluation and existing attempts have not been validated or rescored. Remaining Physics and Mathematics keys, all question/option/solution images, and actual production installation still need verification. JEE Advanced multi-correct currently uses WBJEE-style scoring, which differs from the official paper's partial and negative marking; exact exam-specific scoring remains unresolved.

Validation: selected-key audit 24/24; focused Vitest 6/6, typecheck, production build and `git diff --check` passed. Build emitted existing CSS/chunk warnings. No live bank reinstall or database modification was performed.

#### Follow-up: complete 2025 Paper 2 key coverage

The selected-key audit now covers all 48 Paper 2 entries: 48/48 match after the corrections, including Physics Q4's official bonus. Some Mathematics entries omitted by the PDF reader's extraction were recovered from search extraction of the official PDF and cross-checked with the Oswaal Mathematics P2 key (https://www.oswaal360.com/pluginfile.php/10939/mod_folder/content/0/JEE/JEE%20Advance/2025/Math%20P2%202025.pdf). This is key verification, not verification of every stem, option, solution or image. Paper 2 Physics Q7 and Paper 1 Chemistry Q7 were changed from single-choice to multi-select: the official section permits more than one choice even though their keys have one option.

Bonus handling was also added to local practice and local test scoring; both local and server practice cards hide the legacy option key and explain the bonus. Local/server card tests, scoring-unit tests and typecheck passed (20 tests total). End-to-end test submission, reinstall, and existing-attempt rescoring remain unverified. The general test model still uses one configured marking scheme per test and WBJEE-style multi-correct grading; the official Advanced 2025 section-specific +4/+3/+2/+1/−2 scheme is not implemented and must not be represented as exact official mock scoring.

### JEE Advanced 2025 Paper 1 Physics and Mathematics primary keys

`scripts/pyq_migration/audit_advanced_2025_paper1_pcm.py` now records 32/32 primary key/range and question-type matches against https://jeeadv.ac.in/past_qps/2025_1_English.pdf. PDF extraction omitted some printed answer entries, so these were cross-checked against search extraction and the Resonance/Allen answer keys linked in the script; Physics Q11's official 0.5 OR 0.75 and Q12's disjoint [75,79] OR [94,95] are explicitly checked through separate guarded server tests, not by the primary-key CSV. Chemistry is covered by the existing 16/16 primary-key audit, with Q16 only independently checked against a third-party source. This checks answers and types, not all question and option wording or visual figures.

Paper 1 Physics Q6 (`jee-adv-jee-advanced-2025-paper-1-online-014`) was corrected from single-choice to multi-select because the official section permits multiple selections even though D is the sole keyed choice. Regression tests now cover that question and the two analogous previously corrected 2025 questions. Focused tests 21/21, asset reference check and `git diff --check` passed. The asset check does not fetch or visually validate the allowlisted remote images. No live reinstall or database change was performed.

### 2025 chemistry figure legibility and a 2006 explanation

Visually compared three questions with the paper PDFs mirrored in `yatharth1011/jee-adv-paper` commit `27fac56eb9ffc1d9a813b04e98c34a1438b5876f`: Paper 1 Chemistry Q16's four compound structures and Paper 2 Chemistry Q7 and Q8's reaction schemes. The prior images were substantially obscured by an ExamGOAL watermark. Replaced six image references with legible crops from the corresponding paper pages under `public/question-assets/jee-advanced-pyq/official-2025/`; source PDFs are hash-guarded by `restore_advanced_2025_figures.py`. Compared the crop contents with the mirrored paper; this is not a review of the rest of either paper's images. The mirrored Paper 1 Q16 is a question paper without a final key: Q16's key remains supported by the previously identified third-party final-key transcription, not newly confirmed official key.

For `jee-adv-iit-jee-2006-052`, replaced the explanation's dangling reference to a missing reaction figure with the explicit balanced carbylamine reaction. This editorial explanation does not claim the omitted original solution figure was restored. The separate 2006 Physics question figure remains missing. The 2025 key audits remain 16/16, 32/32 and 48/48 primary matches; asset-reference check and `git diff --check` passed, but remote image availability and visual equivalence outside the six images were not checked. No live database or install change was made.

### Additional Paper 2 Physics images and connected database status

Eight Paper 2 Physics question figures (Q2, Q3, Q6, Q7, Q11, Q13, Q14 and Q16) were compared to the mirrored 2025 paper and replaced with readable, hash-guarded paper crops, since the previous figures were heavily watermarked. The crop script now covers these alongside the six Chemistry assets. This does not verify remaining questions, options or solution figures. Paper 2 key audit still reports 48/48; the local image-reference check and 69 focused bank, installer, client-directory and grading tests passed.

A read-only check of the connected Supabase project named `school-connect-4` found the `questions` and `tests` tables empty at the time of checking (0 rows each); the multi-answer column exists. No rows were inserted or changed. This does not prove which database any running production deployment uses, nor does it verify the deployed Admin panel, asset hosting or student views. Deployment and installation via Admin remain necessary; do not call the locally available banks fully installed based on the unit tests.

### Further 2025 Paper 1 Physics figure and practice-marking disclosure

Replaced the diagrams for Paper 1 Physics Q1–5, Q7, Q10 and Q11, including Q3's four graph options, with 12 legible, visually checked crops from the pinned paper PDF mirror. Q3 option order A–D was compared before replacing the watermarked images. The source, hash and crop coordinates are in `restore_advanced_2025_figures.py`. Other question/option/solution images remain unverified.

The bank's 2025 papers currently use uniform practice marks (192 maximum), not the official section-specific 180-point scheme; added this explicit warning to both paper instruction lists rather than implying official mock-scoring fidelity. This is a disclosure, not a fix for the scoring system. The 2025 Paper 1 Physics/Math and Paper 2 key audits remain 32/32 and 48/48 primary matches. 46 focused bank/alternative/card tests, local asset reference check and `git diff --check` passed. The user instructed no Supabase work; no database access or changes were made in this turn.

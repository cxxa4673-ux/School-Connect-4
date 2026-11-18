# JEE Main ExamGOAL reconciliation

## Scope

The three installable ExamGOAL JEE Main banks (15,221 questions) were compared record by record with a rebuild of `HostServer001/jee_mains_pyqs_data_base` source commit `da6d0b9e937935a83329e26d0b8f354c0268ac9c`. Question IDs, subject, year, converted question text, option text, question type, key fields, numerical tolerance and explanations match the existing builder output after accounting for recorded replacements of CDN images with local medriid images. There are zero remaining converted-field mismatches in this check. See `jee-examgoal-source-comparison.json`.

This is **not independent verification of the converter or source**, scientific correctness, source coverage, official answer keys, or the appearance of the images. The builder uses existing 27 documented answer overrides. Seven source questions remain excluded by the existing importer due to missing/unusable keys; their reasons are in the manifest, but are not independently verified by this comparison. The source itself has known coverage gaps described in `data/question-banks/README.md`.

## Source-listed numerical alternatives

Seven numerical questions have two discrete accepted answers in the pinned community source. Previously the builder recorded the first in the database and the scorer rejected the second, despite the explanation listing it. The shared server scorer now accepts both discrete values for those exact shipped IDs, only when the primary stored key matches the source. It does not accept arbitrary values between them. The overrides stay server-side so the answer keys are not exposed in the public question feed or frontend bundle. Tests cover both keys, an intermediate wrong answer, and re-keyed IDs. The explanations in the shipped bank were updated, and the builder now produces the corrected wording.

These seven ID/answer pairs and source paper labels are listed in `jee-examgoal-source-comparison.json` and `jee-examgoal-source-findings.csv`. The two source answers have **not** been independently verified against NTA official final keys. Until deployment and reinstallation, the production database and server retain their existing behavior and wording. This fix addresses the server-backed ExamGOAL banks (which are Supabase-only); it does not retroactively rescore old attempts.

## Reproduction

```
git clone --filter=blob:none --no-checkout https://github.com/HostServer001/jee_mains_pyqs_data_base.git .cache/jee-source
git -C .cache/jee-source archive da6d0b9e937935a83329e26d0b8f354c0268ac9c exam_goal_db | tar -x -C .cache/jee-source
node scripts/build-jee-pyq-examgoal.mjs --source .cache/jee-source/exam_goal_db --out .cache/jee-rebuilt
python scripts/pyq_migration/audit_jee_examgoal.py .cache/jee-source .cache/jee-rebuilt
npx vitest run src/server/__tests__/jeeNumericalAlternatives.test.ts src/lib/__tests__/multiCorrect.test.ts src/server/__tests__/questionBanks.test.ts
```

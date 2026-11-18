# Additional community-source reconciliation

These checks compare to community repositories, not official exam papers or official answer keys. A match does not prove content correctness, attribution, exam completeness, or rights to redistribute.

## GUJCET

Compared against `maanya145/gujcet-pyq` commit `9a8e72293f61f2c86bbda93ff5b12dbfcc1a4aad`. All 1,312 shipped questions match their source IDs, stems, four options, source keys and explanations. The source has 1,607 rows; 227 were excluded for missing/invalid keys or options and 68 were flagged as potentially figure-dependent and excluded. The source provides no figures, and this heuristic does not catch all figure-dependent questions. No omitted question has been fabricated or reinstated.

## KCET Biology

Compared against `elamugildna/kcet_biology_2015_2026` commit `e37e94be8783a06fa388a33d7d41152f9ecc6a0f`. All 720 source rows match shipped text (including source tables), options, answer index and explanation. All 40 source-embedded image references match local PNG bytes. This does not establish whether source paper attribution, answers or figures are actually correct.

See `gujcet-biology-source-comparison.json` and `gujcet-biology-source-findings.csv`. Reproduce with `python scripts/pyq_migration/audit_gujcet_biology_sources.py <gujcet-checkout> <kcet-biology-checkout>` at the specified revisions.

## WBJEE

The source export `medriid/pyq` at `4f05620e88b76e1ce0c5a2e5587b8e745ce1d02b` contains 2,750 records. Comparing normalized question text and options against the shipped archive uniquely matched 2,748. All matched key indices agree with the source; one option mismatch is the previously documented correction `wbjee-pyq-2009-phys-0001` (source 1969.68 V, retained correction 169.68 V). 1,371 image references were compared against files in each source payload's own folder. One source image was not present in the referencing question's folder.

For `wbjee-pyq-2014-chem-0067`, the question points to `qt0022_21f0626f7091.png` in its source payload, but that file lives in a different source question folder. The same bytes were already present in the app's 2014 assets; the image contains the four compounds described by the question and explanation. The previous placeholder has been replaced with this image in the archive and installer bundle. It should still be independently checked against the paper. No answer was changed.

Two other records did not match by normalized text because their stems contain figure placeholders. The 2014 Physics question's source refers to `qt0016_0ced83b467ff.png`, which exists elsewhere in the source but visibly depicts rotating shapes, not the sound-wave paths described in that question; do **not** attach it. The 2015 Chemistry question refers to an external S3 image, inaccessible in this environment. Both remain unresolved and require the original paper. Source references, mismatch details and the 2,748-match limitation are recorded in `wbjee-source-comparison.json` and `wbjee-source-findings.csv`; reproduce with `python scripts/pyq_migration/audit_wbjee_source.py <medriid-checkout>`. Matching source image bytes and finding the Chemistry diagram do not prove visual correctness of the other diagrams.

None of these changes have been installed to the live database or applied to Drive exports.

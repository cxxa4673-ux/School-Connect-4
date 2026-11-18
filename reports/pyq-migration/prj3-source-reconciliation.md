# Community source reconciliation and inequality repair

## Scope

Compared the five installable KCET PCM, AP EAPCET, TG EAPCET, COMEDK and VITEEE banks against `vaibhav25bcs10507-pixel/prj3` commit `6a10c55ca0e1d2048e507af01d1849c857a194ef`. Each source row is identified using the importer's original content hash. All 12,025 shipped records matched a source row; their subject, year, importer-converted question, options, key index and explanation match the current converter. This is **not** an independent proof of correctness: the converter itself can lose content, local image bytes were not compared against source CDN images, and this community source is not an official answer key.

## Fixed

The HTML converter interpreted literal `<` in TeX (for example `$B<A<C$`) as an HTML tag, truncating options, question text or solutions. Restored 60 fields in 59 questions from the pinned source (KCET 4, AP 21, TG 28, COMEDK 7). Keys and question IDs were not changed. `prj3-inequality-repairs.csv` records exact before/after fields. The builder now protects inequalities in math, with tests. Fields were changed only when the existing value exactly matched the previous conversion, accounting for localized image paths. Three malformed source fragments were deliberately left unchanged, rather than guessing how to repair them.

## Remaining work — not all content verified

- The source contains rows not in the installer: six KCET, twelve AP EAPCET, 37 TG EAPCET, one COMEDK, and one VITEEE row with missing or multiple keys; VITEEE also has two rows with invalid options. Source multi-key questions may be recoverable with appropriate scoring after careful review, while missing keys cannot be guessed.
- The converter discards hidden math/SVG-related markup on 19 shipped source rows (KCET 5, AP 1, TG 13). Those tags can include alternative representations; whether any visible material was lost requires row-level inspection. Source files and row indices are listed in `prj3-source-findings.csv`.
- Some repeated options already occur in this community source; matching the same error does not make it correct. Independent original papers and official answer keys are needed.
- This prj3 comparison does not cover JEE Main, JEE Advanced, NEET, WBJEE, BITSAT, MHT CET, GUJCET or KCET Biology. Separate community-source comparisons for GUJCET, KCET Biology and WBJEE are in `additional-source-reconciliation.md`; they are not official-paper verification.
- Local figures were not visually compared to source; CDN references could not be fetched in this environment. No production installation, actual user rendering, or Drive archives were verified or updated by this work.

## Reproduce

`python scripts/pyq_migration/audit_prj3_sources.py <checkout-of-pinned-prj3>` produces `prj3-source-comparison.json` and `prj3-source-findings.csv`. `python -m unittest discover -s scripts/pyq_migration -p 'test*.py'` runs migration tests. The mechanical scan can be refreshed using `python scripts/pyq_migration/audit_shipped_banks.py`.

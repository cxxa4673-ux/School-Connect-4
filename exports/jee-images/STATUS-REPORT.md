# JEE-Main Image Preservation — STATUS REPORT
Updated: 2026-10-09 (session 4)

## Goal
Save every JEE-Main question/solution/option image referenced by the site data (9,271 occurrences / 9,196 unique images / 24 years / 174 papers) into captioned Google Docs in Drive folder `1tIlqiSj-tfbINs8DPCQ3RTehQclyuBxa`, so nothing is lost if the CDN dies. Every image carries a traceability caption: `qid | subject | chapter` + `filename [line N]`.

## Docs & progress

| # | Doc | Years | Images inserted | Status |
|---|-----|-------|-----------------|--------|
| 1 | `1jz4RJt_97UO8hjOYavTG1rRkn2bnnXJ3zAhVDJwCxug` | 2002 | 81 / 81 | ✅ FINAL |
| 2 | `1NqUak_9pF6DEATmt-tnkkxRxKxtWLY37ZcaHIPJO-i8` | 2003 | 60 / 60 | ✅ FINAL |
| 3 | `1daDem9-SZFe7nsf_L74_PHHB3FMDjKcd1kBP_eZVr7o` | 2004-2013 | 542 / 540 | ✅ FINAL (540 + 2 late-recovered) |
| 4 | `1UAjvc1oAJtd_le3EGsDhv_yrHB4pccb5xFOU2V9ALVU` (tab t.0) | 2014-2018 | 495 / 759 | 🔄 2014 ✅ 47/47 · 2015 ✅ 69/69 (64 ins + 5 dead) · 2016 ✅ 141/141 · 2017 ✅ 196/196 · 2018 🔄 47/306 |

**Total images in docs: ~1,178** (81 + 60 + 542 + 495). Done-keys 1,182; 6 dead skipped.

## Remaining work (future session)
1. **2018 remainder: 259 images** → continue chunks of 50 in doc 4 with the established pipeline (5–6 chunks).
2. **Per-year docs 2019-2025** (create via `gen_c.py newdoc <id>`): 2019: 1092, 2020: 831, 2021: 1607 (split into 2 docs if it bogs down), 2022: 1106, 2023: 1096, 2024: 964, 2025: 1070 → 7,762 images ≈ 156 chunks of 50.

## Pipeline (proven, 24 chunks so far)
```
cd exports/jee-images
python3 gen_c.py 2014,2015,2016,2017,2018 50     # prints TEXT / IMG_START / era_remaining / E_will_be
   -> append_text TEXT to doc tab t.0            (google_docs append_text)
   -> get_document_end_index  (first insert idx = actual_end - 1; +1/+2 cosmetic drift is normal)
python3 mkreq.py 2014,2015,2016,2017,2018 <IDX>  # prints SUB0..SUB3 (<=13 reqs each, JSON)
   -> batch_update_document each SUB (doc 1UAjvc...V, tab t.0)
   -> on atomic 404: resend batch minus bad URI with indices shifted -1, then
      python3 mkreq.py one <years> <IMG_START> <k> <file-key> w=1080   (single retry at dropped slot)
   -> verify end == predicted E_will_be
python3 mkreq.py finalize <E_end> - -
python3 gen_c.py commit                          # (or auto-commits on next chunk gen)
```
- app-content.cdn URLs always wsrv-wrapped (`wsrv.nl/?url=...&output=png&w=1200`); direct 404 → retry variant `w=1080` (recovered 1l91njbgr, 1l80yzs1v this way).
- Dead verdict = direct 403 AND wsrv 404 across param variants → skip + log (6 total, all era-1/2015).
- occurrence keys (`f` / `f#N`) → repeated basenames inside one question insert per occurrence.
- batch_update is atomic; Arena retry-guard needs altered args on retry. Never hand-write indices.

## Dead images (6, logged for reference)
- 2006/jee-eg-SGZeOPyNMa65ktk9/solution-1.png
- 2015/jee-eg-gH901l7W9tkB4quo/question-1.png
- 2015/jee-eg-PnlIt96Qke6WKAUq/question-1.png + solution-1.png [line 1] + [line 13]
- 2015/jee-eg-fjeiTMJaUvnjveA4/solution-1.png [line 3]

## State files
- `.doc-progress.json` — done[1182 occurrence-keys], E=37925, skip[6], pending none.
- `worklist_v2.json` — GITIGNORED 5.7MB, required by mkreq.py/gen_c.py.
- `mkreq.py`, `gen_c.py` — pipeline scripts (committed).
- `jee-images-downloader.html` — browser fallback downloader.

## Session 4 (2026-10-09) log
- Chunks 4-11: 350 images (chunk 4: 16×2015 + 34×2016; 5-6: 2016; 7-10: 2017; 11: 3×2017 + 47×2018). All 50/50.
- Recovered 2 transient 404s (1l91njbgr, 1l80yzs1v) via minus-URI resend + `w=1080` single retry. 0 new dead.
- gateclass.static confirmed OK raw (2 more this session). gateclass.cdn inserted raw OK (7 URLs, chunk 11) — no 403s.
- Doc 4 renamed to reflect 2014-2018 scope. 2015 pre-session count corrected (48 inserted, not 44 — old report undercount).

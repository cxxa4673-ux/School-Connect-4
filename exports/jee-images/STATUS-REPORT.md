# JEE-Main Images → Google Drive — Status Report (2026-10-08)

## Drive folder: "JEE-Main-Images" (id `1tIlqiSj-tfbINs8DPCQ3RTehQclyuBxa`)

| # | Document | Coverage | Images | Doc ID |
|---|----------|----------|--------|--------|
| 1 | JEE-Main-Images — 2002 (81 images) | 2002: 81/81 ✅ | 81 | `1jz4RJt_97UO8hjOYavTG1rRkn2bnnXJ3zAhVDJwCxug` |
| 2 | JEE-Main-Images — 2003 (60 images) | 2003: 60/60 ✅ | 60 | `1NqUak_9pF6DEATmt-tnkkxRxKxtWLY37ZcaHIPJO-i8` |
| 3 | JEE-Main-Images — 2004-2013 (AIEEE, 539 of 540 images) | 2004-2013: 539/540 ✅ (1 dead) | 539 | `1daDem9-SZFe7nsf_L74_PHHB3FMDjKcd1kBP_eZVr7o` |
| 4 | JEE-Main-Images — 2014-2015 (in progress, 91 of 116 images, 5 dead) | 2014: 47/47 ✅ · 2015: 44/69 (5 dead, 20 left) | 91 | `1UAjvc1oAJtd_le3EGsDhv_yrHB4pccb5xFOU2V9ALVU` |

**Total inserted: 771 images.** Every image sits under a caption `■ qid | subject | chapter` + `▸ filename [line N]`, grouped under `===== exam/shift =====` headers.

Doc 3 also has a **"Missed images (recovered)"** section: 3 images of AIEEE-2008 question `jee-eg-5Qj5hVTScN0vBd92` that a dedup bug had silently dropped were re-inserted with full context.

## Remaining (8,423 files)
- 2015: 20 (append to doc 4) → 2016: 140, 2017: 195, 2018: 306 (finish doc 4)
- Then new docs per plan: 2019 (1088), 2020 (831), 2021 (1607, split if doc bogs), 2022 (1106), 2023 (1096), 2024 (964), 2025 (1070)

## Dead images (6, CDN se hi gayab — direct 403 + proxy 404)
1. `2006/aieee-2006/jee-eg-SGZeOPyNMa65ktk9/solution-1.png`
2. `2015/jee-main-2015-offline/jee-eg-gH901l7W9tkB4quo/question-1.png`
3. `2015/jee-main-2015-offline/jee-eg-PnlIt96Qke6WKAUq/question-1.png`
4. `2015/jee-main-2015-offline/jee-eg-PnlIt96Qke6WKAUq/solution-1.png [line 1]`
5. `2015/jee-main-2015-offline/jee-eg-PnlIt96Qke6WKAUq/solution-1.png [line 13]`
6. `2015/jee-main-2015-offline/jee-eg-fjeiTMJaUvnjveA4/solution-1.png [line 3]`

## Method (Pattern C, gen_c.py)
1. `python3 gen_c.py <years_csv> 50` → prints caption TEXT + URL list + `IMG_START` + `E_will_be`; auto-commits previous chunk (state: `.doc-progress.json` — `E`, `done[]` occurrence-keys, `pending{files,E_new}`, `skip[]`).
2. `append_text(doc, tab "t.0", TEXT)` → verify `get_document_end_index` == expected (patch `pending.E_new` on drift).
3. `batch_update` 50× `insertInlineImage` at `IMG_START+i`. **app-content.cdn URLs: wrap with `wsrv.nl/?url=…&output=png&w=1200` and split into batches ≤13** (CDN throttles ~15-25 parallel fetches; failures are transient — retry minus the failing URL; a URL failing direct 403 AND wsrv 404 across fresh param variants = dead → skip + log).
4. SVGs always wsrv-wrapped → PNG.

**Bug fixed this session:** worklist file-keys aren't unique when one question repeats a basename (e.g. `solution-1.png` at lines 1 & 13). The done-set dedup silently dropped straddling occurrences. `gen_c.py` now uses occurrence keys (`f`, `f#2`, `f#3`…) for selection+commit; historical done-set migrated; the 3 lost era-1 images recovered.

## Resume (next session)
```
cd exports/jee-images
python3 gen_c.py 2014,2015,2016,2017,2018 50   # next chunk (2015 remainder + 2016)
# append TEXT to doc 1UAjvc1oAJtd_le3EGsDhv_yrHB4pccb5xFOU2V9ALVU (tab t.0)
# build wsrv-wrapped request JSON positionally from pending.files (helper pattern in session log), batches ≤13
```
- `worklist_v2.json` (gitignored, 5.7 MB) is required — it's in the workspace.
- Rate-limit poison note: `2015/jee-eg-53q58LReyCXabFV0/solution-1.png` (file-1l91npsqb) 404'd once (transient) — it's still pending, will retry.
- When doc 4 finishes: rename to final name, keep in folder; then `gen_c.py newdoc <id>` for 2019 (and later years).

## Git / other
- Branch `arena/656a0e21-school-connect-4`, pushed through `21201fa`. PR #168 open: https://github.com/cxxa4673-ux/School-Connect-4/pull/168
- `zz-test` doc trashed.
- Standalone browser fallback (user-side zip export with `_index.csv` + README per year): `exports/jee-images/jee-images-downloader.html`
- Source banks: `data/question-banks/jee-main-pyq-examgoal/{physics,chemistry,mathematics}.json` (15,221 Qs; audit: 9,271 image occurrences / 24 years / 174 papers; 97 SVGs).

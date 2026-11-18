# Shipped PYQ bank audit — mechanical checks

## Result: not verified as correct

The script `scripts/pyq_migration/audit_shipped_banks.py` examined each of the **54,348 question records** in the 17 banks registered for installation. This was an automated structural scan, **not** a human reading of every question, independent solving, official-key comparison, source-paper completeness comparison, or visual inspection of diagrams. It cannot establish whether a question, option, answer, solution, or figure is scientifically correct or complete.

| Check | Result |
| --- | --- |
| Missing/duplicate ID within a bank | 0 flagged |
| Duplicate IDs between registered banks | 0 |
| Empty question text, missing/blank options, invalid stored answer index/number, unknown type | 0 flagged by the script |
| Same normalized option text repeated | 145 questions flagged for review after the inequality repair |
| No explanation text | 322 questions (4 AP EAPCET, 286 COMEDK, 32 GUJCET) |
| Local image references | 11,484 references checked for file existence and nonzero size; none flagged missing or empty |
| External/other image references | 11,549 references in 5,765 questions: reachability and visual content **not checked** |

A repeated option is a review lead, not necessarily proof of a source error: the original paper may itself have duplicate options. In 30 questions the exact text of the stored correct option also appears in another option; the selectable answers are then ambiguous even if the stored index is valid. Examples: `wbjee-pyq-2011-chem-0078` has options B and C both `-30.6 eV`; `wbjee-pyq-2020-chem-0067` repeats the same value in A and D. Do not replace any option without consulting a trustworthy source.

## Additional known source omissions

KCET PCM has 1,614 published questions versus 1,620 source rows in the independent upstream audit; three missing source rows lacked keys and three had multiple source answers. Five source rows contain markup that the parser discarded. Six source image URLs remain unresolved because downloads failed in this environment. For details and recovery limitations see `KCET-status.md` and `kcet-upstream-audit.json`. GUJCET's manifest also states that missing keys and obvious missing figures were excluded, and images from that source are unavailable.

## Image and answer limits

The image scan recognizes Markdown and HTML image tags; it can miss nonstandard markup or figures already dropped by a source conversion. Existence and nonzero size do not prove an image is valid, readable, appropriate to the question, or visually correct. External image hosts cannot be directly fetched from this environment, so they were not checked for reachability. The separate `npm run check:question-assets` check passed for recognized references in all repository JSON files: local paths exist and remote hosts are allowlisted; it does not verify external image availability or image content.

Stored answer indices in range do not mean answers are correct. The scan cannot decide whether values, formulae, option ordering, diagram placement or explanations match official papers. Source coverage, true question numbering, production installation and student rendering require further independent verification.

## Detailed results and reproduction

- Per-bank counts: `shipped-bank-mechanical-audit.json`.
- Flagged bank/question IDs: `shipped-bank-mechanical-findings.csv`. Each row is one flag; external-image flags do not mean the image is broken.
- Re-run: `python scripts/pyq_migration/audit_shipped_banks.py`.

A subsequent source-backed inequality repair restored truncated text in 60 fields across 59 questions. See `prj3-source-reconciliation.md` for the changes and remaining limits. These reports cover shipped installer data, not separately uploaded Drive archives.

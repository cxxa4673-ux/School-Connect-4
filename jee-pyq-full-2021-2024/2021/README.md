# JEE Main 2021 shift-wise question bank

This directory contains every JEE Main 2021 shift available in the project's Google Drive source folder.

## Format

Each shift is one combined JSON file named `2021-<month>-<day>-shift-<1|2>.json`. Questions remain in paper order: Physics (30), Chemistry (30), then Mathematics (30). Correct option indices are zero-based. Section-B numerical questions use four options for compatibility with the existing CBT schema; the official numerical answer is the keyed option.

## Coverage

- 25 source shifts
- 2,247 usable questions
- 750 Physics, 750 Chemistry, and 747 Mathematics questions
- 216 image-backed questions
- 23 shifts contain 90 usable questions
- 18 March Shift 1 contains 89; 18 March Shift 2 contains 88

Three source rows are intentionally absent rather than assigned an invented answer:

- 18 March Shift 1 — Mathematics Section B Q10: the available source does not provide a recoverable keyed question/solution row.
- 18 March Shift 2 — Mathematics Section B Q8: marked `BONUS` in the source solution, with no unique answer to key.
- 18 March Shift 2 — Mathematics Section B Q10: the available source does not provide a recoverable keyed question/solution row.

## Provenance and images

The primary sources are the shift-wise question-and-solution PDFs in Google Drive folder `Jee Mains Pyq`. The earlier curated School-Connect transcription is retained where available; missing rows were recovered directly from those PDFs. Image-only July papers were OCR-indexed, but OCR is not treated as authoritative for visual option ordering. Such rows link to a rendered source page so the exact statement, formulae, diagrams, and A–D layout remain visible.

Assets are stored in:

```text
Google Drive / Used PYQ Images / JEE Mains / 2021
```

The public `/file/d/<id>/view` link is stored in `imageUrl`. Options that cannot be represented reliably as plain text explicitly direct the reader to that attached source image.

## Quality rules

- One complete shift per file; subjects are never split into separate deliverables.
- Officially bonus/unrecoverable rows are documented and omitted, not fabricated.
- Required fields, option count, answer bounds, subject/year/shift consistency, duplicate text, private extraction fields, image URL shape, and placeholder/image consistency are validated.
- PDF private-use glyphs and extraction-only fields are removed before shipping.
- Worked-solution text is preserved from the source; visual notation is backed by the source image where plain-text extraction is incomplete.

Run validation with:

```bash
node scripts/validate-jee-2021-question-bank.mjs
```

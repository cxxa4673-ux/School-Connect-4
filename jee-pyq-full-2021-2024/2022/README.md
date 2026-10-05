# JEE Main 2022 shift-wise question bank

This directory contains the complete set of JEE Main 2022 source papers available in the project's Google Drive source folder.

## File convention

One exam shift is stored in one JSON file:

```text
2022-<month>-<day>-shift-<1|2>.json
```

Each file keeps the paper in official order:

1. Physics — Section A (20) + Section B (10)
2. Chemistry — Section A (20) + Section B (10)
3. Mathematics — Section A (20) + Section B (10)

Section B numerical questions are represented with four options so they remain compatible with the current question-bank and CBT schema. The official numerical answer is always the keyed option.

## Coverage

- 21 source shifts
- 1,890 source questions
- 630 Physics questions
- 630 Chemistry questions
- 630 Mathematics questions
- 69 questions carry a Drive-hosted source image because a graph, circuit, chemical structure, or mathematical notation cannot be represented faithfully by extracted plain text alone

The following three questions are explicitly preserved with `answerStatus: "DROP"` and `correctOptionIndex: -1`, so no correct answer is fabricated:

- 24 June Shift 1 — Mathematics Q18
- 26 June Shift 1 — Mathematics Q10
- 29 June Shift 2 — Mathematics Q11

All 21 shifts contain all 90 source questions. The 29 June Shift 2 Section-B data-error question is likewise preserved as DROP.

## Image storage

Question assets are stored at:

```text
Google Drive / Used PYQ Images / JEE Mains / 2022
```

The JSON stores the corresponding Google Drive `/file/d/<id>/view` URL in `imageUrl`. Empty visual options are represented as `Option A/B/C/D — see attached question image`; the attached crop preserves the original source notation and official option layout.

## Source and quality rules

- Source: shift-wise question-and-solution PDFs in Google Drive folder `Jee Mains Pyq`.
- Correct option indices are zero-based (`A=0`, `B=1`, `C=2`, `D=3`).
- No answer is invented for an officially dropped question.
- Clipped answer labels were restored only where the worked solution explicitly gives the result.
- PDF symbol-font characters were converted to Unicode before transcription.
- Each JSON file is validated for required fields, option count, answer-index bounds, subject counts, shift/year consistency, image URL shape, duplicate question text, and placeholder/image consistency.

Run validation with:

```bash
node scripts/validate-jee-2022-question-bank.mjs
```

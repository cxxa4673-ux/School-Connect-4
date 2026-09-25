# Classes 9-12: board-exam pattern books

The instruction: *"9,10,11,12 ka book board ke points of view se banao, PCMB me
kuch bhi miss mat karo, bich-bich me questions dena jaise NCERT deta hai, aur
practice questions bhi usi point of view se."*  This is how that is built.

## 1. What a board book needs (read from the 2025-26 papers)

| Paper | Sections (CBSE 2025-26) | Total |
|-------|------------------------|-------|
| Class 10 Science | A 20x1 MCQ, B 6x2, C 7x3, D 3x5, E 3x4 case-based | 80 (+20 internal) |
| Class 10 Maths | A 20x1, B 5x2, C 6x3, D 4x5, E 3x4 case | 80 (+20) |
| Class 10 SST | as Maths + F map (3-5 marks) | 80 (+20) |
| Class 12 Physics / Chemistry / Biology | A 16x1, B 5x2, C 7x3, D 2x4 case, E 3x5 | 70 (+30 practical) |
| Class 12 Maths | A 20x1 (18 MCQ + 2 assertion-reason), B 5x2, C 6x3, D 4x5, E 3x4 case | 80 (+20) |

Common design points used: competency-based questions carry about 30-50%,
internal choice ("OR") appears in roughly a third of the questions, marks are
printed against every question, and case/source-based units have 1+1+2 sub-parts.

## 2. What the generator now produces per chapter (classes 9-12)

`board_practice.py` + `board_lib.py` rewrite each chapter's practice set into a
board-shaped set (the chapter's own question bank is preserved in `ch["bank"]`,
so re-runs are stable):

    A  Objective        6 questions, 1 mark  (existing MCQs + kathan-based +
                                             assertion-reason + fill-in-blank + one-word)
    B  Ati laghu uttar  4 questions, 2 marks
    C  Laghu uttar      4 questions, 3 marks (new three-mark questions, never a
                                             repeat of section B)
    D  Deergh uttar     2 questions, 5 marks (from the chapter's own headings)
    E  Case-based       1 unit of 4 marks with (i) 1 + (ii) 1 + (iii) 2 sub-parts
    F  Map (SST only)   1 question, 3 marks

Every question prints its marks `(3)`, section headings carry `[4 x 3 = 12]`,
every set ends with **Board ki drishti se** (pattern, important words, common
mistakes) and every answer goes to the chapter answer key.

## 3. In-text questions (all classes 1-12)

`intext_insert.py` puts 2-3 **Path-prashn** boxes inside every chapter, after the
paragraphs that taught the answer - the NCERT habit:

    Path-prashn 1.1
    Q1. ... - ise apne shabdon me samjhao.
    Q2. Kyun? Kaaran ke saath batao.
    Q3. "redox" ka arth likho aur ek udaharan do.

Answers are printed in the chapter's answer key.  1,164 chapters, 3,394 boxes.

## 4. End matter - every class 9-12 book

`sample_paper.py` adds two real chapters to the book:

* **Sample Question Paper (board pattern)** - full-length paper (80 marks for
  9/10 and Maths/English, 70 for 11/12 PCMB), built from the chapters' own
  question banks, with the complete answer key. 24 books, average 75 marks.
* **Revision Sheet aur Exam Tips** - chapter-wise important points, the full
  word/term list and last-week exam advice.

## 5. Colour and type (restrained, like a good publication)

* One accent colour per box kind, pastel fill + a 3.6 pt colour strip:
  in-text questions navy, activity amber, remember green, case-based slate,
  board tips amber-brown, word bank blue.
* Marks labels in a small maroon `(3)` right-aligned; section headings navy.
* Body text unchanged (Times 10.5/12.5, headings in the sans face) - the page
  stays calm; colour only marks *what kind of thing* the block is.

## 6. Rebuild + checks

```
python3 scripts/bookgen/rebuild_all.py     # generators -> board -> sample paper -> in-text -> art -> 44 + 26 PDFs
python3 scripts/bookgen/qa_layout.py       # 69 books - 0 layout problems
python3 scripts/bookgen/review_all.py      # 69 books / 1,164 chapters / 4,164 pages - 0 problems
```

Class 9-12 practice sets: 407 chapter sets (24 of them full sample papers),
average 36 marks per chapter set. Dependencies live in
`scripts/bookgen/requirements.txt`; `rebuild_all.py` installs them on the first
run of a fresh sandbox.

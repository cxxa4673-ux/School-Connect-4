# School-Connect Book Series - Review Report

**Taareekh:** 2026 | **Series:** School-Connect Books (First edition)

## 1. Summary

| Cheez | Ginti |
|---|---|
| Books (class + subject) | **69** |
| Chapters / units | **1,116** |
| Total pages (A4 print-ready PDF) | **2,741** |
| Review me mile problems | **0** |

Har book: cover page, "is kitaab ko kaise padhein", suchi (contents), adhyay (concept + solved example +
NCERT-style in-text sawaal + activity + naye shabd + abhyas A/B/C/D + "yaad rakho"), aur Ant me glossary.

## 2. Kya-kya check kiya gaya (automated review)

1. **Manifest vs files:** har book me manifest ke chapters = folder ke `ch*.json` files. ✓
2. **Har chapter file:** cp1252-safe (koi aisa akshar nahi jo print na ho sake). ✓
3. **Placeholder answers:** pehle 1,815 jagah "Accept correct" jaise placeholder the - sabko asli
   model-answer se badal diya (word-arth lookup + paath ke bindu se). Ab **0** placeholder. ✓
4. **Stale/parked files:** 13 purani `stale-*.json` files hatayi gayi. ✓
5. **Cover art:** saare 69 books ki cover image maujood hai (4 missing thi - nayi bani/hindi-cover se jodi). ✓
6. **Chapter numbering:** har book me 1..N kram me. ✓
7. **Duplicate chapter titles:** kahin nahi. ✓
8. **PDF page count + TOC:** har book ka suchi (contents) page chapters ke saath match karta hai. ✓
9. **Thin books expand:** Class 9 Maths 8 → **12 adhyay**, Class 9 English 8 → **12 units** (nayi chapters +
   solved examples + abhyas). ✓

## 3. Inventory (class-wise)

| class1/english | English | 18 | 46 |
| class1/extra | Fun & Skills (GK + Drawing + Rhymes + Computers) | 4 | 15 |
| class1/hindi | Hindi | 23 | 50 |
| class1/maths | Mathematics | 13 | 40 |
| class1/school-extra | School Subjects (GK, Computer, Art, Health) | 26 | 56 |
| class2/english | English | 20 | 45 |
| class2/hindi | Hindi | 15 | 34 |
| class2/maths | Mathematics | 15 | 42 |
| class2/school-extra | School Subjects (GK, Computer, Art, Health) | 23 | 50 |
| class3/english | English | 20 | 46 |
| class3/evs | EVS | 24 | 52 |
| class3/hindi | Hindi | 18 | 40 |
| class3/maths | Mathematics | 14 | 34 |
| class3/school-extra | School Subjects (GK, Computer, Art, Health) | 22 | 48 |
| class4/english | English | 20 | 44 |
| class4/evs | EVS | 27 | 58 |
| class4/hindi | Hindi | 14 | 32 |
| class4/maths | Mathematics | 14 | 32 |
| class4/school-extra | School Subjects (GK, Computer, Art, Health) | 20 | 44 |
| class5/english | English | 20 | 44 |
| class5/evs | EVS | 22 | 48 |
| class5/hindi | Hindi | 18 | 40 |
| class5/maths | Mathematics | 14 | 32 |
| class5/school-extra | School Subjects (GK, Computer, Art, Health) | 20 | 44 |
| class6/english | English | 18 | 41 |
| class6/hindi | Hindi | 13 | 30 |
| class6/maths | Mathematics | 10 | 24 |
| class6/sanskrit | Sanskrit | 15 | 34 |
| class6/school-extra | School Subjects (GK, Computer, Art, Health) | 25 | 54 |
| class6/science | Science | 12 | 29 |
| class6/sst | Social Science | 14 | 32 |
| class7/english | English | 15 | 34 |
| class7/hindi | Hindi | 13 | 30 |
| class7/maths | Mathematics | 15 | 34 |
| class7/sanskrit | Sanskrit | 15 | 34 |
| class7/school-extra | School Subjects (GK, Computer, Art, Health) | 23 | 50 |
| class7/science | Science | 12 | 28 |
| class7/sst | Social Science | 8 | 20 |
| class8/english | English | 15 | 34 |
| class8/hindi | Hindi | 13 | 30 |
| class8/maths | Mathematics | 14 | 32 |
| class8/sanskrit | Sanskrit | 15 | 34 |
| class8/school-extra | School Subjects (GK, Computer, Art, Health) | 20 | 44 |
| class8/science | Science | 13 | 30 |
| class8/sst | Social Science | 15 | 34 |
| class9/english | English | 12 | 28 |
| class9/hindi | Hindi | 22 | 48 |
| class9/maths | Mathematics | 12 | 36 |
| class9/school-extra | School Subjects (GK, Computer, Art, Health) | 18 | 40 |
| class9/science | Science | 13 | 43 |
| class9/sst | Social Science | 16 | 43 |
| class10/english | English | 20 | 64 |
| class10/hindi | Hindi | 20 | 44 |
| class10/maths | Mathematics | 14 | 46 |
| class10/school-extra | School Subjects (GK, Computer, Art, Health) | 17 | 38 |
| class10/science | Science | 13 | 44 |
| class10/sst | Social Science | 22 | 49 |
| class11/biology | Biology | 19 | 52 |
| class11/chemistry | Chemistry | 9 | 31 |
| class11/english | English | 16 | 37 |
| class11/maths | Mathematics | 16 | 51 |
| class11/physics | Physics | 14 | 46 |
| class11/school-extra | School Subjects | 10 | 34 |
| class12/biology | Biology | 13 | 43 |
| class12/chemistry | Chemistry | 10 | 34 |
| class12/english | English | 16 | 40 |
| class12/maths | Mathematics | 13 | 43 |
| class12/physics | Physics | 14 | 45 |
| class12/school-extra | School Subjects | 10 | 34 |

## 4. Design decisions (jo maine liye)

- **Bhasha:** Hinglish (English + roman Hindi) - kyunki PDF engine devanagari font ke bina chalta hai.
  Hindi/Sanskrit books bhi **roman lipi** me hain (uchcharan ke saath), taaki har device par saaf print ho.
- **Har chapter ka pattern:** lead → concept points → solved example/table → "Socho aur batao" (in-text
  sawaal, NCERT style) → activity → naye shabd → Abhyas (MCQ + chhote + bade + sochne wale sawaal) →
  "Yaad rakho" tip. Ye pattern sab classes me ek jaisa hai - bachche ko structure yaad ho jaata hai.
- **Class 10-12:** board/exam style - solved numericals, definitions, aur long-answer practice.
- **Class 1-5:** bada font, chhoti lines, khel/activity aur drawing-rhyme units.
- **Images:** har book ka apna cover illustration; chapters me tables, diagrams (shapes, clock,
  numberline, objects) aur activity-based figures. Photo-real images jaan-boojh kar avoid kiye (print
  me saaf aaye aur file size kam rahe).

## 5. Aage kya (optional upgrades)

1. Devanagari font embed karke Hindi/Sanskrit books me asli lipi (agar chaaho to).
2. Har chapter me ek photo/illustration add karna (abhi diagram + table based hain).
3. School ke naam/logo ke saath personalised cover.
4. Answer-key alag booklet ke roop me (abhi chapter ke ant me hai).

## 6. Board-exam build (latest full run)

Poori series dobara bani hai — board POV, in-text questions, exam pack, topic-wise Vistaar
aur textbook-depth layer ke saath:

| Cheez | Kitna |
|-------|-------|
| Books | 69 (class 1-12) + 26 Devanagari edition |
| Chapters | 1,136 + 20 board exam packs (bx99) |
| Pages | 3,664 (PDF) |
| Layout problems (qa_layout) | **0** |
| Content problems (review_all) | **0** |
| In-text questions (in-text boxes) | 3,442 sawaal, 771 chapters me |
| Board chapters (9-12) | 359; assertion-reason 358, case-based 358, numericals 129 |
| Vistaar (topic-wise samajh, PCMB 11-12) | 108 chapters, 690 topic |
| Board exam packs | 20 (2 abhyas prashn-patra + marking scheme + revision sheet) |
| Hand-authored board blocks | 304 chapters (focus / mistakes / formula / revision / pyq) |
| Depth packs (full derivation + solved example) | class 12 Physics ch01-ch02 (aur aage badh rahe hain) |

Sample pages: `docs/assets/samples/` me char page dekh sakte ho —
board focus box, assertion-reason, Vistaar aur hal kiya hua prashn.

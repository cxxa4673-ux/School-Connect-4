# Books Plan — Class 1 se 12 tak (School-Connect Book Studio)

> **Sample ban chuka hai:** `books/class10/science/ch01-chemical-reactions-and-equations.pdf`
> (8 pages — cover, contents, theory, 4 vector diagrams, activity/example/trap boxes,
> exercises, answer key, glossary). Engine: `scripts/bookgen/bookgen.py`,
> chapter JSON: `books/class10/science/ch01-*.json`.

## 1. Ek "asli book jaisa" chapter me kya hota hai

| Hissa | Detail |
| --- | --- |
| Cover + contents | Book series, class, subject, chapter naam, index |
| Chapter opener | Learning goals + intro (aasan bhasha) |
| Theory | Headings/sub-headings, definitions, laws, formulas, NCERT-aligned points |
| Boxes | **Activity**, **Solved example**, **Did you know?**, **Common mistake (trap)** |
| Diagrams | Vector figures jo code se bante hain — labels 100% sahi (flow-chart, reaction types, redox, energy profile, geometry, circuit, human body parts etc.) |
| Illustration | AI-generated art jahan photo-jaisi cheez chahiye (cover, festival, plant, machine) |
| Table | Comparison / terminology / data table |
| Summary | 5–8 revision points |
| Exercises | MCQ + short + long + numerical (HOTS) |
| Answer key + glossary | Har chapter ke saath |

## 2. Language & style

* Default: **simple English + Hinglish tone** (jaise sample chapter me hai) — technical terms English me, samjhaana Hinglish me.
* Chahiye to: **full English**, **full Hindi**, ya **Bengali** version bhi bana sakte hain (same content JSON, sirf text badalta hai).
* Class 1–5: bada font, zyada illustrations, chhote sentences, activity-based.
* Class 11–12: theory + derivations + formula boxes + JEE/NEET-level exercises (yahan humara pehle se bana JEE mind-map kaam kaam aayega).

## 3. Poora 1–12 set (kitni books)

| Class | Subjects (books) | Approx chapters/books |
| --- | --- | --- |
| 1–2 | Maths, English, Hindi, EVS/GK | 10–15 each |
| 3–5 | Maths, English, Hindi, EVS, GK | 12–18 each |
| 6–8 | Maths, Science, English, Hindi, Social Science (Hist/Geo/Civics) | 10–20 |
| 9–10 | Maths, Science, English, Hindi, Social Science | 10–16 |
| 11–12 | Physics, Chemistry, Maths, Biology, English, CS/IP | 8–16 |

Kul milakar ~55–70 books / ~1000+ chapters — is liye rollout **class-wise, book-wise** hoga (ek saath sab nahi).
Ek chapter = ek generation cycle (content JSON + diagrams + PDF). Ek book (12–15 chapters) ka ek batch.

## 4. Rollout order (proposal)

1. **Pilot:** Class 10 Science (sample ready → feedback lo, phir baaki 12 chapters).
2. Class 9 Science + Class 10 Maths.
3. Class 11–12 PCMB (mind-map wala kaam plus theory books).
4. Class 6–8 Science + Maths.
5. Class 1–5 (illustration-heavy set).
6. English / Hindi / Social Science books.

## 5. Website integration (baad me)

* Har book ka PDF + chapter list `books/` folder me rehta hai, is liye baad me
  app me "Library → Books" section se serve kiya ja sakta hai (same pattern jaise
  mind maps aur study content ka hai).
* Option: chapter list se seedha us chapter ka mind map / flashcards bhi linked ho
  jaaye (jo pehle se bana hua hai).

## 6. Legal / honesty note

* Ye **original wording** hai: syllabus NCERT ka, par text hum likhte hain (NCERT ki
  lines copy nahi hoti) — is liye publish/print safe hai.
* AI illustrations "asli photo" nahi hoti — jahan exact label/diagram chahiye wahan
  hum code se vector diagram banate hain (labels kabhi galat nahi honge).

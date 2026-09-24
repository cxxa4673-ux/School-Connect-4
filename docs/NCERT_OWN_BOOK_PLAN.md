# NCERT base lekar apni book — plan, method aur care points

> **Haan, ho sakta hai — aur do sample ban chuke hain:**
> * Primary (Class 1) style: `books/class1/maths/ch01-shapes-and-space.pdf` — 5 pages, bade akshar, rangeen chitra, khel-activity, colouring page, maa-baap ke liye jawab.
> * Middle (Class 10) style: `books/class10/science/ch01-chemical-reactions-and-equations.pdf` — 8 pages, theory + 4 diagrams + exercises + answer key.
>
> Engine: `scripts/bookgen/bookgen.py` · chapter JSON: `books/<class>/<subject>/<chapter>.json` · plan: `docs/BOOKS_PLAN.md`

---

## 1. NCERT ko base kaise use karenge (aur legal baat)

| Kya lenge NCERT se | Kya nahi lenge |
| --- | --- |
| **Chapter list aur order** (same class, same subject, same chapter naam, same topic sequence) | NCERT ki **text lines** (word-to-word copy nahi) |
| Topic ke andar ka **scope** (kya-kya cover hona chahiye) | NCERT ke **exercises ke exact questions** |
| Class-wise **difficulty level** ka andaz | NCERT ke **images/charts** |

Iska matlab: humari book **"NCERT syllabus par aadharit"** hogi, par explanation, examples, activities, questions, diagrams aur illustrations **humari original** hongi. Is liye ye print/publish/brand karne layak hai (aur book me line lagegi: *"NCERT syllabus par aadharit — apni samajh ke liye likhi gayi book"*).

## 2. Method — har chapter kaise banega (6 step)

1. **Syllabus map:** NCERT textbook list se chapter naam + topic list nikalna (chapter numbering same rahegi).
2. **Chapter outline:** learning outcomes + concept sequence + examples + activities + question ladder (yaad karna → samajhna → lagana → sochne wale HOTS).
3. **Content JSON:** har section ko block me likhna — heading, paragraph, box (activity/example/fact/trap), table, diagram, exercise, answer key.
4. **Visuals:** (a) **diagrams code se vector me** — labels 100% sahi (flow chart, geometry, circuit, plant/animal parts, graphs); (b) **illustrations AI se** — cover, story scene, festival, machine, cartoon characters.
5. **Build + auto-check:** `python3 scripts/bookgen/bookgen.py …` — engine khud batata hai agar koi line page se bahar gayi ya do lines overlap hui (Class 1 sample me isi check ne ek label clash pakda tha, fix kar diya).
6. **Answer key + teacher/parent page + review:** har chapter ke end me jawab, aur glossary; phir 2-3 bachchon se test karke v1.1.

## 3. Banate samay kin-kin baaton ka dhyan (care points)

**Bhasha aur level**
1. Age-appropriate wording — Class 1–2: 1 line me 1 baat, 6–10 shabd; Class 6–8: 12–15 shabd; Class 11–12: exam-style precise.
2. Har chapter me **learning outcomes** (bachcha kya seekhega) aur end me **"main samajh gaya / thoda aur chahiye"** self-check.
3. Technical terms NCERT wale hi rahenge (warna aage exam me dikkat hoti hai) — par samjhaana aasan Hinglish me.

**Bachchon ki pasand**
4. Class 1–5: **bade akshar (14–16pt)**, ek page par kam text, zyada chitra, colouring page, "dhoondo-gino-banao" activities, mazedaar facts, ek **mascot** (har book me wahi character).
5. Class 6–10: real-life se jodne wale examples (cricket, khana, phone, cricket ball), "sochne wala" sawaal, activity jo ghar ki cheezon se ho.
6. Class 11–12: formula boxes, derivations easy bhasha me, JEE/NEET-style practice + NCERT-level, traps highlighted.
7. Inclusive visuals — ladke-ladki dono, alag-alag kshetra/pahiraava, divyang bachche bhi dikhein; koi dar wala ya unsafe scene nahi.

**Sahi-pan (accuracy)**
8. Facts check: har chapter me alag se verify pass (especially diagrams, numbers, chemical formulas, dates).
9. **Maths ka jawab khud verify** hoga (answer key galat nahi jaani chahiye).
10. Illustrations AI ki hain — jahan exact label/measurement chahiye, wahan **vector diagram** (machine-drawn) hi use hoga.

**Design / printing**
11. Page par bheed nahi: heading → 2-3 paragraph → box → diagram; har chapter page-break se shuru.
12. Print-safe rang (safed background par kaali/dark text, CMYK-friendly pastels), A4, page numbers, contents, index.
13. Colour contrast aur font size minimum maintain (padhne me aankh na dukhe).

**Process**
14. Har chapter ek JSON = version control friendly; kisi bhi chapter ko ek chapter dobara generate kar sakte hain (poore book ko nahi).
15. Review loop: 3 bachche + 1 teacher ka feedback → jo page boring lage usko dobara likhna → v1.1.

## 4. Series design (look ek jaisa rahe)

| Band | Font | Rang | Har chapter me |
| --- | --- | --- | --- |
| Class 1–5 | Bada sans (14–16pt) | Bright, playful (subject-wise colour) | Story intro, illustration, activity, colouring, 5–6 sawaal |
| Class 6–8 | 12–13pt | Sober + bright accents | Real-life connect, diagram, table, 8–10 sawaal |
| Class 9–10 | 11–12pt | Clean exam-ready | Theory + solved examples + traps + 12 sawaal |
| Class 11–12 | 10.5–11.5pt | Minimal, formula-first | Derivation + formula box + JEE-level practice |

## 5. Rollout (mere hisaab se)

1. **Class 1–5 series** pehle — yahan illustration ka jaadu sabse zyada chalta hai (5 books × ~15 chapters).
2. **Class 6–8 Science + Maths**.
3. **Class 9–10 Science + Maths** (sample ready hai).
4. **Class 11–12 PCMB** — yahan humara pehle se bana JEE mind-map reading kaam kaam aayega (same chapter ke theory + formula boxes).
5. Baaki subjects (English/Hindi/SST) — same format.

Har book ke saath website integration: PDF + chapter list, aur har chapter ka link us chapter ke mind map / flashcards se (jo pehle se system me hai).

## 6. Tumse sirf 2 cheezein chahiye

1. **Pehla set kaunsa?** (mera default: **Class 1–5 primary series**, kyunki wahan illustration sabse zyada chalega)
2. **Bhasha:** English + Hinglish (jaise dono sample me hai) ya full Hindi?

Uske baad main book-wise batch me banata rahunga — har chapter ke saath diagram/illustration, aur har build par layout + answer-key check.

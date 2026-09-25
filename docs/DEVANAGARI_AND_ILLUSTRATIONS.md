# Devanagari edition + chapter illustrations (upgrades a & b)

Ye report do kaam ki hai jo user ne chune the:

* **(b) Devanagari** — Hindi / Sanskrit / school-subject books ab **asli Devanagari**
  me hain (embedded font, proper shaping). Roman me sirf wahi cheezein hain jo
  English gloss hain (jaise "शब्द | moon").
* **(a) Chapter illustrations** — AI-generated, textbook-style illustrations ka
  pehla set (10 tasveerein, 22 chapters) books ke andar lag gaya hai; agla set
  har turn me judta jaayega (image generation ki limit per turn 10 hai).

## 1. Devanagari — kaise kiya (method)

| step | tool | kya karta hai |
|---|---|---|
| roman → Devanagari | `scripts/bookgen/deva.py` + `deva_dict.py` | rule engine + Hindi frequency model (wordfreq) se spelling chunta hai; 5,700+ override dictionary |
| review loop | `scripts/bookgen/deva_review.py` | har distinct word ka output + "margin" (model confident nahi to `!`/`?`) — isi se 5 pass me dictionary bani |
| font | `books/assets/fonts/Mukta-*.ttf` (OFL, licence file shaamil) | Hindi/Sanskrit ke liye textbook-jaisa OpenType font |
| shaping | `scripts/bookgen/ttfpdf.py` + `uharfbuzz` | matra, half-letter, reph, conjunct — HarfBuzz se asli glyph shaping |
| PDF | `bookgen.py` (patch) | Identity-H glyph embedding, **per-glyph positioning** (marks/reph exact jagah), font subset (fontTools) + ToUnicode CMap |
| build | `scripts/bookgen/deva_books.py` | manifest + chapter JSON → transliterated scratch JSON → PDF (wahi layout engine) |
| QA | `qa_layout.py`, `review_all.py` | right-margin overflow, text overlap, font embedding, page count |

Kyunki pehle jo roman spelling thi wo **inherent vowel chhupati hai** ("karta" =
करता ya कर्ता?), isliye har word ke liye saare jaayaz readings banakar unhe
`wordfreq` ke Hindi model se score kiya jaata hai — aur jo word model tay nahi kar
paata, wo `deva_review.py` ki list me aata hai aur dictionary me chala jaata hai.
Is tarah pass **reproducible** hai: koi bhi shabd dobara aaye to wahi output milega.

## 2. Coverage (25 books — sab Devanagari)

* Hindi: class 1–10 (Rimjhim 1–5, Veena 3, Malhar 6–8, Kshitij/Kritika 9–10) — 179 chapters
* Sanskrit: class 6–8 (Deepakam) — 45 chapters
* School Subjects (GK / Computer / Art / Health): class 1–12 — 232 units
* English subjects (English, Maths, Science, SST, Physics, Chemistry, Biology) **jaan-boojh kar roman me** — unki bhasha hi English hai.

## 3. Illustrations (a)

* `books/assets/illus/` — 10 tasveerein (monkey, elephant, lion & mouse, crow,
  squirrel, parrot & peacock, cat & dog, butterfly & bee, farm animals, pond life)
* `scripts/bookgen/illus_insert.py` — title/lead/paragraph se match karke sahi
  chapter me daalta hai ("Mittu and the Yellow Mango" → bandar+gilhari wali tasveer;
  "Hathi Challam Challam" → hathi). Sirf title-match wale chapters ko tasveer
  milti hai, isliye galat jagah picture nahi jaati.
* Ab tak 22 chapters — Hindi, English aur EVS ki kahani/kavita wali books me.
* Tasveerein **book ke andar** hi banti hain (jpg), aur Devanagari pass unke
  caption bhi translate kar deta hai ("Bandar aur gilhari - ped par mazedaar khel."
  → "बंदर और गिलहरी - पेड़ पर मज़ेदार खेल।").

## 4. Final QA (is turn ke baad)

* `review_all.py` → **69 books, 1,116 chapters, 2,750 pages, problems 0**
* `qa_layout.py` → **0 layout problems** (right-margin, overlap, cover bleed) — Devanagari roman se lamba hota hai, isliye ye check zaroori tha
* Devanagari fonts har PDF me **embedded subset** hain (ek book ≈ 300–500 kB), ToUnicode CMap bhi — text search/copy chalega

## 5. Poora inventory

| book | chapters | pages | images | script |
|---|---|---|---|---|
| class1/english | 18 | 48 | 5 | roman |
| class1/extra | 4 | 15 | 1 | roman |
| class1/hindi | 23 | 50 | 8 | देवनागरी |
| class1/maths | 13 | 40 | 4 | roman |
| class1/school-extra | 26 | 56 | 1 | देवनागरी |
| class10/english | 20 | 64 | 1 | roman |
| class10/hindi | 20 | 44 | 1 | देवनागरी |
| class10/maths | 14 | 46 | 1 | roman |
| class10/school-extra | 17 | 38 | 1 | देवनागरी |
| class10/science | 13 | 44 | 1 | roman |
| class10/sst | 22 | 49 | 1 | roman |
| class11/biology | 19 | 52 | 1 | roman |
| class11/chemistry | 9 | 31 | 1 | roman |
| class11/english | 16 | 37 | 1 | roman |
| class11/maths | 16 | 51 | 1 | roman |
| class11/physics | 14 | 46 | 1 | roman |
| class11/school-extra | 10 | 34 | 1 | देवनागरी |
| class12/biology | 13 | 43 | 1 | roman |
| class12/chemistry | 10 | 34 | 1 | roman |
| class12/english | 16 | 40 | 1 | roman |
| class12/maths | 13 | 43 | 1 | roman |
| class12/physics | 14 | 45 | 1 | roman |
| class12/school-extra | 10 | 34 | 1 | देवनागरी |
| class2/english | 20 | 45 | 1 | roman |
| class2/hindi | 15 | 34 | 2 | देवनागरी |
| class2/maths | 15 | 42 | 3 | roman |
| class2/school-extra | 23 | 50 | 1 | देवनागरी |
| class3/english | 20 | 50 | 5 | roman |
| class3/evs | 24 | 52 | 1 | roman |
| class3/hindi | 18 | 40 | 1 | देवनागरी |
| class3/maths | 14 | 34 | 2 | roman |
| class3/school-extra | 22 | 48 | 1 | देवनागरी |
| class4/english | 20 | 45 | 2 | roman |
| class4/evs | 27 | 59 | 2 | roman |
| class4/hindi | 14 | 32 | 1 | देवनागरी |
| class4/maths | 14 | 32 | 1 | roman |
| class4/school-extra | 20 | 44 | 1 | देवनागरी |
| class5/english | 20 | 44 | 2 | roman |
| class5/evs | 22 | 48 | 1 | roman |
| class5/hindi | 18 | 40 | 1 | देवनागरी |
| class5/maths | 14 | 32 | 1 | roman |
| class5/school-extra | 20 | 44 | 1 | देवनागरी |
| class6/english | 18 | 42 | 2 | roman |
| class6/hindi | 13 | 30 | 1 | देवनागरी |
| class6/maths | 10 | 24 | 1 | roman |
| class6/sanskrit | 15 | 34 | 1 | देवनागरी |
| class6/school-extra | 25 | 54 | 1 | देवनागरी |
| class6/science | 12 | 29 | 1 | roman |
| class6/sst | 14 | 32 | 1 | roman |
| class7/english | 15 | 34 | 2 | roman |
| class7/hindi | 13 | 30 | 2 | देवनागरी |
| class7/maths | 15 | 34 | 1 | roman |
| class7/sanskrit | 15 | 34 | 1 | देवनागरी |
| class7/school-extra | 23 | 50 | 1 | देवनागरी |
| class7/science | 12 | 28 | 1 | roman |
| class7/sst | 8 | 20 | 1 | roman |
| class8/english | 15 | 34 | 1 | roman |
| class8/hindi | 13 | 30 | 1 | देवनागरी |
| class8/maths | 14 | 32 | 1 | roman |
| class8/sanskrit | 15 | 34 | 1 | देवनागरी |
| class8/school-extra | 20 | 44 | 1 | देवनागरी |
| class8/science | 13 | 30 | 1 | roman |
| class8/sst | 15 | 34 | 1 | roman |
| class9/english | 12 | 28 | 1 | roman |
| class9/hindi | 22 | 48 | 3 | देवनागरी |
| class9/maths | 12 | 36 | 1 | roman |
| class9/school-extra | 18 | 40 | 1 | देवनागरी |
| class9/science | 13 | 43 | 1 | roman |
| class9/sst | 16 | 43 | 1 | roman |

*(Jahan `images` 1 hai wo cover art hai.)*

---

# Update: "jo hindi ka book hai wo hindi me likhe ho" (Hindi-medium books, now fully Hindi)

The Hindi / Sanskrit / school-subject books used to keep English words in Latin
script ("Chuha (mouse) ki kahani").  They are now printed in **Devanagari
throughout** - only deliberate acronyms stay Latin, exactly like a real
Hindi-medium textbook.

## What changed

| # | Change | Where |
|---|--------|-------|
| 1 | `convert_word_hi()` - one word, one decision: dictionary -> glossary -> frozen reading -> acronym -> loan-word spelling | `scripts/bookgen/deva.py` |
| 2 | **Frozen readings** - the Devanagari spelling chosen for every word in the books is written to a data file, so the books never drift and never need the frequency model again | `data/reference/deva-readings.json` (2,229 hi + 352 sa), `make_readings.py` |
| 3 | **Curated correction table** - 1,042 hand-checked spellings (बुद्धि, मेंढक, न्याय, विशेषता, दस्तावेज़, मेल मर्ज, Ctrl, MS Word ...) | `scripts/bookgen/deva_fixups.py` |
| 4 | **English -> Hindi glossary** grown to 1,075 concepts + ~90 spelling rules; plurals resolve to the singular entry (`documents` -> दस्तावेज़) | `scripts/bookgen/deva_english.py` |
| 5 | **Full mode** - meaning-glosses in brackets are dropped when the Hindi word is already printed, English ordinals become 3वाँ / 7वीं, hyphen compounds (`2-step`, `file/folder`) and phone/section letters (क. ख. ग. घ.) are converted | `deva_books.py`, `bookbuild.py` |
| 6 | **Glossary tables** - a शब्द-अर्थ row that only repeats the word is dropped; subject taglines no longer claim "roman lipi" | `deva_books.py`, `content/kit.py` |
| 7 | **Covers & running heads** in Devanagari (विद्यालय विषय, पूर्ण पाठ्यपुस्तक, पहला संस्करण), MCQ options (क) (ख) (ग) | `build_book.py` |

## Quality gate (how the spellings were checked)

Every roman word in the Hindi-medium sources was converted and then scored with
a Hindi frequency model (`wordfreq`): a spelling the model has never seen
(zipf < 2.7) is treated as a suspect.  The first audit flagged 4,377 occurrences;
after the five correction batches it is **1,133 occurrences of 914 distinct
words** - all of them appearing once or twice, and mostly proper nouns
(rabindranath, mesopotamia), technical loanwords (प्रोजेक्टर, फ़र्नीचर) and
rare Hindi words - each one readable in Devanagari.

Left in Latin on purpose (65 distinct tokens): GK, IT, HTML, CPU, MS Word,
Ctrl, DBMS, URL, SQL, WWW, VLOOKUP, COUNTIF, SUMIF, HLOOKUP, LAN, GDP, GNP, NNP,
MRP, HUF, ORS, GAAP, FIFO, HTTPS, GPS, PDF, BMI, DOCX, JPG, IMG, WPM, Wi-Fi,
Google Docs, PowerPoint, Excel, Windows, USB - plus keyboard rows (a s d f j k l),
cell references (A1, B2) and one web address (cybercrime.gov.in).

## Illustrations - second batch (6 more)

| image | goes to (example) |
|-------|-------------------|
| `an-night-owl` | उल्लू रात में - Bagh Aaya Us Raat, Earth Moon and the Sun |
| `kids-play` | खेल का मैदान - Games We Play, Kridam Vayam (Sanskrit) |
| `kids-reading` | पढ़ते बच्चे - Books, Going to Buy a Book |
| `story-swing` | झूला - Swami ki Dadi |
| `story-mango` | पके आम - Aam ka Ped |
| `scene-garden` | स्कूल की बगिया - Abdul in the Garden |

Total: **16 illustrations, 46 picture blocks** inside the chapters (38 from the
automatic matcher + 8 subject pictures drawn earlier for class 1-3 maths).
The pipeline now reads PNG and JPEG, and captions are short, correct Hindi
(झूले पर झूलती बच्ची और दादी।).

## Rebuild & checks (this update)

```
python3 scripts/bookgen/make_readings.py     # freeze spellings
python3 scripts/bookgen/rebuild_all.py       # 70 generators -> illustrations -> 44 + 26 PDFs
python3 scripts/bookgen/qa_layout.py         # 69 books - 0 layout problems
python3 scripts/bookgen/review_all.py        # 69 books / 1,116 chapters / 2,758 pages - 0 problems
```

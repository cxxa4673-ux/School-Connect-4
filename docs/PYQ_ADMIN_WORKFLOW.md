# PYQ authoring workflow (Admin Console → Question Bank)

Ye doc batata hai ki **15,000 JEE Main PYQs** admin panel se kaise load, edit aur
paper-wise publish karne hain — year → exam date → shift, bilkul asli paper jaisa.

---

## 0. Kaun kar sakta hai

Server har route par `requirePlatformAdmin()` chalata hai: JWT ka email
`PLATFORM_ADMIN_EMAILS` allow-list me hona chahiye. Client-side admin flag sirf
dikhawa hai — usse kuch nahi hota. Teacher/institution log platform-wide publish
**nahi** kar sakte (unka path alag hai, neeche section 5).

---

## 1. CSV column reference

Header order maayne nahi rakhta, case bhi nahi. Ye sab aliases chalte hain:

| Column | Aliases | Note |
|---|---|---|
| `questionText` | question, q, statement | zaroori |
| `optionA..optionE` | option1..option5, a, b, c, d | MCQ ke liye 2–5 |
| `correctOption` | answer, correct, key | `A`/`B`/… ya **1-based** number |
| `examType` | exam, paper | e.g. `JEE Main` |
| `subject` | sub | Physics / Chemistry / Mathematics |
| `chapter`, `topic` | — | chapter zaroori |
| `year` | — | 2002–2026 |
| **`shift`** | session, shiftorset, set, slot | **`2025 Jan 22 Shift 1`** — yahi paper ki pehchaan hai |
| `questionType` | type | `single_correct` \| `numerical` \| `assertion_reason` (yahi teen canonical hain — `src/types.ts`) |
| `numericalAnswer` | numerical, nat | Section B ke liye zaroori |
| `numericalTolerance` | tolerance | khaali chhodo to **0.01**; `0` likha to exact match (server explicit 0 ko preserve karta hai) |
| `explanation` | solution, detailed solution | 20,000 chars tak |
| `formulaUsed` | formula | — |
| `keyConcept` | concept | — |
| `tags` | — | `;` ya `,` se alag |
| **`figure`** | image, imageurl, diagram, img | sirf `http(s)://` URL |
| `difficulty` | level | Easy / Medium / Hard |

Diagram wale question me image URL daalo — wo question text me
`[Figure: … — url]` ban kar judta hai aur `Figure-based` tag lag jata hai.
`javascript:` / `data:` URL reject ho jate hain.

---

## 2. Import (idempotent)

Question Bank panel → **Import** card:

* **File chuno** (`.csv` / `.json`, 16 MB tak) ya text paste karo.
* Client parse karta hai, phir **200-question chunks** me server ko bhejta hai —
  progress bar chalta hai. Express ka 10 MB body limit kabhi nahi tootega.
* Har row ka id content ka SHA-256 hash hai (`exam|year|shift|questionText|options`).
  Iska matlab: **wahi file dobara upload karoge to update hoga, duplicate nahi.**
  Response me `inserted` / `updated` / `skipped` alag-alag dikhta hai.
* Ek batch me max 500 questions — 15k ke liye ~75 chunks apne aap chalte hain.

15,000 questions ka realistic plan: shift-wise files banao
(`jee-2025-jan-22-shift-1.csv`, 75 rows each) — ~200 files, ya subject-wise
bade files. Dono chalte hain; dobara chalane par sirf badle hue rows update honge.

---

## 3. Browse / edit / delete

* **Server-side filters:** search (debounced), exam, year, shift, subject, type,
  status (live / withdrawn), "sirf mere". Pagination 50/page — poora bank
  pahunch me hai, sirf newest 100 nahi.
* **Edit** har field ka: text, saare options, correct option, numerical answer +
  tolerance, explanation, formula, concept, tags, year, shift, difficulty,
  subject/chapter/topic, type. MCQ ↔ numerical switch karne par purani key
  saaf ho jati hai.
* **Withdraw** = soft delete (`deleted_at`), attempt history sahi rehti hai.
  **Restore** se wapas aa jata hai.
* **Filtered bulk delete:** jo filter screen par lage hain wahi scope banta hai.
  Bina scope ke bulk delete refuse hota hai (`SCOPE_REQUIRED`). Default mode
  reversible withdraw hai; permanent delete ke liye alag se `DELETE` confirm
  chahiye, aur poore bank ke liye `PURGE` type karna padta hai.

---

## 4. Paper auto-build (75 checkbox ticking khatam)

Test Composer → **PYQ paper auto-build**:

1. Exam + year (+ optional shift) chuno.
2. **Preview** — har shift ka `shift · N Qs` count dikhta hai, kuch publish nahi hota.
3. **Build** — har shift ka ek paper ban jata hai:
   * title: `JEE Main 2025 Jan 22 Shift 1`
   * question order: Physics → Chemistry → Mathematics (asli paper jaisa)
   * marking: +4 / −1 MCQ, +4 / −1 numerical, duration questions se
   * har question ka `test_id` us paper par set ho jata hai
4. Dobara Build chalao to wahi paper refresh hota hai — duplicate paper nahi banta.

Paper student side par PYQ Explorer (year → date → shift) aur normal CBT engine
me aa jata hai.

---

## 4b. Custom PYQ test (year / chapter / topic wise)

Asli shift replay karna ek cheez hai; "2021–2024 ke Rotational Motion ke 30
questions ka test" dusri. Test Composer → **Custom PYQ test banao**:

1. Exam chuno, phir koi bhi filter — **years** (multi-select), **subjects**,
   **chapters**, **topics**, difficulty, question type.
2. Kitne questions chahiye batao (max 200).
3. **Preview** — pool kitna bada hai, kitne chune gaye, aur subject/chapter/year
   ka breakdown. Kuch publish nahi hota.
4. **Custom test banao** — confirm ke baad publish.

Teen baatein jo ise safe rakhti hain:

* **Bina filter ke kaam nahi karega** (`SCOPE_REQUIRED`). Sirf exam dena poore
  bank ka random slice hai, jo kabhi iraada nahi hota — aur 16,000 rows par
  mehnga bhi hai.
* **Original paper nahi tootega.** Shift replay wala route
  `questions.test_id` set karta hai; ye route bilkul nahi — warna jis asli
  shift se question uthaya, wo shift chupchap khaali ho jati. Custom test
  apni alag (answer-key-hatayi hui) copy rakhta hai.
* **Chapters par baant kar chunta hai.** Pool ke pehle N lena ek hi chapter ka
  dhera de deta; round-robin se har chuna hua chapter cover hota hai
  (`spread: false` bhejo to paper order me pehle N).

Id filters + title ka hash hai, isliye Build dobara dabana **refresh** hai,
duplicate nahi. Test `testType: 'Custom PYQ'` ke saath jata hai — Test Series
me apna alag tab, aur PYQ Explorer ki year → date → shift list me ye ghusta
nahi (wahan sirf asli sittings).

---

## 5. Teacher / institution path

Faculty Desk → Question Bank Manager → Bulk upload. Wahi CSV schema (shift,
numerical, figure, tags sab support hai), 16 MB file limit. Upload karne se
pehle **Default year** aur **Default shift / paper** set kar lo — ek sheet =
ek shift. Pehle in donon ke bina parser current year maan leta tha (2019 ka
paper 2026 me chala jata tha) aur shift ki jagah `2026 JEE Main — <teacher ka
naam>` chipka deta tha, jo PYQ Explorer me ek naqli paper jaisa dikhta tha.
Ab bina shift ke rows `Faculty Practice Set` me jaati hain.

Ye path **platform-wide publish nahi karta**, aur iski wajah RLS hai —
`UPSERT_BLOCKED_TABLES` nahi (wo sirf upsert ki jagah UPDATE-phir-INSERT
karwata hai, rokta kuch nahi):

* `question_insert_scoped` (migration 046): teacher sirf **apne naam** ki row
  daal sakta hai (`author_id = auth.uid()`), aur use kisi paper se tabhi jod
  sakta hai jab wo paper uska ya uske institution ka ho. Isse pehle koi bhi
  teacher `test_id` set karke official PYQ paper me question ghusa sakta tha.
* `question_update_scoped` / `question_delete_scoped` (migration 031): sirf
  apni row ya apne institution ke paper ki row.

Platform-wide PYQ content sirf admin console se jata hai (service role, RLS se
upar) — aur wahan pahunchne ke liye email allow-list chahiye.

---

## 6. Security invariants (mat todna)

* **Answer key kabhi `tests.questions` me nahi jati.** Wo row world-readable hai.
  `correctOptionIndex`, `numericalAnswer`, `numericalTolerance`, `explanation`,
  `formulaUsed`, `keyConcept` publish karte waqt strip hote hain; key sirf
  `questions` table me rehti hai jise service role padhta hai (`stripAnswerKey`
  in `src/server/platformContent.ts`, `dataService.stripEmbeddedAnswers`,
  `questionBanks.stripAnswerKey` — teeno ek hi list par).
* Student ko migration 004 ke column grants se hi answer columns nahi milte.
* Search string PostgREST filter syntax ke liye escape hota hai.
* Destructive routes: scope + confirm zaroori, default reversible.
* Rate limit `institutionLimiter` (60s / 30 req) sab platform-content routes par.
* Figure URL sirf http(s).

---

## 7. Pura archive ek baar me (15k questions wala rasta)

Ek-ek shift ki CSV haath se banane ki zaroorat nahi. Jo bhi PYQ archive aapke
paas licensed hai, use importer se guzaar dijiye:

```bash
npm run import:pyq -- --source /path/to/archive --paper-pattern jee-main-75 --csv
```

Output `build/pyq-import/` me jata hai (git-ignored):

* `jee-main_2025-jan-22-shift-1.json` — **ek file per shift**, seedha Admin →
  Question Bank → Bulk import me paste/upload karne layak.
* wahi file `.csv` me bhi, agar `--csv` diya ho.
* `coverage.md` — year → shift table: kitne questions, kitno me solution, kitne
  numerical, kitne figure-based, kitno ka chapter abhi baaki hai.
* `rejected.json` — har chhoda hua question, wajah ke saath.

Zaroori options:

| Option | Kab chahiye |
|---|---|
| `--paper-pattern jee-main-75` | Archive me subject/type column nahi hai, par file ek poora 75-Q NTA paper hai (2021+). `jee-main-90` = 2020–21 style. |
| `--asset-base URL` | Source me image paths relative hain (`assets/q12.png`). Iske bina figure `not exported` mark ho jata hai — kabhi toota hua path student tak nahi jata. |
| `--strip-option-letters` | Options me `"(a) Bulk modulus"` jaisa letter prefix ghusa hua hai. Default OFF hai kyunki `"(A) and (B) only"` asli option text hai. |
| `--chunk 150` | Bahut bada paper — upload ko chhote hisso me tod dega. |
| `--require-solution` | Bina solution wale questions bank me nahi chahiye. |

Do baatein jo isse safe banati hain:

1. **Id wahi stable hash hai jo server banata hai** (`stableQuestionId` in
   `src/server/platformContent.ts`). Sudhri hui archive dobara import karoge to
   rows **update** hongi — paper duplicate nahi hoga.
2. **Jis question ki key nahi padhi gayi, wo reject hota hai** — kabhi chupchap
   "option A" nahi banta. 15,000 rows par yahi farq ek bharosemand bank aur
   galat keys se bhare bank ke beech hai.

Load karne ke baad: Test Composer → **PYQ paper auto-build** (section 4) se har
shift ka attemptable paper ban jayega.

> Licence: kaunsa archive istemal kiya ja sakta hai aur kaunsa nahi, uska
> audit `docs/JEE_PYQ_INVENTORY.md` section 5 me hai. Bina licence wala
> dataset import mat karo.

---

## 8. Ek hi SQL file — seedha Supabase me daalo

Admin panel se 513 questions upload karne ke bajaye, ek file paste karke wahi
result pao:

```bash
npm run build:admin-seed   # → supabase/seed_pyq_admin.sql  (regenerate kabhi bhi)
npm run check:admin-seed   # asli Postgres (PGlite) par chala kar verify karta hai
```

**Chalane ka tarika — 14 chhote parts (recommended)**

Poori file 1.3 MB ki hai, browser ka SQL editor itna bada paste theek se nahi
leta. Isliye `supabase/seed_pyq_admin/` me **numbered parts** hain:

1. `01_admin_and_schema.sql` paste karo → usme **"EDIT THIS ONE LINE"** wali
   line me apna **admin email** daalo → **Run**. (Email sirf isi part me hai.)
2. Phir `02_…`, `03_…` … `14_finish_and_verify.sql` — **number ke order me**,
   ek-ek karke paste karke Run. In me kuch edit nahi karna.
3. Last part me VERIFY queries comment me hain; unhe uncomment karke chala kar
   dekh lo — **#4 ka jawab 0 aana chahiye** (answer key leak check).

Order galat ho gaya to ghabrane ki zaroorat nahi: part 2 se aage har part shuru
me check karta hai ki part 1 chala tha ya nahi, aur nahi chala to **saaf message
ke saath ruk jata hai, kuch likhta nahi**. Har part apna transaction hai aur
dobara chalane par duplicate nahi banata.

**CLI wala tarika (ek hi file)**

```bash
psql "$SUPABASE_DB_URL" -f supabase/seed_pyq_admin.sql
```

**File me kya hai**

| Section | Kya karta hai |
|---|---|
| 0 | Admin account dhoondta hai (`auth.users` → `profiles`). Na mile to **RAISE** karke sab rollback — 513 questions bina maalik ke nahi padte, warna console se edit hi nahi honge. |
| 1 | Jo columns/indexes is build ko chahiye, sab `IF NOT EXISTS`. Filter indexes bhi (exam+year, subject+chapter, topic, type) — inke bina har filter poore bank ka scan hai. |
| 2 | Migration 046 (`question_insert_scoped`) — teacher ab kisi official paper me question nahi ghusa sakta. |
| 3 | 7 PYQ papers → `tests`, bilkul waise jaise Test Composer ka auto-build likhta hai. |
| 4 | 513 questions → `questions`, answer + year + chapter + topic + difficulty + tags ke saath. |
| 5 | Verify karne wali read-only queries (commented) — inme ek answer-key leak check bhi hai jo **0** aana chahiye. |

**Ye "admin ne daala hai" jaisa kyun lagta hai**

* Question id wahi `q_pf_<sha1>` hai jo server khud banata hai. Isliye baad me
  wahi file admin panel se import karoge to rows **update** hongi, duplicate
  nahi banengi.
* `author_id` aapka admin account hai → console me "My uploads" filter kaam
  karta hai, Edit/Withdraw/Restore sab normal.
* `topic` khali ho to chapter bhar deta hai — wahi rule jo import route ka hai,
  taki filter me koi blank bucket na aaye.
* Paper rows ka id, title, order, marking scheme, instructions — sab auto-build
  wale formula se.

**Security**

Answer key (`correct_option_index`, `numerical_answer`, `explanation`,
`formula_used`, `key_concept`) sirf `questions` me jati hai. `tests.questions`
jsonb — jo har student padh sakta hai — usme se ye sab strip hai. `check:admin-seed`
isi ko 22 checks me se ek check karta hai.

**Admin panel ke baaki functions par asar?**

`npm run check:admin-seed` asli Postgres par chala kar ye sab verify karta hai
(36 checks):

| Function | Check |
|---|---|
| Question list / filters | har row me year, chapter, topic, shift bhare hain |
| Edit | id se update exactly 1 row chhuta hai |
| Withdraw → Restore | `deleted_at` set/clear dono kaam karte hain |
| Scoped bulk delete | filter (jaise JEE Main 2025) rows dhundh leta hai |
| "My uploads" | har row ka `author_id` aapka admin id hai |
| Paper auto-build | paper id wahi hash hai → dobara build karne par **refresh**, duplicate nahi |
| Custom PYQ test | har live question chapter/topic facets me dikhta hai |
| Re-import (console se) | wahi `q_pf_` id → rows update hoti hain |
| Student attempt/scoring | har embedded question ka answer `questions` me milta hai |
| `tests.question_count` | trigger chal kar sahi count bharta hai |

> Bank badle (naye papers add ho) to `npm run build:admin-seed` dobara chala kar
> nayi files le lo — purane rows update ho jayenge, duplicate nahi banenge.

---

## 9. Poora 2002–2026 archive kaise chadhega

Abhi bank me sirf **2025 aur 2026 ki 5 shifts (369 JEE questions)** hain, kyunki
free + legally usable source se utna hi mila. Baaki saal ke liye data chahiye —
banaya nahi ja sakta. Jo chahiye wo **ek 24 MB file** hai.

### Ek command

```bash
# 1. wo file apne laptop par download karo (is sandbox se blocked hai)
curl -L -o DataBaseChapters-v007.pkl \
  https://github.com/HostServer001/jee_mains_pyqs_data_base/releases/download/v007/1762787474-DataBaseChapters-v007.pkl

# 2. repo me ek command
npm run pyq:all -- --pkl ./DataBaseChapters-v007.pkl
```

Ye teen step chalata hai aur kisi bhi step ke fail hone par **ruk jata hai**
(aadha archive se SQL banane se accha hai ruk jana):

| Step | Script | Nikalta kya hai |
|---|---|---|
| 1 | `convert_jee_pkl.py` | pickle → har dated shift ki alag JSON. `paperTitle` + `examDate` se year → date → shift milta hai. |
| 2 | `import-pyq-archive.mjs` | admin-console wale shape me upload files + `coverage.md` + `rejected.json` |
| 3 | `build-admin-seed-sql.mjs --from …` | `supabase/seed_pyq_admin/` ke numbered SQL parts |

Phir hamesha ki tarah:

```bash
npm run check:admin-seed     # asli Postgres par chala kar verify
```

…aur parts ko order me paste kar do (section 8).

### Kya guarantee hai, kya nahi

* **Kuch banaya nahi jata.** Jis question ka answer key ya shift padha na ja
  sake, wo `rejected.json` me reason ke saath jata hai — andaaza laga kar bank
  me nahi ghusta.
* Jis question ka sirf **year** pata ho, wo `<year> Shift unknown` paper me
  park hota hai aur tag lagta hai. Wo asli sittings ki list ganda nahi karta,
  par chapter/topic practice me kaam aata hai.
* Pipeline **900 questions / 100 shifts / 2002–2026** par end-to-end test ki
  gayi hai (synthetic archive), aur asli Postgres par chala kar dekha gaya:
  0 answer-key leak, 0 missing answer.

### Dusra rasta — official NTA PDFs

`docs/JEE_PYQ_INVENTORY.md` section 6 me 57 official PDFs ke URL hain
(question paper + official answer key). Unse OCR karke wahi
`npm run import:pyq` pipeline chalti hai. Ye slow hai par licence saaf hai.

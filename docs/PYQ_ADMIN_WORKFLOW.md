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

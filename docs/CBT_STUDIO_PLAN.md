# CBT Studio — Teacher, Student aur Institution, teeno ke liye ek hi exam pipeline

> **Status (2026-10-20):** Phase 1 + Phase 2 + the upload pane shipped.
> Migration `supabase/migrations/20261020110000_cbt_audience.sql`
> (+ paste file `supabase/run-cbt-studio.sql`), `src/lib/testAudience.ts`,
> `src/lib/cbtPaper.ts`, the single **CBT Studio** rail entry, and the student
> feed / attempt rules. Phases 3–6 below are still open.
> **Ek line:** rail ke do duplicate entries ("Create Test" + "My Tests") ko ek
> **CBT Studio** tab se replace karna, jahan teacher CBT banaye (class-wise +
> batch-wise), material upload kare, aur results dekhe — aur wahi paper student
> ke "Classroom Tests" me asli assigned paper ke roop me pohnche, institution ke
> campus exam tab me ranks/coverage ke saath dikhe.

---

## 1. Aaj ki sachchai (audit — yeh sab verified hai)

### 1.1 Jo dikhta hai vs jo sach me hota hai

| Screen par | Aaj sach me | Nateeja |
| --- | --- | --- |
| Rail: **Create Test** | `go('create-test')` — `TeacherPortalShell.tsx:733` | Ek hi composer |
| Rail: **My Tests** | `go('create-test')` — `TeacherPortalShell.tsx:799` | Same screen, dusra naam |
| Composer: **Target Class** select | `tests` table me `standard_class` / `class_level` column hi nahi hai | Value save nahi hoti, cloud mode me har paper "class-less" |
| Composer: **Visibility → My School** | `institution_id` save hota hai | Yeh chal raha hai |
| Institution: batch card → **Assign CBT Test** | `batch.assignedTests` (institution JSONB) me likhta hai | Admin ko dikhta hai, **student ke feed me koi asar nahi** |
| Test card: class match | `TestSeriesListDesk.tsx` `matchesClass()` `t.standardClass` padhta hai | Server se `undefined` aata hai → match kabhi nahi |
| Student ke "Classroom Tests" | school feed = `institution match` OR `class match` | Sirf school; class/batch filtering practically dead |

### 1.2 Why (root causes)

1. **Columns missing.** `tests` me class/batch ke columns nahi hain (`013`, `016`,
   `043` — sirf `author_id`, `institution_id`, `is_public`, marking scheme,
   `series_title`, `scheduled_at`, `question_count`). `Test` type me
   `standardClass`, `classLevel`, `batchId` likhe hain (`src/types.ts:523-526`),
   par `dataService.WRITABLE_COLUMNS.tests` me woh fields nahi hain — is liye
   write par chup-chaap drop ho jaate hain. Yeh wahi bug class hai jo pehle
   `author_id`/`institution_id` ke saath hua tha (`013` ka header khud likhta hai).
2. **Column-level grants.** `043_test_paper_embargo.sql` ne `tests` par table
   SELECT revoke karke column-wise grant diya, aur `tests_readable` view bhi
   explicit column list se banti hai. Toh naya column add karke grant + view
   update na karo to client use **padh hi nahi sakta** — bina error ke `undefined`.
3. **Do assignment layer, ek bhi connect nahi.** Teacher ke paas batch ka access
   nahi (batch row institution profile JSONB me hai, RLS owner-only —
   `batchOwnership.ts` ka comment), is liye teacher batch assign kar hi nahi
   sakta; aur admin ka `assignedTests` student feed me nahi padha jaata.
4. **Koi draft nahi.** "Publish" hi ekmatra save hai. Aadha bana paper turant
   catalogue me chala jaata hai.
5. **Attempt policy nahi.** `max_attempts` jaisa kuch nahi — student jitni baar
   chahe wahi paper de sakta hai (scheduled embargo ke baad).
6. **Teacher ko "kaun nahi aaya" nahi dikhta.** Composer ke "My Published Tests"
   me sirf attempt count hai; batch roster ke against coverage nahi.

### 1.3 Jo already solid hai (reuse hoga, naya nahi banega)

| Cheez | Kahan | Kaam |
| --- | --- | --- |
| CBT engine | `test-engine/CBTTestEngine.tsx` (1090 lines) | timer + auto-submit, palette, mark-for-review, subject sections, negative marking |
| Server scoring | `POST /api/tests/:testId/submit` + `preparationPaper.ts` | answer key DB se, client se kabhi nahi; overtime flag |
| Paper embargo | `043` + `test_paper(text)` RPC | scheduled paper pehle nahi khulta; staff preview kar sakte hain |
| Attempt data | `TestAttempt` | per-question responses, subject scores, `incorrectDetails` (chapter/topic), time, accuracy |
| CSV/JSON question parser | `src/lib/bulkUpload.ts` (`parseQuestionUpload`, `QUESTION_CSV_TEMPLATE`) | 16-column template, duplicates, per-row issues |
| File upload | `services/uploadService.ts` + `storeService.saveItemContent` | PDF/image → storage → URL |
| Material metadata | `marketplace_items` | class, subject, chapter, audience, schoolId — sab already |
| Campus exam tab | `InstitutionDashboard.tsx` | test list, campus avg/top, batch rank, batch assign mode |
| Batch ownership | `src/lib/batchOwnership.ts` | "yeh batch mera hai?" ka ek hi jawab |

---

## 2. Target model — ek hi "audience" rule

Naya module: **`src/lib/testAudience.ts`** (pure functions, koi React nahi).
Yahi ek jagah tay hogi ki paper kisko dikhega. Student feed, teacher preview,
institution list, aur card ka "Class 12 · 12A, 12B" chip — sab isi se.

```
resolveAudience(test, student, ctx) -> {
  visible: boolean,
  reason: 'visible' | 'other-school' | 'other-class' | 'other-batch'
        | 'not-published' | 'not-open-yet' | 'closed',
  opensAt?: number, closesAt?: number,
}
```

### 2.1 Rule (deterministic, order matters)

1. **School** — `test.institutionId` student ke institution se match kare.
   Exception: `isPublic && !institutionId` (platform paper) sabko.
2. **Status** — `draft` sirf author + campus staff ko (preview); student ko nahi.
3. **Class** — `standardClass` set hai to student ka `standardClass` wahi ho.
4. **Batch** — `batchIds` khali = poori class; warna student ka batch us list me
   **ya** `batch.assignedTests` me ho (institution admin layer).
5. **Window** — `scheduledAt` future = card dikhega par paper locked;
   `closesAt` beet gaya = "Closed", attempt band.

### 2.2 Examples

| Paper | Student 12A | Student 12B | Student 11A |
| --- | --- | --- | --- |
| Class 12, batches `[]` | ✅ | ✅ | ❌ other-class |
| Class 12, batches `[12A]` | ✅ | ❌ other-batch | ❌ |
| Class 12, batches `[]`, admin ne 12B ko assign kiya | ✅ | ✅ | ❌ |
| Class 12, 12A ko assign, opens tomorrow 9am | card + countdown, paper locked | ❌ | ❌ |
| Draft | ❌ | ❌ | ❌ (author ko ✅) |
| Public paper (no institution) | ✅ | ✅ | ✅ |

**Ek hi function, ek hi test file** — is liye teacher ka preview aur student ka
feed kabhi alag jawab nahi denge (yeh project ka pattern hai: `trackRules.ts`,
`pyqExamMatch.ts`, `batchOwnership.ts`).

---

## 3. Database — 2 migrations, ek paste file

### 3.1 Columns

```sql
ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS standard_class text;
ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS class_level   text;
ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS batch_ids     text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS status        text NOT NULL DEFAULT 'published'
  CHECK (status IN ('draft', 'published', 'closed'));
ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS closes_at     timestamptz;
ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS max_attempts  integer NOT NULL DEFAULT 0; -- 0 = unlimited
ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS audience_note text;  -- optional "why this batch"
```

- `scheduled_at` hi **opens_at** hai — naya column nahi (RPC already isi par
  embargo lagata hai). Type ka comment ("recommended practice date, not an
  access-control lock") galat hai; migration 043 ise lock ki tarah use karti hai —
  comment theek karna hai.
- `max_attempts = 0` default = purane papers ka behaviour badle bina.

### 3.2 Grants + view (yeh step bhoolna = silent `undefined`)

```sql
GRANT SELECT (standard_class, class_level, batch_ids,
              status, closes_at, max_attempts, audience_note)
  ON public.tests TO authenticated;

DROP VIEW IF EXISTS public.tests_readable;
CREATE VIEW public.tests_readable WITH (security_invoker = true) AS
SELECT id, title, duration_minutes, total_marks, target_exam, test_type, subject,
       chapter, year, instructions, author_name, difficulty, attempts_count,
       avg_score, created_at, deleted_at, updated_at, created_by, updated_by,
       author_id, institution_id, is_public, marks_per_question, negative_marks,
       series_title, scheduled_at, question_count,
       standard_class, class_level, batch_ids, status, closes_at, max_attempts,
       audience_note
FROM public.tests;
```

### 3.3 `test_paper()` RPC

Aaj: school + scheduled check + staff bypass. Isme teen line:

```sql
IF t.status = 'draft' AND caller_id <> t.author_id
   AND coalesce(caller_role,'student') NOT IN ('teacher','institution_admin') THEN
  RAISE EXCEPTION 'paper_not_published';
END IF;
IF t.closes_at IS NOT NULL AND t.closes_at < now()
   AND caller_id <> t.author_id AND caller_role NOT IN ('teacher','institution_admin') THEN
  RAISE EXCEPTION 'paper_closed';
END IF;
```

### 3.4 Application side

- `dataService.WRITABLE_COLUMNS.tests` me `standardClass`, `classLevel`,
  `batchIds`, `status`, `closesAt`, `maxAttempts`, `audienceNote`.
- `scopeFilters.tests` (student): `institution_id = ...` — wahi rahega; class/batch
  filtering client par `testAudience` se (tests are shared-read by design; is
  feature se pehle bhi aisa hi tha).
- `supabase/dashboard_setup.sql` me migration fold + `npm run sync:setup-sql`.
- `npm run check:sql-applies` (PGlite) dono raaste converge kare, warna gate fail.
- **User ke liye ek paste file:** `supabase/run-cbt-studio.sql` (dono migrations
  + 4 verification queries), usi tarah jaise `run-teacher-classroom.sql`.

---

## 4. Teacher — CBT Studio (naya tab)

Rail: **Create Test** aur **My Tests** dono hata kar ek entry —
`CBT Studio` (Teaching group), badge = published papers count.
`TeacherTab` me `'cbt-studio'`; `create-test` ka purana route redirect.

```
CBT Studio
├── [ Banayein ]  [ Upload material ]  [ Results & Published ]
```

### 4.1 Tab 1 — Banayein

**Paper setup** (left column, template-style card):

| Field | Default | Rule |
| --- | --- | --- |
| Title | — | 3–140 chars |
| Subject | teacher's subject | 5 subjects |
| Class | teacher's class (agar ek hi) | Class 1–12, Dropper |
| Batches | khali = poori class | sirf **apne** batches (multi-select) |
| Target exam | school exam | "New exam…" option |
| Test type | Chapter Test | wahi 6 types |
| Duration | 60 | 5–240 min |
| Marks / question | 4 | > 0 |
| Negative | 0 | ≥ 0, 0.25 step |
| Instructions | 3 default lines | editable |
| Opens at | — | future allowed; RPC lock |
| Closes at | — | `> opens at` |
| Attempts | **1** (school CBT) | 0 = unlimited |
| Visibility | My School | school papers only (teacher ke paas public ka option na ho) |

**Live audience summary** (form ke neeche, ek line — koi fake number nahi):

> `Class 11 · 12A + 12B · 38 students · 24 questions · 96 marks · 60 min`

"38 students" sirf tab jab roster available ho; warna
`38 students` ki jagah "Batch selected — roster loading" ya class-only par
"Class 11 students".

**Questions — teen raaste, ek hi paper me mix kar sakte hain:**

1. **Apne bank se pick** — aaj ka picker (search + checkbox). Bank = `myQuestionList`.
2. **Auto-pick** — chapter / topic / difficulty + count → usi bank se N random.
   "Generate" ka matlab **chunna**, banana nahi. Bank khali ho to saaf message:
   "Aapke bank me is chapter ka koi question nahi — import karein ya manually add karein."
3. **Import** — CSV / JSON / paste (Section 4.2).

**Publish preflight** (har item block karta hai, warning nahi):

- 0 questions → block
- koi question ka answer key adhoora → block (`questionHasScorableAnswerKey`)
- class + batch dono khali (school paper) → block
- `closesAt <= opensAt` → block
- title/duplicate title same class+batch → warn
- imported rows jo `questions` table me nahi gaye → block

**States:** `Draft` (save karo, publish baad me) · `Published` · `Closed`.
Draft kabhi student feed/Test Series me nahi jaata.

**Paper ke saath material (optional):** published paper par ek PDF/link attach —
student ke result screen aur paper card par "Class notes" ke roop me dikhta hai.

### 4.2 Import (CSV / JSON / paste)

- Parser: `parseQuestionUpload` — 16 columns
  (`subject, chapter, topic, exam, year, difficulty, type, question,
  option_a..d, answer, numerical_answer, tolerance, explanation`).
- **Review table** pehle: har row ka status `ok` / `duplicate` / `issue` + reason.
  Kuch bhi auto-publish nahi. "Import 34, skip 2 duplicates, 1 fix" saaf dikhta hai.
- Imported rows **`questions` table me** jaate hain (`authorId`/`teacherId` =
  teacher, `institutionId` = school) — kyunki server scoring answer key wahin se
  padhta hai (`loadScorablePaper`), `tests.questions` ki copy se nahi (woh
  `stripEmbeddedAnswers` se answer-key-free hoti hai).
- Ek hi file dobara upload → duplicates detect, dobara insert nahi.
- **PDF se seedha import nahi.** Scanned PDF reliably parse nahi hota; PDF ko
  material/attachment ki tarah rakhte hain. Paste box me numbered text
  (`1. ... (a) ... (b) ...`) ka parser phase 4 me — tab tak CSV/JSON hi.

### 4.3 Tab 2 — Upload material

- File: PDF (`application/pdf`, max `MAX_BOOK_BYTES`) ya link.
- Fields: title, type (`Notes | Practice Set | Revision Paper | Formula Sheet |
  Concept Map | Guide | Book | Test Series`), class, subject, chapter, description.
- Audience: **Class** (default) — batch-wise material Phase 5 (ResourceItem me
  `batchIds` chahiye + Library filter).
- Storage: `uploadBookFile` → `store_content` → URL; row `marketplace_items`
  (`audience: 'school'`, `schoolId`/`institutionId` = apna school).
- Students ko **Library** me usi class → subject → chapter me dikhega.
- Apni uploads list: open (signed URL), replace, delete (confirm; jo item kisi
  test se attached hai, wo warn kare).

### 4.4 Tab 3 — Results & Published

Rows: paper title · audience chip (`Class 11 · 12A, 12B`) · window · status.

Per paper:

| Metric | Source (asli) |
| --- | --- |
| Attempted / audience | attempts ÷ roster of the selected batches |
| Not attempted | roster − attempts (names list, "remind" ke liye copy) |
| Average, top, lowest | attempt.score |
| Average accuracy | attempt.accuracy |
| Average time | attempt.timeSpentSeconds |
| Chapter weakness | `attempt.incorrectDetails` (chapter/topic) grouped |
| Attempt distribution | 1st / 2nd attempt (agar `maxAttempts > 1`) |

Actions: **Preview as student** (existing preview flow) · **Edit** (sirf jab
attempt 0; baad me "Duplicate to edit") · **Duplicate** · **Extend window** ·
**Close now** · **Delete** (confirm; attempts history rahe — soft delete).

"Not attempted" list se **Remind** = doubt-chat me group message? Nahi — phase 5
me school notice/notification ke saath, kyunki abhi notification infra limited hai.
Phase 4 me sirf **copy list** (naam + code) dete hain, fake "send reminder" button nahi.

---

## 5. Student — kya badlega, kya nahi

### 5.1 "Classroom Tests" feed

Aaj: ek flat list. Naya: **do sections + ek badge**, same page, same design:

```
Assigned to your batch (3)        <- batchIds match ya admin assigned
   Physics · Rotational Motion    Class 11 · 12A · 24 Q · 96 marks
   Opens 21 Oct, 9:00 AM          [Locked]   ya   [Start]   [Resume]
Class & school papers (5)
   ...same cards, class-wide...
```

Card par: teacher ka naam, audience (`Class 11 · 12A`), window
("Closes in 2h", "Closed"), attempts ("Attempt 1 of 2", "Best 78/96").
`reason` ke hisaab se card par ek line: "Sirf 12B ke liye", "Aapke batch ke liye
nahi" — feed me sirf visible cards aate hain, par sealed paper card par
"why locked" saaf likha hoga.

### 5.2 Attempts

- `maxAttempts` 0 = unlimited (purana behaviour), 1 = ek hi, 2 = do.
- Enforcement **server par**: `/start` attempt count check kare (naya: `attempt_count`
  query by `user_id, test_id`), `/submit` bhi (race se bachne ke liye).
- Existing **resume** (`activePaperKey`, `resumablePaper`) waise hi — "Resume" button.
- Closed paper: card "Closed", Start disabled, reason line.

### 5.3 Result screen

- Existing `TestResultView` (score, solutions, per-question) — unchanged.
- Neeche naya block: **"Is paper ke liye material"** — usi class/subject/chapter
  ke Library items (jo teacher ne attach/upload kiye) + "Ask a doubt about this
  paper" (existing chat, paper title context ke saath).

### 5.4 Kya nahi badlega

- CBT engine ka scoring/timer/answer-key behaviour — bilkul nahi.
- Independent students ka feed (`isPublic && !institutionId`).
- Student ka dashboard, history, analytics, library — koi layout change nahi.
- Parent: attempt nahi kar sakta (existing guard), result mirror waise hi.

---

## 6. Institution — jo already hai + jo judega

Aaj campus tab me: test cards, appeared/avg/top, campus & batch Top 5, batch
assign mode, delete.

Judega (mostly wiring, naya screen nahi):

| Cheez | Detail |
| --- | --- |
| **Assign ab sach me kaam karega** | `batch.assignedTests` student feed me padha jayega (`testAudience` ka hissa) — aaj yeh cosmetic hai |
| **Audience chip** | Har card par "Class 11 · 12A, 12B" — admin ko dikhe kis paper kis batch ka hai |
| **Coverage** | `attempts / batch roster` per paper (batch report mode me), "0 of 38 attempted" — estimated nahi |
| **Published by** | Teacher ka naam (audit trail) |
| **Filters** | Class + batch + status (draft sirf staff ko) |
| **Export** | Batch-wise rank + coverage CSV (asli numbers) |
| **Moderation** | "Hide from campus feed" (status = closed) — delete ki jagah pehla option; attempts bache rehte hain |
| **Audit** | Publish / close / delete par `audit_logs` row (publish route server-side hone ke baad) |

Institution **paper compose nahi karega** (aaj bhi nahi karta) — compose teacher
ka kaam hai, admin assign/oversee karta hai. Yeh role split plan me deliberate hai.

---

## 7. Permissions & security

| Rule | Kaise |
| --- | --- |
| Teacher sirf apne papers likhe | `test_insert_auth`/`test_update_scoped` (existing, `author_id = auth.uid()`) |
| Teacher sirf apne batch target kare | Phase 2: client check (owned batches se hi multiselect). Phase 5: `POST /api/teacher/tests` server route `batchesAndStudentsForTeacher` se validate kare |
| Student paper pehle na padhe | `test_paper()` RPC: draft/window/schedule — extended |
| School ka paper dusre school ko na dikhe | `institution_id` match (feed + RPC), jaise aaj |
| Answer key client tak na aaye | Existing: `stripEmbeddedAnswers` + RPC + server scoring |
| Attempt limit bypass na ho | Server `/start` + `/submit` count check |

**Honest note:** `tests` rows aaj bhi authenticated users ke liye shared-read hain
(platform design, migration 003). Is feature se yeh **worse nahi hota** — par
"koi bhi logged-in user REST se doosre school ka paper *title* padh sakta hai"
aaj ki haalat hai, naya bug nahi. Agar ise band karna hai to row-level policy +
`tests_readable` par institution filter chahiye — alag security kaam, plan me
Phase 6 (optional) rakha hai.

---

## 8. Phases (har phase apne dam par ship ho sakta hai)

### Phase 1 — Neev (schema + audience)
- Migration: columns, grants, view, RPC tweak. `dashboard_setup.sql` fold + sync.
- `testAudience.ts` + `src/lib/__tests__/testAudience.test.ts` (approx 20 cases).
- `dataService` writable columns.
- **Acceptance:** `check:sql-applies` clean (dono raaste converge) · `check:schema`
  clean · audience tests green · koi UI change nahi.

### Phase 2 — Teacher CBT Studio (compose)
- Rail se `Create Test` + `My Tests` hata kar `CBT Studio`; `teacherAudit*` labels update.
- Tab shell + Banayein form + class/batch multi-select + draft/publish + preflight.
- Published list (edit/duplicate/close/delete/preview) composer ke andar shift.
- **Acceptance:** publish karke DB row me `standard_class`, `batch_ids`, `status`
  sach me jaate hain (jsdom test + fake server assertion) · teacher+portalScope green ·
  draft student feed me nahi.

### Phase 3 — Student side
- Feed sections (assigned / class) + locked/closed cards + attempt counts.
- `max_attempts` server enforcement (`/start`, `/submit`).
- Result screen ka material block.
- **Acceptance:** 12A student ko sirf 12A/class papers · attempt limit ka message ·
  closed paper Start band · existing student feed tests green.

### Phase 4 — Import + Uploads
- CSV/JSON/paste → review table → import into `questions` → paper me add.
- Material upload (class-scoped) + attach to paper + apni uploads list.
- **Acceptance:** duplicate file dobara import na ho · missing answer key wali row
  block ho · uploaded PDF student ke Library me dikhe · teacher-only.

### Phase 5 — Results & Institution
- Teacher results drawer (coverage, not-attempted list, chapter weakness).
- Campus tab: audience chip, coverage, published-by, filters, export, hide.
- **Acceptance:** coverage = attempts ÷ roster (0 par 0, fake nahi) · batch assign
  ka student feed par asar test se prove ho · institution ke existing tests green.

### Phase 6 (optional) — Hardening & extras
- Server-validated publish route, audit rows, row-level `tests` scoping,
  batch-scoped material, revision set from weak chapters, reminders.

---

## 9. Gates (har phase ke baad)

- `npx tsc --noEmit` → 0
- `npm run build` → ~20 s
- teacher + portalScope suite → 63/63 (naye tests ke saath badhega)
- `npm run audit:teacher` → 68/68
- `npm run check:schema` (drift + setup coverage + auth DDL + SQL applies)
- `npm run check:design`, `check:buttons` (naye tab ke buttons inventory me)
- Preview port 3000 → `/api/health` 200, teacher desk + student feed dono load
- **Role isolation:** teacher ke bahar ka koi existing screen layout nahi badalta;
  student feed me sirf sections/card fields judte hain, engine nahi.

---

## 10. Naye tests (file-wise)

| File | Kya prove karega |
| --- | --- |
| `src/lib/__tests__/testAudience.test.ts` | school/class/batch/draft/window/public matrix + `reason` strings |
| `src/components/teacher/__tests__/TeacherCbtStudio.test.tsx` | compose → publish (audience summary, preflight blocks), draft, duplicate, close |
| `src/lib/__tests__/cbtImport.test.ts` | CSV/JSON parse, duplicates, missing answer key, review counts |
| `src/components/test-engine/__tests__/AssignedTests.test.tsx` | 12A/12B/11A feeds, locked card, closed card, attempt limit copy |
| `src/components/teacher/__tests__/TeacherResults.test.tsx` | coverage = attempts ÷ roster, not-attempted names, zero-state honesty |
| `src/lib/__tests__/teacherAudit2Screens.test.tsx` (update) | naye rail labels |
| `src/lib/__tests__/teacherAudit7Structural.test.tsx` (update) | `CBT Studio` → tab mapping |

---

## 11. Out of scope (saaf-saaf, taaki expectation clear rahe)

- **PDF/scanned paper → questions (OCR).** Reliable nahi; PDF material hai.
- **AI se question banana.** App ka rule: number/answer invent nahi. AI sirf
  draft kar sakta hai, par review ke bina publish nahi — aur provider key chahiye.
- **Proctoring / webcam / tab-switch lockdown.** Naya surface, alag project.
- **Per-question partial marking** — engine ke paas single/multi/numerical hai, bas.
- **Timetable / period slots** (Lesson plans ke saath pehle se deferred).
- **Parent ko alag CBT screen** — mirror/history waise hi.
- **Batch-scoped material** — Phase 5 tak class-scoped.

---

## 12. Faisle jo tumhe lene hain

1. **Role scope:** yeh feature student feed + institution tab ko chhuega
   (`TestSeriesListDesk.tsx`, `InstitutionDashboard.tsx`, `dataService`). Tumhara
   purana rule "sirf teacher badlo" isse takraata hai — **confirm karo ki teeno
   roles ka shared path change kar sakta hoon** (StudentDashboard.tsx ko haath
   nahi lagega, sirf feed/institution ke jo parts isi feature ke hain).
2. **Default attempts:** school CBT ke liye **1** rakhein (teacher badha sake)?
   Mera suggestion: haan.
3. **Drafts:** teacher aadha paper save kar sake? Mera suggestion: haan.
4. **Naam:** `CBT Studio` ya `Tests & Uploads`?
5. **Server-validated publish:** Phase 2 me hi (thoda slow, thoda zyada surakshit)
   ya Phase 6 me (fast ship, cross-teacher batch targeting ka gap)? Mera
   suggestion: Phase 2 me client validation + Phase 6 me route, kyunki cross-school
   leak aaj bhi possible nahi (feed institution match maangta hai).

---

## 13. Effort (rough, ek developer)

| Phase | Kaam | Estimate |
| --- | --- | --- |
| 1 | schema + audience + tests | 1 session |
| 2 | teacher studio UI | 1–2 sessions |
| 3 | student feed + attempt rules | 1 session |
| 4 | import + uploads | 1–2 sessions |
| 5 | results + institution | 1–2 sessions |
| 6 | hardening/extras | 1+ session |

Har phase ke baad build + gates + preview verify — jaise pichhle teen phases me
hua (`fd31c29`, `ec1b3b2`).

# Question bank, library storage and content licensing — build plan

Status: **plan only, no code written.** Owner decisions locked 2026-10-20.
Companion docs: `docs/CBT_STUDIO_PLAN.md` (what shipped), `docs/DEPLOY_CHECKLIST.md` (deploy).

---

## 0. The rule that decides every other decision

> A school must never be able to hand out platform content for free.

Everything below is built on **three content planes**. A piece of content belongs to
exactly one plane, and an entitlement is never inherited across planes.

| Plane | Owner | Who can use it | Who pays |
|---|---|---|---|
| **Platform** | you (platform admin) | everybody — with an entitlement | student buys it, or the school buys a seat licence |
| **Institution** | one school | only that school's enrolled students/teachers | the school (their own subscription) |
| **Creator** | one teacher | whoever buys the listing, or the teacher's own school | student buys, teacher earns a share |

Consequences, stated plainly because they are the whole point:

- A school's "everything is free for our students" applies **only** to the
  Institution plane (their own syllabus, their own questions, their own library).
  It does not reach the PYQ bank, the curated papers, or any premium asset.
- A school that wants the platform bank for its students buys a **seat licence**.
  That is a revenue line, not a leak: the school pays per student, and it is
  cheaper per head than a student buying individually — so the school has a reason
  to offer it, and you still get paid.
- A school may **assign** platform questions into its papers (a reference). It may
  not copy them into its own bank. Reference keeps the question in the Platform
  plane, counted, attributed and revocable; copy is how content leaks.
- The CSV/JSON importer stays where it is today — inside the **platform admin
  console** (`AdminConsoleView` → `AdminQuestionBankPanel`), which no school
  reaches. It writes to the Platform plane only.
- Independent students are the direct-to-consumer core and get the full product.
  School students are a **B2B channel**: they arrive through the school's licence,
  not around it.

Everything else in this document follows from that table.

---

## 1. What already exists (do not rebuild it)

| Need | Current state in the repo |
|---|---|
| Question model | `Question` already supports `single_correct`, `multi_correct`, `assertion_reason`, `numerical` (+ `numericalAnswer`, `numericalTolerance`) |
| Numerical scoring | `CBTTestEngine` renders a numeric box; scoring shared with the server via `src/lib/multiCorrect.ts` |
| Answer hiding | `tests.questions` is a jsonb snapshot the client receives only after start; answers come back only after submit |
| Published-paper snapshot | Publishing copies questions into `tests.questions` — later edits to a bank question cannot mutate a live paper |
| Syllabus data | `syllabus_chapters` + `SyllabusStudio` + `syllabusAiExtractor` (staff author chapters/topics) |
| Bulk import UI | `AdminQuestionBankPanel` — CSV + JSON paste, validation, preview (platform admin only) |
| File upload | `/api/uploads` → Supabase Storage (or Firebase), content sniffing, unguessable paths, signed URLs |
| Paid-file privacy | `store_content` + RLS `sc_select_entitled` — the URL is only readable by a paid buyer |
| Store scoping | `marketplace_items` already has `audience` (`global` \| `school`), `school_id`, `seller_id`, `store_visible`, `approval_status` |

The real gaps are structural:

1. `questions` has **no `institution_id`** and no ownership scope — only `author_id` / `teacher_id`.
2. `syllabus_chapters` has **no `institution_id`** — a school cannot own its syllabus.
3. `store_content` has no `bytes`, `sha256`, `version` or top-up accounting.
4. No quota, no ledger, no entitlement table for platform content.
5. No pipeline that turns a PDF into questions.

---

## 2. Decisions locked

| # | Decision | Value |
|---|---|---|
| 1 | Quotas | see §4 (paid tier trimmed from the first draft) |
| 2 | Subjective marking | **AI suggests, teacher confirms.** Nothing is final until a teacher clicks. |
| 3 | Marks | **paper default + per-question override.** Default comes from the paper (e.g. 4 / −1); a single hard question can override to 5 / −2. |
| 4 | Published paper editable | **No.** Changes are made with "Duplicate & edit", which creates a new version. Attempts stay attached to the version that was sat. |
| 5 | Teacher removes a paid file | **Buyer keeps access, always.** The file is retained while any paid entitlement exists. Refund is issued **only** when retention is impossible (account deletion, or a legal takedown). Payout is **not** held. |

One clarification on #5: "the buyer keeps access" means **we** keep the bytes. That is
a storage cost the platform absorbs; it is the price of selling a digital good. It is
also why §5's dedupe matters — the same file is stored once no matter how many
teachers list it.

---

## 3. Phase A — authoring, so a teacher can actually build a paper

Today a fresh teacher opens CBT Studio, sees an empty picker, and cannot create a
single question: `App.tsx` redirects `teacher-create-question` into the composer,
and the picker lists only `authorId === me`. This is the highest-value fix in the
whole plan.

### A1. Bank entity

`questions` gains:

```
owner_scope   text not null default 'platform'   -- platform | institution | teacher
owner_id      text                                -- institution id, or teacher user id
visibility    text not null default 'private'     -- private | institution | platform_bank
chapter_id    text                                -- canonical syllabus link (§6)
topic_id      text
source        text not null default 'authored'    -- authored | import | pyq
content_hash  text                                -- dedupe (§8)
```

Backfill: rows with no `author_id` → `platform`; rows whose author has an
`institution_id` → `institution` + that id; the rest → `teacher` + author id.
`tests.questions` snapshots are untouched.

Nothing in the app reads `tests.questions` differently — this only changes **where
a question comes from**, not how a paper is stored.

### A2. Inline editor (paper ke andar hi)

- Stem: rich text + image + LaTeX (the existing `MathRenderer` covers the latter).
- Type switch: Single correct · Multi correct · Assertion–Reason · Numerical · Subjective (one line).
- Options A–D (E optional), correct key, and for numerical an **answer + tolerance** (`12.5 ± 0.1`).
- Marks / negative override per question; paper default shown as placeholder, not a value.
- Chapter/topic are **pre-filled from the active filter**, so nobody types "Ray Optics" for the ninth time.
- "Save to my bank" checkbox — questions used inside a paper also land in the bank for reuse.
- Validation is inline, not on publish: a missing key, an empty option, or a numerical without tolerance is flagged before the paper can be saved.

### A3. Picker with syllabus filters

Left rail (all with **live counts**): Class → Subject → Chapter (multi) → Topic
(multi), then Difficulty, Type, Source (`Mine` / `School` / `Platform`), Year.
Right pane: question preview + key (teacher-only), checkbox select, "select all visible".

Two buttons that make it actually usable daily:

- **Pick N at random from this filter** — 20 questions, done in one click.
- **Auto-paper from a blueprint** — chapters + difficulty mix + total marks → a full paper, still editable.

Filter state persists per teacher, so the next paper starts where the last one ended.

### A4. Bulk import

Move the existing CSV/JSON parser into a shared module so **both** the platform admin
console and the teacher's bank use the same code, with different destinations:

- Platform admin → Platform plane (today's behaviour, unchanged).
- Teacher → their own bank (`owner_scope = teacher|institution`).
- Preview + line-level errors before anything is written; nothing partial.
- CSV template download and a "paste from Word" normaliser (smart quotes, tab-separated columns).

### Acceptance criteria for Phase A

A brand-new teacher with zero questions can, in one sitting, build and publish a
20-question paper that mixes picked, authored and numerical questions, and a student
can attempt it end to end — with the answer key never leaving the server before submit.

---

## 4. Quotas

Config values (one table in code, not scattered constants — an operator must be able
to change them without a deploy):

| Tier | Per file | Lifetime total | Files | Notes |
|---|---|---|---|---|
| Free teacher | 25 MB | 100 MB | 10 | roughly four NCERT PDFs |
| Verified / paid teacher | **60 MB** | **1 GB** | 100 | trimmed from 100 MB / 2 GB |
| Institution | 150 MB | 20 GB shared pool | — | shared across the school's teachers |

Extra rules:

- **Free listing cap**: a free *paid listing* may not attach a file above 25 MB. A file above that must be published at a paid tier, which is what pays for the storage.
- **Delete does not refund quota immediately** — re-upload churn must not let someone cycle 10 files forever. Quota is released after 30 days or on hard delete.
- **Quota is checked before the bytes are accepted**, not after (see §5).
- Institution pool warns at 80% and blocks at 100%, with a named owner to upgrade.

---

## 5. Where the bytes live (the storage bill)

### Recommendation: Cloudflare R2 as the file store, keep Supabase for the database

| | Cloudflare R2 | Backblaze B2 | Supabase Storage | Firebase |
|---|---|---|---|---|
| Free storage | **10 GB** | 10 GB | 1 GB | 5 GB |
| Storage after free | $0.015/GB-month | ~$0.007/GB-month | ~$0.021/GB-month | ~$0.026/GB-month |
| **Egress (the bill that kills you)** | **$0.00, always** | free up to 3× stored, then ~$0.01/GB | ~$0.09/GB | ~$0.12/GB |

R2's free tier is 10 GB-month of storage, 1M Class A and 10M Class B operations per
month, and **egress is free with no cap** ([Cloudflare R2 pricing](https://developers.cloudflare.com/r2/pricing/)).
For a school platform the egress number is the whole decision: 500 students
downloading a 20 MB book twice a month is ~20 GB of transfer — free on R2, ~$1.80
on Supabase's overage, every month, forever.

Practical shape:

1. **R2 bucket, private.** Nothing is publicly readable; every download is a short-lived signed URL (5 minutes) issued by our API **after** the entitlement check.
2. **Keep Supabase** for Postgres, auth and RLS. Only the bytes move.
3. **Optional CDN**: Cloudflare's own CDN in front of R2 (free plan is enough), or Bunny.net at ~$0.01/GB if you later want a second POP in India.
4. **Upgrade path**: R2 has no egress cliff, so "later I'll upgrade" costs $0.015 × (GB beyond 10) — 100 GB is **$1.35/month**. Nobody gets surprised.

### The 4.5 MB wall (and a latent bug)

Vercel Functions reject any request body over **4.5 MB** with
`413 FUNCTION_PAYLOAD_TOO_LARGE`, before our handler runs
([Vercel limits](https://vercel.com/docs/functions/limitations)). Today uploads go
through `/api/uploads` (multer, in-memory, 10 MB cap). **On Vercel that path already
fails for any file above 4.5 MB** — the 10 MB limit is unreachable there, and the
browser sees a 413 with no useful message.

So the upload path must be **direct-to-storage**:

```
browser → POST /api/uploads/intent   (auth + quota reserve) → { uploadUrl, key }
browser → PUT  <presigned R2 URL>    (bytes never touch Vercel)
browser → POST /api/uploads/complete  (sha256, size, commit quota, scan)
```

The function only ever carries a few hundred bytes of JSON. This also makes the
60 MB per-file limit achievable at all.

### Dedupe — the biggest single saving

Store by `sha256`, not by listing. The same NCERT PDF uploaded by 40 teachers is
**one object** with 40 `store_content` rows pointing at it. Same for a platform book
that a school re-lists. Combined with §4's byte accounting this typically removes
half the projected storage.

### What to generate once, never per download

- One preview/thumbnail per PDF (first page) and per image.
- One text layer per PDF (used by the importer in §9, reused forever).
- Never re-encode on read.

---

## 6. Syllabus as the spine

Filters are only reliable if chapters have **IDs**, not names. `"Ray Optics"`,
`"ray optics"` and `"Ray Optics (Part 1)"` are three buckets otherwise, and every
report lies a little.

1. `syllabus_chapters` gains `institution_id` (**null = platform/NCERT default**) and
   `parent_id` for topic-level rows if the flat `topics jsonb` becomes limiting.
2. A school's syllabus is **copy-on-write**: editing a default chapter creates an
   institution-owned copy. Other schools never see it.
3. `questions.chapter_id` / `topic_id` are added alongside the existing text columns.
   Text stays for display and for legacy rows; the ID is what filters and reports use.
4. **Mapping report** (admin screen): existing free-text chapters matched to canonical
   IDs with a fuzzy score, confirmed one click at a time. No bulk guessing.
5. **Coverage view** for teachers: per chapter — how many questions exist, how many
   appeared in the last mock, which chapters have zero. That is what tells a teacher
   what to create next, and it is a genuine reason to stay on the platform.

---

## 7. Library: from link-only to a real store

`marketplace_items` already carries `audience`, `school_id`, `seller_id`,
`store_visible` and `approval_status` — the shell exists. What is missing is the
promise "the file is ours and the buyer keeps it".

### Tables

```
store_content
  item_id      text primary key
  object_key   text            -- R2 key, never a public URL
  bytes        bigint
  sha256       text            -- dedupe key
  version      integer
  scan_status  text            -- pending | clean | rejected
  updated_at   timestamptz

storage_ledger
  id, owner_id, item_id, bytes, kind (reserve|commit|release), created_at

entitlements
  id, user_id, item_id, order_id, version_pinned, granted_at, revoked_at
```

### Behaviour

1. Publish: **Upload** is primary. A pasted link is allowed but labelled *"external
   link — the author can delete it later"*, and a Drive link is treated the same way.
2. Download: entitlement check → 5-minute signed URL. The raw object is never public.
3. **"Meri Library" renders from `entitlements`, not from `marketplace_items`.**
   That single change is what makes "teacher deleted it, buyer still has it" true.
4. **Version pinning**: whatever version was bought stays downloadable. An update is a
   new version; buyers get the new one when it is cleaner, never lose the old one.
5. Delete = soft delete on the listing + `release` only when no live entitlement
   references the object. Hard delete of the object happens only when the last paid
   owner is gone **and** the 30-day restore window has passed.
6. Refund path (decision #5): allowed only when retention is impossible. It is an
   admin action with an audit row, not an automatic side effect of a teacher click.

---

## 8. Duplicates

- `content_hash = sha256(normalise(stem))` — lowercase, strip HTML/LaTeX delimiters,
  collapse whitespace and punctuation.
- On import or authoring: exact hash match → "this question already exists, use it?"
- Near-duplicates: **SimHash** over stem + options; ≥ 0.9 similarity → side-by-side
  diff with "keep mine / use existing".
- A question imported from the Platform plane into a school's bank is **blocked**
  outright (§0) — the hash makes that enforceable instead of aspirational.

---

## 9. PDF → questions (your idea, specified)

The flow you described is right; here is the version that will not fall apart.

1. **Text layer first, OCR second.** Most teacher PDFs are exported documents with
   selectable text (`pdf.js` `getTextContent`). OCR (Tesseract, or a paid engine) is
   only for scans — it is 5–10× the work and 10× the error rate, so it is Phase E.
2. **Split by numbering.** The importer proposes boundaries on `Q1.`, `1.`, `(1)`,
   `1)` and the same with Hindi numerals. It shows the split as a list the teacher can
   drag/merge/split — never a silent guess.
3. **Options detection.** `(A)/(B)/(C)/(D)`, `1./2./3./4.`, `a) b) c) d)` → four option
   boxes, prefilled where found, empty where the layout defeated the parser.
4. **Answer boxes are optional — this is the important part.**
   - Teacher fills the key → student submissions auto-score.
   - Teacher leaves it blank → the question is created as **keyless**, and every
     submission lands in the teacher's **verify queue** with the student's answer and
     the question side by side. One click: correct / wrong / mark.
   - Ambiguous key (two options ticked on a single-correct question) is rejected at
     save time, not discovered at grading time.
5. **Math and diagrams** stay as **image crops** of the source region. Do not try to
   reconstruct LaTeX from a PDF in v1; a crop is always correct and costs one object.
6. **Confidence per question** (split quality, option count, key found). Low-confidence
   questions are highlighted for review before the paper is published.
7. Nothing is published until the teacher presses **"Create paper from these"** — the
   import is a staging area, not a live write.

### Grading queue (needed even without PDFs)

Any question without a key — imported or hand-written — produces a **pending
evaluation**. The queue shows: student, answer, expected answer, AI-suggested mark
(decision #2). The teacher clicks. Until then the attempt is marked *awaiting
evaluation*, never silently zero. A paper cannot be reported as "completed" with
unevaluated questions, or the class average becomes a lie.

---

## 10. Phases

| Phase | Scope | Why here | Size |
|---|---|---|---|
| **A** | Bank entity + inline editor + filtered picker + auto-paper + shared importer | Nothing else matters if a teacher cannot build a paper | L |
| **B** | Syllabus IDs, institution scoping, mapping report, coverage view | Makes the filters true instead of approximate | M |
| **C** | R2 + presigned direct upload + quota ledger + dedupe by hash | Fixes the existing >4.5 MB 413 **and** the bill | M |
| **D** | Entitlements table, "Meri Library" from entitlements, version pinning, delete/refund rules | The promise "buyer keeps it" | M |
| **E** | PDF → questions, grading queue, AI-suggested marks, OCR fallback | Multiplier on top of A–D | L |

Phase C is not "later": the 4.5 MB ceiling is a **live production bug** on the Vercel
deployment today, and every day it stays, "upload a PDF" silently fails for any real
book.

---

## 11. Risks

| Risk | Mitigation |
|---|---|
| Answer key leaks in the payload | Key only after submit; `questions_safe`-style projection for anything client-readable; a test that fails if a key appears in a pre-submit response |
| Cross-school leakage | Every read path constrained by `owner_scope` + `institution_id` in RLS, not in the UI. A school's paper must be unreachable by another school's id — tested with two seeded schools |
| Platform content copied into a school bank | Reference-not-copy at the data layer + hash block on import |
| Storage bill spikes | Quota reserve **before** bytes, ledger reconciliation job, dedupe by hash, R2's zero egress |
| Free tier abused as a CDN | Free listings capped per file, signed URLs expire in 5 minutes, downloads rate-limited per user |
| Duplicate questions | Hash + SimHash, surfaced at authoring time |
| An uncleared edit rewrites a live paper | Snapshot is already the model; "Duplicate & edit" in the UI, and no edit path on a published version |
| Subjective grading stalls | Pending-evaluation state is visible to the teacher and to the student; AI pre-marks with a confidence, teacher confirms |
| OCR rabbit hole | Text layer first; OCR only as Phase E, behind a flag, for scanned uploads |

---

## 12. Still open (needed before Phase B/C starts)

1. **Seat licence price** for schools — per student per year, and what it includes
   (platform bank? curated papers? analytics?).
2. **Can a school teacher publish to the global store?** Default in this plan: no,
   unless the school enables it; when enabled, the school and the platform share the
   revenue.
3. **Razorpay cut** on a school's bulk purchase (the gateway fee is on the platform,
   not the school) — decide who absorbs it.

---

## 13. Build status (2026-10-20)

Shipped on `arena/3cc4cd2a-school-connect-4`:

**Phase A — authoring and the syllabus picker.** A teacher with an empty bank can now
write a question (single-correct, multi-correct, assertion–reason, numerical with a
key + tolerance), see a named duplicate warning, and have it land in the bank *and*
in the paper being built. The picker filters class → subject → chapter → topic with
live counts, and two shortcuts exist: "pick N at random" and "auto-paper" (round-robin
across the chapters in scope). `src/lib/questionBank.ts` holds the logic (35 tests);
`<QuestionPicker>` and `<TeacherQuestionComposer>` hold the UI (9 tests). The dead
`handleCreateQuestion` block in the teacher desk — a form no JSX rendered — is gone,
and `teacher-create-question` now opens the form directly.

**Phase C — direct uploads and the quota ledger.** `POST /api/uploads` cannot carry a
book: Vercel caps a function body at 4.5 MB on every plan. Uploads now go
presign → PUT straight to storage → complete, and `storage_objects` is the ledger the
quota is computed from (`storage_usage_for`). Free 25 MB/file · 100 MB · 10 files;
paid 60 MB · 1 GB · 100; school 150 MB · 20 GB pool. The same table is what keeps a
sold book alive: `/api/storage/release` flips a listing's sold objects to `retained`
instead of deleting them (§4). 19 quota tests.

**Phase E — PDF → questions.** Numbering-based split, options on one line or many,
key from `Ans.` inline or from a key page, numerical answers read as numbers. A
question without a key is never guessed: it stays in the in-panel verification queue
until the teacher sets the key (§7). 21 parser tests + 4 panel tests. Text extraction
is dynamic-imported `pdfjs-dist`; a scan with no text layer says so instead of
returning nothing.

**Phase D (partial) — a published paper is immutable.** `updateTest` refuses any
change to the fields that define scoring (questions, count, duration, marks,
negative marking, difficulty, type, exam) once a paper is published; the Edit
action on a live paper calls `duplicateTest`, which copies it into a fresh draft
with no attempts, no schedule and no audience. The original, and the results
students already received against it, cannot be rewritten.

**Phase B — bank ownership and syllabus as the spine.** Every question now belongs to
one of three banks (`platform` / `institution` / `teacher`) and carries
`institution_id`, `chapter_id`, `topic_id`, `source` and `content_hash`
(migration `20261021150000`). A trigger stamps ownership from the author's profile —
a client cannot file its rows into the platform bank — and a RESTRICTIVE RLS policy
hides another school's rows. `src/lib/questionScope.ts` is the same rule on the client:
the picker lists the teacher's own rows plus their school's, and never the platform
bank. That is the standing constraint, now enforced in data rather than prose. The
picker also shows **coverage**: syllabus chapters with zero questions, one click from a
pre-filled form.

**Phase D — entitlements.** `entitlements` (user, item, order, pinned version, title
snapshot) is written when an order becomes paid (`grantEntitlement` in the payment
routes, idempotent), backfilled from past paid orders, and read into
`<PurchasedShelf>`. "Meri Library — no longer in the store" renders a deleted
listing's book from that snapshot, with `contentUrlFor` still resolving the private
file. A refund remains an admin action, only when retention is impossible.

**Written answers — author, score, queue.** A fourth authorable type, `subjective`, carries
a model answer and its own marks (default 5). The scoring engine never invents a mark for
one: `gradeAttempt` leaves the question `pending` with 0 awarded and moves the paper to
`gradingStatus: 'pending'`. `<GradingQueue>` (teacher desk → "Check answers", shown only
when the teacher actually has a written question) groups pending answers by student, shows
the typed answer, a *suggestion* built from model-answer keyword coverage (75 %) and length
(25 %), flags low confidence (< 0.6, short model answer, or a very short answer), and waits
for the teacher's number. `POST /api/grading/marks` accepts only paper authors / the school
admin and only currently-pending ids; `applyGrades` clamps to `subjectiveMarks` → paper
`marksPerQuestion` → 5 at half-mark precision and recomputes score, accuracy and the
attempt's grading status. 10 engine tests + 6 route tests.

**Scan fallback in PDF import.** A PDF with no text layer is no longer a dead end: the
panel says it is a scan and offers "Read this scan with OCR". Tesseract runs in the browser
(`tesseract.js`, dynamic import, ~2–4 s/page at 2× render scale), the paper never leaves
the teacher's device, and OCR text goes through the same review screen — a mangled
question is visible before import, and a missing key still lands in the verification queue.

**Syllabus mapping report.** `src/lib/syllabusMapping.ts` scores each free-text chapter in
the bank against the canonical chapter rows (`chapterSimilarity`: token Jaccard, with a
containment bonus so "Ray Optics" matches "Ray Optics and Optical Instruments"), classifies
it `exact` / `suggested` / `unmatched` / `already_mapped`, and `<SyllabusMappingPanel>`
shows one row per chapter with its question count, the suggested target and a `<select>` of
alternatives. **No bulk guessing:** only exact normalised matches are batchable, everything
else is one click per row, and "Keep as it is" is always available. Mapping rewrites the
questions' `chapterId`/`chapter` (and their subject/class when the canonical row differs).
Report tests cover the thresholds and the untouched cases.

**Copy-on-write syllabus.** Editing a platform chapter as a school now saves a *copy*: a
fresh id, `institutionId` = the school, `sourceChapterId` = the default it came from, its
own `status`/progress. `AppContext.updateSyllabusChapter` is the single funnel and decides
`in_place` / `copy` / `foreign` (`syllabusWriteMode`); a school cannot edit or delete
another school's row, cannot delete a platform default, and the studio hides a default
once the school has its own copy (with a "School copy" badge). The API refuses a blind
upsert/delete of someone else's id (`NOT_YOURS`) and stamps `institution_id` from the
caller's profile, never from the payload — migration `20261021160000` adds
`source_chapter_id` with a partial unique index, and `questions_safe` now exposes the
non-answer ownership columns so the picker can tell the banks apart without a second query.

**Also closed:** chat attachments larger than Vercel's 4.5 MB cap now use the same
presigned direct upload as books; authored and imported questions carry a
`content_hash` for literal-duplicate detection at rest.

Every engineering item on the earlier open list is now built. What is left is a business
call (§12: seat price, school publishing into the store, who absorbs the gateway fee) and
the parked R2/S3 move (§5) — Supabase Storage is the current backend and the quota ledger
is provider-agnostic, so moving the bytes later changes `uploadService` only.

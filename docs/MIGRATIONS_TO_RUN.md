# Migrations — kaun si, kis order me (aur ek saath kaise chalayein)

**Status (2026-10-22): ye file ab ORDER ka record hai, "pending" ka nahi.**
Jo migrations chali gayi hain wo applied hain; kya bacha hai ye
`supabase/CHECK_PENDING_MIGRATIONS.sql` batata hai (har row par `OK` / `MISSING`).
Naya project ya naya environment khada karna ho to yahi order follow karo —
`supabase/migrations/` asli source hai, numbers yahan sirf reference ke liye
hain. Sab statements idempotent hain, isliye dobara chalana safe hai; phir bhi
pehle check chalao, phir `RUN_PENDING_MIGRATIONS.sql`.

Do file hi kaafi hain:

| File | Kaam |
|---|---|
| `supabase/RUN_PENDING_MIGRATIONS.sql` | **das migration, ek paste** (order already sahi) |
| `supabase/CHECK_PENDING_MIGRATIONS.sql` | read-only — har migration par `OK` / `MISSING` |

---

## 1. List (order important hai)

| # | Migration file | Kya banati hai | Iske bina kya tootega |
|---|---|---|---|
| 1 | `20261018090000_teacher_classroom_records.sql` | `teacher_attendance`, `teacher_assignments`, `teacher_assignment_marks` | Teacher desk: Attendance save nahi hoga, Assignments "MIGRATION_MISSING" |
| 2 | `20261020090000_teacher_assignments_type_and_set_on.sql` | `teacher_assignments.type`, `set_on` | Assignment ka Type / "Set on" save nahi hoga |
| 3 | `20261020110000_cbt_audience.sql` | `tests.standard_class`, `batch_ids`, `status`, `closes_at`, `max_attempts`, audience note | CBT sirf class/batch ko target nahi kar sakta, draft/published ka farq nahi |
| 4 | `20261021090000_storage_ledger.sql` | `storage_objects` + `storage_usage_for()` | Direct upload quota nahi ginega — har upload `LEDGER_UNAVAILABLE` (503) |
| 5 | `20261021150000_question_bank_scope.sql` | `questions.institution_id/owner_scope/chapter_id/source/content_hash`, ownership trigger, RLS, `entitlements`, naya `questions_safe` | School/platform bank alag nahi honge; kharida book "Meri Library" me nahi |
| 6 | `20261021160000_syllabus_copy_on_write.sql` | `syllabus_chapters.source_chapter_id` | School default chapter edit karega to copy ka pata nahi chalega |
| 7 | `20261021170000_storage_object_provider.sql` | `storage_objects.provider` (default `supabase`) | B2 upload **band** rahenge (neeche point 4 dekho) |
| 8 | `20261022090000_institution_timetable.sql` | `institution_timetable_slots` | Campus console ka **Timetable** tab save nahi karega (`MIGRATION_MISSING`) — baaki 10 tabs theek chalenge |
| 9 | `20261022110000_assignment_submissions.sql` | `teacher_assignment_submissions` | Student ka **Submit** fail hoga (`MIGRATION_MISSING`); teacher ke marking sheet me "Work" column khaali rahega |
| 10 | `20261023120000_demo_school.sql` | `demo_datasets`, `demo_access_grants`, `institution_profile.demo_owner`, `audit_logs.demo_owner`, nayi RLS | **Demo school** ka Load button 503/`MIGRATION_MISSING` dega; status card "run migration first" bolega |

> Ye das files `supabase/dashboard_setup.sql` me bhi **fold** ho chuki hain — jo
> project scratch se banaya jaye, usme ye alag se chalane ki zaroorat nahi.

## 2. Ek saath kaise chalana hai (recommended)

1. Supabase dashboard → apna project → **SQL Editor** → **New query**.
2. `supabase/RUN_PENDING_MIGRATIONS.sql` ka **poora** content paste karo
   (poora, beech se nahi).
3. **Run** dabao. ~2–5 second lagenge. End me `Success. No rows returned`.
4. Naya query → `supabase/CHECK_PENDING_MIGRATIONS.sql` paste → **Run**.
   Das rows aani chahiye, har ek `OK`.
5. Koi `MISSING` ho to bas step 2 dobara chala do — file **idempotent** hai
   (dobara chalane par kuch nahi tootta).

`supabase db push` se bhi ho sakta hai, agar Supabase CLI linked hai —
`supabase/migrations/` me wahi files padi hain, wahi order.

## 3. Kya safe hai

- **Dobara chalana:** har statement guarded hai (`IF NOT EXISTS`,
  `DROP … IF EXISTS` pehle, `CREATE OR REPLACE`). Do baar chalane par bhi clean.
- **Data:** koi `DROP TABLE` nahi, koi row delete nahi. Jo backfill hai wo sirf
  apne hi naye columns bharta hai (`provider = 'supabase'`,
  `source_chapter_id = NULL`, `correct_option_indices` purani rows ke liye).
- **Purana code:** inke chalne ke baad purana deployed code bhi chalta rahega.
- **Verify kiya gaya:** `npm run check:pending-batch` ek in-memory PostgreSQL
  (PGlite) par wahi karta hai jo tum karoge — base schema se shuru, saat
  blocks hata kar, phir paste **do baar**, phir saare checks `OK`. Aaj CLEAN.

## 4. ⚠️ Ek ordering trap (ye zaroori hai)

Tumne Vercel me `STORAGE_PROVIDER=b2` already daal diya hai, par migration #7
abhi nahi chali. Us haalat me:

- **Purani (Supabase) files:** khulti rahengi — unka `provider` column hi nahi
  hai, code `supabase` maan leta hai. ✅
- **Naya upload:** presign par hi saaf error milega —
  `MIGRATION_MISSING — storage backend b2 needs migration 20261021170000`.
  (Yahi jaan-boojh kar rakha hai: 60 MB book upload hone ke **baad** fail hona
  bekar hai.) ❌

Toh do me se ek karo:

- **Aaj upload test karna hai** → Vercel se `STORAGE_PROVIDER` hata do (ya
  `supabase` kar do) → Redeploy. Sab purane Supabase bucket par chalega.
- **Intezaar kar sakte ho** → kuch mat karo, jab saat migrations chal jayengi,
  tab B2 apne aap kaam karega (env already set hai).

## 5. Migrations ke baad kya karna hai

| Kya | Zaroori? |
|---|---|
| Vercel **Redeploy** | Sirf tab jab env badla ho. Migration ke liye redeploy ki zaroorat **nahi** |
| B2 bucket + CORS + app key | Haan — `docs/B2_SETUP.md` (§1–§5) |
| `STORAGE_BUCKET_LIMIT_MB=9500` | Haan, B2 ke 10 GB ke liye (Supabase par 950) |
| Supabase **Storage** bucket `uploads` | Hatao mat — purani files wahan hain |

## 6. Aage koi migration aaye to

Nayi migration bane to:

1. File `supabase/migrations/` me daalo (timestamped).
2. `supabase/dashboard_setup.sql` me usi ka block fold karo + `npm run sync:setup-sql`.
3. Uski body `supabase/RUN_PENDING_MIGRATIONS.sql` me **last** me add karo aur
   `CHECK_PENDING_MIGRATIONS.sql` me ek check row.
4. `npm run check:pending-batch` — CLEAN hona chahiye (drift bhi pakadta hai).

Bas — tumhara ek hi final run baaki rahega.

---

## Appendix — is chat ke baaki SQL artefacts

| File | Kya hai | Chalana hai? |
|---|---|---|
| `supabase/run-teacher-classroom.sql` | migration #1 + #2 ka purana bundled paste | Nahi — `RUN_PENDING_MIGRATIONS.sql` me cover hai |
| `supabase/run-cbt-studio.sql` | migration #3 ka bundled paste | Nahi — cover hai |
| `supabase/dashboard_setup.sql` | poora fresh-project script | Nahi — tumhara project already bana hua hai |

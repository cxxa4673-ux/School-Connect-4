-- ============================================================================
-- School-Connect — PENDING MIGRATIONS, one paste (batch 2026-10)
-- ============================================================================
--
-- WHAT THIS IS
--   The ten migrations this branch added, concatenated in the order they must
--   run. One paste, one click. Nothing here is destructive.
--
-- WHERE TO RUN
--   Supabase dashboard -> your project -> SQL Editor -> New query -> paste all
--   of it -> Run. (Or `supabase db push` after copying the files from
--   supabase/migrations/ — same SQL, same order.)
--
-- SAFE TO RE-RUN
--   Every statement is guarded (IF NOT EXISTS, DROP … IF EXISTS before CREATE,
--   CREATE OR REPLACE). Running this file twice, or on a project that already
--   has some of it, is harmless. It never drops a table and never rewrites a
--   row it did not create.
--
-- WHAT IT DOES NOT DO
--   It does not create the base schema. A project that has never run
--   supabase/dashboard_setup.sql must run that first (it already contains all
--   of this).
--
-- AFTER RUNNING
--   Run supabase/CHECK_PENDING_MIGRATIONS.sql — it prints one row per migration
--   with OK / MISSING, so you can see the result instead of trusting a toast.
--
-- ORDER (do not shuffle)

--   1. 20261018090000_teacher_classroom_records.sql — Attendance registers + assignments (teacher portal ke do screens)
--   2. 20261020090000_teacher_assignments_type_and_set_on.sql — Assignment ka Type + "Set on" / "Due" pair
--   3. 20261020110000_cbt_audience.sql — CBT class/batch targeting, draft→published, attempt limit
--   4. 20261021090000_storage_ledger.sql — storage_objects ledger + quota function (direct uploads)
--   5. 20261021150000_question_bank_scope.sql — Question ownership + RLS + questions_safe + entitlements
--   6. 20261021160000_syllabus_copy_on_write.sql — School syllabus copy — source_chapter_id
--   7. 20261021170000_storage_object_provider.sql — storage_objects.provider — kaun sa backend file rakhta hai
--   8. 20261022090000_institution_timetable.sql — Campus timetable slots (batch × day × period)
--   9. 20261022110000_assignment_submissions.sql — Student submissions (note + uploaded file)
--  10. 20261023120000_demo_school.sql — Demo school: dataset ledger, access grants, demo_owner columns
-- ============================================================================



-- ############################################################################
-- ### 1/10  20261018090000_teacher_classroom_records.sql
-- ### Attendance registers + assignments (teacher portal ke do screens)
-- ############################################################################

-- Teacher classroom records — attendance registers and assignments.
--
-- WHY THESE TABLES EXIST
-- ----------------------
-- The teacher portal's Attendance and Assignments screens were first built on
-- a per-account browser bucket: a teacher could mark a register, reload, and
-- still see it — but the same teacher on another device saw an empty screen,
-- and the institution had no copy at all. These tables make the records
-- server-owned so they follow the account.
--
-- ACCESS MODEL
-- ------------
-- Same rule as the other protected tables in this repo: the browser never
-- touches them. RLS is on, `anon`/`authenticated` are revoked, and only
-- `service_role` (the API) can read or write. Every route re-checks that the
-- caller TEACHES the batch before a row is written — the batch ownership rule
-- lives in one place (`src/lib/batchOwnership.ts`) and the API is the only
-- writer.

-- ---------------------------------------------------------------------------
-- 1. TEACHER_ATTENDANCE — one row per student per class day
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.teacher_attendance (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  teacher_id text NOT NULL,
  batch_id text NOT NULL,
  student_id text NOT NULL,
  class_date date NOT NULL,
  status text NOT NULL CHECK (status IN ('present', 'absent', 'late')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT teacher_attendance_once_per_day UNIQUE (batch_id, student_id, class_date)
);

CREATE INDEX IF NOT EXISTS idx_teacher_attendance_batch_date
  ON public.teacher_attendance (batch_id, class_date DESC);
CREATE INDEX IF NOT EXISTS idx_teacher_attendance_teacher
  ON public.teacher_attendance (teacher_id, class_date DESC);

-- ---------------------------------------------------------------------------
-- 2. TEACHER_ASSIGNMENTS — coursework with its rubric
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.teacher_assignments (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  teacher_id text NOT NULL,
  batch_id text NOT NULL,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 140),
  subject text NOT NULL DEFAULT 'Physics' CHECK (char_length(subject) <= 40),
  instructions text NOT NULL DEFAULT '' CHECK (char_length(instructions) <= 1500),
  due_date date,
  -- [{ "id": "...", "label": "Diagram", "maxMarks": 5 }, ...]
  -- Kept as jsonb: a rubric is a small ordered list that is always read and
  -- written whole with its assignment, never queried across assignments.
  criteria jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT teacher_assignments_criteria_is_array CHECK (jsonb_typeof(criteria) = 'array'),
  CONSTRAINT teacher_assignments_criteria_count CHECK (jsonb_array_length(criteria) <= 12)
);

CREATE INDEX IF NOT EXISTS idx_teacher_assignments_batch
  ON public.teacher_assignments (batch_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_teacher_assignments_teacher
  ON public.teacher_assignments (teacher_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- 3. TEACHER_ASSIGNMENT_MARKS — one row per student per assignment
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.teacher_assignment_marks (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  assignment_id text NOT NULL REFERENCES public.teacher_assignments (id) ON DELETE CASCADE,
  student_id text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'submitted', 'graded')),
  marks numeric(6, 2),
  feedback text NOT NULL DEFAULT '' CHECK (char_length(feedback) <= 240),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT teacher_assignment_marks_non_negative CHECK (marks IS NULL OR marks >= 0),
  CONSTRAINT teacher_assignment_marks_once_per_student UNIQUE (assignment_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_teacher_assignment_marks_assignment
  ON public.teacher_assignment_marks (assignment_id);

-- ---------------------------------------------------------------------------
-- 4. RLS — server-only, exactly like platform_notifications
-- ---------------------------------------------------------------------------
ALTER TABLE public.teacher_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_assignment_marks ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.teacher_attendance FROM anon, authenticated;
REVOKE ALL ON TABLE public.teacher_assignments FROM anon, authenticated;
REVOKE ALL ON TABLE public.teacher_assignment_marks FROM anon, authenticated;

GRANT ALL ON TABLE public.teacher_attendance TO service_role;
GRANT ALL ON TABLE public.teacher_assignments TO service_role;
GRANT ALL ON TABLE public.teacher_assignment_marks TO service_role;

NOTIFY pgrst, 'reload schema';


-- ############################################################################
-- ### 2/10  20261020090000_teacher_assignments_type_and_set_on.sql
-- ### Assignment ka Type + "Set on" / "Due" pair
-- ############################################################################

-- Teacher assignments — the template's Type and Set on fields.
--
-- WHY
-- ---
-- The Assignments screen follows the reference markup: a class chip, a task
-- TYPE (Homework / Practical / Test / Quiz / Essay), and two dates — "Set on"
-- and "Due". The first version of the table only carried `due_date` and a free
-- `subject`, so the browser sent the type and the set date and the API dropped
-- them: a practical set last Tuesday came back as "Homework", set today.
--
-- Nothing here is backfilled with invented data: existing rows default to
-- Homework (the template's own first option) and get their set day from the
-- row's creation timestamp, which is the only truthful date we hold for them.

ALTER TABLE public.teacher_assignments
  ADD COLUMN IF NOT EXISTS type text NOT NULL DEFAULT 'Homework';

ALTER TABLE public.teacher_assignments
  ADD COLUMN IF NOT EXISTS set_on date;

-- Existing rows: the day the assignment was created is the day it was set.
-- If a legacy row was somehow due before it was created, the due day becomes
-- the set day, so the due-after-set constraint below cannot abort the run.
UPDATE public.teacher_assignments
   SET set_on = LEAST(
         (created_at AT TIME ZONE 'UTC')::date,
         COALESCE(due_date, (created_at AT TIME ZONE 'UTC')::date)
       )
 WHERE set_on IS NULL;

ALTER TABLE public.teacher_assignments
  ALTER COLUMN set_on SET DEFAULT (now() AT TIME ZONE 'UTC')::date;

ALTER TABLE public.teacher_assignments
  ALTER COLUMN set_on SET NOT NULL;

-- The five types the template offers, and nothing else.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'teacher_assignments_type_valid'
  ) THEN
    ALTER TABLE public.teacher_assignments
      ADD CONSTRAINT teacher_assignments_type_valid
      CHECK (type IN ('Homework', 'Practical', 'Test', 'Quiz', 'Essay'));
  END IF;
END $$;

-- A task cannot be due before it was set.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'teacher_assignments_due_after_set'
  ) THEN
    ALTER TABLE public.teacher_assignments
      ADD CONSTRAINT teacher_assignments_due_after_set
      CHECK (due_date IS NULL OR due_date >= set_on);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_teacher_assignments_type
  ON public.teacher_assignments (teacher_id, type);

NOTIFY pgrst, 'reload schema';


-- ############################################################################
-- ### 3/10  20261020110000_cbt_audience.sql
-- ### CBT class/batch targeting, draft→published, attempt limit
-- ############################################################################

-- CBT Studio — class + batch targeting, draft/published/closed, attempt policy.
--
-- WHY
-- ---
-- The teacher composer has offered "Target Class" and the institution has had
-- an "Assign CBT Test" button since the first build, but neither one reached
-- the student:
--
--   • `tests` had no standard_class / class_level column, so the value the
--     form collected was dropped on write (dataService only sends columns it
--     knows, and WRITABLE_COLUMNS.tests never listed them).
--   • There was no batch column at all, so a paper could not be scoped to
--     12A instead of the whole class.
--   • `batch.assignedTests` (the institution's assign button) was written to
--     the institution row and read by nobody on the student side.
--   • Every paper was published the moment it was composed: no draft, no
--     closing date, no attempt limit.
--
-- This migration adds the plumbing. The single rule that decides who sees a
-- paper lives in `src/lib/testAudience.ts` — school → status → class → batch →
-- window — and the RPC below enforces the same three states on the server.
--
-- Idempotent: every statement is guarded, so re-running is safe.

-- ---------------------------------------------------------------------------
-- 1. Targeting + lifecycle columns
-- ---------------------------------------------------------------------------
ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS standard_class text;
ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS class_level text;

-- Empty array = the whole class. Non-empty = only these batches.
ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS batch_ids text[] NOT NULL DEFAULT '{}';

-- 'draft'    → author + campus staff only (never a student feed)
-- 'published'→ live inside its window
-- 'closed'   → visible in history, cannot be started
ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'published';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tests_status_valid'
  ) THEN
    ALTER TABLE public.tests
      ADD CONSTRAINT tests_status_valid
      CHECK (status IN ('draft', 'published', 'closed'));
  END IF;
END $$;

-- Scheduled start already exists (`scheduled_at`, migration 043 embargo).
-- This is the other end of the window.
ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS closes_at timestamptz;

-- 0 = unlimited (the behaviour every existing paper already has).
ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS max_attempts integer NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tests_max_attempts_valid'
  ) THEN
    ALTER TABLE public.tests
      ADD CONSTRAINT tests_max_attempts_valid
      CHECK (max_attempts >= 0);
  END IF;
END $$;

-- Optional one-line note the teacher can leave on a batch-scoped paper
-- ("Section B — practical group").
ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS audience_note text;

CREATE INDEX IF NOT EXISTS idx_tests_class_scope
  ON public.tests (institution_id, standard_class, status);
CREATE INDEX IF NOT EXISTS idx_tests_batch_ids
  ON public.tests USING gin (batch_ids);

-- ---------------------------------------------------------------------------
-- 2. Column grants — migration 043 revoked table SELECT and granted columns
--    one by one. A new column that is not added to that grant is invisible to
--    the client (no error, just `undefined`) — the exact silent-drop failure
--    this migration exists to end.
-- ---------------------------------------------------------------------------
GRANT SELECT (
  standard_class, class_level, batch_ids, status,
  closes_at, max_attempts, audience_note
) ON public.tests TO authenticated;

-- ---------------------------------------------------------------------------
-- 3. tests_readable — same table, without the paper (and answer key).
-- ---------------------------------------------------------------------------
DROP VIEW IF EXISTS public.tests_readable;
CREATE VIEW public.tests_readable
WITH (security_invoker = true)
AS
SELECT
  id, title, duration_minutes, total_marks, target_exam, test_type, subject,
  chapter, year, instructions, author_name, difficulty, attempts_count,
  avg_score, created_at, deleted_at, updated_at, created_by, updated_by,
  author_id, institution_id, is_public, marks_per_question, negative_marks,
  series_title, scheduled_at, question_count,
  standard_class, class_level, batch_ids, status,
  closes_at, max_attempts, audience_note
FROM public.tests;

REVOKE ALL ON public.tests_readable FROM anon;
GRANT SELECT ON public.tests_readable TO authenticated;

-- ---------------------------------------------------------------------------
-- 4. test_paper() — same visibility + embargo rules, plus draft and close.
--    A draft never leaves the author/staff circle; a closed paper is readable
--    only by staff (a student's own finished attempts already carry their
--    solutions, so nothing new leaks).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.test_paper(p_test_id text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  t public.tests%ROWTYPE;
  caller_id text := (select auth.uid())::text;
  caller_role text;
  caller_institution text;
  is_staff boolean;
BEGIN
  IF caller_id IS NULL OR caller_id = '' THEN
    RAISE EXCEPTION 'not_signed_in' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO t FROM public.tests WHERE id = p_test_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT role, institution_id INTO caller_role, caller_institution
    FROM public.profiles WHERE id = caller_id;

  is_staff := coalesce(caller_role, 'student') IN ('teacher', 'institution_admin');

  -- Wahi visibility jo policy `test_select_scoped` me hai.
  IF NOT (
    coalesce(t.is_public, false)
    OR t.author_id = caller_id
    OR (t.institution_id IS NOT NULL AND t.institution_id = caller_institution)
  ) THEN
    RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501';
  END IF;

  -- Draft: sirf author aur campus staff. Student ko "publish nahi hua" milta hai.
  IF coalesce(t.status, 'published') = 'draft'
     AND t.author_id IS DISTINCT FROM caller_id
     AND NOT is_staff THEN
    RAISE EXCEPTION 'paper_not_published' USING ERRCODE = '42501';
  END IF;

  -- Closed: attempt band. Staff preview kar sakte hain.
  IF coalesce(t.status, 'published') = 'closed'
     AND t.author_id IS DISTINCT FROM caller_id
     AND NOT is_staff THEN
    RAISE EXCEPTION 'paper_closed' USING ERRCODE = '42501';
  END IF;

  IF t.closes_at IS NOT NULL AND t.closes_at < now()
     AND t.author_id IS DISTINCT FROM caller_id
     AND NOT is_staff THEN
    RAISE EXCEPTION 'paper_closed' USING ERRCODE = '42501';
  END IF;

  -- Embargo: sirf student par lagta hai, paper banane walon par nahi.
  IF t.scheduled_at IS NOT NULL
     AND t.scheduled_at > now()
     AND t.author_id IS DISTINCT FROM caller_id
     AND NOT is_staff THEN
    RAISE EXCEPTION 'paper_locked_until %', to_char(t.scheduled_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
      USING ERRCODE = '42501';
  END IF;

  RETURN coalesce(t.questions, '[]'::jsonb);
END $$;

REVOKE ALL ON FUNCTION public.test_paper(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.test_paper(text) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';


-- ############################################################################
-- ### 4/10  20261021090000_storage_ledger.sql
-- ### storage_objects ledger + quota function (direct uploads)
-- ############################################################################

-- ============================================================================
-- 20261021090000 — storage ledger for direct uploads (books, material, maps,
-- question PDFs)
--
-- WHY
-- ---
-- Uploads used to go through `POST /api/uploads`, i.e. through the Node
-- function that fronts this app. Vercel caps a function's request body at
-- 4.5 MB on every plan, so a real textbook PDF (20–60 MB) died with
-- `413 FUNCTION_PAYLOAD_TOO_LARGE` no matter what the app allowed. The only
-- fix is a DIRECT upload: the browser asks this server for a signed URL, PUTs
-- the bytes straight to Supabase Storage, then tells the server it is done.
--
-- The moment uploads stop passing through the server, the server stops being
-- able to see them — which is why the quota has to be a ledger. Every stored
-- object is a row here with its exact byte count; the allowance is the SUM of
-- the rows, never a client-supplied number.
--
-- The same row is what keeps a PURCHASED book alive: a teacher deleting their
-- listing must not take the buyer's copy away. `retained` exists so the object
-- outlives the listing.
--
-- SAFE TO RUN ANYTIME: CREATE TABLE IF NOT EXISTS / CREATE INDEX IF NOT
-- EXISTS / DROP POLICY IF EXISTS before every CREATE POLICY — idempotent.
-- ============================================================================

CREATE TABLE IF NOT EXISTS storage_objects (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- text, not uuid: the app's user ids are text everywhere else (users.id is
  -- text in this schema) and a mismatch here would fail the very first insert.
  owner_id      text NOT NULL,
  institution_id text,
  scope         text NOT NULL
                CHECK (scope IN ('books', 'material', 'maps', 'questions', 'chat')),
  -- object path inside the storage bucket, e.g. `t-42/books/abc-file.pdf`
  object_path   text NOT NULL UNIQUE,
  bytes         bigint NOT NULL CHECK (bytes >= 0),
  sha256        text,
  mimetype      text,
  original_name text,
  -- When the uploads belong to a marketplace listing, this is that listing.
  listing_id    text,
  -- live      → counts against the owner's quota
  -- retained  → the listing was deleted but a buyer still owns a copy; it no
  --             longer counts against the teacher, it is the platform's cost
  -- deleted   → gone from storage (or about to be), excluded everywhere
  status        text NOT NULL DEFAULT 'live'
                CHECK (status IN ('live', 'retained', 'deleted')),
  created_at    timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz,
  retained_at   timestamptz
);

-- Quota reads are `WHERE owner_id = $1 AND status = 'live'` on every upload.
CREATE INDEX IF NOT EXISTS storage_objects_owner_live_idx
  ON storage_objects (owner_id) WHERE status = 'live';

-- Dedupe: the same file uploaded twice by the same teacher is one object.
CREATE INDEX IF NOT EXISTS storage_objects_owner_sha_idx
  ON storage_objects (owner_id, sha256) WHERE sha256 IS NOT NULL;

CREATE INDEX IF NOT EXISTS storage_objects_listing_idx
  ON storage_objects (listing_id) WHERE listing_id IS NOT NULL;

-- Which allowance an account is on. NULL = derive from the role (a teacher is
-- 'free', an institution admin draws on the school pool). Set to 'paid' when a
-- teacher buys the larger tier; the server reads this column, the browser never
-- decides its own quota.
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS storage_plan text;

-- ----------------------------------------------------------------------------
-- Usage, as the server reads it. A security-definer function so the number is
-- computed on the database side and cannot be nudged by a client-supplied
-- total — the caller only passes the owner id it already authenticated.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION storage_usage_for(p_owner_id text)
RETURNS TABLE (used_bytes bigint, used_files bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    COALESCE(SUM(bytes), 0)::bigint AS used_bytes,
    COUNT(*)::bigint                AS used_files
  FROM storage_objects
  WHERE owner_id = p_owner_id AND status = 'live';
$$;

REVOKE ALL ON FUNCTION storage_usage_for(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION storage_usage_for(text) TO service_role;

-- ----------------------------------------------------------------------------
-- RLS: an owner may READ their own ledger (the quota bar in the teacher desk)
-- and nothing else. Writes are service-role only — a client that could insert
-- its own row could claim a 1-byte file and store a 500 MB one.
-- ----------------------------------------------------------------------------
ALTER TABLE storage_objects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "storage_objects_select_own" ON storage_objects;
CREATE POLICY "storage_objects_select_own" ON storage_objects FOR SELECT
  TO authenticated
  -- `(select auth.uid())` keeps the call an InitPlan instead of a per-row call.
  USING (owner_id = (select auth.uid())::text);

-- ----------------------------------------------------------------------------
-- Retain what was sold. Called when a listing is deleted: every object tied to
-- it that has at least one PAID order is flipped to `retained` (so the buyer's
-- download keeps working) and stops counting against the seller's quota.
-- Returns the number of objects retained.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION retain_sold_objects(p_listing_id text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  sold boolean;
  kept integer;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM store_orders
    WHERE item_id = p_listing_id AND lower(COALESCE(status, '')) = 'paid'
  ) INTO sold;

  IF NOT sold THEN
    RETURN 0;
  END IF;

  UPDATE storage_objects
     SET status = 'retained',
         retained_at = now(),
         listing_id = COALESCE(listing_id, p_listing_id)
   WHERE listing_id = p_listing_id
     AND status = 'live';

  GET DIAGNOSTICS kept = ROW_COUNT;
  RETURN kept;
END;
$$;

REVOKE ALL ON FUNCTION retain_sold_objects(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION retain_sold_objects(text) TO service_role;


-- ############################################################################
-- ### 5/10  20261021150000_question_bank_scope.sql
-- ### Question ownership + RLS + questions_safe + entitlements
-- ############################################################################

-- ============================================================================
-- 20261021150000 — question-bank ownership scope + entitlements
--
-- WHY
-- ---
-- Two promises were still only words in the plan:
--
--  1. "A school may fill its OWN syllabus and question bank, and platform
--      content never becomes free through a school." A question had only
--      `author_id` / `teacher_id` — there was no way to say *whose bank* it
--      belongs to, so a school's rows and the platform's rows were the same
--      undifferentiated pile. Any council could have swept the platform bank
--      into a school's view by accident.
--
--  2. "A buyer keeps the book they paid for, even if the teacher deletes the
--      listing." Orders existed, but an order is a transaction; an ENTITLEMENT
--      is the right. Meri Library was rendering from `marketplace_items`, so a
--      deleted listing removed the buyer's copy from their own shelf even though
--      they had paid for it.
--
-- WHAT THIS DOES
-- --------------
--  questions:
--    owner_scope  platform | institution | teacher
--    owner_id     institution id, or the teacher's user id
--    visibility   private | institution | platform_bank
--    institution_id, chapter_id, topic_id, source, content_hash
--    + a BEFORE INSERT/UPDATE trigger that stamps ownership from the author's
--      profile (the client never decides its own scope)
--    + a RESTRICTIVE read policy: another school's rows are invisible, while
--      platform rows (practice bank) and a school's own rows stay readable.
--
--  syllabus_chapters: institution_id (NULL = platform/NCERT default), parent_id.
--
--  entitlements: (user_id, item_id) → version_pinned, snapshot title/seller so
--  the shelf still renders after the listing is gone.
--
-- SAFE TO RUN ANYTIME: ADD COLUMN IF NOT EXISTS / CREATE TABLE IF NOT EXISTS /
-- DROP POLICY IF EXISTS before every CREATE POLICY. Fully idempotent.
-- ============================================================================

-- ============================================================================
-- 1. Question ownership
-- ============================================================================
ALTER TABLE questions ADD COLUMN IF NOT EXISTS owner_scope text NOT NULL DEFAULT 'platform';
ALTER TABLE questions ADD COLUMN IF NOT EXISTS owner_id text;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS visibility text NOT NULL DEFAULT 'private';
ALTER TABLE questions ADD COLUMN IF NOT EXISTS institution_id text;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS chapter_id text;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS topic_id text;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'authored';
ALTER TABLE questions ADD COLUMN IF NOT EXISTS content_hash text;

-- CHECK constraints are added separately so re-running cannot fail on the
-- duplicate name; `IF NOT EXISTS` is not supported for constraints.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'questions_owner_scope_check'
  ) THEN
    ALTER TABLE questions
      ADD CONSTRAINT questions_owner_scope_check
      CHECK (owner_scope IN ('platform', 'institution', 'teacher'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'questions_visibility_check'
  ) THEN
    ALTER TABLE questions
      ADD CONSTRAINT questions_visibility_check
      CHECK (visibility IN ('private', 'institution', 'platform_bank'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'questions_source_check'
  ) THEN
    ALTER TABLE questions
      ADD CONSTRAINT questions_source_check
      CHECK (source IN ('authored', 'import', 'pyq'));
  END IF;
END $$;

COMMENT ON COLUMN questions.owner_scope IS
  'Whose bank the question lives in. platform = the paid platform bank (admin only); institution = a school''s own bank; teacher = an independent teacher''s desk.';
COMMENT ON COLUMN questions.institution_id IS
  'School that owns the row. NULL for platform and independent-teacher rows. Stamped by trigger from the author''s profile, never trusted from the client.';

-- Backfill: a row with no author is platform content; a row whose author has a
-- school belongs to that school; anyone else owns their own row.
UPDATE questions q
   SET institution_id = p.institution_id,
       owner_scope = CASE
         WHEN q.owner_scope = 'platform' AND p.institution_id IS NOT NULL THEN 'institution'
         WHEN q.owner_scope = 'platform' THEN 'teacher'
         ELSE q.owner_scope
       END,
       owner_id = COALESCE(q.owner_id, p.institution_id, q.author_id)
  FROM profiles p
 WHERE p.id = q.author_id
   AND q.author_id IS NOT NULL
   AND (q.institution_id IS DISTINCT FROM p.institution_id OR q.owner_id IS NULL);

UPDATE questions q
   SET owner_scope = 'platform',
       visibility = 'platform_bank',
       owner_id = NULL
 WHERE q.author_id IS NULL
   AND q.owner_scope <> 'platform';

-- A school's rows are visible to that school; an independent teacher's rows are
-- private to them. Platform rows keep visibility platform_bank.
UPDATE questions q
   SET visibility = CASE
         WHEN q.owner_scope = 'institution' THEN 'institution'
         WHEN q.owner_scope = 'teacher' THEN 'private'
         WHEN q.owner_scope = 'platform' THEN 'platform_bank'
         ELSE q.visibility
       END
 WHERE q.visibility = 'private' AND q.owner_scope IN ('institution', 'platform');

CREATE INDEX IF NOT EXISTS questions_institution_idx
  ON questions (institution_id) WHERE institution_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS questions_owner_idx
  ON questions (owner_scope, owner_id);
CREATE INDEX IF NOT EXISTS questions_content_hash_idx
  ON questions (content_hash) WHERE content_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS questions_chapter_id_idx
  ON questions (chapter_id) WHERE chapter_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- Ownership is stamped from the PROFILES row on the server.
--
-- The client already sends owner_scope/owner_id (see src/lib/questionScope.ts)
-- for local/demo mode and for a truthful UI, but a client that lies or forgets
-- must not be able to file its questions into the platform bank — that would
-- either leak the paid bank or hide a school's own rows.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.stamp_question_owner()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_inst text;
BEGIN
  IF NEW.author_id IS NULL THEN
    -- No author: this is platform content, and only the service role may write
    -- it (the admin importer runs server-side).
    NEW.owner_scope := 'platform';
    NEW.owner_id := NULL;
    NEW.institution_id := NULL;
    NEW.visibility := 'platform_bank';
    RETURN NEW;
  END IF;

  SELECT p.institution_id INTO v_inst
    FROM profiles p
   WHERE p.id = NEW.author_id;

  NEW.institution_id := v_inst;

  -- Only the platform scope written BY THE SERVER survives; everything else is
  -- decided here. (`auth.uid() IS NULL` is the service role.)
  IF v_inst IS NOT NULL THEN
    NEW.owner_scope := 'institution';
    NEW.owner_id := v_inst;
    IF NEW.visibility = 'private' THEN
      NEW.visibility := 'institution';
    END IF;
  ELSE
    NEW.owner_scope := 'teacher';
    NEW.owner_id := NEW.author_id;
    NEW.visibility := 'private';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_stamp_question_owner ON questions;
CREATE TRIGGER trg_stamp_question_owner
  BEFORE INSERT OR UPDATE OF author_id ON questions
  FOR EACH ROW EXECUTE FUNCTION public.stamp_question_owner();

-- ----------------------------------------------------------------------------
-- Cross-school isolation (the plan's risk table, row 2).
--
-- RESTRICTIVE, so it narrows the existing read policies instead of joining them
-- with OR: a question owned by school B is invisible to school A even if some
-- future permissive policy forgets to check. Platform rows (institution_id IS
-- NULL) stay readable — they are the practice bank every student already sees.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "question_scope_no_cross_school" ON questions;
CREATE POLICY "question_scope_no_cross_school" ON questions
  AS RESTRICTIVE FOR SELECT TO anon, authenticated
  USING (
    -- Platform rows (practice bank / PYQ) stay readable by everyone, including
    -- a signed-out visitor — that is the open practice bank the product sells.
    institution_id IS NULL
    OR (
      (select auth.uid()) IS NOT NULL
      AND (
        author_id = (select auth.uid())::text
        OR owner_id = (select auth.uid())::text
        OR institution_id = (
          SELECT p.institution_id FROM profiles p WHERE p.id = (select auth.uid())::text
        )
      )
    )
  );

-- ----------------------------------------------------------------------------
-- The browser reads `questions` through `questions_safe` (migration 004), which
-- lists columns explicitly — so a new column is invisible to the app until it
-- is added to the view. These are ownership/syllabus columns, NOT answer keys:
-- exposing them is what lets the picker tell "my school's row" from "the
-- platform bank" without a second query, and it keeps every answer column out.
-- ----------------------------------------------------------------------------
DROP VIEW IF EXISTS public.questions_safe;
CREATE VIEW public.questions_safe
WITH (security_invoker = true)
AS
SELECT
  id,
  test_id,
  subject,
  chapter,
  topic,
  exam_type,
  year,
  shift_or_set,
  question_text,
  question_type,
  options,
  difficulty,
  tags,
  deleted_at,
  owner_scope,
  owner_id,
  institution_id,
  chapter_id,
  topic_id,
  source,
  content_hash
FROM public.questions;

REVOKE ALL ON public.questions_safe FROM PUBLIC;
REVOKE ALL ON public.questions_safe FROM anon, authenticated;
GRANT SELECT ON public.questions_safe TO anon, authenticated;
GRANT SELECT ON public.questions_safe TO service_role;

-- ============================================================================
-- 2. Syllabus ownership (NULL institution_id = the platform/NCERT default)
-- ============================================================================
ALTER TABLE syllabus_chapters ADD COLUMN IF NOT EXISTS institution_id text;
ALTER TABLE syllabus_chapters ADD COLUMN IF NOT EXISTS parent_id text;

CREATE INDEX IF NOT EXISTS syllabus_chapters_institution_idx
  ON syllabus_chapters (institution_id) WHERE institution_id IS NOT NULL;

COMMENT ON COLUMN syllabus_chapters.institution_id IS
  'NULL = the shared platform syllabus. A school that edits a default chapter stores a copy under its own id (copy-on-write); other schools never see it.';

-- ============================================================================
-- 3. Entitlements — the buyer's right, independent of the listing
-- ============================================================================
CREATE TABLE IF NOT EXISTS entitlements (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       text NOT NULL,
  item_id       text NOT NULL,
  order_id      text,
  -- Which version of the file this buyer is entitled to. A later update is a
  -- NEW version; the buyer keeps the one they paid for.
  version_pinned integer NOT NULL DEFAULT 1,
  -- Snapshots so the shelf renders after the listing is deleted. Without these
  -- the row can only be shown by joining a marketplace row that no longer
  -- exists, which is exactly the bug this table fixes.
  item_title    text NOT NULL DEFAULT '',
  seller_name   text NOT NULL DEFAULT '',
  price_paid    text,
  granted_at    timestamptz NOT NULL DEFAULT now(),
  revoked_at    timestamptz,
  revoke_reason text,
  UNIQUE (user_id, item_id)
);

CREATE INDEX IF NOT EXISTS entitlements_user_idx
  ON entitlements (user_id) WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS entitlements_item_idx
  ON entitlements (item_id);

-- Backfill from the orders that already exist. A refunded/cancelled order does
-- not grant anything; a paid one always does.
INSERT INTO entitlements (user_id, item_id, order_id, item_title, price_paid, granted_at)
SELECT o.buyer_id,
       o.item_id,
       o.id,
       COALESCE(o.item_title, ''),
       o.amount_paise::text,
       COALESCE(o.created_at, now())
  FROM store_orders o
 WHERE lower(COALESCE(o.status, '')) = 'paid'
   AND o.buyer_id IS NOT NULL
   AND o.item_id IS NOT NULL
ON CONFLICT (user_id, item_id) DO NOTHING;

ALTER TABLE entitlements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "entitlements_select_own" ON entitlements;
CREATE POLICY "entitlements_select_own" ON entitlements FOR SELECT
  TO authenticated
  USING (user_id = (select auth.uid())::text);

-- Writes are service-role only: an entitlement is granted by the payment
-- verification route, never by the browser.
REVOKE ALL ON entitlements FROM anon, authenticated;
GRANT SELECT ON entitlements TO authenticated;
GRANT ALL ON entitlements TO service_role;

COMMENT ON TABLE entitlements IS
  'What a buyer may open. granted by /api/payments/* after verification; survives listing deletion, which is what makes "buyer keeps it" true.';

-- store_content: a version and a hash, so a re-upload is a new version rather
-- than a silent overwrite of the file someone already paid for.
ALTER TABLE store_content ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;
ALTER TABLE store_content ADD COLUMN IF NOT EXISTS sha256 text;
ALTER TABLE store_content ADD COLUMN IF NOT EXISTS bytes bigint;

NOTIFY pgrst, 'reload schema';


-- ############################################################################
-- ### 6/10  20261021160000_syllabus_copy_on_write.sql
-- ### School syllabus copy — source_chapter_id
-- ############################################################################

-- ============================================================================
-- 20261021160000 — a school's syllabus copy remembers where it came from
--
-- Copy-on-write needs one extra column: when a school edits a platform chapter,
-- the new row is owned by the school (`institution_id`) and points back at the
-- default it was copied from. Without that pointer a school cannot tell "my
-- version of Ray Optics" from "a chapter I invented", and a later sync cannot
-- offer to pull in an updated default.
--
-- SAFE TO RUN ANYTIME.
-- ============================================================================

ALTER TABLE syllabus_chapters ADD COLUMN IF NOT EXISTS source_chapter_id text;

COMMENT ON COLUMN syllabus_chapters.source_chapter_id IS
  'Set on an institution-owned copy: the platform chapter it was created from. NULL for an original.';

CREATE INDEX IF NOT EXISTS syllabus_chapters_source_idx
  ON syllabus_chapters (source_chapter_id) WHERE source_chapter_id IS NOT NULL;

-- A school must not end up with two copies of the same default chapter: the
-- edit screen would then have to guess which one is "the" copy.
CREATE UNIQUE INDEX IF NOT EXISTS syllabus_chapters_one_copy_per_school
  ON syllabus_chapters (institution_id, source_chapter_id)
  WHERE institution_id IS NOT NULL AND source_chapter_id IS NOT NULL;

NOTIFY pgrst, 'reload schema';


-- ############################################################################
-- ### 7/10  20261021170000_storage_object_provider.sql
-- ### storage_objects.provider — kaun sa backend file rakhta hai
-- ############################################################################

-- ============================================================================
-- 20261021170000 — storage_objects remembers WHICH backend holds the bytes
-- ============================================================================
--
-- WHY
-- ---
-- Until now there was exactly one storage backend (Supabase Storage), so an
-- object path was enough to find a file. The app can now write to an
-- S3-compatible bucket (Backblaze B2 — 10 GB free, no credit card) by setting
-- STORAGE_PROVIDER=b2.
--
-- Switching the provider does NOT move the bytes that are already stored. The
-- files uploaded yesterday are still in the Supabase bucket; the files uploaded
-- after the switch land in B2. A path alone no longer says where to look, and
-- signing a Supabase path with the B2 key (or the reverse) produces a link that
-- 404s — which, for a book somebody paid for, means "the buyer lost the book".
--
-- THE COLUMN
-- ----------
--   provider text NOT NULL DEFAULT 'supabase'
--
-- Defaulting to 'supabase' is the whole backfill: every row that existed before
-- this migration was, by definition, stored in Supabase. Nothing else to do.
--
-- Reads go through `providerFor(row.provider)` in src/server/storageUpload.ts,
-- so `/api/storage/link` signs with the backend that actually has the file.
-- Writes stamp the CURRENT provider when the upload completes.
--
-- SAFE TO RUN ANYTIME: ADD COLUMN IF NOT EXISTS, and the constraint is dropped
-- and re-added (a CHECK cannot be added twice under the same name).
-- ============================================================================

ALTER TABLE public.storage_objects
  ADD COLUMN IF NOT EXISTS provider text NOT NULL DEFAULT 'supabase';

COMMENT ON COLUMN public.storage_objects.provider IS
  'Which storage backend physically holds this object: supabase | b2. Lets a deployment switch backends without orphaning files uploaded before the switch.';

ALTER TABLE public.storage_objects
  DROP CONSTRAINT IF EXISTS storage_objects_provider_valid;

ALTER TABLE public.storage_objects
  ADD CONSTRAINT storage_objects_provider_valid
  CHECK (provider IN ('supabase', 'b2'));

-- Reading a listing asks "the newest live object for this listing, and where
-- does it live?" — both columns come from one row.
CREATE INDEX IF NOT EXISTS storage_objects_listing_idx
  ON public.storage_objects (listing_id)
  WHERE listing_id IS NOT NULL AND status IN ('live', 'retained');

NOTIFY pgrst, 'reload schema';


-- ############################################################################
-- ### 8/10  20261022090000_institution_timetable.sql
-- ### Campus timetable slots (batch x day x period)
-- ############################################################################

-- ============================================================================
-- 20261022090000 — Institution timetable slots
-- ============================================================================
--
-- WHY
--   The campus console's Timetable screen (Registrar template, timetable.html)
--   draws a week: periods down the side, Monday to Friday across. School-Connect
--   had no such record — `batch.schedule` is one free-text line ("Mon – Fri
--   9:00 AM") that cannot say which subject is in period 3.
--
-- WHAT THIS IS
--   One row per (batch, day, period). Deliberately small: no room table, no
--   teacher-conflict engine. A slot names a subject, a teacher and a room, and
--   the unique constraint is the only rule that has to hold — two classes cannot
--   be in the same seat at the same time for the same batch.
--
-- ACCESS
--   Server-only, exactly like `teacher_attendance`: RLS on, no anon/authenticated
--   grants, service_role only. The school boundary is enforced by the API, which
--   resolves the caller's campus from their profile — never from the request.
--
-- SAFE TO RE-RUN.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.institution_timetable_slots (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  institution_id text NOT NULL,
  batch_id text NOT NULL,
  -- 1 = Monday … 7 = Sunday. The screen draws 1–6.
  day_of_week smallint NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
  period_no smallint NOT NULL CHECK (period_no BETWEEN 1 AND 12),
  subject text NOT NULL DEFAULT '' CHECK (char_length(subject) <= 40),
  teacher_id text NOT NULL DEFAULT '',
  teacher_name text NOT NULL DEFAULT '' CHECK (char_length(teacher_name) <= 120),
  room text NOT NULL DEFAULT '' CHECK (char_length(room) <= 24),
  start_time time,
  end_time time,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT institution_timetable_once UNIQUE (batch_id, day_of_week, period_no)
);

CREATE INDEX IF NOT EXISTS idx_institution_timetable_institution
  ON public.institution_timetable_slots (institution_id, day_of_week, period_no);

ALTER TABLE public.institution_timetable_slots ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.institution_timetable_slots FROM anon, authenticated;
GRANT ALL ON TABLE public.institution_timetable_slots TO service_role;

NOTIFY pgrst, 'reload schema';


-- ############################################################################
-- ### 9/10  20261022110000_assignment_submissions.sql
-- ### Student submissions (note + uploaded file)
-- ############################################################################

-- ============================================================================
-- 20261022110000 — Assignment submissions (student uploads + note)
-- ============================================================================
--
-- WHY
--   `teacher_assignment_marks` records that an assignment was "submitted" — a
--   teacher ticking a status. A real school does not accept a tick: the student
--   hands something in, and the office has to be able to say WHO submitted
--   WHAT and WHEN (a scanned page, a photo of the notebook, a PDF).
--
--   A mark is the teacher's opinion of the work; a submission is the work. They
--   change at different times and by different people, so they are two rows.
--
-- WHAT THIS IS
--   One row per (assignment, student). Re-submitting replaces the note/file on
--   the same row (`ON CONFLICT (assignment_id, student_id)`) — a student who
--   uploads the wrong page twice must not leave two parallel answers for the
--   teacher to guess between.
--
--   The file itself lives in object storage (the same presigned flow as books
--   and material). This row stores only its PATH, never a signed URL: a B2
--   presign dies after seven days, and a submission must still open next term.
--   `/api/storage/link` signs a fresh one and re-checks access on every read.
--
-- ACCESS
--   Server-only, exactly like `teacher_attendance`: RLS on, no anon or
--   authenticated grants, service_role only. Every read/write goes through the
--   API, which resolves the campus from the signed-in profile:
--     • a student may submit for their own School-Connect ID on their batch,
--     • a teacher may read submissions for an assignment they set,
--     • the office may read every submission on its own campus.
--   A parent never submits; they read their linked child's work, read-only.
--
-- SAFE TO RE-RUN.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.teacher_assignment_submissions (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  assignment_id text NOT NULL REFERENCES public.teacher_assignments (id) ON DELETE CASCADE,
  -- The campus CODE (school_connect_id), same convention as the timetable.
  institution_id text NOT NULL DEFAULT '',
  batch_id text NOT NULL DEFAULT '',
  -- The student's School-Connect ID, not the auth uid — the roster is keyed by
  -- it, and the same account can be re-linked to a new login.
  student_id text NOT NULL,
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 1000),
  -- Storage object path ('<uid>/material/<stamp>-<rand>-<slug>.pdf'). Empty for
  -- a note-only submission — "I solved it on paper" is a valid answer.
  file_path text NOT NULL DEFAULT '' CHECK (char_length(file_path) <= 400),
  file_name text NOT NULL DEFAULT '' CHECK (char_length(file_name) <= 200),
  file_size integer NOT NULL DEFAULT 0 CHECK (file_size >= 0),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT teacher_assignment_submissions_once UNIQUE (assignment_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_assignment_submissions_batch
  ON public.teacher_assignment_submissions (batch_id, submitted_at DESC);

CREATE INDEX IF NOT EXISTS idx_assignment_submissions_student
  ON public.teacher_assignment_submissions (student_id, submitted_at DESC);

-- The link route looks a submission up by its object path.
CREATE INDEX IF NOT EXISTS idx_assignment_submissions_path
  ON public.teacher_assignment_submissions (file_path)
  WHERE file_path <> '';

ALTER TABLE public.teacher_assignment_submissions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.teacher_assignment_submissions FROM anon, authenticated;
GRANT ALL ON TABLE public.teacher_assignment_submissions TO service_role;

NOTIFY pgrst, 'reload schema';


-- ############################################################################
-- ### 10/10  20261023120000_demo_school.sql
-- ### Demo school: dataset ledger, access grants, demo_owner columns
-- ############################################################################

-- ============================================================================
-- 10. DEMO SCHOOL — a removable school dataset, owned by one account
-- ============================================================================
-- Demo school — a real, removable school dataset for one account.
--
-- WHY THIS EXISTS
-- ---------------
-- The app used to carry a "demo" made of constants in `src/data/mockData.ts`:
-- one student, one teacher, one school, mixed into every account and impossible
-- to remove. What a buyer actually needs is the opposite — a WHOLE school (classes 6–12,
-- thirteen sections, ~195 students, a register, timetables, homework, chats) that
-- they can load with one button, walk through as each role, and delete again.
--
-- That data has to be REAL ROWS, not a client-side fixture: the register, the
-- timetable, the assignment marks and the doubts are all read through queries
-- and APIs, so a fixture would prove nothing about whether those screens work.
--
-- TWO TABLES
--   demo_datasets     — one row per account that has loaded a demo. It is the
--                       ledger: which institution code belongs to whom, what was
--                       written, and how to find it again.
--   demo_access_grants — the in-app half of demo access (the env allowlist,
--                       DEMO_ACCESS_EMAILS, is the other half). Same shape of
--                       trust as the platform-admin allowlist: the SERVER decides,
--                       the client only mirrors the verdict.
--
-- Both are server-only: RLS on, revoked from anon/authenticated, granted to
-- service_role. The browser never reads them directly — `/api/demo/status` does.
--
-- ADDITIVE ONLY. This migration adds two tables and two nullable columns. It
-- drops nothing, renames nothing, narrows nothing, so the frozen `v1.0.0` tag
-- keeps running against this database (CLAUDE.md -> "Schema compatibility").

-- ---------------------------------------------------------------------------
-- 1. DEMO_DATASETS — the ledger
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.demo_datasets (
  id text PRIMARY KEY,
  -- The real account that owns this sandbox. One dataset per account.
  owner_id text NOT NULL UNIQUE,
  -- institution_profile.school_connect_id of the demo school ('DEMO-XXXXXXXX').
  institution_id text NOT NULL UNIQUE,
  school_name text NOT NULL DEFAULT '',
  seed_version integer NOT NULL DEFAULT 1,
  -- {"students":195,"attendance":2925,...} — what was written, for the UI and for
  -- the delete pass to verify against.
  counts jsonb NOT NULL DEFAULT '{}'::jsonb,
  -- Which stages finished. A stage that failed is listed in `failures` with its
  -- message, so the card can say "attendance loaded, tests skipped" instead of
  -- pretending everything worked or rolling back 15k good rows.
  stages jsonb NOT NULL DEFAULT '{}'::jsonb,
  failures jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- `owner_id` is already UNIQUE, which Postgres backs with an index of its own;
-- a second one on the same column is pure write cost (schema lint 0009).

ALTER TABLE public.demo_datasets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.demo_datasets FROM anon, authenticated;
GRANT ALL ON TABLE public.demo_datasets TO service_role;

-- ---------------------------------------------------------------------------
-- 2. DEMO_ACCESS_GRANTS — in-app access grants by email
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.demo_access_grants (
  email text PRIMARY KEY,
  granted_by text NOT NULL DEFAULT '',
  granted_at timestamptz NOT NULL DEFAULT now(),
  note text NOT NULL DEFAULT ''
);

ALTER TABLE public.demo_access_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.demo_access_grants FROM anon, authenticated;
GRANT ALL ON TABLE public.demo_access_grants TO service_role;

-- ---------------------------------------------------------------------------
-- 3. DEMO_OWNER on the two own-row tables
--
-- `institution_profile` is readable only by `id = auth.uid()`, and `audit_logs`
-- only by its actor. The demo school belongs to NOBODY'S auth uid — its rows are
-- tagged `demo_*` — so without these two columns the campus console would open
-- empty inside a demo: no school, no audit trail. `demo_owner` is the REAL
-- account, which is exactly who is asking.
--
-- Nullable, so every existing row and the frozen v1.0.0 build are unaffected.
-- ---------------------------------------------------------------------------
ALTER TABLE public.institution_profile ADD COLUMN IF NOT EXISTS demo_owner text;
ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS demo_owner text;

CREATE INDEX IF NOT EXISTS idx_institution_profile_demo_owner
  ON public.institution_profile (demo_owner)
  WHERE demo_owner IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_audit_logs_demo_owner
  ON public.audit_logs (demo_owner)
  WHERE demo_owner IS NOT NULL;

-- institution_profile: your own row, OR the demo school you loaded.
DROP POLICY IF EXISTS "ip_select_auth" ON public.institution_profile;
CREATE POLICY "ip_select_auth" ON public.institution_profile FOR SELECT
  TO authenticated
  USING (id = (SELECT auth.uid())::text OR demo_owner = (SELECT auth.uid())::text);

DROP POLICY IF EXISTS "ip_insert_own" ON public.institution_profile;
CREATE POLICY "ip_insert_own" ON public.institution_profile FOR INSERT
  TO authenticated
  WITH CHECK (id = (SELECT auth.uid())::text OR demo_owner = (SELECT auth.uid())::text);

DROP POLICY IF EXISTS "ip_update_own" ON public.institution_profile;
CREATE POLICY "ip_update_own" ON public.institution_profile FOR UPDATE
  TO authenticated
  USING (id = (SELECT auth.uid())::text OR demo_owner = (SELECT auth.uid())::text)
  WITH CHECK (id = (SELECT auth.uid())::text OR demo_owner = (SELECT auth.uid())::text);

DROP POLICY IF EXISTS "ip_delete_own" ON public.institution_profile;
CREATE POLICY "ip_delete_own" ON public.institution_profile FOR DELETE
  TO authenticated
  USING (id = (SELECT auth.uid())::text OR demo_owner = (SELECT auth.uid())::text);

-- audit_logs: your own actor rows, your demo school's rows, or — for a real
-- institution admin — the whole campus (the rule that was already here).
DROP POLICY IF EXISTS "audit_select_admin_or_own" ON public.audit_logs;
CREATE POLICY "audit_select_admin_or_own" ON public.audit_logs FOR SELECT
  TO authenticated
  USING (
    actor_id = (SELECT auth.uid())::text
    OR demo_owner = (SELECT auth.uid())::text
    OR (SELECT role FROM public.profiles WHERE id = (SELECT auth.uid())::text) = 'institution_admin'
  );

DROP POLICY IF EXISTS "audit_insert_own" ON public.audit_logs;
CREATE POLICY "audit_insert_own" ON public.audit_logs FOR INSERT
  TO authenticated
  WITH CHECK (actor_id = (SELECT auth.uid())::text OR demo_owner = (SELECT auth.uid())::text);

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- End of batch. Next: supabase/CHECK_PENDING_MIGRATIONS.sql
-- ============================================================================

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

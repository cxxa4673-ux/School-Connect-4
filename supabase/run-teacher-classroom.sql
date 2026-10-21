-- ===========================================================================
-- School-Connect — teacher classroom SQL (paste this whole file)
-- ===========================================================================
--
-- WHERE TO RUN
--   Supabase dashboard → your project → SQL Editor → New query → paste →
--   Run. One paste, one run. The app then talks to these tables through its
--   API with the service-role key.
--
-- WHAT THIS UNLOCKS
--   • Attendance register: saved per class day, follows the teacher account.
--   • Assignments: coursework, rubric, the template's Type field, and the
--     "Set on" / "Due" pair, plus per-student marks and feedback.
--   • Assignments and the register stop saying "MIGRATION_MISSING" and stop
--     falling back to this device only.
--
-- SAFE TO RE-RUN
--   Every statement is guarded (IF NOT EXISTS / named constraints in DO
--   blocks), so running it twice is harmless. It never drops or rewrites a
--   row; the only UPDATE fills `set_on` for assignments created before that
--   column existed, from their own creation day.
--
-- NOT THE SAME AS "RUN ALL MIGRATIONS"
--   This file is only the teacher-classroom part. Do not blanket-run every
--   file in supabase/migrations on an existing project:
--   20261013100000_retire_legacy_objects_and_lock_server_tables.sql retires
--   legacy objects on purpose. A brand-new project is the only place where
--   the whole folder is meant to run, in filename order.
--
-- WHAT YOU SHOULD SEE AT THE END
--   The four checks at the bottom list the tables, the new columns and the
--   constraints. `teacher_assignments` must show `type` and `set_on`.
-- ===========================================================================


-- ===========================================================================
-- PART 1 — the three classroom tables
-- ===========================================================================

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

ALTER TABLE public.teacher_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_assignment_marks ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.teacher_attendance FROM anon, authenticated;
REVOKE ALL ON TABLE public.teacher_assignments FROM anon, authenticated;
REVOKE ALL ON TABLE public.teacher_assignment_marks FROM anon, authenticated;

GRANT ALL ON TABLE public.teacher_attendance TO service_role;
GRANT ALL ON TABLE public.teacher_assignments TO service_role;
GRANT ALL ON TABLE public.teacher_assignment_marks TO service_role;

-- ===========================================================================
-- PART 2 — the template's Type and Set on
-- ===========================================================================

ALTER TABLE public.teacher_assignments
  ADD COLUMN IF NOT EXISTS type text NOT NULL DEFAULT 'Homework';

ALTER TABLE public.teacher_assignments
  ADD COLUMN IF NOT EXISTS set_on date;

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

-- The API reads through PostgREST, which caches the schema. Without this it
-- would keep rejecting `type` and `set_on` until the cache expired.
NOTIFY pgrst, 'reload schema';

-- ===========================================================================
-- PART 3 — verify (read-only; the output proves the run worked)
-- ===========================================================================

-- 1) Four classroom tables, all with row security on.
select c.relname                        as table_name,
       c.relrowsecurity                 as rls_enabled,
       pg_get_userbyid(c.relowner)      as owner
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public'
   and c.relname in (
     'teacher_attendance',
     'teacher_assignments',
     'teacher_assignment_marks'
   )
 order by 1;

-- 2) teacher_assignments must now carry `type` and `set_on`.
select column_name, data_type, is_nullable, column_default
  from information_schema.columns
 where table_schema = 'public'
   and table_name = 'teacher_assignments'
 order by ordinal_position;

-- 3) The constraints the API's upserts rely on.
select c.relname                     as table_name,
       p.conname                     as constraint_name,
       pg_get_constraintdef(p.oid)   as definition
  from pg_constraint p
  join pg_class c on c.oid = p.conrelid
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public'
   and c.relname in (
     'teacher_attendance',
     'teacher_assignments',
     'teacher_assignment_marks'
   )
 order by 1, 2;

-- 4) Current row counts (all zero on a fresh install is expected).
select 'teacher_attendance'       as table_name, count(*) from public.teacher_attendance
union all
select 'teacher_assignments'      as table_name, count(*) from public.teacher_assignments
union all
select 'teacher_assignment_marks' as table_name, count(*) from public.teacher_assignment_marks;


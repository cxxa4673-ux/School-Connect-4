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

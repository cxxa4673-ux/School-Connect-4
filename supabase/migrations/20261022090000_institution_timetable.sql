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

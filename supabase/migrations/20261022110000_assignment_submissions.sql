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

-- ============================================================================
-- 20261223090000 — School ↔ family desk
-- ============================================================================
--
-- WHY
--   The school and the family had no shared record of six ordinary things: a
--   notice, a leave note, a parent-teacher meeting, extra work set for ONE
--   child, the reason a student got a question wrong, and the number the office
--   rings. Each lived on paper or on one device.
--
-- WHAT THIS IS
--   campus_notices       a notice from the office to a campus or one batch
--   leave_notes          a parent's leave note, and the school's answer
--   ptm_requests         a parent's meeting request, and the teacher's answer
--   remedial_packs       a topic a teacher sets for one student
--   mistake_reasons      the student's own tag on a wrong answer
--   guardian_contacts    the number the school calls, kept by the office
--
--   The parent's fee view needs no table: it reads the existing
--   `institution_profile.student_fee_ledger`, one child at a time, on the server.
--
-- ACCESS
--   Server-only, exactly like `teacher_attendance`: RLS on, no anon or
--   authenticated grants, service_role only. The API (src/server/campusFamily.ts)
--   resolves the campus, the batch and the child from the signed-in profile.
--
-- DELETION
--   Rows keyed by an account go with its profile through a foreign key. Rows
--   keyed by a student's School-Connect ID go through the trigger below, so both
--   delete paths (the API and an auth.users delete) clear them.
--
-- SAFE TO RE-RUN.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.campus_notices (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  -- The campus CODE (school_connect_id), same convention as the timetable.
  institution_id text NOT NULL,
  -- Empty means the whole campus.
  batch_id text NOT NULL DEFAULT '',
  audience text NOT NULL CHECK (audience IN ('all', 'students', 'teachers', 'parents')),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  -- The notice belongs to the campus, so it outlives the person who wrote it.
  author_id text REFERENCES public.profiles (id) ON DELETE SET NULL,
  author_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_campus_notices_campus
  ON public.campus_notices (institution_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_campus_notices_author ON public.campus_notices (author_id);

CREATE TABLE IF NOT EXISTS public.leave_notes (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  institution_id text NOT NULL,
  batch_id text NOT NULL,
  student_id text NOT NULL,
  student_name text NOT NULL DEFAULT '',
  parent_id text NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  parent_name text NOT NULL DEFAULT '',
  from_date date NOT NULL,
  to_date date NOT NULL,
  reason text NOT NULL CHECK (reason IN ('medical', 'family', 'exam', 'other')),
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 500),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'declined')),
  reply text NOT NULL DEFAULT '' CHECK (char_length(reply) <= 300),
  decided_by text NOT NULL DEFAULT '',
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT leave_notes_dates CHECK (to_date >= from_date)
);
CREATE INDEX IF NOT EXISTS idx_leave_notes_campus
  ON public.leave_notes (institution_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leave_notes_parent
  ON public.leave_notes (parent_id, student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leave_notes_student ON public.leave_notes (student_id);

CREATE TABLE IF NOT EXISTS public.ptm_requests (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  institution_id text NOT NULL,
  batch_id text NOT NULL,
  student_id text NOT NULL,
  student_name text NOT NULL DEFAULT '',
  parent_id text NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  parent_name text NOT NULL DEFAULT '',
  -- The teacher's account id when they have one, else the ID on the batch.
  teacher_id text NOT NULL,
  teacher_name text NOT NULL DEFAULT '',
  meeting_date date NOT NULL,
  meeting_time time NOT NULL,
  mode text NOT NULL CHECK (mode IN ('call', 'campus')),
  topic text NOT NULL DEFAULT '' CHECK (char_length(topic) <= 200),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'confirmed', 'declined', 'cancelled')),
  reply text NOT NULL DEFAULT '' CHECK (char_length(reply) <= 300),
  decided_by text NOT NULL DEFAULT '',
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- A teacher cannot be in two meetings at once, whichever screen confirms them.
CREATE UNIQUE INDEX IF NOT EXISTS uq_ptm_teacher_confirmed_slot
  ON public.ptm_requests (teacher_id, meeting_date, meeting_time)
  WHERE status = 'confirmed';
CREATE INDEX IF NOT EXISTS idx_ptm_requests_campus
  ON public.ptm_requests (institution_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ptm_requests_parent
  ON public.ptm_requests (parent_id, student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ptm_requests_student ON public.ptm_requests (student_id);

CREATE TABLE IF NOT EXISTS public.remedial_packs (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  institution_id text NOT NULL,
  batch_id text NOT NULL,
  student_id text NOT NULL,
  student_name text NOT NULL DEFAULT '',
  -- The work belongs to the student, so it stays if the teacher leaves.
  teacher_id text REFERENCES public.profiles (id) ON DELETE SET NULL,
  teacher_name text NOT NULL DEFAULT '',
  subject text NOT NULL CHECK (char_length(subject) BETWEEN 1 AND 60),
  chapter text NOT NULL CHECK (char_length(chapter) BETWEEN 1 AND 120),
  question_target integer NOT NULL DEFAULT 10 CHECK (question_target BETWEEN 0 AND 50),
  include_formulas boolean NOT NULL DEFAULT true,
  share_with_parent boolean NOT NULL DEFAULT false,
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 500),
  done_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_remedial_packs_student
  ON public.remedial_packs (student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_remedial_packs_teacher
  ON public.remedial_packs (teacher_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.mistake_reasons (
  user_id text NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  question_id text NOT NULL,
  reason text NOT NULL CHECK (reason IN ('calculation', 'concept', 'time', 'misread')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, question_id)
);

CREATE TABLE IF NOT EXISTS public.guardian_contacts (
  institution_id text NOT NULL,
  student_id text NOT NULL,
  guardian_name text NOT NULL DEFAULT '' CHECK (char_length(guardian_name) <= 120),
  -- Digits with the country code and no plus sign, the form wa.me expects.
  phone text NOT NULL CHECK (phone ~ '^[1-9][0-9]{9,14}$'),
  updated_by text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (institution_id, student_id)
);
CREATE INDEX IF NOT EXISTS idx_guardian_contacts_student ON public.guardian_contacts (student_id);

ALTER TABLE public.campus_notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ptm_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.remedial_packs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mistake_reasons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guardian_contacts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.campus_notices, public.leave_notes, public.ptm_requests,
  public.remedial_packs, public.mistake_reasons, public.guardian_contacts
  FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.campus_notices, public.leave_notes, public.ptm_requests,
  public.remedial_packs, public.mistake_reasons, public.guardian_contacts
  TO service_role;

CREATE OR REPLACE FUNCTION public.campus_family_forget_student()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_code text := upper(btrim(coalesce(OLD.school_connect_id, '')));
BEGIN
  IF v_code <> '' THEN
    DELETE FROM public.leave_notes WHERE student_id = v_code;
    DELETE FROM public.ptm_requests WHERE student_id = v_code;
    DELETE FROM public.remedial_packs WHERE student_id = v_code;
    DELETE FROM public.guardian_contacts WHERE student_id = v_code;
  END IF;
  RETURN OLD;
END;
$fn$;
REVOKE ALL ON FUNCTION public.campus_family_forget_student() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_campus_family_forget_student ON public.profiles;
CREATE TRIGGER trg_campus_family_forget_student
  AFTER DELETE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.campus_family_forget_student();

NOTIFY pgrst, 'reload schema';

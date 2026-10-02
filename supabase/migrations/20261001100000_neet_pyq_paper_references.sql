-- Schema-only companion to ../NEET_PYQ_ONE_SHOT.sql. Fresh projects and
-- migration-driven deploys need this table even before the owner seeds its
-- 23 real-date REFERENCES. No fabricated questions, answers or tests here.
-- Both scripts are re-runnable in either order. To populate the catalog,
-- the owner runs only the one-shot SQL with their real admin profile email.
CREATE TABLE IF NOT EXISTS public.neet_pyq_papers (
  paper_id text PRIMARY KEY,
  exam_type text NOT NULL DEFAULT 'NEET UG' CHECK (exam_type = 'NEET UG'),
  historical_exam text NOT NULL CHECK (historical_exam IN ('AIPMT','NEET-UG')),
  year integer NOT NULL,
  exam_date date NOT NULL,
  sitting text NOT NULL,
  candidate_scope text NOT NULL,
  status text NOT NULL CHECK (status IN ('conducted','cancelled')),
  printed_question_slots integer NOT NULL CHECK (printed_question_slots > 0),
  shift_or_set text NOT NULL UNIQUE,
  test_title text NOT NULL,
  paper_source_url text NOT NULL,
  source_kind text NOT NULL,
  official_notice_url text,
  created_by text REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT neet_pyq_papers_date_year CHECK (EXTRACT(YEAR FROM exam_date)::int = year)
);
ALTER TABLE public.neet_pyq_papers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.neet_pyq_papers FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.neet_pyq_papers TO authenticated;
DROP POLICY IF EXISTS neet_pyq_papers_read ON public.neet_pyq_papers;
CREATE POLICY neet_pyq_papers_read ON public.neet_pyq_papers
  FOR SELECT TO authenticated USING (true);

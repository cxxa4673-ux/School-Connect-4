-- NEET-UG / AIPMT 2013-2026: ONE-SHOT SUPABASE SQL (23 paper references).
-- Paste this WHOLE file into the Supabase SQL Editor and run it ONCE before
-- deploying the matching website code; re-running it is safe.
--
-- REQUIRED EDIT: replace YOUR_PLATFORM_ADMIN_EMAIL@example.com below with the
-- EXACT email listed in your server's PLATFORM_ADMIN_EMAIL(S) setting. This is
-- NOT a password/key. The script checks that this REAL profile exists and uses
-- its id as created_by; it never impersonates a non-existent admin.
--
-- This script inserts METADATA ONLY into neet_pyq_papers. It does NOT invent
-- any paper questions, answers, explanations, or official tests. Authentic
-- questions later imported by the admin UI go into public.questions with
-- author_id = the signed-in admin id (same as a direct SQL import would use).
-- SQL cannot deploy React/Express files: merge AND deploy the code separately.

BEGIN;

DO $preflight$
DECLARE
  v_admin_email text := 'cxxa4673@gmail.com'; -- <- EDIT THIS ONE VALUE
  v_admin_id text;
  v_column text;
BEGIN
  IF v_admin_email LIKE 'YOUR_PLATFORM_ADMIN_EMAIL@%' OR btrim(v_admin_email) = '' THEN
    RAISE EXCEPTION 'Set YOUR_PLATFORM_ADMIN_EMAIL@example.com to your real PLATFORM_ADMIN_EMAIL before running.';
  END IF;
  IF to_regclass('public.profiles') IS NULL OR to_regclass('public.questions') IS NULL
     OR to_regclass('public.questions_safe') IS NULL THEN
    RAISE EXCEPTION 'First apply the existing Supabase base migrations (profiles/questions/questions_safe). This SQL does not replace their secure RLS/view setup.';
  END IF;
  FOREACH v_column IN ARRAY ARRAY['id','exam_type','subject','chapter','topic','year','shift_or_set',
    'question_text','question_type','options','correct_option_index','explanation','author_id','deleted_at'] LOOP
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns c WHERE c.table_schema = 'public'
      AND c.table_name = 'questions' AND c.column_name = v_column) THEN
      RAISE EXCEPTION 'Missing public.questions.% -- apply existing migrations first', v_column;
    END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM information_schema.columns c WHERE c.table_schema = 'public'
    AND c.table_name = 'questions_safe' AND c.column_name IN
      ('correct_option_index','explanation','numerical_answer','numerical_tolerance','formula_used','key_concept')) THEN
    RAISE EXCEPTION 'questions_safe exposes answer keys. Apply the secure existing view migration before proceeding.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname = 'questions_safe'
        AND 'security_invoker=true' = ANY(coalesce(c.reloptions, ARRAY[]::text[]))) THEN
    RAISE EXCEPTION 'questions_safe must be security_invoker=true. Apply the existing secure-view migration first.';
  END IF;
  SELECT p.id INTO v_admin_id FROM public.profiles p WHERE lower(btrim(p.email)) = lower(btrim(v_admin_email));
  IF v_admin_id IS NULL THEN
    RAISE EXCEPTION 'Admin profile with email % not found. Sign in as that account first; then run this SQL.', v_admin_email;
  END IF;
  IF (SELECT count(*) FROM public.profiles p WHERE lower(btrim(p.email)) = lower(btrim(v_admin_email))) <> 1 THEN
    RAISE EXCEPTION 'More than one profile uses the supplied admin email; fix that before attributing metadata.';
  END IF;
  PERFORM set_config('app.neet_pyq_catalog_author', v_admin_id, true);
END;
$preflight$;

-- Kept separate from questions/tests so a paper reference is NEVER mistaken
-- for an actual PYQ or a published CBT. Non-secret references are readable
-- to signed-in users; browser accounts cannot insert/update/delete them.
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

-- Insert only missing references. Do not overwrite curation made after the
-- first run. Booklet code variants are NOT separate date-wise sittings.
INSERT INTO public.neet_pyq_papers
  (paper_id,exam_type,historical_exam,year,exam_date,sitting,candidate_scope,
   status,printed_question_slots,shift_or_set,test_title,paper_source_url,
   source_kind,official_notice_url,created_by)
SELECT v.*, current_setting('app.neet_pyq_catalog_author', true)
FROM (VALUES
  ('neet-ug-2013-05-05-main', 'NEET UG', 'NEET-UG', 2013, '2013-05-05'::date, 'Main', 'All India', 'conducted', 180, '2013-05-05 | NEET-UG | Main', 'NEET-UG 2013 | 2013-05-05 | Main', 'https://questions.examside.com/past-years/year-wise/medical/neet', 'year-index', NULL),
  ('neet-ug-2013-05-18-karnataka-sitting', 'NEET UG', 'NEET-UG', 2013, '2013-05-18'::date, 'Karnataka sitting', 'Karnataka', 'conducted', 180, '2013-05-18 | NEET-UG | Karnataka sitting', 'NEET-UG 2013 | 2013-05-18 | Karnataka sitting', 'https://questions.examside.com/past-years/year-wise/medical/neet', 'year-index', NULL),
  ('neet-ug-2014-05-04-main', 'NEET UG', 'AIPMT', 2014, '2014-05-04'::date, 'Main', 'All India', 'conducted', 180, '2014-05-04 | AIPMT | Main', 'AIPMT 2014 | 2014-05-04 | Main', 'https://targetpublications.org/blog/neet-previous-years-question-papers-free-pdf-download', 'year-index', NULL),
  ('neet-ug-2015-05-03-original-sitting', 'NEET UG', 'AIPMT', 2015, '2015-05-03'::date, 'Original sitting', 'All India', 'cancelled', 180, '2015-05-03 | AIPMT | Original sitting | CANCELLED', 'AIPMT 2015 | 2015-05-03 | Original sitting (CANCELLED)', 'https://targetpublications.org/download/aipmt-2015', 'paper-page', NULL),
  ('neet-ug-2015-07-25-re-test', 'NEET UG', 'AIPMT', 2015, '2015-07-25'::date, 'Re-test', 'All India', 'conducted', 180, '2015-07-25 | AIPMT | Re-test', 'AIPMT 2015 | 2015-07-25 | Re-test', 'https://targetpublications.org/download/aipmt-2015-re-test', 'paper-page', NULL),
  ('neet-ug-2016-05-01-phase-i', 'NEET UG', 'NEET-UG', 2016, '2016-05-01'::date, 'Phase I (AIPMT)', 'All India', 'conducted', 180, '2016-05-01 | NEET-UG | Phase I (AIPMT)', 'NEET-UG 2016 | 2016-05-01 | Phase I (AIPMT)', 'https://targetpublications.org/blog/neet-previous-years-question-papers-free-pdf-download', 'year-index', NULL),
  ('neet-ug-2016-07-24-phase-ii', 'NEET UG', 'NEET-UG', 2016, '2016-07-24'::date, 'Phase II', 'All India', 'conducted', 180, '2016-07-24 | NEET-UG | Phase II', 'NEET-UG 2016 | 2016-07-24 | Phase II', 'https://targetpublications.org/blog/neet-previous-years-question-papers-free-pdf-download', 'year-index', NULL),
  ('neet-ug-2017-05-07-main', 'NEET UG', 'NEET-UG', 2017, '2017-05-07'::date, 'Main', 'All India', 'conducted', 180, '2017-05-07 | NEET-UG | Main', 'NEET-UG 2017 | 2017-05-07 | Main', 'https://targetpublications.org/blog/neet-previous-years-question-papers-free-pdf-download', 'year-index', NULL),
  ('neet-ug-2018-05-06-main', 'NEET UG', 'NEET-UG', 2018, '2018-05-06'::date, 'Main', 'All India', 'conducted', 180, '2018-05-06 | NEET-UG | Main', 'NEET-UG 2018 | 2018-05-06 | Main', 'https://targetpublications.org/blog/neet-previous-years-question-papers-free-pdf-download', 'year-index', NULL),
  ('neet-ug-2019-05-05-main', 'NEET UG', 'NEET-UG', 2019, '2019-05-05'::date, 'Main', 'All India (except affected areas)', 'conducted', 180, '2019-05-05 | NEET-UG | Main', 'NEET-UG 2019 | 2019-05-05 | Main', 'https://targetpublications.org/blog/neet-previous-years-question-papers-free-pdf-download', 'year-index', NULL),
  ('neet-ug-2019-05-20-odisha-sitting', 'NEET UG', 'NEET-UG', 2019, '2019-05-20'::date, 'Odisha sitting', 'Odisha (Cyclone Fani)', 'conducted', 180, '2019-05-20 | NEET-UG | Odisha sitting', 'NEET-UG 2019 | 2019-05-20 | Odisha sitting', 'https://questions.examside.com/past-years/year-wise/medical/neet', 'year-index', NULL),
  ('neet-ug-2020-09-13-main', 'NEET UG', 'NEET-UG', 2020, '2020-09-13'::date, 'Main', 'All India', 'conducted', 180, '2020-09-13 | NEET-UG | Main', 'NEET-UG 2020 | 2020-09-13 | Main', 'https://www.aakash.ac.in/neet-previous-year-question-papers', 'year-index', 'https://www.nta.ac.in/download/notice/notice_20201017063259.pdf'),
  ('neet-ug-2020-10-14-covid-special-sitting', 'NEET UG', 'NEET-UG', 2020, '2020-10-14'::date, 'COVID special sitting', 'Affected candidates', 'conducted', 180, '2020-10-14 | NEET-UG | COVID special sitting', 'NEET-UG 2020 | 2020-10-14 | COVID special sitting', 'https://questions.examside.com/past-years/year-wise/medical/neet', 'year-index', 'https://www.nta.ac.in/download/notice/notice_20201017063259.pdf'),
  ('neet-ug-2021-09-12-main', 'NEET UG', 'NEET-UG', 2021, '2021-09-12'::date, 'Main', 'All India', 'conducted', 200, '2021-09-12 | NEET-UG | Main', 'NEET-UG 2021 | 2021-09-12 | Main', 'https://www.aakash.ac.in/neet-previous-year-question-papers', 'year-index', NULL),
  ('neet-ug-2022-07-17-main', 'NEET UG', 'NEET-UG', 2022, '2022-07-17'::date, 'Main', 'All India', 'conducted', 200, '2022-07-17 | NEET-UG | Main', 'NEET-UG 2022 | 2022-07-17 | Main', 'https://collegedunia.com/exams/neet/question-paper-2022', 'year-page', 'https://www.nta.ac.in/Download/Notice/Notice_20220908133302.pdf'),
  ('neet-ug-2022-09-04-re-test', 'NEET UG', 'NEET-UG', 2022, '2022-09-04'::date, 'Re-test', 'Affected candidates', 'conducted', 200, '2022-09-04 | NEET-UG | Re-test', 'NEET-UG 2022 | 2022-09-04 | Re-test', 'https://collegedunia.com/exams/neet/question-paper-2022', 'year-page', 'https://www.nta.ac.in/Download/Notice/Notice_20220908133302.pdf'),
  ('neet-ug-2023-05-07-main', 'NEET UG', 'NEET-UG', 2023, '2023-05-07'::date, 'Main', 'All India (except Manipur)', 'conducted', 200, '2023-05-07 | NEET-UG | Main', 'NEET-UG 2023 | 2023-05-07 | Main', 'https://www.aakash.ac.in/neet-previous-year-question-papers', 'year-index', NULL),
  ('neet-ug-2023-06-06-manipur-sitting', 'NEET UG', 'NEET-UG', 2023, '2023-06-06'::date, 'Manipur sitting', 'Manipur', 'conducted', 200, '2023-06-06 | NEET-UG | Manipur sitting', 'NEET-UG 2023 | 2023-06-06 | Manipur sitting', 'https://questions.examside.com/past-years/year-wise/medical/neet', 'year-index', 'https://www.nta.ac.in/Download/Notice/Notice_20230611222225.pdf'),
  ('neet-ug-2024-05-05-main', 'NEET UG', 'NEET-UG', 2024, '2024-05-05'::date, 'Main', 'All India', 'conducted', 200, '2024-05-05 | NEET-UG | Main', 'NEET-UG 2024 | 2024-05-05 | Main', 'https://www.aakash.ac.in/neet-previous-year-question-papers', 'year-index', NULL),
  ('neet-ug-2024-06-23-re-test', 'NEET UG', 'NEET-UG', 2024, '2024-06-23'::date, 'Re-test', 'Affected candidates (1563)', 'conducted', 200, '2024-06-23 | NEET-UG | Re-test', 'NEET-UG 2024 | 2024-06-23 | Re-test', 'https://questions.examside.com/past-years/year-wise/medical/neet', 'year-index', 'https://www.nta.ac.in/Download/Notice/Notice_20240629113919.pdf'),
  ('neet-ug-2025-05-04-main', 'NEET UG', 'NEET-UG', 2025, '2025-05-04'::date, 'Main', 'All India', 'conducted', 180, '2025-05-04 | NEET-UG | Main', 'NEET-UG 2025 | 2025-05-04 | Main', 'https://www.aakash.ac.in/neet-previous-year-question-papers', 'year-index', NULL),
  ('neet-ug-2026-05-03-original-sitting', 'NEET UG', 'NEET-UG', 2026, '2026-05-03'::date, 'Original sitting', 'All India', 'cancelled', 180, '2026-05-03 | NEET-UG | Original sitting | CANCELLED', 'NEET-UG 2026 | 2026-05-03 | Original sitting (CANCELLED)', 'https://targetpublications.org/download/neet-2026-question-paper', 'paper-preview', 'https://cdnbbsr.s3waas.gov.in/s37bc1ec1d9c3426357e69acd5bf320061/uploads/2026/05/202605122066418251.pdf'),
  ('neet-ug-2026-06-21-re-exam', 'NEET UG', 'NEET-UG', 2026, '2026-06-21'::date, 'Re-exam', 'All India', 'conducted', 180, '2026-06-21 | NEET-UG | Re-exam', 'NEET-UG 2026 | 2026-06-21 | Re-exam', 'https://targetpublications.org/download/neet-2026-re-test-question-paper', 'paper-preview', 'https://cdnbbsr.s3waas.gov.in/s37bc1ec1d9c3426357e69acd5bf320061/uploads/2026/06/20260619440433404.pdf')
) AS v(paper_id,exam_type,historical_exam,year,exam_date,sitting,candidate_scope,
       status,printed_question_slots,shift_or_set,test_title,paper_source_url,
       source_kind,official_notice_url)
ON CONFLICT (paper_id) DO NOTHING;

-- Non-secret metadata indexes for admin paper lookup and NEET-only browsing.
-- Partial index excludes withdrawn questions. No client SELECT on answer keys.
CREATE INDEX IF NOT EXISTS idx_questions_neet_paper_year_active
  ON public.questions (shift_or_set, year, subject, chapter, topic)
  WHERE exam_type = 'NEET UG' AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_questions_neet_year_subject_active
  ON public.questions (year, subject, chapter, topic)
  WHERE exam_type = 'NEET UG' AND deleted_at IS NULL;

-- Admin API performs the same checks. A DB trigger also rejects incomplete
-- date-labelled NEET rows written directly in SQL (the bundled platform banks
-- pass it: they carry author_id = 'platform', the sentinel owner), without changing or
-- inventing any existing question/answer. Ordinary practice rows unaffected.
-- IMPORTANT: the legacy questions table defaults correct_option_index to 0.
-- A raw SQL INSERT must ALWAYS explicitly supply the verified index; a trigger
-- sees the effective value, not whether 0 came from the default. The admin
-- UI/API separately rejects an omitted answer instead of assuming option A.
CREATE OR REPLACE FUNCTION public.require_dated_neet_pyq_details()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $validate$
BEGIN
  IF NEW.exam_type = 'NEET UG' AND
     coalesce(NEW.shift_or_set, '') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2} [|] (NEET-UG|AIPMT) [|] ' THEN
    IF NEW.year IS DISTINCT FROM substring(NEW.shift_or_set from 1 for 4)::integer
       OR NEW.subject IS NULL OR NEW.subject NOT IN ('Physics','Chemistry','Biology')
       OR nullif(btrim(NEW.chapter), '') IS NULL
       OR nullif(btrim(NEW.topic), '') IS NULL
       OR nullif(btrim(NEW.question_text), '') IS NULL
       OR NEW.question_type IS NULL OR NEW.question_type NOT IN ('single_correct','mcq')
       OR coalesce(cardinality(NEW.options), 0) <> 4
       OR EXISTS (SELECT 1 FROM unnest(NEW.options) AS choice WHERE choice IS NULL OR btrim(choice) = '')
       OR NEW.correct_option_index IS NULL OR NEW.correct_option_index NOT BETWEEN 0 AND 3
       OR nullif(btrim(NEW.explanation), '') IS NULL OR char_length(NEW.explanation) > 10000
       OR nullif(btrim(NEW.author_id), '') IS NULL
       -- 'platform' is the sentinel owner used by the bundled question banks
       -- (src/lib/platformContentOwnership.ts). It is deliberately NOT a
       -- profile row: platform-owned content must survive the deletion of the
       -- admin account that installed it, and every platform admin can manage
       -- it. Any other id must still be a real, living profile.
       OR (lower(btrim(NEW.author_id)) <> 'platform'
           AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = NEW.author_id)) THEN
      RAISE EXCEPTION 'Incomplete dated NEET PYQ: verify year, subject/chapter/topic, question, all 4 options, correct key, detailed explanation and real author profile.'
        USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$validate$;
DROP TRIGGER IF EXISTS trg_require_dated_neet_pyq_details ON public.questions;
CREATE TRIGGER trg_require_dated_neet_pyq_details
  BEFORE INSERT OR UPDATE OF exam_type,shift_or_set,year,subject,chapter,topic,
    question_text,question_type,options,correct_option_index,explanation,author_id
  ON public.questions FOR EACH ROW EXECUTE FUNCTION public.require_dated_neet_pyq_details();

NOTIFY pgrst, 'reload schema';
COMMIT;

-- Metadata count must be 23. Actual uploaded PYQ count may STILL be 0:
-- reference dates never become question rows until verified sources are added.
SELECT count(*) AS date_labelled_bank_rows_not_a_verified_count
FROM public.questions WHERE exam_type = 'NEET UG'
  AND shift_or_set ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2} [|] (NEET-UG|AIPMT) [|] '
  AND deleted_at IS NULL;
SELECT count(*) AS catalog_reference_papers FROM public.neet_pyq_papers
WHERE year BETWEEN 2013 AND 2026;

-- ============================================================================
-- 20261007090000 — Question bank at 15k+ rows: indexes, search, and a compact
--                  PYQ "stub" feed so the app stops downloading the whole bank
--
-- Background
-- ----------
-- Installing the ExamGOAL JEE Main PYQ banks put ~15,200 questions (~14 MB of
-- safe JSON) into `public.questions`. Three things then went slow:
--
--   1. The admin console's filtered/paged reads (`exam_type`, `subject`,
--      `chapter`, `year`, `shift_or_set`) had no composite index, and search
--      used `ILIKE '%term%'` on `question_text` — a sequential scan of the
--      whole table on every keystroke.
--   2. The app's boot read pulled 5,000 full question rows, and the PYQ
--      Explorer re-read all 15k rows subject by subject — on every refresh
--      (~20–25 MB per page load against Supabase's free egress budget).
--   3. Nothing told the client whether the bank had changed, so it could not
--      cache anything safely.
--
-- This migration
-- --------------
--   • composite + paper indexes for the filtered reads;
--   • pg_trgm GIN indexes so `ILIKE '%term%'` search hits an index;
--   • `pyq_bank_stubs(exam, known_version)` — ONE call that returns a compact
--     positional-array feed of the bank for an exam (id, subject, chapter,
--     topic, year, paper, type, difficulty, exam label; NO question text and
--     NO answers) plus a version string. When the caller already holds that
--     version, `rows` comes back NULL and the response is ~100 bytes. The
--     client keeps the feed in IndexedDB and loads question text only for the
--     chapter / paper the student actually opens (via `questions_safe`).
--   • `pyq_bank_version(exam)` — the version alone, for cheap cache checks.
--
-- Security: both functions are SECURITY DEFINER but require a signed-in
-- caller, read only non-answer columns, and skip soft-deleted rows. They
-- expose nothing `questions_safe` does not already expose.
--
-- Idempotent. Safe to re-run.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Indexes for the admin console / explorer filters
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_questions_bank_filter
  ON public.questions (exam_type, subject, chapter, year, id);

CREATE INDEX IF NOT EXISTS idx_questions_exam_paper
  ON public.questions (exam_type, year, shift_or_set);

CREATE INDEX IF NOT EXISTS idx_questions_exam_updated
  ON public.questions (exam_type, updated_at DESC);

-- ---------------------------------------------------------------------------
-- 2. Trigram search indexes (pg_trgm ships with Supabase). Wrapped so a
--    project where the extension cannot be created still applies the rest.
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  BEGIN
    CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;
  EXCEPTION WHEN OTHERS THEN
    -- Older/self-hosted layouts keep extensions in public.
    BEGIN
      CREATE EXTENSION IF NOT EXISTS pg_trgm;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'pg_trgm not available (%): skipping trigram indexes', SQLERRM;
      RETURN;
    END;
  END;

  BEGIN
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_questions_text_trgm ON public.questions USING gin (question_text extensions.gin_trgm_ops)';
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_questions_chapter_trgm ON public.questions USING gin (chapter extensions.gin_trgm_ops)';
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_questions_topic_trgm ON public.questions USING gin (topic extensions.gin_trgm_ops)';
  EXCEPTION WHEN OTHERS THEN
    BEGIN
      EXECUTE 'CREATE INDEX IF NOT EXISTS idx_questions_text_trgm ON public.questions USING gin (question_text gin_trgm_ops)';
      EXECUTE 'CREATE INDEX IF NOT EXISTS idx_questions_chapter_trgm ON public.questions USING gin (chapter gin_trgm_ops)';
      EXECUTE 'CREATE INDEX IF NOT EXISTS idx_questions_topic_trgm ON public.questions USING gin (topic gin_trgm_ops)';
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'trigram indexes skipped (%)', SQLERRM;
    END;
  END;
END $$;

-- ---------------------------------------------------------------------------
-- 3. Exam-label normalisation shared by the two RPCs. Mirrors
--    src/lib/pyqExamMatch.ts: lower-case, strip non-alphanumerics, fold the
--    well-known aliases (NEET/AIPMT → neetug, JEE/Mains → jeemain …).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.pyq_norm_exam(p text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = public
AS $$
  SELECT CASE n
    WHEN 'neet' THEN 'neetug'
    WHEN 'aipmt' THEN 'neetug'
    WHEN 'jee' THEN 'jeemain'
    WHEN 'jeemains' THEN 'jeemain'
    WHEN 'mains' THEN 'jeemain'
    WHEN 'advance' THEN 'jeeadvance'
    WHEN 'jeeadvanced' THEN 'jeeadvance'
    WHEN 'advanced' THEN 'jeeadvance'
    ELSE n END
  FROM (SELECT regexp_replace(lower(coalesce(p, '')), '[^a-z0-9]', '', 'g') AS n) s;
$$;

-- ---------------------------------------------------------------------------
-- 4. Bank version — "has anything in this exam's bank changed?"
--    count + newest updated_at + newest id. Cheap with the indexes above.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.pyq_bank_version(p_exam text DEFAULT NULL)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_id text := (select auth.uid())::text;
  v_count bigint;
  v_updated timestamptz;
  v_max_id text;
BEGIN
  IF caller_id IS NULL OR caller_id = '' THEN
    RAISE EXCEPTION 'not_signed_in' USING ERRCODE = '42501';
  END IF;
  SELECT count(*), max(updated_at), max(id)
    INTO v_count, v_updated, v_max_id
    FROM public.questions q
   WHERE q.deleted_at IS NULL
     AND (p_exam IS NULL OR p_exam = '' OR p_exam = 'All'
          OR public.pyq_norm_exam(q.exam_type) = public.pyq_norm_exam(p_exam));
  RETURN coalesce(v_count, 0)::text || ':' ||
         coalesce(to_char(v_updated AT TIME ZONE 'UTC', 'YYYYMMDDHH24MISSMS'), '0') || ':' ||
         coalesce(md5(v_max_id), '0');
END $$;

REVOKE ALL ON FUNCTION public.pyq_bank_version(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pyq_bank_version(text) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 5. Compact bank feed. Positional arrays keep the payload small:
--      [id, subject, chapter, topic, year, shift_or_set, question_type,
--       difficulty, exam_type]
--    ~100 bytes a row before gzip, versus ~900 for a full safe row.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.pyq_bank_stubs(p_exam text DEFAULT NULL, p_known_version text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_id text := (select auth.uid())::text;
  v_version text;
  v_rows jsonb;
BEGIN
  IF caller_id IS NULL OR caller_id = '' THEN
    RAISE EXCEPTION 'not_signed_in' USING ERRCODE = '42501';
  END IF;
  v_version := public.pyq_bank_version(p_exam);
  IF p_known_version IS NOT NULL AND p_known_version = v_version THEN
    RETURN jsonb_build_object('version', v_version, 'rows', NULL, 'unchanged', true);
  END IF;
  SELECT coalesce(jsonb_agg(
           jsonb_build_array(q.id, q.subject, q.chapter, q.topic, q.year, q.shift_or_set,
                             q.question_type, q.difficulty, q.exam_type)
           ORDER BY q.id), '[]'::jsonb)
    INTO v_rows
    FROM public.questions q
   WHERE q.deleted_at IS NULL
     AND (p_exam IS NULL OR p_exam = '' OR p_exam = 'All'
          OR public.pyq_norm_exam(q.exam_type) = public.pyq_norm_exam(p_exam));
  RETURN jsonb_build_object('version', v_version, 'rows', v_rows, 'unchanged', false);
END $$;

REVOKE ALL ON FUNCTION public.pyq_bank_stubs(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pyq_bank_stubs(text, text) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';

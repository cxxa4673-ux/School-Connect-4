-- ============================================================================
-- 043_test_paper_embargo.sql
-- ============================================================================
-- Scheduled paper ab apne time se pehle kisi student ko nahi milega.
--
-- PROBLEM:
--   Teacher `scheduled_at` set karta hai (Sunday 10:00), par woh sirf dikhane
--   aur sort karne ke liye tha:
--     * test row bante hi poori institution ko dikh jata tha,
--     * `tests.questions` (paper ka asli selection, answers pehle se scrub)
--       usi row me hota tha, yaani `GET /rest/v1/tests?select=questions` se
--       koi bhi student itwar se pehle poora paper padh leta tha,
--     * app me start karne par bhi koi time gate nahi tha.
--   (Question ka TEXT bank ka content hai -- wo secret nahi. Secret yeh hai ki
--    paper me kaun se sawaal chune gaye hain, yaani `tests.questions`.)
--
-- FIX (teen hisse):
--   1. `tests.questions` column par se client ka SELECT haq wapas. Baaki har
--      column pehle jaisa padha ja sakta hai (list, title, schedule, marks).
--   2. `public.tests_readable` view (security_invoker) -- wahi table, bina
--      `questions` ke. Client ki list isi se aati hai, isliye `select('*')`
--      ab bhi chalta hai (yahi pattern `questions_safe` ka hai).
--   3. `public.test_paper(test_id)` RPC (SECURITY DEFINER) -- paper tabhi
--      deta hai jab caller us test ko dekh sakta ho AUR
--         scheduled_at NULL ho, ya beet chuka ho,
--         ya caller khud author / teacher / institution_admin ho (preview).
--      Warna `paper_locked` / `not_allowed` raise karta hai. Server ka
--      scoring (service role) pehle jaisa chalta hai.
--
-- Client side: `READ_VIEW_MAP.tests = tests_readable`, test start karte waqt
-- paper RPC se aata hai, aur UI par lock + countdown (src/lib/testEmbargo.ts).
--
-- Idempotent. Baar-baar chalana safe hai.

-- ---------------------------------------------------------------------------
-- 1. Column-level lock: sab kuch padho, paper mat padho.
-- ---------------------------------------------------------------------------
REVOKE SELECT ON public.tests FROM anon, authenticated;
GRANT SELECT (
  id, title, duration_minutes, total_marks, target_exam, test_type, subject,
  chapter, year, instructions, author_name, difficulty, attempts_count,
  avg_score, created_at, deleted_at, updated_at, created_by, updated_by,
  author_id, institution_id, is_public, marks_per_question, negative_marks,
  series_title, scheduled_at
) ON public.tests TO authenticated;

-- ---------------------------------------------------------------------------
-- 1b. Sawaalon ki GINTI paper ka hissa nahi hai -- card use dikhata hai
--     ("Questions 30"), aur ab jab paper column client se chhup gaya hai to
--     ginti alag column me chahiye. Trigger hi ise bharta hai, client nahi.
-- ---------------------------------------------------------------------------
ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS question_count integer NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.sync_test_question_count()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  -- `jsonb_array_length` ek non-array par EXCEPTION phenkta hai ("cannot get
  -- array length of a non-array"). Agar kisi purani row me `questions` galti
  -- se object/null/string hai, to bina is guard ke us test ka har save (aur
  -- neeche wala backfill, yaani poori migration) fail ho jata.
  NEW.question_count := CASE
    WHEN jsonb_typeof(NEW.questions) = 'array' THEN jsonb_array_length(NEW.questions)
    ELSE 0
  END;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS sync_test_question_count ON public.tests;
CREATE TRIGGER sync_test_question_count
  BEFORE INSERT OR UPDATE ON public.tests
  FOR EACH ROW EXECUTE FUNCTION public.sync_test_question_count();

-- Purani rows ka backfill (trigger sirf nayi likhai par chalta hai).
UPDATE public.tests
   SET question_count = CASE
     WHEN jsonb_typeof(questions) = 'array' THEN jsonb_array_length(questions)
     ELSE 0
   END
 WHERE question_count IS DISTINCT FROM CASE
     WHEN jsonb_typeof(questions) = 'array' THEN jsonb_array_length(questions)
     ELSE 0
   END;

GRANT SELECT (question_count) ON public.tests TO authenticated;

-- ---------------------------------------------------------------------------
-- 2. Wildcard-friendly read surface (client `select('*')`).
--    security_invoker: view apne aap me koi haq nahi deta -- RLS aur column
--    grants dono caller ke hi lagte hain.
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
  series_title, scheduled_at, question_count
FROM public.tests;

REVOKE ALL ON public.tests_readable FROM anon;
GRANT SELECT ON public.tests_readable TO authenticated;

-- ---------------------------------------------------------------------------
-- 3. Paper sirf RPC se, aur sirf time aane par.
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

  -- Wahi visibility jo policy `test_select_scoped` me hai.
  IF NOT (
    coalesce(t.is_public, false)
    OR t.author_id = caller_id
    OR (t.institution_id IS NOT NULL AND t.institution_id = caller_institution)
  ) THEN
    RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501';
  END IF;

  -- Embargo: sirf student par lagta hai, paper banane walon par nahi.
  IF t.scheduled_at IS NOT NULL
     AND t.scheduled_at > now()
     AND t.author_id IS DISTINCT FROM caller_id
     AND coalesce(caller_role, 'student') NOT IN ('teacher', 'institution_admin') THEN
    RAISE EXCEPTION 'paper_locked_until %', to_char(t.scheduled_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
      USING ERRCODE = '42501';
  END IF;

  RETURN coalesce(t.questions, '[]'::jsonb);
END $$;

REVOKE ALL ON FUNCTION public.test_paper(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.test_paper(text) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';

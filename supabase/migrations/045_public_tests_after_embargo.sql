-- ============================================================================
-- 045_public_tests_after_embargo.sql
-- ============================================================================
-- 043 ki apni regression: signed-out (anon) public test browsing tut gaya tha.
--
-- KYA HUA:
--   043 ne `tests` ka table-level SELECT anon + authenticated dono se hata kar
--   sirf `authenticated` ko baaki columns wapas diye, aur `tests_readable` bhi
--   sirf authenticated ko. Par `tests` par ek anon policy pehle se hai --
--   `anon_select_tests_public` (public, non-institution papers) -- jiske
--   bharose server ka public route (`/api/tests/:id`, anon key wali deployment)
--   aur public browsing chalti hai. Grant hatte hi wo "permission denied for
--   table tests" dene lagi.
--
-- FIX:
--   1. anon ko wahi non-paper columns wapas (paper column ab bhi kisi ko nahi).
--   2. `tests_readable` anon ko bhi (view security_invoker hai, to uske andar
--      bhi wahi policy + column grants lagti hain -- yaani anon ko sirf public
--      papers hi dikhenge).
--   3. `test_paper()` ab anon ko bhi jawab deta hai, par sirf tab jab paper
--      PUBLIC ho, kisi institution ka na ho, aur uska schedule aa chuka ho.
--      (Signed-in logon ke liye niyam bilkul wahi hai jo 043 me tha.)
--
-- Idempotent. Baar-baar chalana safe hai.

GRANT SELECT (
  id, title, duration_minutes, total_marks, target_exam, test_type, subject,
  chapter, year, instructions, author_name, difficulty, attempts_count,
  avg_score, created_at, deleted_at, updated_at, created_by, updated_by,
  author_id, institution_id, is_public, marks_per_question, negative_marks,
  series_title, scheduled_at, question_count
) ON public.tests TO anon;

GRANT SELECT ON public.tests_readable TO anon;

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
  is_staff boolean := false;
BEGIN
  SELECT * INTO t FROM public.tests WHERE id = p_test_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  IF caller_id IS NULL OR caller_id = '' THEN
    -- Signed-out: sirf sach much public paper, aur sirf time ke baad.
    IF NOT (coalesce(t.is_public, false) AND t.institution_id IS NULL) THEN
      RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501';
    END IF;
    IF t.scheduled_at IS NOT NULL AND t.scheduled_at > now() THEN
      RAISE EXCEPTION 'paper_locked_until %', to_char(t.scheduled_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
        USING ERRCODE = '42501';
    END IF;
    RETURN coalesce(t.questions, '[]'::jsonb);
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

REVOKE ALL ON FUNCTION public.test_paper(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.test_paper(text) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';

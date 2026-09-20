-- Read-only deployment verification. Run in Supabase SQL Editor AFTER the two
-- 20260920 preparation migrations. No data is changed anywhere in this file.
--
-- IMPORTANT: every query below reads LIVE database state. Nothing here is a
-- fixed list — the moment a teacher publishes the first question (or test) of
-- a brand-new exam, that exam appears in these results automatically. Two
-- exams today simply means the bank currently holds questions for two exams.

-- ============================================================================
-- 1) Preparation feature checks — every row must say ok = true
-- ============================================================================
WITH checks AS (
  SELECT 'preparation table exists' AS check_name,
    to_regclass('public.preparation_records') IS NOT NULL AS ok
  UNION ALL SELECT 'owner row-level security enabled', coalesce((SELECT relrowsecurity FROM pg_class WHERE oid=to_regclass('public.preparation_records')),false)
  UNION ALL SELECT 'owner RLS policy exists', EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='preparation_records' AND policyname='preparation_owner' AND 'authenticated'=ANY(roles) AND qual LIKE '%auth.uid()%')
  UNION ALL SELECT 'stale-write trigger enabled', EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass('public.preparation_records') AND tgname='preparation_update_guard' AND tgenabled='O')
  UNION ALL SELECT 'series metadata columns exist', (SELECT count(*)=2 FROM information_schema.columns WHERE table_schema='public' AND table_name='tests' AND column_name IN ('series_title','scheduled_at'))
  UNION ALL SELECT 'public safe question view exists', to_regclass('public.questions_safe') IS NOT NULL
  UNION ALL SELECT 'safe view excludes answer keys', NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='questions_safe' AND column_name IN ('correct_option_index','numerical_answer','explanation'))
  UNION ALL SELECT 'safe view supports deleted filter', EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='questions_safe' AND column_name='deleted_at')
  UNION ALL SELECT 'anon has no preparation grants', NOT EXISTS (SELECT 1 FROM information_schema.role_table_grants WHERE table_schema='public' AND table_name='preparation_records' AND grantee IN ('anon','PUBLIC'))
  UNION ALL SELECT 'authenticated can read/write preparation', (SELECT count(DISTINCT privilege_type)=4 FROM information_schema.role_table_grants WHERE table_schema='public' AND table_name='preparation_records' AND grantee='authenticated' AND privilege_type IN ('SELECT','INSERT','UPDATE','DELETE'))
) SELECT * FROM checks ORDER BY check_name;

-- ============================================================================
-- 2) LIVE question inventory per exam — dynamic; new exams appear here the
--    moment their first question is added. This is the query that told you
--    "only JEE and NEET exist today".
-- ============================================================================
SELECT exam_type, count(*) AS available_questions,
       count(*) FILTER (WHERE (question_type='numerical' AND numerical_answer IS NOT NULL)
         OR (question_type IN ('single_correct','assertion_reason') AND correct_option_index IS NOT NULL)) AS with_supported_answer_keys
FROM public.questions WHERE deleted_at IS NULL GROUP BY exam_type ORDER BY exam_type;

-- ============================================================================
-- 3) Exam alignment — configured options vs real content.
--    * configured_with_zero_questions: an admin listed the exam but no teacher
--      has added content yet (students see it, practice pages stay empty).
--    * content_without_configured_option: a teacher added questions for an
--      exam that is NOT in exam_options. NO ACTION IS REQUIRED — the app
--      derives its exam list from real content automatically, so these exams
--      are already selectable everywhere.
-- ============================================================================
SELECT o.label AS configured_exam,
       (SELECT count(*) FROM public.questions q WHERE q.exam_type = o.label AND q.deleted_at IS NULL) AS questions,
       (SELECT count(*) FROM public.tests t WHERE t.target_exam = o.label AND t.deleted_at IS NULL) AS published_tests
FROM public.exam_options o ORDER BY o.label;

SELECT DISTINCT q.exam_type AS exam_with_content_but_not_configured
FROM public.questions q
WHERE q.deleted_at IS NULL
  AND q.exam_type IS NOT NULL
  AND lower(q.exam_type) NOT IN (SELECT lower(label) FROM public.exam_options)
ORDER BY 1;

-- ============================================================================
-- 4) LIVE published papers / series per exam — also dynamic.
-- ============================================================================
SELECT target_exam, count(*) AS published_tests,
       count(*) FILTER (WHERE series_title IS NOT NULL) AS named_series
FROM public.tests WHERE deleted_at IS NULL GROUP BY target_exam ORDER BY target_exam;

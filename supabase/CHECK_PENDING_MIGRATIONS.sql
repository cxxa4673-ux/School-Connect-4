-- ============================================================================
-- School-Connect — did the pending migrations land? (read-only)
-- ============================================================================
--
-- HOW TO USE
--   Supabase dashboard -> SQL Editor -> New query -> paste -> Run.
--   It changes nothing. It prints one row per migration with OK / MISSING.
--
--   After supabase/RUN_PENDING_MIGRATIONS.sql, every row must say OK. If one
--   says MISSING, that migration did not run (usually because the paste was
--   cut short) — re-run the batch file, it is safe.
-- ============================================================================

WITH checks AS (
  SELECT
    1 AS ord,
    '20261018090000_teacher_classroom_records' AS migration,
    'attendance registers + assignments' AS what,
    (
      to_regclass('public.teacher_attendance') IS NOT NULL
      AND to_regclass('public.teacher_assignments') IS NOT NULL
      AND to_regclass('public.teacher_assignment_marks') IS NOT NULL
    ) AS ok

  UNION ALL
  SELECT
    2,
    '20261020090000_teacher_assignments_type_and_set_on',
    'assignment Type + Set on/Due',
    (
      EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = 'public' AND table_name = 'teacher_assignments'
                 AND column_name = 'type')
      AND EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'teacher_assignments'
                     AND column_name = 'set_on')
    )

  UNION ALL
  SELECT
    3,
    '20261020110000_cbt_audience',
    'CBT class/batch targeting + status',
    (
      EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = 'public' AND table_name = 'tests'
                 AND column_name = 'batch_ids')
      AND EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'tests'
                     AND column_name = 'standard_class')
      AND EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'tests'
                     AND column_name = 'max_attempts')
    )

  UNION ALL
  SELECT
    4,
    '20261021090000_storage_ledger',
    'storage_objects ledger + storage_usage_for()',
    (
      to_regclass('public.storage_objects') IS NOT NULL
      AND EXISTS (SELECT 1 FROM pg_proc p
                    JOIN pg_namespace n ON n.oid = p.pronamespace
                   WHERE n.nspname = 'public' AND p.proname = 'storage_usage_for')
    )

  UNION ALL
  SELECT
    5,
    '20261021150000_question_bank_scope',
    'question ownership + entitlements',
    (
      EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = 'public' AND table_name = 'questions'
                 AND column_name = 'institution_id')
      AND EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'questions'
                     AND column_name = 'content_hash')
      AND to_regclass('public.entitlements') IS NOT NULL
      AND to_regclass('public.questions_safe') IS NOT NULL
    )

  UNION ALL
  SELECT
    6,
    '20261021160000_syllabus_copy_on_write',
    'syllabus copy-on-write pointer',
    EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'syllabus_chapters'
               AND column_name = 'source_chapter_id')

  UNION ALL
  SELECT
    7,
    '20261021170000_storage_object_provider',
    'which backend holds each stored object',
    EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'storage_objects'
               AND column_name = 'provider')

  UNION ALL
  SELECT
    8,
    '20261022090000_institution_timetable',
    'campus timetable slots',
    (
      to_regclass('public.institution_timetable_slots') IS NOT NULL
      AND EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'institution_timetable_slots'
                     AND column_name = 'teacher_name')
    )
  UNION ALL
  SELECT
    9,
    '20261022110000_assignment_submissions',
    'assignment submissions (note + file)',
    (
      to_regclass('public.teacher_assignment_submissions') IS NOT NULL
      AND EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'teacher_assignment_submissions'
                     AND column_name = 'file_path')
    )
  UNION ALL
  SELECT
    10,
    '20261023120000_demo_school',
    'demo school (dataset ledger + access grants)',
    (
      to_regclass('public.demo_datasets') IS NOT NULL
      AND EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'institution_profile'
                     AND column_name = 'demo_owner')
    )

  UNION ALL
  -- The demo cannot save a single staff row without these two columns, and the
  -- failure looks like "the button does nothing" in the UI. They come from
  -- dashboard_setup.sql / the two migrations named above, not from the 10 in
  -- RUN_PENDING_MIGRATIONS.sql, so they get their own line here.
  SELECT
    11,
    '20260912100001_parent_link_and_missing_columns + 20261015090000_institute_designation',
    'profiles columns the demo school writes',
    (
      EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = 'public' AND table_name = 'profiles'
                 AND column_name = 'notification_prefs')
      AND EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'profiles'
                     AND column_name = 'institute_designation')
    )

)
-- Rows that are NOT part of the pending batch are preconditions: their
-- migration was applied long ago and is already folded into
-- supabase/dashboard_setup.sql, so they report OK before AND after the batch.
-- Saying so explicitly is what stops a vacuous check from being read as proof
-- that this batch ran (row 11 did exactly that: it passed against a base schema
-- with the batch stripped out).
, expected AS (
  SELECT
    checks.*,
    CASE WHEN ord = 11 THEN 'OK' ELSE 'MISSING' END AS expects
  FROM checks
)
SELECT
  ord,
  migration,
  what,
  expects,
  CASE WHEN ok THEN 'OK' ELSE 'MISSING' END AS status,
  -- Read EXPECTS vs STATUS: every MISSING row must flip to OK after the batch;
  -- an expected-OK row proves the schema, not the batch.
  CASE WHEN (CASE WHEN ok THEN 'OK' ELSE 'MISSING' END) = expects
       THEN 'as expected' ELSE 'UNEXPECTED' END AS verdict
FROM expected
ORDER BY ord;

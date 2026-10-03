-- ============================================================================
-- 20261003090000 — syllabus_chapters: the two columns only the setup script had
--
-- WHY
-- ---
-- #134 folded `target_exam` and `expected_questions` into the
-- syllabus_chapters block of dashboard_setup.sql, but no migration ever
-- created them on an EXISTING project: the base table (20260826112805) has
-- neither, and 046 only ALTERs `label` + `name`. audit-setup-coverage caught
-- exactly that:
--
--   ❌ 2 object(s) in supabase/dashboard_setup.sql with NO migration file
--      - COLUMN syllabus_chapters.target_exam
--      - COLUMN syllabus_chapters.expected_questions
--
-- The cost was real, not cosmetic: 047's backfill (`SET exams =
-- jsonb_build_array(target_exam)`) dies with `column "target_exam" does not
-- exist` on any project that upgrades by migrations, which is why
-- check-sql-applies (and the Supabase migration path generally) went red
-- after #134. The app writes these columns on every chapter publish, and
-- PostgREST refuses the whole write when a payload names an unknown column.
--
-- SAFE TO RUN ANYTIME: ADD COLUMN IF NOT EXISTS only. A project set up from
-- dashboard_setup.sql already has both columns (no-op), a project upgraded
-- through migrations finally gets them.
-- ============================================================================

ALTER TABLE public.syllabus_chapters
  ADD COLUMN IF NOT EXISTS target_exam TEXT;

ALTER TABLE public.syllabus_chapters
  ADD COLUMN IF NOT EXISTS expected_questions INTEGER DEFAULT 1;

NOTIFY pgrst, 'reload schema';

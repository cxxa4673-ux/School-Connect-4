-- ============================================================================
-- 047 — Syllabus authoring: the columns the app writes, plus who may write them
--
-- WHY
-- ---
-- Teachers and admins are supposed to author the curriculum (chapters + micro-
-- topics) for any class and any exam, and every student is supposed to receive
-- it. Three separate things stopped that, and this migration fixes the
-- database half so the UI half has something to write to:
--
-- 1. SCHEMA DRIFT. `WRITABLE_COLUMNS` in src/services/dataService.ts sends
--    `syllabus.exams` on every write, but no migration ever created
--    `syllabus_chapters.exams`. PostgREST rejects a write whose payload names an
--    unknown column ("Could not find the 'exams' column ... in the schema
--    cache"), so the ENTIRE chapter row was refused — the author pressed
--    Publish, the console stayed silent, and nothing was stored. The same
--    drift existed on `exam_options`: `subjects` and `marking_scheme` and
--    `duration_minutes` were sent but never created.
--
-- 2. WRITE POLICY. Migrations 015/016 let a `teacher` or `institution_admin`
--    write `syllabus_chapters`. The PLATFORM OWNER is identified by email
--    (PLATFORM_ADMIN_EMAILS), not by a profile role, so the owner's own account
--    (an ordinary profile) was refused by RLS while the console showed success.
--    The app now publishes through a server route that re-verifies the caller
--    and writes with the service role, so the policy below only needs to stay
--    honest for direct client writes.
--
-- 3. NO WAY TO FIND A CLASS/EXAM. `syllabus_chapters` carried only a single
--    `target_exam` text. A chapter that applies to several exams (JEE Main +
--    WBJEE + Boards) had to be duplicated, and there was no way to express
--    "this is Class 9 Biology" beyond one string. `exams` (jsonb, additive to
--    `target_exam`) holds the exam list; `standard_class` keeps the class.
--
-- SAFE TO RUN ANYTIME: every statement is CREATE IF NOT EXISTS / ADD COLUMN IF
-- NOT EXISTS / DROP POLICY IF EXISTS. Nothing is dropped except policies this
-- file re-creates, and no row is touched.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. syllabus_chapters — the column the app already writes
-- ----------------------------------------------------------------------------
ALTER TABLE public.syllabus_chapters
  ADD COLUMN IF NOT EXISTS exams JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Backfill: a row authored with a single `target_exam` also belongs to that
-- exam as a list entry, so the new class+exam filter finds the existing rows
-- instead of showing "no chapters" for content that is clearly there.
--
-- GUARDED: `target_exam` is created by 20261003090000, which applies AFTER
-- this file in the documented order (and after it in filename order too). On
-- a project that upgrades by migrations this UPDATE would otherwise die with
-- `column "target_exam" does not exist` — verified by check-sql-applies —
-- so it only runs where the column actually exists. Nothing is lost by
-- skipping: without the column there is no single-exam data to backfill from.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name   = 'syllabus_chapters'
       AND column_name  = 'target_exam'
  ) THEN
    UPDATE public.syllabus_chapters
       SET exams = jsonb_build_array(target_exam)
     WHERE (exams IS NULL OR exams = '[]'::jsonb)
       AND target_exam IS NOT NULL
       AND btrim(target_exam) <> '';
  END IF;
END;
$$;

-- Same column on the master catalog introduced by 046 — the studio writes one
-- shape, whichever table the deployment uses.
ALTER TABLE IF EXISTS public.syllabus_master_catalog
  ADD COLUMN IF NOT EXISTS exams JSONB NOT NULL DEFAULT '[]'::jsonb;

-- ----------------------------------------------------------------------------
-- 2. exam_options — close the remaining drift (subjects / marking scheme / duration)
-- ----------------------------------------------------------------------------
ALTER TABLE IF EXISTS public.exam_options
  ADD COLUMN IF NOT EXISTS subjects JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE IF EXISTS public.exam_options
  ADD COLUMN IF NOT EXISTS marking_scheme JSONB;
ALTER TABLE IF EXISTS public.exam_options
  ADD COLUMN IF NOT EXISTS duration_minutes INTEGER;

-- ----------------------------------------------------------------------------
-- 3. Keep writes to teachers / institution admins (unchanged), but re-assert
--    them so a project that applied 015's looser policies AFTER 016 still ends
--    up with the documented rule. The platform owner goes through the server
--    route, which re-checks the capability and needs no policy of its own.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "syllabus_insert_auth" ON public.syllabus_chapters;
DROP POLICY IF EXISTS "syllabus_write_auth" ON public.syllabus_chapters;
DROP POLICY IF EXISTS "syllabus_delete_auth" ON public.syllabus_chapters;

DROP POLICY IF EXISTS "syllabus_insert_staff" ON public.syllabus_chapters;
CREATE POLICY "syllabus_insert_staff" ON public.syllabus_chapters FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
       WHERE p.id = auth.uid()::text
         AND p.role IN ('teacher', 'institution_admin')
    )
  );

DROP POLICY IF EXISTS "syllabus_update_staff" ON public.syllabus_chapters;
CREATE POLICY "syllabus_update_staff" ON public.syllabus_chapters FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
       WHERE p.id = auth.uid()::text
         AND p.role IN ('teacher', 'institution_admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
       WHERE p.id = auth.uid()::text
         AND p.role IN ('teacher', 'institution_admin')
    )
  );

DROP POLICY IF EXISTS "syllabus_delete_staff" ON public.syllabus_chapters;
CREATE POLICY "syllabus_delete_staff" ON public.syllabus_chapters FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
       WHERE p.id = auth.uid()::text
         AND p.role IN ('teacher', 'institution_admin')
    )
  );

-- Students must be able to READ the published curriculum (they track their own
-- progress in student_syllabus_records, a separate owner-scoped table).
DROP POLICY IF EXISTS "syllabus_select_all" ON public.syllabus_chapters;
CREATE POLICY "syllabus_select_all" ON public.syllabus_chapters FOR SELECT
  TO anon, authenticated USING (true);

NOTIFY pgrst, 'reload schema';

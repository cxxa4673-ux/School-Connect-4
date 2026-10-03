-- ============================================================================
-- Close the write-to-everything hole migration 046 opened.
--
-- WHAT 046 DID
-- ------------
--   CREATE POLICY "Staff manage syllabus chapters" ON syllabus_chapters
--     FOR ALL USING (true) WITH CHECK (true);
--   … same for syllabus_master_catalog, exam_options and class_options.
--
-- The names say "staff", the rules say EVERYONE. There is no `TO authenticated`
-- clause and no role check, so the policy applies to the `anon` role too: any
-- visitor holding the public anon key could INSERT, UPDATE or DELETE the global
-- exam list, the class list and every curriculum chapter on the platform.
--
-- Because PostgreSQL OR-s permissive policies, these also silently cancelled
-- the admin-only rules of migrations 029/036 and the staff-only rules of 016 —
-- the hardening those migrations describe was no longer in force on any project
-- that applied 046.
--
-- The student-progress policies had the same shape of hole:
--   USING (auth.uid() IS NULL OR student_id::text = auth.uid()::text)
-- i.e. "if you are not signed in, you may read and write EVERY student's
-- progress row". Signed-out is the one case that must never pass.
--
-- WHAT THIS DOES
-- --------------
-- Drops the four `FOR ALL USING (true)` policies and the two anon-bypassing
-- progress policies, then restores the intended rules:
--   · SELECT stays open to authenticated users (dropdowns and syllabus views
--     must keep working for students and parents);
--   · syllabus chapters/catalog: write = teacher or institution_admin (016);
--   · exam_options / class_options: write = institution_admin (029 + 036) —
--     the platform admin writes through the service-role route
--     POST /api/platform-content/catalog, which is unaffected by RLS;
--   · progress rows: the owning student only, never anon.
--
-- SAFE TO RUN ANYTIME: policy changes only, idempotent, no data touched.
-- ============================================================================

-- ── 1. Remove the permissive catch-alls ─────────────────────────────────────
DROP POLICY IF EXISTS "Staff manage syllabus catalog"  ON public.syllabus_master_catalog;
DROP POLICY IF EXISTS "Staff manage syllabus chapters" ON public.syllabus_chapters;
DROP POLICY IF EXISTS "Staff manage exam options"      ON public.exam_options;
DROP POLICY IF EXISTS "Staff manage class options"     ON public.class_options;

-- Anonymous visitors must not read these either: the whole app is behind sign-in.
DROP POLICY IF EXISTS "Public read exam options"      ON public.exam_options;
DROP POLICY IF EXISTS "Public read class options"     ON public.class_options;
DROP POLICY IF EXISTS "Public read syllabus catalog"  ON public.syllabus_master_catalog;
DROP POLICY IF EXISTS "Public read syllabus chapters" ON public.syllabus_chapters;

-- ── 2. Reads: signed-in users only ──────────────────────────────────────────
DROP POLICY IF EXISTS "eo_select_auth" ON public.exam_options;
CREATE POLICY "eo_select_auth" ON public.exam_options
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "co_select_auth" ON public.class_options;
CREATE POLICY "co_select_auth" ON public.class_options
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "smc_select_auth" ON public.syllabus_master_catalog;
CREATE POLICY "smc_select_auth" ON public.syllabus_master_catalog
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "syllabus_select_auth" ON public.syllabus_chapters;
CREATE POLICY "syllabus_select_auth" ON public.syllabus_chapters
  FOR SELECT TO authenticated USING (true);

-- ── 3. Curriculum writes: staff only (restores migration 016) ───────────────
CREATE OR REPLACE FUNCTION public.is_curriculum_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()::text
      AND role IN ('teacher', 'institution_admin')
  );
$$;

DROP POLICY IF EXISTS "syllabus_insert_staff" ON public.syllabus_chapters;
CREATE POLICY "syllabus_insert_staff" ON public.syllabus_chapters
  FOR INSERT TO authenticated WITH CHECK (public.is_curriculum_staff());

DROP POLICY IF EXISTS "syllabus_update_staff" ON public.syllabus_chapters;
CREATE POLICY "syllabus_update_staff" ON public.syllabus_chapters
  FOR UPDATE TO authenticated
  USING (public.is_curriculum_staff())
  WITH CHECK (public.is_curriculum_staff());

DROP POLICY IF EXISTS "syllabus_delete_staff" ON public.syllabus_chapters;
CREATE POLICY "syllabus_delete_staff" ON public.syllabus_chapters
  FOR DELETE TO authenticated USING (public.is_curriculum_staff());

DROP POLICY IF EXISTS "smc_write_staff" ON public.syllabus_master_catalog;
CREATE POLICY "smc_write_staff" ON public.syllabus_master_catalog
  FOR ALL TO authenticated
  USING (public.is_curriculum_staff())
  WITH CHECK (public.is_curriculum_staff());

-- ── 4. Catalog writes: institution_admin only (restores 029 + 036) ──────────
DROP POLICY IF EXISTS "eo_insert_admin" ON public.exam_options;
CREATE POLICY "eo_insert_admin" ON public.exam_options
  FOR INSERT TO authenticated WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "eo_update_admin" ON public.exam_options;
CREATE POLICY "eo_update_admin" ON public.exam_options
  FOR UPDATE TO authenticated
  USING (public.is_institution_admin())
  WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "eo_delete_admin" ON public.exam_options;
CREATE POLICY "eo_delete_admin" ON public.exam_options
  FOR DELETE TO authenticated USING (public.is_institution_admin());

DROP POLICY IF EXISTS "co_insert_admin" ON public.class_options;
CREATE POLICY "co_insert_admin" ON public.class_options
  FOR INSERT TO authenticated WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "co_update_admin" ON public.class_options;
CREATE POLICY "co_update_admin" ON public.class_options
  FOR UPDATE TO authenticated
  USING (public.is_institution_admin())
  WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "co_delete_admin" ON public.class_options;
CREATE POLICY "co_delete_admin" ON public.class_options
  FOR DELETE TO authenticated USING (public.is_institution_admin());

-- ── 5. Progress rows: the owning student, never anon ────────────────────────
DROP POLICY IF EXISTS "Students manage own progress" ON public.student_syllabus_progress;
DROP POLICY IF EXISTS "ssp_owner_all" ON public.student_syllabus_progress;
CREATE POLICY "ssp_owner_all" ON public.student_syllabus_progress
  FOR ALL TO authenticated
  USING (student_id::text = auth.uid()::text)
  WITH CHECK (student_id::text = auth.uid()::text);

DROP POLICY IF EXISTS "Students manage own records" ON public.student_syllabus_records;
DROP POLICY IF EXISTS "ssr_owner_all" ON public.student_syllabus_records;
CREATE POLICY "ssr_owner_all" ON public.student_syllabus_records
  FOR ALL TO authenticated
  USING (student_id::text = auth.uid()::text)
  WITH CHECK (student_id::text = auth.uid()::text);

NOTIFY pgrst, 'reload schema';

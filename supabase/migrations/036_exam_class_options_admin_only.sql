-- ============================================================================
-- 036 — Finish what 029 started: exam/class options are admin-only for real
--
-- WHY
-- ---
-- Migration 022 created `eo_insert_staff` / `eo_update_staff` /
-- `eo_delete_staff` (and the `co_*` twins) allowing role IN
-- ('teacher','institution_admin') to write the GLOBAL exam/class catalogues.
-- Migration 029 then "narrowed writes to institution_admin" — but it only
-- dropped the older `_auth` policies and left the `_staff` ones in place.
--
-- PostgreSQL OR-s permissive policies together, so on any project that ran 022
-- the effective rule stayed "teacher OR institution_admin", i.e. any teacher
-- could still delete "JEE Main" for every account on the platform. 029's own
-- header says the opposite, so the database and its documentation disagreed.
--
-- Only the institution dashboard (`ExamClassManager`, reachable solely from the
-- institution_admin portal) writes these tables, so dropping the `_staff`
-- policies changes no supported flow.
--
-- SAFE TO RUN ANYTIME: DROP POLICY IF EXISTS only, idempotent, SELECT is
-- untouched (dropdowns keep working for every signed-in user).
-- ============================================================================

DROP POLICY IF EXISTS "eo_insert_staff" ON exam_options;
DROP POLICY IF EXISTS "eo_update_staff" ON exam_options;
DROP POLICY IF EXISTS "eo_delete_staff" ON exam_options;

DROP POLICY IF EXISTS "co_insert_staff" ON class_options;
DROP POLICY IF EXISTS "co_update_staff" ON class_options;
DROP POLICY IF EXISTS "co_delete_staff" ON class_options;

-- 029 created these; re-assert them so a project that somehow applied 022
-- AFTER 029 (out-of-order dashboard paste) still ends up admin-only.
DROP POLICY IF EXISTS "eo_insert_admin" ON exam_options;
CREATE POLICY "eo_insert_admin" ON exam_options
  FOR INSERT TO authenticated
  WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "eo_update_admin" ON exam_options;
CREATE POLICY "eo_update_admin" ON exam_options
  FOR UPDATE TO authenticated
  USING (public.is_institution_admin())
  WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "eo_delete_admin" ON exam_options;
CREATE POLICY "eo_delete_admin" ON exam_options
  FOR DELETE TO authenticated
  USING (public.is_institution_admin());

DROP POLICY IF EXISTS "co_insert_admin" ON class_options;
CREATE POLICY "co_insert_admin" ON class_options
  FOR INSERT TO authenticated
  WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "co_update_admin" ON class_options;
CREATE POLICY "co_update_admin" ON class_options
  FOR UPDATE TO authenticated
  USING (public.is_institution_admin())
  WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "co_delete_admin" ON class_options;
CREATE POLICY "co_delete_admin" ON class_options
  FOR DELETE TO authenticated
  USING (public.is_institution_admin());

NOTIFY pgrst, 'reload schema';

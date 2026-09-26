-- ============================================================================
-- 029 — Restrict writes on the shared exam/class option tables
--
-- WHY
-- ---
-- `exam_options` and `class_options` are GLOBAL reference tables: every
-- account on the platform reads them in the sign-up form, the onboarding
-- wizard, the batch form and the syllabus filters.
--
-- Migration 006 deliberately left them writable by ANY authenticated user:
--
--     CREATE POLICY "eo_delete_auth" ON exam_options FOR DELETE
--       TO authenticated USING (true);
--
-- That was fine while the only UI that touched them sat behind the
-- institution sidebar — but the router had no role gate, so any signed-in
-- student could open `?view=institution-settings` and delete "JEE Main" for
-- EVERY user on the platform, with no confirmation and no undo.
--
-- This migration narrows INSERT / UPDATE / DELETE on both tables to
-- `institution_admin` accounts. SELECT stays open to every authenticated
-- user (the dropdowns must keep working for students).
--
-- HOW
-- ---
-- The role check reads `profiles`, which is itself RLS-protected. A plain
-- `EXISTS (SELECT … FROM profiles …)` inside a policy re-enters that table's
-- policies and is both slow and (with 016/018 in play) recursion-prone, so the
-- lookup is wrapped in a `SECURITY DEFINER` helper — the same pattern 018 uses
-- for `get_my_profile()`. The function runs with the owner's privileges but
-- returns a single boolean about the CALLER's own row; it exposes nothing an
-- authenticated user could not already read.
--
-- Idempotent: safe to re-run (every CREATE POLICY is preceded by a matching
-- DROP POLICY IF EXISTS — without that a second paste died with
-- `42710: policy "eo_insert_admin" ... already exists`).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Helper: is the caller an institution admin?
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_institution_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.profiles p
     WHERE p.id = (SELECT auth.uid())::text
       AND p.role = 'institution_admin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_institution_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_institution_admin() FROM anon;
GRANT EXECUTE ON FUNCTION public.is_institution_admin() TO authenticated;

-- ----------------------------------------------------------------------------
-- 2. exam_options — anyone may read, only an institution admin may write
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "eo_insert_auth" ON exam_options;
DROP POLICY IF EXISTS "eo_update_auth" ON exam_options;
DROP POLICY IF EXISTS "eo_delete_auth" ON exam_options;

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

-- ----------------------------------------------------------------------------
-- 3. class_options — same rule
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "co_insert_auth" ON class_options;
DROP POLICY IF EXISTS "co_update_auth" ON class_options;
DROP POLICY IF EXISTS "co_delete_auth" ON class_options;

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

COMMENT ON TABLE exam_options IS
  'Global target-exam catalogue. Readable by every authenticated user; writable only by institution_admin (migration 029).';
COMMENT ON TABLE class_options IS
  'Global class/standard catalogue. Readable by every authenticated user; writable only by institution_admin (migration 029).';

-- Security/linter cleanup (UNAPPLIED): review on each deployment before applying.
-- Five server-only RLS tables in the tracked schema have no policies; a sixth
-- legacy no-policy table, public.colors, is not part of the app/schema and is
-- retired below if present. No browser role needs access to any of them.
-- Code-use audit: src/, server.ts, scripts/ and public/ have no .from('colors')
-- or .rpc('get_database_json') call. The five live tables are used only through
-- server service-role routes; see docs/DB_SECURITY_CLEANUP_2026-10-13.md.
--
-- Operator preflight: back up/inspect any existing public.colors rows and
-- dependencies. DROP TABLE/FUNCTION are intentional and irreversible without
-- a backup; no CASCADE is used, so an unexpected dependency blocks the change.

-- Make the intended server-only boundary explicit, including for deployments
-- where default table privileges were granted to anon/authenticated. A
-- RESTRICTIVE false policy cannot be overridden by another permissive policy;
-- service_role continues to bypass RLS, and no client permissions are added.
REVOKE ALL ON TABLE public.join_requests FROM anon, authenticated;
DROP POLICY IF EXISTS "join_requests_server_only" ON public.join_requests;
CREATE POLICY "join_requests_server_only" ON public.join_requests
  AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);

REVOKE ALL ON TABLE public.institution_reviews FROM anon, authenticated;
DROP POLICY IF EXISTS "institution_reviews_server_only" ON public.institution_reviews;
CREATE POLICY "institution_reviews_server_only" ON public.institution_reviews
  AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);

REVOKE ALL ON TABLE public.platform_notifications FROM anon, authenticated;
DROP POLICY IF EXISTS "platform_notifications_server_only" ON public.platform_notifications;
CREATE POLICY "platform_notifications_server_only" ON public.platform_notifications
  AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);

REVOKE ALL ON TABLE public.platform_commerce_audit FROM anon, authenticated;
DROP POLICY IF EXISTS "platform_commerce_audit_server_only" ON public.platform_commerce_audit;
CREATE POLICY "platform_commerce_audit_server_only" ON public.platform_commerce_audit
  AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);

REVOKE ALL ON TABLE public.platform_safety_audit FROM anon, authenticated;
DROP POLICY IF EXISTS "platform_safety_audit_server_only" ON public.platform_safety_audit;
CREATE POLICY "platform_safety_audit_server_only" ON public.platform_safety_audit
  AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);

-- 045 granted anon EXECUTE for public papers. Direct anonymous RPC access is
-- retired; signed-in students/staff keep their existing grants and embargo
-- rules. The server's rate-limited public start route checks publication and
-- schedule before using its server-only client to fetch an open public paper.
REVOKE ALL ON FUNCTION public.test_paper(text) FROM PUBLIC, anon;

-- Historic duplicate names (017/049 already remove them on fresh setups).
-- Keep the original/covering indexes. Do not drop constraint-backed indexes.
DROP INDEX IF EXISTS public.idx_bookmarks_user;
DROP INDEX IF EXISTS public.idx_student_progress_lookup;
DROP INDEX IF EXISTS public.idx_syllabus_master_subject_class;

-- Not created in this repo's schema; remove only if a legacy project has them.
-- RESTRICT (the default) refuses a drop if any unexpected object depends on it.
DROP FUNCTION IF EXISTS public.get_database_json();
DROP TABLE IF EXISTS public.colors;

NOTIFY pgrst, 'reload schema';

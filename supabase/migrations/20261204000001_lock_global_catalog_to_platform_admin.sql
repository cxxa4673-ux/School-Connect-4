-- ============================================================================
-- 20261204000001 — Lock global exam_options / class_options to platform admin
-- ============================================================================
-- `exam_options` and `class_options` are platform-wide dropdown catalogs used
-- by every school and student. Allowing any single-tenant `institution_admin`
-- (reachable via self-service `/api/institution/become-founder`) to delete or
-- mutate global rows enables cross-tenant catalog disruption.
--
-- Writes now go exclusively through `POST /api/platform-admin/catalog`
-- (verified against PLATFORM_ADMIN_EMAILS using the service-role client).
-- SELECT remains open to authenticated users for dropdown rendering.
-- SAFE TO RUN ANYTIME: DROP POLICY IF EXISTS only, idempotent.
-- ============================================================================

DROP POLICY IF EXISTS "eo_insert_admin" ON public.exam_options;
DROP POLICY IF EXISTS "eo_update_admin" ON public.exam_options;
DROP POLICY IF EXISTS "eo_delete_admin" ON public.exam_options;

DROP POLICY IF EXISTS "co_insert_admin" ON public.class_options;
DROP POLICY IF EXISTS "co_update_admin" ON public.class_options;
DROP POLICY IF EXISTS "co_delete_admin" ON public.class_options;

NOTIFY pgrst, 'reload schema';

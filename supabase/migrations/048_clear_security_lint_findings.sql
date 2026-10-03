-- ============================================================================
-- 048 — Clear the 2026-10-03 Supabase linter findings (security pass)
--
-- WHY
-- ---
-- The Database Linter reported 20 findings. Every one is either fixed here or
-- explicitly accepted (with the reason recorded below, in §10). Two groups
-- needed SQL:
--
-- 1. [0024 rls_policy_always_true] — six write policies that evaluate to TRUE
--    for everyone. Four of them (the `Staff manage *` ones) are a regression
--    046 itself introduced: 036 had just made exam/class options
--    admin-only, and 046 re-added `FOR ALL USING (true) WITH CHECK (true)` on
--    top — permissive policies OR together, so 036's checks became decorative.
--    The remaining three (`co_all_admin`, `eo_all_admin`, `sc_all_admin`) were
--    created directly in the deployed project — they exist in no file in this
--    repo, which is exactly why the drift detector never caught them. A
--    permissive ALL-policy with `USING (true)` on exam/class catalogues lets
--    any signed-in account rename "JEE Main" for every school on the platform
--    (and with no TO-clause, even `anon`, subject only to table GRANTs).
--
-- 2. [0011 function_search_path_mutable] — `sc_platform_fee_pct()`,
--    `sc_price_paise(text)` and `custom_access_token_hook(jsonb)` had no
--    pinned search_path. Pinning costs nothing here (see each section) and
--    closes the shadowing class of attacks the lint is about.
--
-- 3. [0028/0029 SECURITY DEFINER callable via /rpc] — split in two:
--    a genuine over-exposure (a TRIGGER function reachable through
--    `POST /rest/v1/rpc/sc_sync_item_rating`, a health function that never
--    needed definer privileges, and a housekeeping function no client calls),
--    and deliberate client-RPC surface (documented in §10, unchanged).
--
-- SAFE TO RUN ANYTIME: ALTER FUNCTION / DROP POLICY IF EXISTS / CREATE OR
-- REPLACE only; every policy this file re-creates it first drops by name; no
-- row is touched; every guarded block is a no-op where the object is absent,
-- so fresh projects (setup script or full migration chain) and long-deployed
-- projects (with the ad-hoc policies) end up in the same state.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. [0011] Store pricing helpers — pin search_path.
--
--    Bodies (035/041) call only pg_catalog functions (lower, btrim,
--    regexp_replace, round); pg_catalog is searched before these entries
--    anyway, so nothing resolves differently after the pin. No body change →
--    `scripts/check-store-migrations.mjs`, which compares the fee percent
--    against PLATFORM_FEE_PCT in src/types.store.ts, is untouched.
-- ----------------------------------------------------------------------------
ALTER FUNCTION public.sc_platform_fee_pct() SET search_path = public, pg_temp;
ALTER FUNCTION public.sc_price_paise(text) SET search_path = public, pg_temp;

-- ----------------------------------------------------------------------------
-- 2. [0011] Auth hook — pin search_path.
--
--    `custom_access_token_hook` is created directly in the project (Supabase's
--    Access Token Hook flow), not by any file in this repo, and its body may
--    reference unqualified `public` tables — so pin `public, pg_temp`, never
--    ''. Lookup-by-name + dynamic ALTER: works whatever the registered
--    signature is, and is a no-op where no hook exists.
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS sig
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname = 'custom_access_token_hook'
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET search_path = public, pg_temp', r.sig);
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 3. [0024] exam_options / class_options — undo 046's blanket ALL-policy and
--    the deployed `*_all_admin` one, then re-assert 036's admin-only rule.
--
--    Re-asserting the `eo_*_admin` / `co_*_admin` trio verbatim from 036 (not
--    trusting that it "must already be applied"): a project that got 046's
--    paste but skipped 036 ends up correct, and 036 itself used the same
--    drop-then-create pattern for exactly that reason. SELECT stays public —
--    046's own `Public read exam/class options` keep the dropdowns working
--    for signed-out visitors.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Staff manage exam options" ON public.exam_options;
DROP POLICY IF EXISTS "eo_all_admin" ON public.exam_options;
DROP POLICY IF EXISTS "Staff manage class options" ON public.class_options;
DROP POLICY IF EXISTS "co_all_admin" ON public.class_options;

DROP POLICY IF EXISTS "eo_insert_admin" ON public.exam_options;
CREATE POLICY "eo_insert_admin" ON public.exam_options
  FOR INSERT TO authenticated
  WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "eo_update_admin" ON public.exam_options;
CREATE POLICY "eo_update_admin" ON public.exam_options
  FOR UPDATE TO authenticated
  USING (public.is_institution_admin())
  WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "eo_delete_admin" ON public.exam_options;
CREATE POLICY "eo_delete_admin" ON public.exam_options
  FOR DELETE TO authenticated
  USING (public.is_institution_admin());

DROP POLICY IF EXISTS "co_insert_admin" ON public.class_options;
CREATE POLICY "co_insert_admin" ON public.class_options
  FOR INSERT TO authenticated
  WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "co_update_admin" ON public.class_options;
CREATE POLICY "co_update_admin" ON public.class_options
  FOR UPDATE TO authenticated
  USING (public.is_institution_admin())
  WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "co_delete_admin" ON public.class_options;
CREATE POLICY "co_delete_admin" ON public.class_options
  FOR DELETE TO authenticated
  USING (public.is_institution_admin());

-- ----------------------------------------------------------------------------
-- 4. [0024] syllabus_master_catalog — replace `Staff manage syllabus catalog`
--    (046, FOR ALL USING (true)) with the same scoping 047 established for
--    syllabus_chapters: teachers and institution admins write, everyone
--    reads. The platform owner publishes through POST /api/syllabus/chapters
--    and /api/platform-admin/catalog, which verify the caller server-side and
--    write with the service-role client — service_role bypasses RLS, so this
--    policy only has to stay honest for direct client writes.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Staff manage syllabus catalog" ON public.syllabus_master_catalog;
DROP POLICY IF EXISTS "smc_all_admin" ON public.syllabus_master_catalog;

DROP POLICY IF EXISTS "syllabus_catalog_insert_staff" ON public.syllabus_master_catalog;
CREATE POLICY "syllabus_catalog_insert_staff" ON public.syllabus_master_catalog
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
       WHERE p.id = auth.uid()::text
         AND p.role IN ('teacher', 'institution_admin')
    )
  );

DROP POLICY IF EXISTS "syllabus_catalog_update_staff" ON public.syllabus_master_catalog;
CREATE POLICY "syllabus_catalog_update_staff" ON public.syllabus_master_catalog
  FOR UPDATE TO authenticated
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

DROP POLICY IF EXISTS "syllabus_catalog_delete_staff" ON public.syllabus_master_catalog;
CREATE POLICY "syllabus_catalog_delete_staff" ON public.syllabus_master_catalog
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
       WHERE p.id = auth.uid()::text
         AND p.role IN ('teacher', 'institution_admin')
    )
  );

-- SELECT: 046's `Public read syllabus catalog` (FOR SELECT USING (true))
-- stays as-is — the linter's SELECT-with-true exclusion covers it, and the
-- catalogue is reference data every student receives.

-- ----------------------------------------------------------------------------
-- 5. [0024] syllabus_chapters — drop the deployed `sc_all_admin`.
--
--    047 already replaced 046's `Staff manage syllabus chapters` with scoped
--    `syllabus_*_staff` policies; the ad-hoc always-true twin was the only
--    thing still bypassing them. Nothing is re-created here — 047 owns this
--    table.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "sc_all_admin" ON public.syllabus_chapters;

-- ----------------------------------------------------------------------------
-- 6. [adjacent hole, same 046 block] "Students manage own progress/records"
--    had `auth.uid() IS NULL OR ...` as a disjunct — for `anon` (and for any
--    caller without a JWT claim) the first term is TRUE, so an anonymous
--    request could read AND overwrite every student's syllabus progress.
--    The constant-true test missed it only because the expression is not
--    literally `true`. Owner-scoped checks alone are enough: service_role
--    (the only trusted cross-account writer, e.g. 028's parent mirror backfill
--    done by an operator) and the SQL editor run as `postgres` — both bypass
--    RLS rather than lean on this disjunct, and every app read/write already
--    filters by the owner (src/lib/userScope.ts `student_id: user.id`).
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Students manage own progress" ON public.student_syllabus_progress;
CREATE POLICY "Students manage own progress" ON public.student_syllabus_progress
  FOR ALL TO authenticated
  USING (student_id::text = auth.uid()::text)
  WITH CHECK (student_id::text = auth.uid()::text);

DROP POLICY IF EXISTS "Students manage own records" ON public.student_syllabus_records;
CREATE POLICY "Students manage own records" ON public.student_syllabus_records
  FOR ALL TO authenticated
  USING (student_id::text = auth.uid()::text)
  WITH CHECK (student_id::text = auth.uid()::text);

-- ----------------------------------------------------------------------------
-- 7. [0028/0029] sc_sync_item_rating() is a TRIGGER function (035, 040) — it
--    exists to run inside ` trg_sync_item_rating`, and a trigger firing does
--    not check EXECUTE grants. The default Supabase function GRANTs left it
--    callable anyway: `POST /rest/v1/rpc/sc_sync_item_rating {}` executed a
--    SECURITY DEFINER body as anon. No app code calls it via RPC (the one
--    reference in BookStore.tsx is a comment), so taking the grants back
--    breaks nothing and deletes the attack surface.
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.sc_sync_item_rating() FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 8. [0028/0029] chat_delivery_health() — SECURITY DEFINER → SECURITY INVOKER.
--
--    023's own header: "returns structural booleans only: no rows, no user
--    data, no secrets". The body reads pg_attribute / pg_class / pg_policies /
--    pg_publication_tables / pg_constraint — catalogs are world-readable, so
--    INVOKER answers exactly what DEFINER answered, for every role. The app's
--    GET /api/chat/health calls it with the ANON key (src/server/
--    chatDeliveryHealth.ts), and 023 granted anon+authenticated on purpose —
--    those grants stay; only the definer privilege goes, which is what the
--    two linter findings were about. search_path was already pinned by 023.
-- ----------------------------------------------------------------------------
ALTER FUNCTION public.chat_delivery_health() SECURITY INVOKER;

-- ----------------------------------------------------------------------------
-- 9. [0029] cleanup_call_signals() — housekeeping created directly in the
--    deployed project (no file in this repo defines it, and no repo code
--    calls it). A maintenance routine belongs to the operator and the
--    scheduler, not to /rpc. Guarded like §2 so projects without it are
--    untouched.
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS sig
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname = 'cleanup_call_signals'
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', r.sig);
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 10. Accepted-as-intentional (no SQL; recorded so the next audit doesn't
--     rediscover the same twenty findings):
--
--   * test_paper(text) — 043 revoked anon, 045 deliberately re-granted it so
--     a signed-out visitor can open an already-published, past-embargo paper
--     (README: signed-out renders the public catalogue). The function re-derives
--     the caller itself (`not_signed_in` hard-fail) and re-applies
--     `test_select_scoped` + the embargo window before returning anything.
--   * get_my_profile() / is_institution_admin() — SECURITY DEFINER is the
--     mechanism that breaks the RLS recursion cycle on `profiles`; both are
--     revoked from PUBLIC+anon and granted to `authenticated` only (018/027,
--     029), and each returns only facts about the caller's OWN row.
--   * join_study_group(text) — already revoked from PUBLIC+anon, granted to
--     authenticated (20260919100000); the linter note is about ANY
--     authenticated RPC into a definer function, which is the intended flow.
--   * auth_leaked_password_protection — not a database object: enable it in
--     Supabase Dashboard → Authentication → Policies ("Leaked password
--     protection"), it cannot be fixed from a migration.
-- ----------------------------------------------------------------------------

NOTIFY pgrst, 'reload schema';

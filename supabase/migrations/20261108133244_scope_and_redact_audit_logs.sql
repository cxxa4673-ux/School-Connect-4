-- ============================================================================
-- 20261108133244_scope_and_redact_audit_logs.sql
-- Security Remediation: Tenant-Scoped Audit RLS & PII/Payment Snapshot Redaction
-- ============================================================================
-- Remediates cross-tenant disclosure on `audit_logs` and `audit_logs_archive`:
--   1. Adds `institution_id` to `public.audit_logs` and `public.audit_logs_archive`
--      and auto-stamps campus tenant scope in `stamp_audit_actor()` and
--      `record_sensitive_table_audit()` while keeping personal commerce /
--      subscription rows (`store_orders`, `store_payouts`, `plan_payments`,
--      `entitlements`) non-institutional (`institution_id IS NULL`).
--   2. Replaces raw `to_jsonb(OLD/NEW)` serialization in
--      `record_sensitive_table_audit()` with `redact_audit_row_snapshot()`,
--      omitting emails, phone numbers, child-link arrays/requests, campus
--      rosters/fee ledgers, provider payment/order IDs, and client IP/UA headers.
--   3. Tightens `audit_select_admin_or_own` on `public.audit_logs` so
--      `institution_admin` may only read rows belonging to their own campus
--      (`institution_id`), and restricts `audit_archive_select_admin` on
--      `public.audit_logs_archive` strictly to `platform_admin`.
--   4. Backfills `institution_id` and scrubs any previously persisted raw
--      sensitive snapshots and IP/User-Agent values in `audit_logs` and
--      `audit_logs_archive`.

ALTER TABLE public.audit_logs
  ADD COLUMN IF NOT EXISTS institution_id text;

ALTER TABLE public.audit_logs_archive
  ADD COLUMN IF NOT EXISTS institution_id text;

CREATE INDEX IF NOT EXISTS idx_audit_logs_institution_created
  ON public.audit_logs (institution_id, created_at DESC)
  WHERE institution_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.redact_audit_row_snapshot(
  p_table text,
  p_row jsonb
)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $fn$
  SELECT CASE
    WHEN p_row IS NULL THEN NULL
    WHEN p_table = 'profiles' THEN jsonb_strip_nulls(jsonb_build_object(
      'id', p_row -> 'id',
      'role', p_row -> 'role',
      'institute_designation', p_row -> 'institute_designation',
      'institution_id', p_row -> 'institution_id',
      'is_deleted', p_row -> 'is_deleted'
    ))
    WHEN p_table = 'institution_profile' THEN jsonb_strip_nulls(jsonb_build_object(
      'id', p_row -> 'id',
      'name', p_row -> 'name',
      'type', p_row -> 'type',
      'listing_status', p_row -> 'listing_status',
      'is_verified', p_row -> 'is_verified'
    ))
    WHEN p_table = 'store_orders' THEN jsonb_strip_nulls(jsonb_build_object(
      'id', p_row -> 'id',
      'item_id', p_row -> 'item_id',
      'status', p_row -> 'status',
      'currency', p_row -> 'currency'
    ))
    WHEN p_table = 'store_payouts' THEN jsonb_strip_nulls(jsonb_build_object(
      'id', p_row -> 'id',
      'status', p_row -> 'status'
    ))
    WHEN p_table = 'plan_payments' THEN jsonb_strip_nulls(jsonb_build_object(
      'id', p_row -> 'id',
      'plan_id', p_row -> 'plan_id',
      'kind', p_row -> 'kind',
      'status', p_row -> 'status'
    ))
    WHEN p_table = 'entitlements' THEN jsonb_strip_nulls(jsonb_build_object(
      'id', p_row -> 'id',
      'item_id', p_row -> 'item_id',
      'version_pinned', p_row -> 'version_pinned',
      'revoked_at', p_row -> 'revoked_at'
    ))
    ELSE '{}'::jsonb
  END;
$fn$;

CREATE OR REPLACE FUNCTION public.stamp_audit_actor()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  prof_role text;
  prof_inst text;
BEGIN
  SELECT role, nullif(btrim(institution_id), '')
    INTO prof_role, prof_inst
    FROM public.profiles
   WHERE id = NEW.actor_id;

  NEW.actor_role := COALESCE(prof_role, NEW.actor_role, 'student');

  IF NEW.target_table IN ('store_orders', 'store_payouts', 'plan_payments', 'entitlements') THEN
    NEW.institution_id := NULL;
  ELSIF NEW.institution_id IS NULL OR btrim(NEW.institution_id) = '' THEN
    IF NEW.target_table = 'institution_profile' AND nullif(btrim(NEW.target_id), '') IS NOT NULL THEN
      NEW.institution_id := btrim(NEW.target_id);
    ELSIF prof_inst IS NOT NULL AND prof_inst <> 'indep' THEN
      NEW.institution_id := prof_inst;
    ELSIF prof_role = 'institution_admin' AND NEW.actor_id IS NOT NULL AND NEW.actor_id <> 'system' THEN
      NEW.institution_id := NEW.actor_id;
    END IF;
  ELSIF btrim(NEW.institution_id) = 'indep' THEN
    NEW.institution_id := NULL;
  END IF;

  RETURN NEW;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.record_sensitive_table_audit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_raw_before jsonb;
  v_raw_after jsonb;
  v_before jsonb;
  v_after jsonb;
  v_target_id text;
  v_institution_id text;
  v_demo_owner text;
  v_actor_id text;
  v_headers jsonb;
  v_req_id text;
  v_changed text[];
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_raw_before := to_jsonb(OLD);
    v_raw_after := NULL;
    v_target_id := coalesce(v_raw_before ->> 'id', '');
    v_demo_owner := v_raw_before ->> 'demo_owner';
  ELSIF TG_OP = 'INSERT' THEN
    v_raw_before := NULL;
    v_raw_after := to_jsonb(NEW);
    v_target_id := coalesce(v_raw_after ->> 'id', '');
    v_demo_owner := v_raw_after ->> 'demo_owner';
  ELSE
    v_raw_before := to_jsonb(OLD);
    v_raw_after := to_jsonb(NEW);
    v_target_id := coalesce(v_raw_after ->> 'id', v_raw_before ->> 'id', '');
    v_demo_owner := coalesce(v_raw_after ->> 'demo_owner', v_raw_before ->> 'demo_owner');
    SELECT coalesce(array_agg(n.key ORDER BY n.key), ARRAY[]::text[])
      INTO v_changed
      FROM jsonb_each(v_raw_after) n
     WHERE n.key NOT IN ('updated_at', 'version')
       AND (v_raw_before -> n.key) IS DISTINCT FROM n.value;
    IF cardinality(v_changed) = 0 THEN
      RETURN NEW;
    END IF;
  END IF;

  IF starts_with(v_target_id, 'demo_') OR v_demo_owner IS NOT NULL THEN
    RETURN coalesce(NEW, OLD);
  END IF;

  IF TG_TABLE_NAME = 'institution_profile' THEN
    v_institution_id := nullif(btrim(v_target_id), '');
  ELSIF TG_TABLE_NAME = 'profiles' THEN
    v_institution_id := coalesce(
      nullif(btrim(v_raw_after ->> 'institution_id'), ''),
      nullif(btrim(v_raw_before ->> 'institution_id'), '')
    );
    IF v_institution_id = 'indep' THEN
      v_institution_id := NULL;
    END IF;
  ELSE
    v_institution_id := NULL;
  END IF;

  v_actor_id := coalesce(
    nullif((SELECT auth.uid())::text, ''),
    CASE
      WHEN TG_TABLE_NAME = 'profiles' THEN coalesce(
        nullif(v_raw_after ->> 'id', ''),
        nullif(v_raw_before ->> 'id', '')
      )
      ELSE NULL
    END,
    'system'
  );

  v_before := public.redact_audit_row_snapshot(TG_TABLE_NAME, v_raw_before);
  v_after := public.redact_audit_row_snapshot(TG_TABLE_NAME, v_raw_after);

  BEGIN
    v_headers := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
  EXCEPTION WHEN OTHERS THEN
    v_headers := '{}'::jsonb;
  END;

  v_req_id := left(coalesce(v_headers ->> 'x-request-id', v_headers ->> 'x-correlation-id'), 128);

  INSERT INTO public.audit_logs (
    id, actor_id, actor_role, action, target_table, target_id, institution_id,
    before_data, after_data, ip_address, user_agent, request_id, changed_fields, created_at
  ) VALUES (
    'aud_' || replace(gen_random_uuid()::text, '-', ''),
    v_actor_id,
    'system',
    lower(TG_TABLE_NAME || '.' || TG_OP),
    TG_TABLE_NAME,
    v_target_id,
    v_institution_id,
    v_before,
    v_after,
    NULL,
    NULL,
    v_req_id,
    v_changed,
    now()
  );

  RETURN coalesce(NEW, OLD);
END;
$fn$;

REVOKE ALL ON FUNCTION public.record_sensitive_table_audit() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.archive_expired_audit_logs(
  p_retention_days integer DEFAULT 90,
  p_batch_limit integer DEFAULT 5000
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_days integer := greatest(coalesce(p_retention_days, 90), 90);
  v_limit integer := least(greatest(coalesce(p_batch_limit, 5000), 1), 50000);
  v_archived integer := 0;
BEGIN
  WITH candidates AS (
    SELECT id
      FROM public.audit_logs
     WHERE created_at < now() - make_interval(days => v_days)
     ORDER BY created_at ASC
     LIMIT v_limit
  ),
  copied AS (
    INSERT INTO public.audit_logs_archive (
      id, actor_id, actor_role, action, target_table, target_id, institution_id,
      before_data, after_data, created_at, demo_owner,
      ip_address, user_agent, request_id, changed_fields, archived_at
    )
    SELECT
      a.id, a.actor_id, a.actor_role, a.action, a.target_table, a.target_id, a.institution_id,
      a.before_data, a.after_data, a.created_at, a.demo_owner,
      a.ip_address, a.user_agent, a.request_id, a.changed_fields, now()
    FROM public.audit_logs a
    JOIN candidates c ON c.id = a.id
    ON CONFLICT (id) DO NOTHING
    RETURNING id
  ),
  purged AS (
    DELETE FROM public.audit_logs a
     USING candidates c
     WHERE a.id = c.id
    RETURNING a.id
  )
  SELECT count(*)::integer INTO v_archived FROM purged;

  RETURN v_archived;
END;
$fn$;

REVOKE ALL ON FUNCTION public.archive_expired_audit_logs(integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.archive_expired_audit_logs(integer, integer) TO service_role;

DROP POLICY IF EXISTS "audit_select_admin_or_own" ON public.audit_logs;
CREATE POLICY "audit_select_admin_or_own" ON public.audit_logs
  FOR SELECT TO authenticated
  USING (
    actor_id = (SELECT auth.uid())::text
    OR demo_owner = (SELECT auth.uid())::text
    OR coalesce((((SELECT auth.jwt()) -> 'app_metadata' ->> 'is_platform_admin'))::boolean, false)
    OR (
      institution_id IS NOT NULL
      AND institution_id <> ''
      AND institution_id <> 'indep'
      AND EXISTS (
        SELECT 1
          FROM public.profiles me
         WHERE me.id = (SELECT auth.uid())::text
           AND me.role = 'institution_admin'
           AND (
             me.id = public.audit_logs.institution_id
             OR (
               me.institution_id IS NOT NULL
               AND me.institution_id <> ''
               AND me.institution_id <> 'indep'
               AND me.institution_id = public.audit_logs.institution_id
             )
           )
      )
    )
  );

DROP POLICY IF EXISTS "audit_archive_select_admin" ON public.audit_logs_archive;
CREATE POLICY "audit_archive_select_admin" ON public.audit_logs_archive
  FOR SELECT TO authenticated
  USING (
    coalesce((((SELECT auth.jwt()) -> 'app_metadata' ->> 'is_platform_admin'))::boolean, false)
  );

-- Backfill `institution_id` on pre-existing campus audit rows and scrub any
-- previously stored raw snapshots or client IP/User-Agent headers.
UPDATE public.audit_logs a
   SET institution_id = CASE
     WHEN a.target_table IN ('store_orders', 'store_payouts', 'plan_payments', 'entitlements') THEN NULL
     WHEN a.target_table = 'institution_profile' AND nullif(btrim(a.target_id), '') IS NOT NULL THEN btrim(a.target_id)
     WHEN a.target_table = 'profiles' THEN NULLIF(
       coalesce(
         nullif(btrim(a.after_data ->> 'institution_id'), ''),
         nullif(btrim(a.before_data ->> 'institution_id'), '')
       ),
       'indep'
     )
     ELSE (
       SELECT CASE
         WHEN nullif(btrim(p.institution_id), '') IS NOT NULL AND btrim(p.institution_id) <> 'indep' THEN btrim(p.institution_id)
         WHEN p.role = 'institution_admin' AND a.actor_id <> 'system' THEN a.actor_id
         ELSE NULL
       END
       FROM public.profiles p
       WHERE p.id = a.actor_id
     )
   END
 WHERE a.institution_id IS NULL
    OR a.target_table IN ('store_orders', 'store_payouts', 'plan_payments', 'entitlements')
    OR a.institution_id = 'indep';

UPDATE public.audit_logs_archive a
   SET institution_id = CASE
     WHEN a.target_table IN ('store_orders', 'store_payouts', 'plan_payments', 'entitlements') THEN NULL
     WHEN a.target_table = 'institution_profile' AND nullif(btrim(a.target_id), '') IS NOT NULL THEN btrim(a.target_id)
     WHEN a.target_table = 'profiles' THEN NULLIF(
       coalesce(
         nullif(btrim(a.after_data ->> 'institution_id'), ''),
         nullif(btrim(a.before_data ->> 'institution_id'), '')
       ),
       'indep'
     )
     ELSE (
       SELECT CASE
         WHEN nullif(btrim(p.institution_id), '') IS NOT NULL AND btrim(p.institution_id) <> 'indep' THEN btrim(p.institution_id)
         WHEN p.role = 'institution_admin' AND a.actor_id <> 'system' THEN a.actor_id
         ELSE NULL
       END
       FROM public.profiles p
       WHERE p.id = a.actor_id
     )
   END
 WHERE a.institution_id IS NULL
    OR a.target_table IN ('store_orders', 'store_payouts', 'plan_payments', 'entitlements')
    OR a.institution_id = 'indep';

UPDATE public.audit_logs
   SET ip_address = NULL,
       user_agent = NULL
 WHERE ip_address IS NOT NULL
    OR user_agent IS NOT NULL;

UPDATE public.audit_logs_archive
   SET ip_address = NULL,
       user_agent = NULL
 WHERE ip_address IS NOT NULL
    OR user_agent IS NOT NULL;

UPDATE public.audit_logs
   SET before_data = CASE WHEN before_data IS NOT NULL THEN public.redact_audit_row_snapshot(target_table, before_data) ELSE NULL END,
       after_data  = CASE WHEN after_data  IS NOT NULL THEN public.redact_audit_row_snapshot(target_table, after_data)  ELSE NULL END
 WHERE target_table IN ('profiles', 'institution_profile', 'store_orders', 'store_payouts', 'plan_payments', 'entitlements')
   AND action IN (
     'profiles.insert', 'profiles.update', 'profiles.delete',
     'institution_profile.insert', 'institution_profile.update', 'institution_profile.delete',
     'store_orders.insert', 'store_orders.update', 'store_orders.delete',
     'store_payouts.insert', 'store_payouts.update', 'store_payouts.delete',
     'plan_payments.insert', 'plan_payments.update', 'plan_payments.delete',
     'entitlements.insert', 'entitlements.update', 'entitlements.delete'
   );

UPDATE public.audit_logs_archive
   SET before_data = CASE WHEN before_data IS NOT NULL THEN public.redact_audit_row_snapshot(target_table, before_data) ELSE NULL END,
       after_data  = CASE WHEN after_data  IS NOT NULL THEN public.redact_audit_row_snapshot(target_table, after_data)  ELSE NULL END
 WHERE target_table IN ('profiles', 'institution_profile', 'store_orders', 'store_payouts', 'plan_payments', 'entitlements')
   AND action IN (
     'profiles.insert', 'profiles.update', 'profiles.delete',
     'institution_profile.insert', 'institution_profile.update', 'institution_profile.delete',
     'store_orders.insert', 'store_orders.update', 'store_orders.delete',
     'store_payouts.insert', 'store_payouts.update', 'store_payouts.delete',
     'plan_payments.insert', 'plan_payments.update', 'plan_payments.delete',
     'entitlements.insert', 'entitlements.update', 'entitlements.delete'
   );

NOTIFY pgrst, 'reload schema';

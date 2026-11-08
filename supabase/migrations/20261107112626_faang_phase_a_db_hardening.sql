-- ============================================================================
-- 20261107112626 — FAANG Phase A Database & Supabase Hardening
-- ============================================================================
-- Strictly additive, idempotent, and rollback-safe across v1/v2 deployments:
--   A.1 RLS hardening: scope `study_friends` SELECT to participants, add
--       missing `WITH CHECK` to `chat_channels` UPDATE, harden `storage.objects`
--       policies, and lock down new internal audit/rate-limit tables.
--   A.2 Indexing & query optimization: index all 4 unindexed FKs found on live
--       Postgres (`neet_pyq_papers.created_by`, `store_reviews.user_id`,
--       `plan_analytics_events.user_id`, `institution_reviews.author_id`), add
--       covering expression index for `pyq_bank_stubs` (345.59ms -> <5ms),
--       partial `is_deleted = false` composite indexes, GIN JSONB/array
--       indexes, and BRIN append-only time-series indexes.
--   A.3 Schema hygiene: additive `updated_at` auto-touch triggers, optimistic
--       locking `version` column + conflict guard on critical mutable tables,
--       and `profiles` input hygiene trigger.
--   A.4 Soft-delete parity on `storage_objects`, additive `audit_logs` columns,
--       sensitive-table audit triggers, and 90-day cold archive RPC
--       (`audit_logs_archive` + `archive_expired_audit_logs`).
--   A.6 Function security: `SET search_path = public, pg_temp` across all
--       `public` functions (including `lock_profile_designation` and all
--       `SECURITY DEFINER` RPCs), input bounds validation, and DB-level RPC
--       rate limiting (`rpc_rate_limits` + `check_rpc_rate_limit`).
--   A.7/A.8 Storage bucket size + MIME allowlists (`avatars`, `notes`,
--       `doubt_images`, `voice_notes`, `uploads`) and guarded `auth.users`
--       signup metadata sync hook.

-- ----------------------------------------------------------------------------
-- 1. Additive Schema Columns (Soft-Delete Parity, Timestamps, Optimistic Lock,
--    and Audit Metadata)
-- ----------------------------------------------------------------------------
ALTER TABLE public.storage_objects
  ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false;

ALTER TABLE public.audit_logs
  ADD COLUMN IF NOT EXISTS institution_id text,
  ADD COLUMN IF NOT EXISTS ip_address text,
  ADD COLUMN IF NOT EXISTS user_agent text,
  ADD COLUMN IF NOT EXISTS request_id text,
  ADD COLUMN IF NOT EXISTS changed_fields text[];

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

ALTER TABLE public.institution_profile
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

ALTER TABLE public.forum_threads
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

ALTER TABLE public.study_groups
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.study_friends
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.chat_channels
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.store_payouts
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

ALTER TABLE public.store_reviews
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.store_orders
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

ALTER TABLE public.plan_payments
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

ALTER TABLE public.entitlements
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

ALTER TABLE public.tests
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

ALTER TABLE public.marketplace_items
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

ALTER TABLE public.teacher_assignments
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

ALTER TABLE public.teacher_assignment_marks
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

-- Preserve safe column-level SELECT grants on column-locked tables
GRANT SELECT (updated_at, version) ON public.profiles TO authenticated;
GRANT SELECT (updated_at, version) ON public.institution_profile TO anon, authenticated;
GRANT SELECT (version) ON public.questions TO anon, authenticated;
GRANT SELECT (version) ON public.tests TO anon, authenticated;

-- Pair `storage_objects.deleted_at` with `storage_objects.is_deleted`
DROP TRIGGER IF EXISTS trg_storage_objects_soft_delete_sync ON public.storage_objects;
CREATE TRIGGER trg_storage_objects_soft_delete_sync
  BEFORE INSERT OR UPDATE ON public.storage_objects
  FOR EACH ROW EXECUTE FUNCTION public.sync_soft_delete_columns();

-- ----------------------------------------------------------------------------
-- 2. Cold Audit Log Archive Table (>90d Retention) & DB RPC Rate-Limit Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs_archive (
  id text PRIMARY KEY,
  actor_id text NOT NULL,
  actor_role text NOT NULL DEFAULT 'student',
  action text NOT NULL,
  target_table text,
  target_id text,
  institution_id text,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  demo_owner text,
  ip_address text,
  user_agent text,
  request_id text,
  changed_fields text[],
  archived_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.audit_logs_archive
  ADD COLUMN IF NOT EXISTS institution_id text;

ALTER TABLE public.audit_logs_archive ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "audit_archive_select_admin" ON public.audit_logs_archive;
CREATE POLICY "audit_archive_select_admin" ON public.audit_logs_archive
  FOR SELECT TO authenticated
  USING (
    coalesce((((SELECT auth.jwt()) -> 'app_metadata' ->> 'is_platform_admin'))::boolean, false)
  );

-- Scope `audit_logs` SELECT so `institution_admin` may only inspect audit
-- records belonging to their own campus (`institution_id`), never other
-- schools, independent users, or personal commerce/payment rows.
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

CREATE INDEX IF NOT EXISTS idx_audit_logs_institution_created
  ON public.audit_logs (institution_id, created_at DESC)
  WHERE institution_id IS NOT NULL;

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

DROP POLICY IF EXISTS "audit_archive_no_client_insert" ON public.audit_logs_archive;
CREATE POLICY "audit_archive_no_client_insert" ON public.audit_logs_archive
  FOR INSERT TO anon, authenticated
  WITH CHECK (false);

DROP POLICY IF EXISTS "audit_archive_no_client_update" ON public.audit_logs_archive;
CREATE POLICY "audit_archive_no_client_update" ON public.audit_logs_archive
  FOR UPDATE TO anon, authenticated
  USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS "audit_archive_no_client_delete" ON public.audit_logs_archive;
CREATE POLICY "audit_archive_no_client_delete" ON public.audit_logs_archive
  FOR DELETE TO anon, authenticated
  USING (false);

REVOKE ALL ON TABLE public.audit_logs_archive FROM anon;
GRANT SELECT ON TABLE public.audit_logs_archive TO authenticated, service_role;
GRANT INSERT, UPDATE, DELETE ON TABLE public.audit_logs_archive TO service_role;

CREATE TABLE IF NOT EXISTS public.rpc_rate_limits (
  bucket text PRIMARY KEY,
  hits integer NOT NULL DEFAULT 1,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.rpc_rate_limits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "rpc_rate_limits_server_only" ON public.rpc_rate_limits;
CREATE POLICY "rpc_rate_limits_server_only" ON public.rpc_rate_limits
  FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);

REVOKE ALL ON TABLE public.rpc_rate_limits FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.rpc_rate_limits TO service_role;

-- ----------------------------------------------------------------------------
-- 3. RLS Policy Hardening (`public` + `storage.objects` + `storage.buckets`)
-- ----------------------------------------------------------------------------
-- Fix 3.1: `study_friends` SELECT was `TO anon, authenticated USING (true)`,
-- exposing every user's friendship graph to unauthenticated callers.
DROP POLICY IF EXISTS "study_friends_participants" ON public.study_friends;
CREATE POLICY "study_friends_participants" ON public.study_friends
  FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())::text
    OR friend_id = (SELECT auth.uid())::text
  );

-- Fix 3.2: `chat_channels` UPDATE lacked `WITH CHECK`, allowing a participant
-- to mutate channel membership/moderator fields into an unowned state.
DROP POLICY IF EXISTS "channel_member_update" ON public.chat_channels;
CREATE POLICY "channel_member_update" ON public.chat_channels
  FOR UPDATE TO authenticated
  USING (
    (participant_ids && ARRAY[((SELECT auth.uid()))::text])
    OR (moderator_id = ((SELECT auth.uid()))::text)
  )
  WITH CHECK (
    (participant_ids && ARRAY[((SELECT auth.uid()))::text])
    OR (moderator_id = ((SELECT auth.uid()))::text)
  );

-- Fix 3.3: Storage bucket limits, MIME allowlists, and folder-scoped RLS
DO $storage$
BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES
      ('avatars',      'avatars',      true,  5242880,  ARRAY['image/jpeg','image/png','image/webp','image/avif']),
      ('doubt_images', 'doubt_images', true,  8388608,  ARRAY['image/jpeg','image/png','image/webp','image/avif']),
      ('notes',        'notes',        false, 26214400, ARRAY['application/pdf','image/jpeg','image/png','image/webp']),
      ('voice_notes',  'voice_notes',  false, 15728640, ARRAY['audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/wav']),
      ('uploads',      'uploads',      false, 10485760, ARRAY['application/pdf','image/jpeg','image/png','image/webp','image/avif','audio/webm','audio/mpeg','audio/mp4'])
    ON CONFLICT (id) DO UPDATE
      SET file_size_limit    = EXCLUDED.file_size_limit,
          allowed_mime_types = EXCLUDED.allowed_mime_types;
  END IF;

  IF to_regclass('storage.objects') IS NOT NULL THEN
    BEGIN
      DROP POLICY IF EXISTS "Authenticated read notes" ON storage.objects;
      CREATE POLICY "Authenticated read notes" ON storage.objects
        FOR SELECT TO authenticated
        USING (bucket_id = 'notes' AND (SELECT auth.role()) = 'authenticated');

      DROP POLICY IF EXISTS "Users upload notes" ON storage.objects;
      CREATE POLICY "Users upload notes" ON storage.objects
        FOR INSERT TO authenticated
        WITH CHECK (
          bucket_id = 'notes'
          AND (string_to_array(name, '/'))[1] = (SELECT auth.uid())::text
        );

      DROP POLICY IF EXISTS "Users read own avatar" ON storage.objects;
      CREATE POLICY "Users read own avatar" ON storage.objects
        FOR SELECT TO authenticated
        USING (
          bucket_id = 'avatars'
          AND (string_to_array(name, '/'))[1] = (SELECT auth.uid())::text
        );

      DROP POLICY IF EXISTS "Users upload own avatar" ON storage.objects;
      CREATE POLICY "Users upload own avatar" ON storage.objects
        FOR INSERT TO authenticated
        WITH CHECK (
          bucket_id = 'avatars'
          AND (string_to_array(name, '/'))[1] = (SELECT auth.uid())::text
        );

      DROP POLICY IF EXISTS "Users update own avatar" ON storage.objects;
      CREATE POLICY "Users update own avatar" ON storage.objects
        FOR UPDATE TO authenticated
        USING (
          bucket_id = 'avatars'
          AND (string_to_array(name, '/'))[1] = (SELECT auth.uid())::text
        )
        WITH CHECK (
          bucket_id = 'avatars'
          AND (string_to_array(name, '/'))[1] = (SELECT auth.uid())::text
        );

      DROP POLICY IF EXISTS "Users delete own avatar" ON storage.objects;
      CREATE POLICY "Users delete own avatar" ON storage.objects
        FOR DELETE TO authenticated
        USING (
          bucket_id = 'avatars'
          AND (string_to_array(name, '/'))[1] = (SELECT auth.uid())::text
        );

      DROP POLICY IF EXISTS "Users upload doubt images" ON storage.objects;
      CREATE POLICY "Users upload doubt images" ON storage.objects
        FOR INSERT TO authenticated
        WITH CHECK (
          bucket_id = 'doubt_images'
          AND (string_to_array(name, '/'))[1] = (SELECT auth.uid())::text
        );

      DROP POLICY IF EXISTS "Users read own voice notes" ON storage.objects;
      CREATE POLICY "Users read own voice notes" ON storage.objects
        FOR SELECT TO authenticated
        USING (
          bucket_id = 'voice_notes'
          AND (string_to_array(name, '/'))[1] = (SELECT auth.uid())::text
        );

      DROP POLICY IF EXISTS "Users upload own voice notes" ON storage.objects;
      CREATE POLICY "Users upload own voice notes" ON storage.objects
        FOR INSERT TO authenticated
        WITH CHECK (
          bucket_id = 'voice_notes'
          AND (string_to_array(name, '/'))[1] = (SELECT auth.uid())::text
        );
    EXCEPTION WHEN insufficient_privilege THEN
      RAISE NOTICE 'storage.objects policy DDL skipped (owned by supabase_storage_admin); apply via Dashboard Storage Policies.';
    END;
  END IF;
END $storage$;

-- ----------------------------------------------------------------------------
-- 4. Schema Hygiene, Auto-Timestamp, Optimistic Locking & Audit Triggers
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.touch_row_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $fn$
BEGIN
  IF NEW.updated_at IS NOT DISTINCT FROM OLD.updated_at THEN
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.bump_and_guard_row_version()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $fn$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.version IS NULL OR NEW.version < 1 THEN
      NEW.version := 1;
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.version IS NOT NULL AND OLD.version IS NOT NULL AND NEW.version < OLD.version THEN
    RAISE EXCEPTION 'optimistic_lock_conflict on % (expected >= %, got %)',
      TG_TABLE_NAME, OLD.version, NEW.version
      USING ERRCODE = '40001';
  END IF;

  IF NEW.version IS NOT DISTINCT FROM OLD.version THEN
    NEW.version := coalesce(OLD.version, 1) + 1;
  END IF;
  RETURN NEW;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.validate_profile_hygiene()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $fn$
BEGIN
  IF NEW.email IS NOT NULL THEN
    NEW.email := btrim(NEW.email);
    IF NEW.email <> '' AND (
      char_length(NEW.email) > 320
      OR position('@' IN NEW.email) <= 1
      OR NEW.email ~ '[[:cntrl:][:space:]]'
    ) THEN
      RAISE EXCEPTION 'invalid_profile_email' USING ERRCODE = '22023';
    END IF;
  END IF;

  IF NEW.name IS NOT NULL AND char_length(NEW.name) > 200 THEN
    NEW.name := left(btrim(NEW.name), 200);
  END IF;

  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_profiles_validate_hygiene ON public.profiles;
CREATE TRIGGER trg_profiles_validate_hygiene
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.validate_profile_hygiene();

-- Attach `touch_row_updated_at` across mutable tables with `updated_at`
DROP TRIGGER IF EXISTS trg_profiles_touch_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_touch_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.touch_row_updated_at();

DROP TRIGGER IF EXISTS trg_institution_profile_touch_updated_at ON public.institution_profile;
CREATE TRIGGER trg_institution_profile_touch_updated_at
  BEFORE UPDATE ON public.institution_profile
  FOR EACH ROW EXECUTE FUNCTION public.touch_row_updated_at();

DROP TRIGGER IF EXISTS trg_forum_threads_touch_updated_at ON public.forum_threads;
CREATE TRIGGER trg_forum_threads_touch_updated_at
  BEFORE UPDATE ON public.forum_threads
  FOR EACH ROW EXECUTE FUNCTION public.touch_row_updated_at();

DROP TRIGGER IF EXISTS trg_study_groups_touch_updated_at ON public.study_groups;
CREATE TRIGGER trg_study_groups_touch_updated_at
  BEFORE UPDATE ON public.study_groups
  FOR EACH ROW EXECUTE FUNCTION public.touch_row_updated_at();

DROP TRIGGER IF EXISTS trg_study_friends_touch_updated_at ON public.study_friends;
CREATE TRIGGER trg_study_friends_touch_updated_at
  BEFORE UPDATE ON public.study_friends
  FOR EACH ROW EXECUTE FUNCTION public.touch_row_updated_at();

DROP TRIGGER IF EXISTS trg_chat_channels_touch_updated_at ON public.chat_channels;
CREATE TRIGGER trg_chat_channels_touch_updated_at
  BEFORE UPDATE ON public.chat_channels
  FOR EACH ROW EXECUTE FUNCTION public.touch_row_updated_at();

DROP TRIGGER IF EXISTS trg_store_orders_touch_updated_at ON public.store_orders;
CREATE TRIGGER trg_store_orders_touch_updated_at
  BEFORE UPDATE ON public.store_orders
  FOR EACH ROW EXECUTE FUNCTION public.touch_row_updated_at();

DROP TRIGGER IF EXISTS trg_store_payouts_touch_updated_at ON public.store_payouts;
CREATE TRIGGER trg_store_payouts_touch_updated_at
  BEFORE UPDATE ON public.store_payouts
  FOR EACH ROW EXECUTE FUNCTION public.touch_row_updated_at();

DROP TRIGGER IF EXISTS trg_store_reviews_touch_updated_at ON public.store_reviews;
CREATE TRIGGER trg_store_reviews_touch_updated_at
  BEFORE UPDATE ON public.store_reviews
  FOR EACH ROW EXECUTE FUNCTION public.touch_row_updated_at();

DROP TRIGGER IF EXISTS trg_plan_payments_touch_updated_at ON public.plan_payments;
CREATE TRIGGER trg_plan_payments_touch_updated_at
  BEFORE UPDATE ON public.plan_payments
  FOR EACH ROW EXECUTE FUNCTION public.touch_row_updated_at();

DROP TRIGGER IF EXISTS trg_tests_touch_updated_at ON public.tests;
CREATE TRIGGER trg_tests_touch_updated_at
  BEFORE UPDATE ON public.tests
  FOR EACH ROW EXECUTE FUNCTION public.touch_row_updated_at();

DROP TRIGGER IF EXISTS trg_questions_touch_updated_at ON public.questions;
CREATE TRIGGER trg_questions_touch_updated_at
  BEFORE UPDATE ON public.questions
  FOR EACH ROW EXECUTE FUNCTION public.touch_row_updated_at();

DROP TRIGGER IF EXISTS trg_marketplace_items_touch_updated_at ON public.marketplace_items;
CREATE TRIGGER trg_marketplace_items_touch_updated_at
  BEFORE UPDATE ON public.marketplace_items
  FOR EACH ROW EXECUTE FUNCTION public.touch_row_updated_at();

DROP TRIGGER IF EXISTS trg_teacher_assignments_touch_updated_at ON public.teacher_assignments;
CREATE TRIGGER trg_teacher_assignments_touch_updated_at
  BEFORE UPDATE ON public.teacher_assignments
  FOR EACH ROW EXECUTE FUNCTION public.touch_row_updated_at();

DROP TRIGGER IF EXISTS trg_teacher_assignment_marks_touch_updated_at ON public.teacher_assignment_marks;
CREATE TRIGGER trg_teacher_assignment_marks_touch_updated_at
  BEFORE UPDATE ON public.teacher_assignment_marks
  FOR EACH ROW EXECUTE FUNCTION public.touch_row_updated_at();

-- Attach optimistic locking version bump/guard triggers on critical tables
DROP TRIGGER IF EXISTS trg_profiles_version_guard ON public.profiles;
CREATE TRIGGER trg_profiles_version_guard
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.bump_and_guard_row_version();

DROP TRIGGER IF EXISTS trg_institution_profile_version_guard ON public.institution_profile;
CREATE TRIGGER trg_institution_profile_version_guard
  BEFORE INSERT OR UPDATE ON public.institution_profile
  FOR EACH ROW EXECUTE FUNCTION public.bump_and_guard_row_version();

DROP TRIGGER IF EXISTS trg_store_orders_version_guard ON public.store_orders;
CREATE TRIGGER trg_store_orders_version_guard
  BEFORE INSERT OR UPDATE ON public.store_orders
  FOR EACH ROW EXECUTE FUNCTION public.bump_and_guard_row_version();

DROP TRIGGER IF EXISTS trg_store_payouts_version_guard ON public.store_payouts;
CREATE TRIGGER trg_store_payouts_version_guard
  BEFORE INSERT OR UPDATE ON public.store_payouts
  FOR EACH ROW EXECUTE FUNCTION public.bump_and_guard_row_version();

DROP TRIGGER IF EXISTS trg_plan_payments_version_guard ON public.plan_payments;
CREATE TRIGGER trg_plan_payments_version_guard
  BEFORE INSERT OR UPDATE ON public.plan_payments
  FOR EACH ROW EXECUTE FUNCTION public.bump_and_guard_row_version();

DROP TRIGGER IF EXISTS trg_entitlements_version_guard ON public.entitlements;
CREATE TRIGGER trg_entitlements_version_guard
  BEFORE INSERT OR UPDATE ON public.entitlements
  FOR EACH ROW EXECUTE FUNCTION public.bump_and_guard_row_version();

DROP TRIGGER IF EXISTS trg_tests_version_guard ON public.tests;
CREATE TRIGGER trg_tests_version_guard
  BEFORE INSERT OR UPDATE ON public.tests
  FOR EACH ROW EXECUTE FUNCTION public.bump_and_guard_row_version();

DROP TRIGGER IF EXISTS trg_questions_version_guard ON public.questions;
CREATE TRIGGER trg_questions_version_guard
  BEFORE INSERT OR UPDATE ON public.questions
  FOR EACH ROW EXECUTE FUNCTION public.bump_and_guard_row_version();

DROP TRIGGER IF EXISTS trg_marketplace_items_version_guard ON public.marketplace_items;
CREATE TRIGGER trg_marketplace_items_version_guard
  BEFORE INSERT OR UPDATE ON public.marketplace_items
  FOR EACH ROW EXECUTE FUNCTION public.bump_and_guard_row_version();

DROP TRIGGER IF EXISTS trg_forum_threads_version_guard ON public.forum_threads;
CREATE TRIGGER trg_forum_threads_version_guard
  BEFORE INSERT OR UPDATE ON public.forum_threads
  FOR EACH ROW EXECUTE FUNCTION public.bump_and_guard_row_version();

DROP TRIGGER IF EXISTS trg_teacher_assignments_version_guard ON public.teacher_assignments;
CREATE TRIGGER trg_teacher_assignments_version_guard
  BEFORE INSERT OR UPDATE ON public.teacher_assignments
  FOR EACH ROW EXECUTE FUNCTION public.bump_and_guard_row_version();

DROP TRIGGER IF EXISTS trg_teacher_assignment_marks_version_guard ON public.teacher_assignment_marks;
CREATE TRIGGER trg_teacher_assignment_marks_version_guard
  BEFORE INSERT OR UPDATE ON public.teacher_assignment_marks
  FOR EACH ROW EXECUTE FUNCTION public.bump_and_guard_row_version();

-- Allowlisted non-PII row projection for sensitive-table audit snapshots.
-- Never serializes emails, phone numbers, child-link arrays/requests, campus
-- rosters/fee ledgers, payout destinations, or provider payment/order IDs.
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

-- Sensitive-table automatic audit trail (`SECURITY DEFINER` so client RLS on
-- `audit_logs` cannot suppress or forge system audit records; skips synthetic
-- `demo_*` fixtures so `DELETE_DEMO_DATA.sql` remains zero-residue; stores only
-- `changed_fields` plus `redact_audit_row_snapshot()` allowlisted metadata and
-- omits client IP/User-Agent headers).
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
    -- Skip no-op touch-only updates so heartbeat writes don't bloat audit_logs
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
    -- Personal commerce / subscription / entitlement rows are never institution-scoped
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

DROP TRIGGER IF EXISTS trg_audit_sensitive_profiles ON public.profiles;
CREATE TRIGGER trg_audit_sensitive_profiles
  AFTER INSERT OR UPDATE OR DELETE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.record_sensitive_table_audit();

DROP TRIGGER IF EXISTS trg_audit_sensitive_institution_profile ON public.institution_profile;
CREATE TRIGGER trg_audit_sensitive_institution_profile
  AFTER INSERT OR UPDATE OR DELETE ON public.institution_profile
  FOR EACH ROW EXECUTE FUNCTION public.record_sensitive_table_audit();

DROP TRIGGER IF EXISTS trg_audit_sensitive_store_orders ON public.store_orders;
CREATE TRIGGER trg_audit_sensitive_store_orders
  AFTER INSERT OR UPDATE OR DELETE ON public.store_orders
  FOR EACH ROW EXECUTE FUNCTION public.record_sensitive_table_audit();

DROP TRIGGER IF EXISTS trg_audit_sensitive_store_payouts ON public.store_payouts;
CREATE TRIGGER trg_audit_sensitive_store_payouts
  AFTER INSERT OR UPDATE OR DELETE ON public.store_payouts
  FOR EACH ROW EXECUTE FUNCTION public.record_sensitive_table_audit();

DROP TRIGGER IF EXISTS trg_audit_sensitive_plan_payments ON public.plan_payments;
CREATE TRIGGER trg_audit_sensitive_plan_payments
  AFTER INSERT OR UPDATE OR DELETE ON public.plan_payments
  FOR EACH ROW EXECUTE FUNCTION public.record_sensitive_table_audit();

DROP TRIGGER IF EXISTS trg_audit_sensitive_entitlements ON public.entitlements;
CREATE TRIGGER trg_audit_sensitive_entitlements
  AFTER INSERT OR UPDATE OR DELETE ON public.entitlements
  FOR EACH ROW EXECUTE FUNCTION public.record_sensitive_table_audit();

-- 90-day retention archiver: moves aged rows into `audit_logs_archive` without
-- ever losing user/security audit history.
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

-- ----------------------------------------------------------------------------
-- 5. DB-Level RPC Rate Limiter & Optimized `pyq_bank_stubs` + `search_path`
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.check_rpc_rate_limit(
  p_bucket text,
  p_max_hits integer DEFAULT 120,
  p_window_seconds integer DEFAULT 60
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_now timestamptz := now();
  v_hits integer;
BEGIN
  IF p_bucket IS NULL OR btrim(p_bucket) = '' OR char_length(p_bucket) > 200 THEN
    RAISE EXCEPTION 'invalid_rate_limit_bucket' USING ERRCODE = '22023';
  END IF;
  IF p_max_hits < 1 OR p_window_seconds < 1 THEN
    RAISE EXCEPTION 'invalid_rate_limit_bounds' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.rpc_rate_limits (bucket, hits, window_started_at, updated_at)
  VALUES (p_bucket, 1, v_now, v_now)
  ON CONFLICT (bucket) DO UPDATE
    SET hits = CASE
          WHEN public.rpc_rate_limits.window_started_at <= v_now - make_interval(secs => p_window_seconds)
            THEN 1
          ELSE public.rpc_rate_limits.hits + 1
        END,
        window_started_at = CASE
          WHEN public.rpc_rate_limits.window_started_at <= v_now - make_interval(secs => p_window_seconds)
            THEN v_now
          ELSE public.rpc_rate_limits.window_started_at
        END,
        updated_at = v_now
  RETURNING hits INTO v_hits;

  RETURN v_hits <= p_max_hits;
END;
$fn$;

REVOKE ALL ON FUNCTION public.check_rpc_rate_limit(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_rpc_rate_limit(text, integer, integer) TO service_role;

-- Re-pin `pyq_norm_exam` with `SET search_path = public, pg_temp`
CREATE OR REPLACE FUNCTION public.pyq_norm_exam(p text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = public, pg_temp
AS $$
  SELECT CASE n
    WHEN 'neet' THEN 'neetug'
    WHEN 'aipmt' THEN 'neetug'
    WHEN 'jee' THEN 'jeemain'
    WHEN 'jeemains' THEN 'jeemain'
    WHEN 'mains' THEN 'jeemain'
    WHEN 'advance' THEN 'jeeadvance'
    WHEN 'jeeadvanced' THEN 'jeeadvance'
    WHEN 'advanced' THEN 'jeeadvance'
    WHEN 'board' THEN 'boards'
    WHEN 'cbse' THEN 'boards'
    WHEN 'cbseboards' THEN 'boards'
    WHEN 'cbseclass10' THEN 'boards'
    WHEN 'cbseclass11' THEN 'boards'
    WHEN 'cbseclass12' THEN 'boards'
    ELSE n END
  FROM (SELECT regexp_replace(lower(coalesce(p, '')), '[^a-z0-9]', '', 'g') AS n) s;
$$;

-- Pre-compute `v_norm_exam` once so `idx_questions_pyq_norm_stubs` answers both
-- `pyq_bank_version` and `pyq_bank_stubs` via an Index-Only Scan.
CREATE OR REPLACE FUNCTION public.pyq_bank_version(p_exam text DEFAULT NULL)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  caller_id text := (SELECT auth.uid())::text;
  v_norm_exam text;
  v_count bigint;
  v_updated timestamptz;
  v_max_id text;
BEGIN
  IF caller_id IS NULL OR caller_id = '' THEN
    RAISE EXCEPTION 'not_signed_in' USING ERRCODE = '42501';
  END IF;
  IF char_length(coalesce(p_exam, '')) > 64 THEN
    RAISE EXCEPTION 'invalid_exam_filter' USING ERRCODE = '22023';
  END IF;

  v_norm_exam := CASE
    WHEN p_exam IS NULL OR p_exam = '' OR p_exam = 'All' THEN NULL
    ELSE public.pyq_norm_exam(p_exam)
  END;

  IF v_norm_exam IS NULL THEN
    SELECT count(*), max(q.updated_at), max(q.id)
      INTO v_count, v_updated, v_max_id
      FROM public.questions q
     WHERE q.deleted_at IS NULL;
  ELSE
    SELECT count(*), max(q.updated_at), max(q.id)
      INTO v_count, v_updated, v_max_id
      FROM public.questions q
     WHERE q.deleted_at IS NULL
       AND public.pyq_norm_exam(q.exam_type) = v_norm_exam;
  END IF;

  RETURN coalesce(v_count, 0)::text || ':' ||
         coalesce(to_char(v_updated AT TIME ZONE 'UTC', 'YYYYMMDDHH24MISSMS'), '0') || ':' ||
         coalesce(md5(v_max_id), '0');
END $$;

REVOKE ALL ON FUNCTION public.pyq_bank_version(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pyq_bank_version(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.pyq_bank_stubs(p_exam text DEFAULT NULL, p_known_version text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  caller_id text := (SELECT auth.uid())::text;
  v_norm_exam text;
  v_version text;
  v_rows jsonb;
BEGIN
  IF caller_id IS NULL OR caller_id = '' THEN
    RAISE EXCEPTION 'not_signed_in' USING ERRCODE = '42501';
  END IF;
  IF char_length(coalesce(p_exam, '')) > 64 OR char_length(coalesce(p_known_version, '')) > 128 THEN
    RAISE EXCEPTION 'invalid_pyq_stub_params' USING ERRCODE = '22023';
  END IF;

  v_version := public.pyq_bank_version(p_exam);
  IF p_known_version IS NOT NULL AND p_known_version = v_version THEN
    RETURN jsonb_build_object('version', v_version, 'rows', NULL, 'unchanged', true);
  END IF;

  v_norm_exam := CASE
    WHEN p_exam IS NULL OR p_exam = '' OR p_exam = 'All' THEN NULL
    ELSE public.pyq_norm_exam(p_exam)
  END;

  IF v_norm_exam IS NULL THEN
    SELECT coalesce(jsonb_agg(
             jsonb_build_array(q.id, q.subject, q.chapter, q.topic, q.year, q.shift_or_set,
                               q.question_type, q.difficulty, q.exam_type)
             ORDER BY q.id), '[]'::jsonb)
      INTO v_rows
      FROM public.questions q
     WHERE q.deleted_at IS NULL;
  ELSE
    SELECT coalesce(jsonb_agg(
             jsonb_build_array(q.id, q.subject, q.chapter, q.topic, q.year, q.shift_or_set,
                               q.question_type, q.difficulty, q.exam_type)
             ORDER BY q.id), '[]'::jsonb)
      INTO v_rows
      FROM public.questions q
     WHERE q.deleted_at IS NULL
       AND public.pyq_norm_exam(q.exam_type) = v_norm_exam;
  END IF;

  RETURN jsonb_build_object('version', v_version, 'rows', v_rows, 'unchanged', false);
END $$;

REVOKE ALL ON FUNCTION public.pyq_bank_stubs(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pyq_bank_stubs(text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.guard_institution_affiliation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.role() = 'service_role'
     OR coalesce((SELECT auth.jwt()) ->> 'role', '') = 'service_role'
     OR current_user IN ('postgres', 'supabase_admin', 'service_role') THEN
    RETURN NEW;
  END IF;
  IF TG_TABLE_NAME = 'profiles' THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.sent_institution_request IS NOT NULL OR NEW.incoming_institution_invites <> '[]'::jsonb THEN RAISE EXCEPTION 'Use institution approval API'; END IF;
      IF NEW.role = 'student' AND coalesce(NEW.institution_id, '') NOT IN ('', 'indep') THEN RAISE EXCEPTION 'Institution approval required'; END IF;
    ELSE
      IF NEW.sent_institution_request IS DISTINCT FROM OLD.sent_institution_request OR NEW.incoming_institution_invites IS DISTINCT FROM OLD.incoming_institution_invites THEN RAISE EXCEPTION 'Use institution approval API'; END IF;
      IF OLD.role = 'student' AND NEW.institution_id IS DISTINCT FROM OLD.institution_id AND coalesce(NEW.institution_id, '') NOT IN ('', 'indep') THEN RAISE EXCEPTION 'Institution approval required'; END IF;
    END IF;
  ELSE
    IF TG_OP = 'INSERT' THEN
      IF NEW.join_requests <> '[]'::jsonb OR NEW.pending_invites <> '[]'::jsonb THEN RAISE EXCEPTION 'Use institution approval API'; END IF;
    ELSIF NEW.join_requests IS DISTINCT FROM OLD.join_requests OR NEW.pending_invites IS DISTINCT FROM OLD.pending_invites THEN RAISE EXCEPTION 'Use institution approval API'; END IF;
  END IF;
  RETURN NEW;
END $$;

-- Harden `search_path = public, pg_temp` on `lock_profile_designation` (was NULL)
-- and every `public` function that previously omitted `pg_temp`.
ALTER FUNCTION public.lock_profile_designation() SET search_path = public, pg_temp;
ALTER FUNCTION public.ai_tokens_used_today(text, text) SET search_path = public, pg_temp;
ALTER FUNCTION public.apply_institution_link_changes(jsonb) SET search_path = public, pg_temp;
ALTER FUNCTION public.enforce_profile_role_gate() SET search_path = public, pg_temp;
ALTER FUNCTION public.get_my_profile() SET search_path = public, pg_temp;
ALTER FUNCTION public.guard_child_link_columns() SET search_path = public, pg_temp;
ALTER FUNCTION public.is_institution_admin() SET search_path = public, pg_temp;
ALTER FUNCTION public.join_study_group(text) SET search_path = public, pg_temp;
ALTER FUNCTION public.lock_item_rating_aggregate() SET search_path = public, pg_temp;
ALTER FUNCTION public.lock_store_order_status_transition() SET search_path = public, pg_temp;
ALTER FUNCTION public.retain_sold_objects(text) SET search_path = public, pg_temp;
ALTER FUNCTION public.sc_sync_item_rating() SET search_path = public, pg_temp;
ALTER FUNCTION public.stamp_attempt_institution() SET search_path = public, pg_temp;
ALTER FUNCTION public.stamp_channel_institution() SET search_path = public, pg_temp;
ALTER FUNCTION public.stamp_question_owner() SET search_path = public, pg_temp;
ALTER FUNCTION public.stamp_syllabus_institution() SET search_path = public, pg_temp;
ALTER FUNCTION public.storage_usage_for(text) SET search_path = public, pg_temp;
ALTER FUNCTION public.sync_test_question_count() SET search_path = public, pg_temp;

-- Guarded `auth.users` email/metadata sync on update (runs where owner privilege
-- permits; degrades cleanly to a NOTICE on hosted Supabase where
-- `supabase_auth_admin` owns `auth.users`). Deliberately `AFTER UPDATE` rather
-- than `AFTER INSERT` so explicit `INSERT INTO public.profiles` during signup
-- (carrying `school_connect_id`, `role`, `account_type`) never hits `23505`,
-- while `backfill_missing_profiles()` reconciles any interrupted signups.
CREATE OR REPLACE FUNCTION public.handle_auth_user_signup_sync()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
BEGIN
  IF NEW.email IS DISTINCT FROM OLD.email AND NEW.email IS NOT NULL THEN
    UPDATE public.profiles
       SET email = btrim(NEW.email),
           updated_at = now()
     WHERE id = NEW.id::text
       AND email IS DISTINCT FROM btrim(NEW.email);
  END IF;
  RETURN NEW;
END;
$fn$;

REVOKE ALL ON FUNCTION public.handle_auth_user_signup_sync() FROM PUBLIC, anon, authenticated;

DO $auth_sync$
BEGIN
  IF to_regclass('auth.users') IS NOT NULL THEN
    BEGIN
      EXECUTE 'DROP TRIGGER IF EXISTS on_auth_user_created_sync_profile ON auth.users';
      EXECUTE 'DROP TRIGGER IF EXISTS on_auth_user_updated_sync_profile ON auth.users';
      EXECUTE 'CREATE TRIGGER on_auth_user_updated_sync_profile AFTER UPDATE OF email ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_auth_user_signup_sync()';
    EXCEPTION WHEN insufficient_privilege THEN
      RAISE NOTICE 'auth.users trigger creation skipped (owned by supabase_auth_admin); profiles hygiene + backfill_missing_profiles cover signup sync.';
    END;
  END IF;
END $auth_sync$;

-- ----------------------------------------------------------------------------
-- 6. Foreign-Key, Covering Expression, Partial Soft-Delete, GIN & BRIN Indexes
-- ----------------------------------------------------------------------------
-- 6.1 Unindexed FKs identified on live Supabase (`igntipwjfzrcyvzikjql`)
CREATE INDEX IF NOT EXISTS idx_neet_pyq_papers_created_by
  ON public.neet_pyq_papers (created_by)
  WHERE created_by IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_store_reviews_user_id
  ON public.store_reviews (user_id);

CREATE INDEX IF NOT EXISTS idx_plan_analytics_events_user_id
  ON public.plan_analytics_events (user_id)
  WHERE user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_institution_reviews_author_id
  ON public.institution_reviews (author_id);

-- 6.2 Covering expression index for `pyq_bank_stubs` & `pyq_bank_version`
--     Eliminates per-row regex scans + sort on `questions` (345.59ms mean -> <5ms).
CREATE INDEX IF NOT EXISTS idx_questions_pyq_norm_stubs
  ON public.questions (public.pyq_norm_exam(exam_type), id)
  INCLUDE (subject, chapter, topic, year, shift_or_set, question_type, difficulty, exam_type, updated_at)
  WHERE deleted_at IS NULL;

-- 6.3 Partial composite indexes (`WHERE is_deleted = false`) for active feeds
CREATE INDEX IF NOT EXISTS idx_forum_threads_active_cat_created
  ON public.forum_threads (category, created_at DESC)
  WHERE is_deleted = false;

CREATE INDEX IF NOT EXISTS idx_marketplace_active_store_created
  ON public.marketplace_items (store_visible, approval_status, created_at DESC)
  WHERE is_deleted = false;

CREATE INDEX IF NOT EXISTS idx_tests_active_inst_created
  ON public.tests (institution_id, created_at DESC)
  WHERE is_deleted = false;

CREATE INDEX IF NOT EXISTS idx_study_groups_active_created
  ON public.study_groups (created_at DESC)
  WHERE is_deleted = false;

CREATE INDEX IF NOT EXISTS idx_chat_messages_active_channel_ts
  ON public.chat_messages (channel_id, "timestamp" DESC)
  WHERE is_deleted = false;

CREATE INDEX IF NOT EXISTS idx_profiles_active_role_created
  ON public.profiles (role, created_at DESC)
  WHERE is_deleted = false;

-- 6.4 GIN indexes for JSONB / array lookups
CREATE INDEX IF NOT EXISTS idx_profiles_preferences_gin
  ON public.profiles USING gin (preferences jsonb_path_ops);

CREATE INDEX IF NOT EXISTS idx_profiles_enrolled_exams_gin
  ON public.profiles USING gin (enrolled_exams)
  WHERE enrolled_exams IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_audit_logs_after_data_gin
  ON public.audit_logs USING gin (after_data jsonb_path_ops)
  WHERE after_data IS NOT NULL;

-- 6.5 BRIN indexes for append-only time-series & audit tables
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_brin
  ON public.audit_logs USING brin (created_at) WITH (pages_per_range = 32);

CREATE INDEX IF NOT EXISTS idx_audit_logs_archive_created_brin
  ON public.audit_logs_archive USING brin (created_at) WITH (pages_per_range = 32);

CREATE INDEX IF NOT EXISTS idx_ai_usage_log_created_brin
  ON public.ai_usage_log USING brin (created_at) WITH (pages_per_range = 32);

CREATE INDEX IF NOT EXISTS idx_plan_analytics_events_created_brin
  ON public.plan_analytics_events USING brin (created_at) WITH (pages_per_range = 32);

NOTIFY pgrst, 'reload schema';

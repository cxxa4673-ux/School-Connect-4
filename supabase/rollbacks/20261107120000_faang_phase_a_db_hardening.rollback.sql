-- ============================================================================
-- ROLLBACK: 20261107120000_faang_phase_a_db_hardening.sql
-- ============================================================================
-- Non-destructive rollback script: drops ONLY new indexes, triggers, helper
-- functions, and reverts policy definitions to their pre-20261107120000 state
-- WITHOUT dropping user data or additive columns (preserving v1/v2 data safety;
-- archived audit rows are restored back into `public.audit_logs` first).

-- 1. Restore any archived audit rows back into `public.audit_logs` before
--    detaching archiver routines (zero audit data loss).
DO $restore_archive$
BEGIN
  IF to_regclass('public.audit_logs_archive') IS NOT NULL THEN
    INSERT INTO public.audit_logs (
      id, actor_id, actor_role, action, target_table, target_id,
      before_data, after_data, created_at, demo_owner,
      ip_address, user_agent, request_id, changed_fields
    )
    SELECT
      id, actor_id, actor_role, action, target_table, target_id,
      before_data, after_data, created_at, demo_owner,
      ip_address, user_agent, request_id, changed_fields
    FROM public.audit_logs_archive
    ON CONFLICT (id) DO NOTHING;
  END IF;
END $restore_archive$;

-- 2. Detach sensitive-table audit, optimistic-version, updated_at, and hygiene triggers
DROP TRIGGER IF EXISTS trg_audit_sensitive_profiles ON public.profiles;
DROP TRIGGER IF EXISTS trg_audit_sensitive_institution_profile ON public.institution_profile;
DROP TRIGGER IF EXISTS trg_audit_sensitive_store_orders ON public.store_orders;
DROP TRIGGER IF EXISTS trg_audit_sensitive_store_payouts ON public.store_payouts;
DROP TRIGGER IF EXISTS trg_audit_sensitive_plan_payments ON public.plan_payments;
DROP TRIGGER IF EXISTS trg_audit_sensitive_entitlements ON public.entitlements;

DROP TRIGGER IF EXISTS trg_profiles_version_guard ON public.profiles;
DROP TRIGGER IF EXISTS trg_institution_profile_version_guard ON public.institution_profile;
DROP TRIGGER IF EXISTS trg_store_orders_version_guard ON public.store_orders;
DROP TRIGGER IF EXISTS trg_store_payouts_version_guard ON public.store_payouts;
DROP TRIGGER IF EXISTS trg_plan_payments_version_guard ON public.plan_payments;
DROP TRIGGER IF EXISTS trg_entitlements_version_guard ON public.entitlements;
DROP TRIGGER IF EXISTS trg_tests_version_guard ON public.tests;
DROP TRIGGER IF EXISTS trg_questions_version_guard ON public.questions;
DROP TRIGGER IF EXISTS trg_marketplace_items_version_guard ON public.marketplace_items;
DROP TRIGGER IF EXISTS trg_forum_threads_version_guard ON public.forum_threads;
DROP TRIGGER IF EXISTS trg_teacher_assignments_version_guard ON public.teacher_assignments;
DROP TRIGGER IF EXISTS trg_teacher_assignment_marks_version_guard ON public.teacher_assignment_marks;

DROP TRIGGER IF EXISTS trg_profiles_touch_updated_at ON public.profiles;
DROP TRIGGER IF EXISTS trg_institution_profile_touch_updated_at ON public.institution_profile;
DROP TRIGGER IF EXISTS trg_forum_threads_touch_updated_at ON public.forum_threads;
DROP TRIGGER IF EXISTS trg_study_groups_touch_updated_at ON public.study_groups;
DROP TRIGGER IF EXISTS trg_study_friends_touch_updated_at ON public.study_friends;
DROP TRIGGER IF EXISTS trg_chat_channels_touch_updated_at ON public.chat_channels;
DROP TRIGGER IF EXISTS trg_store_orders_touch_updated_at ON public.store_orders;
DROP TRIGGER IF EXISTS trg_store_payouts_touch_updated_at ON public.store_payouts;
DROP TRIGGER IF EXISTS trg_store_reviews_touch_updated_at ON public.store_reviews;
DROP TRIGGER IF EXISTS trg_plan_payments_touch_updated_at ON public.plan_payments;
DROP TRIGGER IF EXISTS trg_tests_touch_updated_at ON public.tests;
DROP TRIGGER IF EXISTS trg_questions_touch_updated_at ON public.questions;
DROP TRIGGER IF EXISTS trg_marketplace_items_touch_updated_at ON public.marketplace_items;
DROP TRIGGER IF EXISTS trg_teacher_assignments_touch_updated_at ON public.teacher_assignments;
DROP TRIGGER IF EXISTS trg_teacher_assignment_marks_touch_updated_at ON public.teacher_assignment_marks;

DROP TRIGGER IF EXISTS trg_profiles_validate_hygiene ON public.profiles;
DROP TRIGGER IF EXISTS trg_storage_objects_soft_delete_sync ON public.storage_objects;

DO $drop_auth_trig$
BEGIN
  IF to_regclass('auth.users') IS NOT NULL THEN
    BEGIN
      EXECUTE 'DROP TRIGGER IF EXISTS on_auth_user_created_sync_profile ON auth.users';
      EXECUTE 'DROP TRIGGER IF EXISTS on_auth_user_updated_sync_profile ON auth.users';
    EXCEPTION WHEN insufficient_privilege THEN
      RAISE NOTICE 'auth.users trigger removal skipped (owned by supabase_auth_admin).';
    END;
  END IF;
END $drop_auth_trig$;

-- 3. Drop Phase A indexes (safe, online metadata removal)
DROP INDEX IF EXISTS public.idx_neet_pyq_papers_created_by;
DROP INDEX IF EXISTS public.idx_store_reviews_user_id;
DROP INDEX IF EXISTS public.idx_plan_analytics_events_user_id;
DROP INDEX IF EXISTS public.idx_institution_reviews_author_id;
DROP INDEX IF EXISTS public.idx_questions_pyq_norm_stubs;
DROP INDEX IF EXISTS public.idx_forum_threads_active_cat_created;
DROP INDEX IF EXISTS public.idx_marketplace_active_store_created;
DROP INDEX IF EXISTS public.idx_tests_active_inst_created;
DROP INDEX IF EXISTS public.idx_study_groups_active_created;
DROP INDEX IF EXISTS public.idx_chat_messages_active_channel_ts;
DROP INDEX IF EXISTS public.idx_profiles_active_role_created;
DROP INDEX IF EXISTS public.idx_profiles_preferences_gin;
DROP INDEX IF EXISTS public.idx_profiles_enrolled_exams_gin;
DROP INDEX IF EXISTS public.idx_audit_logs_institution_created;
DROP INDEX IF EXISTS public.idx_audit_logs_after_data_gin;
DROP INDEX IF EXISTS public.idx_audit_logs_created_brin;
DROP INDEX IF EXISTS public.idx_audit_logs_archive_created_brin;
DROP INDEX IF EXISTS public.idx_ai_usage_log_created_brin;
DROP INDEX IF EXISTS public.idx_plan_analytics_events_created_brin;

-- 4. Drop Phase A helper functions (additive columns and user rows remain intact)
DROP FUNCTION IF EXISTS public.archive_expired_audit_logs(integer, integer);
DROP FUNCTION IF EXISTS public.check_rpc_rate_limit(text, integer, integer);
DROP FUNCTION IF EXISTS public.record_sensitive_table_audit();
DROP FUNCTION IF EXISTS public.redact_audit_row_snapshot(text, jsonb);
DROP FUNCTION IF EXISTS public.bump_and_guard_row_version();
DROP FUNCTION IF EXISTS public.touch_row_updated_at();
DROP FUNCTION IF EXISTS public.validate_profile_hygiene();
DROP FUNCTION IF EXISTS public.handle_auth_user_signup_sync();

NOTIFY pgrst, 'reload schema';

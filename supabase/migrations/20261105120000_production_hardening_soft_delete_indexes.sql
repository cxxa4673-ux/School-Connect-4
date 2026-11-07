-- ============================================================================
-- 20261105120000 — Production hardening: additive soft-delete columns & indexes
-- ============================================================================
-- Strictly additive & idempotent (safe for v1/v2 shared-DB rollback and re-runs):
--   1. Adds `is_deleted boolean NOT NULL DEFAULT false` and `deleted_at timestamptz`
--      across user/community tables and pairs `is_deleted` with existing `deleted_at`
--      tables via `sync_soft_delete_columns()`.
--   2. Adds missing lookup indexes on `profiles` (email, institution+created_at,
--      created_at) and `forum_threads` (user_id) with zero duplicate prefixes.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

ALTER TABLE public.forum_threads
  ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

ALTER TABLE public.study_groups
  ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

ALTER TABLE public.tests
  ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false;

ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false;

ALTER TABLE public.marketplace_items
  ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false;

ALTER TABLE public.chat_messages
  ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false;

-- Keep `is_deleted` and `deleted_at` consistent regardless of which column a
-- caller updates (v1 writes `deleted_at`; v2 callers may write either).
CREATE OR REPLACE FUNCTION public.sync_soft_delete_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $fn$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.deleted_at IS NOT NULL THEN
      NEW.is_deleted := true;
    ELSIF NEW.is_deleted IS TRUE THEN
      NEW.deleted_at := now();
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.deleted_at IS DISTINCT FROM OLD.deleted_at THEN
    NEW.is_deleted := (NEW.deleted_at IS NOT NULL);
  ELSIF NEW.is_deleted IS DISTINCT FROM OLD.is_deleted THEN
    IF NEW.is_deleted IS TRUE THEN
      NEW.deleted_at := COALESCE(NEW.deleted_at, now());
    ELSE
      NEW.deleted_at := NULL;
    END IF;
  END IF;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_profiles_soft_delete_sync ON public.profiles;
CREATE TRIGGER trg_profiles_soft_delete_sync
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.sync_soft_delete_columns();

DROP TRIGGER IF EXISTS trg_forum_threads_soft_delete_sync ON public.forum_threads;
CREATE TRIGGER trg_forum_threads_soft_delete_sync
  BEFORE INSERT OR UPDATE ON public.forum_threads
  FOR EACH ROW EXECUTE FUNCTION public.sync_soft_delete_columns();

DROP TRIGGER IF EXISTS trg_study_groups_soft_delete_sync ON public.study_groups;
CREATE TRIGGER trg_study_groups_soft_delete_sync
  BEFORE INSERT OR UPDATE ON public.study_groups
  FOR EACH ROW EXECUTE FUNCTION public.sync_soft_delete_columns();

DROP TRIGGER IF EXISTS trg_tests_soft_delete_sync ON public.tests;
CREATE TRIGGER trg_tests_soft_delete_sync
  BEFORE INSERT OR UPDATE ON public.tests
  FOR EACH ROW EXECUTE FUNCTION public.sync_soft_delete_columns();

DROP TRIGGER IF EXISTS trg_questions_soft_delete_sync ON public.questions;
CREATE TRIGGER trg_questions_soft_delete_sync
  BEFORE INSERT OR UPDATE ON public.questions
  FOR EACH ROW EXECUTE FUNCTION public.sync_soft_delete_columns();

DROP TRIGGER IF EXISTS trg_marketplace_items_soft_delete_sync ON public.marketplace_items;
CREATE TRIGGER trg_marketplace_items_soft_delete_sync
  BEFORE INSERT OR UPDATE ON public.marketplace_items
  FOR EACH ROW EXECUTE FUNCTION public.sync_soft_delete_columns();

DROP TRIGGER IF EXISTS trg_chat_messages_soft_delete_sync ON public.chat_messages;
CREATE TRIGGER trg_chat_messages_soft_delete_sync
  BEFORE INSERT OR UPDATE ON public.chat_messages
  FOR EACH ROW EXECUTE FUNCTION public.sync_soft_delete_columns();

-- High-frequency query indexes (checked against existing pg_indexes for zero overlap)
CREATE INDEX IF NOT EXISTS idx_profiles_email_lower
  ON public.profiles (lower(email))
  WHERE email IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_profiles_institution_created
  ON public.profiles (institution_id, created_at DESC)
  WHERE institution_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_profiles_created_at
  ON public.profiles (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_forum_threads_user_id
  ON public.forum_threads (user_id);

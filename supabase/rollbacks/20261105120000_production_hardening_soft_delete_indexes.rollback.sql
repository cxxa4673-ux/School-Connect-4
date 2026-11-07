-- ============================================================================
-- ROLLBACK: 20261105120000_production_hardening_soft_delete_indexes.sql
-- ============================================================================
-- Non-destructive rollback: removes soft-delete sync triggers and lookup
-- indexes introduced in 20261105120000 while keeping additive soft-delete
-- columns (`is_deleted`, `deleted_at`) intact so no row state is lost.

DROP TRIGGER IF EXISTS trg_profiles_soft_delete_sync ON public.profiles;
DROP TRIGGER IF EXISTS trg_forum_threads_soft_delete_sync ON public.forum_threads;
DROP TRIGGER IF EXISTS trg_study_groups_soft_delete_sync ON public.study_groups;
DROP TRIGGER IF EXISTS trg_tests_soft_delete_sync ON public.tests;
DROP TRIGGER IF EXISTS trg_questions_soft_delete_sync ON public.questions;
DROP TRIGGER IF EXISTS trg_marketplace_items_soft_delete_sync ON public.marketplace_items;
DROP TRIGGER IF EXISTS trg_chat_messages_soft_delete_sync ON public.chat_messages;

DROP INDEX IF EXISTS public.idx_profiles_email_lower;
DROP INDEX IF EXISTS public.idx_profiles_institution_created;
DROP INDEX IF EXISTS public.idx_profiles_created_at;
DROP INDEX IF EXISTS public.idx_forum_threads_user_id;

NOTIFY pgrst, 'reload schema';

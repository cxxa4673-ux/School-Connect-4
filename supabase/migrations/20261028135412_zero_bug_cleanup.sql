-- ============================================================================
-- 20261028135412 — Round 4 (2026-10-28): #2 delete, #3 fix, integrity closed
-- ============================================================================
-- Operator instruction: "1 aur 3 ko thik karo, 2 ko delete kar do, baaki
-- jitne bug hain khud se theek kar do, tab tak mat rukna jab tak 0 bug na ho."
--
--  #1  Question bank: the install PATH was verified (all 149 shipped papers
--      across the 3 bundled + 1 NEET + 3 ExamGOAL banks carry real questions;
--      zero unresolved ids). Content install is deliberately NOT done here —
--      the owner installs it from the repo / Admin Console later.
--  #2  The external-writer trace subsystem is DELETED: log table, trigger and
--      function. Its log stayed empty — no writer returned after the guard
--      shipped. Protection now lives in code only: `installBank()` preflight
--      (src/server/questionBanks.ts) and the `emptyPaper` client gate
--      (src/lib/emptyPaper.ts). A fresh deploy of this branch cannot emit
--      empty papers, so the DB-level row-skip is no longer needed.
--  #3  Orphan personal-data rows (904 flashcards, 14 ai_usage_log, 3 mind_maps,
--      3 chat messages) are archived in a non-API schema and purged; every
--      unvalidated public FK is VALIDATEd, so 0 `NOT VALID` FKs remain.
--  #4  Dangling nullable chat-channel owner refs are neutralised.
--
-- Idempotent. The single DROP TABLE is a reviewed exception in
-- scripts/additive-sql-baseline.json.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. #2 — delete the empty-paper rejection / writer-trace subsystem
-- ---------------------------------------------------------------------------
DROP TRIGGER IF EXISTS zz_reject_empty_bank_paper ON public.tests;
DROP FUNCTION IF EXISTS public.sc_reject_empty_bank_paper();
DROP TABLE IF EXISTS public.empty_paper_rejections;

-- Any shell that landed before the guard (or while it was being removed) goes
-- too. Scoped DELETE — never a whole-table wipe. Idempotent.
DELETE FROM public.tests
 WHERE coalesce(status, 'published') <> 'draft'
   AND coalesce(question_count, 0) = 0
   AND jsonb_typeof(questions) = 'array'
   AND jsonb_array_length(questions) = 0
   AND (id LIKE 'jee-eg-%' OR id LIKE 'neet-pyq-%'
        OR id LIKE 'pyq-jee-%' OR id LIKE 'wbjee-%');

-- ---------------------------------------------------------------------------
-- 2. #3 — reversible archive for orphan rows
-- ---------------------------------------------------------------------------
-- A schema outside `public` is not exposed by PostgREST, so the archived
-- personal data is not reachable through the API. This is a SHORT-TERM undo
-- snapshot, not a store: keep it for the retention window, then remove it with
--   DROP TABLE IF EXISTS audit_archive.orphaned_rows_20261028;
-- On the live project the owner reviewed the snapshot on 2026-10-28 and it was
-- dropped the same day (`DROP TABLE` + `DROP SCHEMA audit_archive`), so a fresh
-- apply of this file on an existing project leaves an empty archive behind.
-- No other object depends on it — `public` schema is untouched by the drop.
CREATE SCHEMA IF NOT EXISTS audit_archive;
REVOKE ALL ON SCHEMA audit_archive FROM PUBLIC;
CREATE TABLE IF NOT EXISTS audit_archive.orphaned_rows_20261028 (
  source_table text NOT NULL,
  row_data     jsonb NOT NULL,
  archived_at  timestamptz NOT NULL DEFAULT now()
);

-- Archive + purge every row whose personal-data column points at a profile
-- that no longer exists. Covers all 17 FK tables plus chat_messages (which has
-- no FK but held the same stale account ids).
DO $orphan_purge$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('ai_usage_log',             'user_id'),
    ('bookmarks',                'user_id'),
    ('chat_messages',            'sender_id'),
    ('daily_goals',              'user_id'),
    ('entitlements',             'user_id'),
    ('flashcards',               'user_id'),
    ('forum_threads',            'user_id'),
    ('institution_reviews',      'author_id'),
    ('join_requests',            'student_id'),
    ('mind_maps',                'user_id'),
    ('plan_analytics_events',    'user_id'),
    ('plan_payments',            'user_id'),
    ('store_reviews',            'user_id'),
    ('student_syllabus_records', 'student_id'),
    ('study_friends',            'user_id'),
    ('study_groups',             'user_id'),
    ('study_sessions',           'user_id'),
    ('test_attempts',            'user_id')
  ) AS v(tbl, col)
  LOOP
    IF to_regclass('public.' || r.tbl) IS NOT NULL
       AND EXISTS (
         SELECT 1 FROM information_schema.columns c
          WHERE c.table_schema = 'public' AND c.table_name = r.tbl AND c.column_name = r.col
       )
    THEN
      EXECUTE format(
        'INSERT INTO audit_archive.orphaned_rows_20261028 (source_table, row_data) '
        || 'SELECT %L, to_jsonb(x) FROM public.%I x '
        || 'WHERE x.%I IS NOT NULL AND NOT EXISTS '
        || '(SELECT 1 FROM public.profiles p WHERE p.id = x.%I)',
        r.tbl, r.tbl, r.col, r.col
      );
      EXECUTE format(
        'DELETE FROM public.%I x WHERE x.%I IS NOT NULL AND NOT EXISTS '
        || '(SELECT 1 FROM public.profiles p WHERE p.id = x.%I)',
        r.tbl, r.col, r.col
      );
    END IF;
  END LOOP;
END
$orphan_purge$;

-- ---------------------------------------------------------------------------
-- 3. #4 — dangling (but nullable) chat-channel owner references
-- ---------------------------------------------------------------------------
-- These columns are intentionally FK-free (guest/demo channels), but a stale
-- id from a deleted account should not be left pointing at nobody.
INSERT INTO audit_archive.orphaned_rows_20261028 (source_table, row_data)
SELECT 'chat_channels', to_jsonb(c) FROM public.chat_channels c
 WHERE (c.student_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = c.student_id))
    OR (c.teacher_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = c.teacher_id));

UPDATE public.chat_channels c SET student_id = NULL
 WHERE c.student_id IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = c.student_id);
UPDATE public.chat_channels c SET teacher_id = NULL
 WHERE c.teacher_id IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = c.teacher_id);

-- ---------------------------------------------------------------------------
-- 4. #3 — fully enforce referential integrity
-- ---------------------------------------------------------------------------
-- After the purge there are no violating rows, so every NOT VALID FK can be
-- validated. This loop is generic: any future NOT VALID public FK is picked up
-- too, so the invariant "0 unvalidated FKs" is self-maintaining.
DO $validate_fks$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT n.nspname AS sch, c.relname AS tbl, co.conname
      FROM pg_constraint co
      JOIN pg_class c ON c.oid = co.conrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE co.contype = 'f' AND NOT co.convalidated AND n.nspname = 'public'
  LOOP
    EXECUTE format('ALTER TABLE %I.%I VALIDATE CONSTRAINT %I', r.sch, r.tbl, r.conname);
  END LOOP;
END
$validate_fks$;

NOTIFY pgrst, 'reload schema';

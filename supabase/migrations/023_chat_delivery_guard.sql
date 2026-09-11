/*
# 023 — Chat delivery guard (idempotent) + a health check you can actually run

Numbered 023 rather than 022 because `022_clear_security_performance_advisories.sql`
already owns that slot on main. It does NOT touch `supabase_realtime`, so this
file's catalog-guarded publication step is still the thing that enables live
delivery on a project where 20260908120000 was never applied.

## Why this file exists
`20260908120000_chat_realtime_and_columns.sql` added the columns the chat client
sends on every write (`chat_messages.sent_at_iso / is_edited / is_deleted`,
`chat_channels.last_read_at`) and put `chat_channels` / `chat_messages` into the
`supabase_realtime` publication. When a project is missing that migration:

  * every chat write used to be rejected for the unknown column (the client now
    survives this — see `parseMissingColumn` in src/services/dataService.ts — but
    it degrades to the older schema), and
  * **live delivery is off**: an open client hears nothing, and the conversation
    only appears via the 5 s / 20 s fallback poll or a reload.

Answering "is it applied?" used to mean clicking through three dashboards. This
migration makes it ONE query.

## Safety
Everything here is `IF NOT EXISTS` / catalog-guarded, so it is safe to paste into
Supabase → SQL Editor as many times as you like, on a fresh project or a live one.
No data is touched, no policy is loosened.
*/

-- ---------------------------------------------------------------------------
-- 1. The columns the client round-trips.
-- ---------------------------------------------------------------------------
ALTER TABLE IF EXISTS public.chat_channels
  ADD COLUMN IF NOT EXISTS last_read_at timestamptz;

ALTER TABLE IF EXISTS public.chat_messages
  ADD COLUMN IF NOT EXISTS sent_at_iso timestamptz,
  ADD COLUMN IF NOT EXISTS is_edited boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false;

-- ---------------------------------------------------------------------------
-- 2. Realtime publication membership.
--
-- Decided FROM THE CATALOG rather than by "run the ALTER and catch the error":
-- the old DO block caught duplicate_object/undefined_object, but Postgres raises
-- `undefined_table` (42P01) for a missing table, which slipped past that handler
-- and aborted the whole script.
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_table text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    RAISE NOTICE 'SKIP publication: supabase_realtime does not exist on this cluster (not a Supabase project?).';
    RETURN;
  END IF;

  FOREACH v_table IN ARRAY ARRAY['chat_channels', 'chat_messages'] LOOP
    IF to_regclass('public.' || v_table) IS NULL THEN
      RAISE NOTICE 'SKIP publication for %: table does not exist yet (run 20260826112805_create_school_connect_tables.sql).', v_table;
    ELSIF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = v_table
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_table);
      RAISE NOTICE 'ADDED public.% to the supabase_realtime publication.', v_table;
    ELSE
      RAISE NOTICE 'OK: public.% is already published for Realtime.', v_table;
    END IF;
  END LOOP;
END $$;

-- ---------------------------------------------------------------------------
-- 3. chat_delivery_health() — the one-query answer.
--
-- Returns structural booleans only: no rows, no user data, no secrets. That is
-- what makes it safe to expose to `anon`, and what lets
-- GET /api/chat/health on the app's own server report a verdict.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.chat_delivery_health()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v jsonb;
  fixes text[] := '{}';
BEGIN
  SELECT jsonb_build_object(
    -- tables
    'table_chat_channels',   to_regclass('public.chat_channels')   IS NOT NULL,
    'table_chat_messages',   to_regclass('public.chat_messages')   IS NOT NULL,
    -- columns the client writes on every row
    'col_chat_channels_last_read_at', EXISTS (
      SELECT 1 FROM pg_attribute a
      WHERE a.attrelid = to_regclass('public.chat_channels') AND a.attname = 'last_read_at' AND a.attnum > 0 AND NOT a.attisdropped
    ),
    'col_chat_messages_sent_at_iso', EXISTS (
      SELECT 1 FROM pg_attribute a
      WHERE a.attrelid = to_regclass('public.chat_messages') AND a.attname = 'sent_at_iso' AND a.attnum > 0 AND NOT a.attisdropped
    ),
    'col_chat_messages_is_edited', EXISTS (
      SELECT 1 FROM pg_attribute a
      WHERE a.attrelid = to_regclass('public.chat_messages') AND a.attname = 'is_edited' AND a.attnum > 0 AND NOT a.attisdropped
    ),
    'col_chat_messages_is_deleted', EXISTS (
      SELECT 1 FROM pg_attribute a
      WHERE a.attrelid = to_regclass('public.chat_messages') AND a.attname = 'is_deleted' AND a.attnum > 0 AND NOT a.attisdropped
    ),
    -- live delivery
    'published_chat_channels', EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'chat_channels'
    ),
    'published_chat_messages', EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'chat_messages'
    ),
    -- security that the write path depends on
    'rls_chat_channels', COALESCE((
      SELECT c.relrowsecurity FROM pg_class c WHERE c.oid = to_regclass('public.chat_channels')
    ), false),
    'rls_chat_messages', COALESCE((
      SELECT c.relrowsecurity FROM pg_class c WHERE c.oid = to_regclass('public.chat_messages')
    ), false),
    'policy_channel_member_insert', EXISTS (
      SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'chat_channels' AND policyname = 'channel_member_insert'
    ),
    'policy_message_insert', EXISTS (
      SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'chat_messages' AND policyname IN ('message_insert_member', 'message_insert_own')
    ),
    'fn_toggle_message_reaction', to_regprocedure('public.toggle_message_reaction(text,text)') IS NOT NULL,
    -- a DM is addressed by school_connect_id: without this constraint two
    -- accounts can hold the same ID and `limit 1` picks a stranger.
    'unique_school_connect_id', EXISTS (
      SELECT 1 FROM pg_constraint WHERE conname = 'unique_school_connect_id' AND conrelid = to_regclass('public.profiles')
    )
  ) INTO v;

  IF v->>'table_chat_messages' = 'false' THEN
    fixes := fixes || 'Run supabase/migrations/20260826112805_create_school_connect_tables.sql — the chat tables do not exist.';
  END IF;
  IF v->>'col_chat_messages_sent_at_iso' = 'false'
     OR v->>'col_chat_messages_is_edited' = 'false'
     OR v->>'col_chat_messages_is_deleted' = 'false'
     OR v->>'col_chat_channels_last_read_at' = 'false' THEN
    fixes := fixes || 'Re-run THIS file (023) — the chat columns from migration 20260908120000 are missing, so writes degrade to the old schema.';
  END IF;
  IF v->>'published_chat_messages' = 'false' OR v->>'published_chat_channels' = 'false' THEN
    fixes := fixes || 'Re-run THIS file (023) — the chat tables are not in the supabase_realtime publication, so an open device gets no live updates (the app falls back to polling every 5s).';
  END IF;
  IF v->>'rls_chat_channels' = 'false' OR v->>'rls_chat_messages' = 'false' THEN
    fixes := fixes || 'Row Level Security is OFF on a chat table — every conversation would be readable by every account. Apply supabase/migrations/003_tighten_rls.sql + 017_database_linter_performance_fixes.sql.';
  END IF;
  IF v->>'policy_channel_member_insert' = 'false' THEN
    fixes := fixes || 'chat_channels is missing channel_member_insert (005/017) — a new conversation cannot be created by its sender.';
  END IF;
  IF v->>'fn_toggle_message_reaction' = 'false' THEN
    fixes := fixes || 'toggle_message_reaction() is missing (20260908120000) — reactions across two accounts cannot persist.';
  END IF;
  IF v->>'unique_school_connect_id' = 'false' THEN
    fixes := fixes || 'profiles.school_connect_id has no UNIQUE constraint (007) — two accounts can share an ID, and "connect by ID" can open a chat with a stranger.';
  END IF;

  RETURN jsonb_build_object(
    'ok', (SELECT count(*) = 0 FROM unnest(fixes) AS f),
    'checkedAt', now(),
    'checks', v,
    'fixes', COALESCE((SELECT jsonb_agg(f) FROM unnest(fixes) AS f), '[]'::jsonb)
  );
END $$;

COMMENT ON FUNCTION public.chat_delivery_health() IS
  'Read-only structural check for chat delivery (columns, realtime publication, RLS, ID uniqueness). Returns booleans + fix hints only — never row data.';

-- The app's own GET /api/chat/health calls this with the anon key, and a
-- developer calls it from the SQL editor; neither needs more than EXECUTE.
REVOKE ALL ON FUNCTION public.chat_delivery_health() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.chat_delivery_health() TO anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Run it
-- ---------------------------------------------------------------------------
-- select * from chat_delivery_health();               -- pretty-printed json
-- select (chat_delivery_health() ->> 'ok')::bool as chat_delivery_ready;

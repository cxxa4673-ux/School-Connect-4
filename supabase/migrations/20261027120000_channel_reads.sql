-- ============================================================================
-- FILE: 20261027120000_channel_reads.sql
-- ============================================================================
-- Unread badges belong to ONE viewer, so they need their own rows.
--
-- WHY THIS EXISTS
-- ---------------
-- `chat_channels.unread_count` and `chat_channels.last_read_at` live on the
-- SHARED conversation row, which is a last-write-wins fight between the two
-- people in it:
--
--   * A opens the chat and marks it read → B's unread badge is cleared too, on
--     a device B never touched.
--   * B reads on their phone → A's position is overwritten in the DB, so when A
--     signs in on a second device every conversation shows 0 unread, even
--     though messages arrived while that device was off.
--
-- `docs/CHAT_DELIVERY_2026-09-11.md` §4.1 already records this as a known
-- limitation and names the fix: per-viewer state needs its own table
-- (`channel_reads`), not a client workaround. This is that table.
--
-- Nothing is dropped or narrowed: `chat_channels.unread_count` /
-- `last_read_at` stay exactly as they are (a frozen v1 build keeps working).
-- This release simply stops treating them as truth and reads per-user rows
-- instead, falling back to the shared columns when a row does not exist yet.
--
-- WHO WRITES
-- ----------
-- The signed-in user, for themselves only (`user_id = auth.uid()::text`) —
-- RLS on INSERT/UPDATE/DELETE, not just SELECT. A device must never be able to
-- mark someone else's conversation read.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.channel_reads (
  -- Profile id + channel id. text like every other id column in this schema, so
  -- local/demo ids and uuid ids both fit.
  user_id     text NOT NULL,
  channel_id  text NOT NULL,
  -- The instant up to which this user has seen the conversation.
  last_read_at timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, channel_id)
);

-- Counting unread for one conversation (the hot path on login).
CREATE INDEX IF NOT EXISTS channel_reads_channel_idx
  ON public.channel_reads (channel_id);

ALTER TABLE public.channel_reads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "channel_reads_select_own" ON public.channel_reads;
CREATE POLICY "channel_reads_select_own" ON public.channel_reads FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid())::text);

DROP POLICY IF EXISTS "channel_reads_insert_own" ON public.channel_reads;
CREATE POLICY "channel_reads_insert_own" ON public.channel_reads FOR INSERT
  TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid())::text);

DROP POLICY IF EXISTS "channel_reads_update_own" ON public.channel_reads;
CREATE POLICY "channel_reads_update_own" ON public.channel_reads FOR UPDATE
  TO authenticated
  USING (user_id = (SELECT auth.uid())::text)
  WITH CHECK (user_id = (SELECT auth.uid())::text);

DROP POLICY IF EXISTS "channel_reads_delete_own" ON public.channel_reads;
CREATE POLICY "channel_reads_delete_own" ON public.channel_reads FOR DELETE
  TO authenticated
  USING (user_id = (SELECT auth.uid())::text);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.channel_reads TO authenticated;
GRANT ALL ON TABLE public.channel_reads TO service_role;

-- Live badge clearing: when this user reads a chat on their phone, the same
-- account's other open tab should drop the badge without a reload. Tables
-- outside the publication are invisible to Realtime (migration 20260908120000
-- learned that the hard way).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.channel_reads;
    EXCEPTION WHEN duplicate_object THEN
      NULL; -- already a member
    END;
  END IF;
END $$;

COMMENT ON TABLE public.channel_reads IS
  'Per-viewer chat read position. chat_channels.unread_count/last_read_at are shared by every participant, so they cannot answer "is this unread FOR ME".';

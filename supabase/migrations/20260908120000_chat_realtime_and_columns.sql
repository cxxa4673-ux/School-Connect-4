-- Cross-device chat hardening.
--
-- Two things had to change for a real conversation (two different registered
-- users) to actually work end-to-end:
--
--   1. Columns the UI already writes on every message / channel had no DB
--      counterpart, so the write-through upsert silently failed (the client
--      catches the error) and nothing ever persisted. Adding them keeps the
--      schema in sync with what the app round-trips.
--   2. The chat tables were not in the `supabase_realtime` publication, so a
--      peer's open client never heard about a new message or a newly-added
--      channel live — they only saw it after a reload. This enables it.

ALTER TABLE chat_channels
  ADD COLUMN IF NOT EXISTS last_read_at timestamptz;

ALTER TABLE chat_messages
  ADD COLUMN IF NOT EXISTS sent_at_iso timestamptz,
  ADD COLUMN IF NOT EXISTS is_edited boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false;

-- Expose the chat tables on the default Realtime publication so open clients
-- receive INSERT/UPDATE events. Idempotent: guards every ALTER so it can be
-- re-run (or run before the tables exist on a fresh push) without erroring.
DO $$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE chat_channels;
  EXCEPTION WHEN duplicate_object OR undefined_object THEN NULL; END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE chat_messages;
  EXCEPTION WHEN duplicate_object OR undefined_object THEN NULL; END;
END $$;

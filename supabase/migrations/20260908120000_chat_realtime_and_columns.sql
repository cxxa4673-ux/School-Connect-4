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

-- ---------------------------------------------------------------------------
-- Cross-user reactions.
--
-- RLS (`message_update_own`) only lets the message SENDER update a row, but a
-- reaction is made by a NON-sender (any channel participant). Direct table
-- updates can never express that, so reactions across two different real users
-- could not persist. This SECURITY DEFINER function is the safe escape hatch:
-- any participant/moderator of the channel may toggle only `reactions`, and it
-- still refuses non-members. Realtime then streams the merged row to everyone.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.toggle_message_reaction(p_message_id text, p_emoji text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_channel_id text;
  v_reactions jsonb;
  v_cur jsonb;
  v_user text := auth.uid()::text;
  v_arr text[] := '{}';
  v_has boolean := false;
  e text;
BEGIN
  IF v_user IS NULL OR v_user = '' THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  SELECT channel_id INTO v_channel_id FROM chat_messages WHERE id = p_message_id;
  IF v_channel_id IS NULL THEN
    RETURN; -- no such message; nothing to do
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM chat_channels c
    WHERE c.id = v_channel_id
      AND (c.participant_ids && ARRAY[v_user] OR c.moderator_id = v_user)
  ) THEN
    RAISE EXCEPTION 'not_channel_participant';
  END IF;

  SELECT COALESCE(reactions, '{}'::jsonb) INTO v_reactions
  FROM chat_messages WHERE id = p_message_id;

  v_cur := COALESCE(v_reactions -> p_emoji, '[]'::jsonb);
  FOR e IN SELECT jsonb_array_elements_text(v_cur) LOOP
    v_arr := v_arr || e;
    IF e = v_user THEN v_has := true; END IF;
  END LOOP;

  IF v_has THEN
    v_arr := array_remove(v_arr, v_user);
  ELSE
    v_arr := v_arr || v_user;
  END IF;

  IF array_length(v_arr, 1) > 0 THEN
    v_reactions := jsonb_set(v_reactions, ARRAY[p_emoji], to_jsonb(v_arr));
  ELSE
    v_reactions := v_reactions - p_emoji;
  END IF;

  UPDATE chat_messages SET reactions = v_reactions WHERE id = p_message_id;
END $$;

REVOKE ALL ON FUNCTION public.toggle_message_reaction(text, text) FROM public;
GRANT EXECUTE ON FUNCTION public.toggle_message_reaction(text, text) TO authenticated;

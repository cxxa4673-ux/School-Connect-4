-- ============================================================================
-- 025 — Voice / video call tables  (OPTIONAL — READ FIRST)
--
-- ⚠️  IMPORTANT: NO APPLICATION CODE READS OR WRITES THESE TABLES YET.
-- ----------------------------------------------------------------------------
-- This migration exists because the schema question was asked ("are the
-- `calls` / VC tables built?"). The honest answer on 2026-09-11 was NO — and
-- the reason matters: there is no calling feature in this codebase at all.
--
-- What exists today in src/components/chat/DoubtChatSystem.tsx:
--   * the 📞 / 🎥 header buttons set local React state (`activeCall`) and show a
--     "Video calls / Audio calls aren't available yet" panel. No network call,
--     no WebRTC, no persistence.
--   * "Voice" in this app means VOICE NOTES — a MediaRecorder blob uploaded to
--     the `uploads` storage bucket and stored as a `chat_messages.attachments`
--     jsonb entry (type: 'audio'). That path needs NO new table; it already
--     works off `chat_messages` + the `uploads` bucket (see migration 024 §6).
--
-- So: DO NOT run this file expecting calls to start working. It is the schema
-- you will need when the WebRTC feature is built. Running it is harmless
-- (additive only, RLS on, nothing else reads it) but it changes no behaviour.
-- If you are not building calls yet, you can delete this file.
--
-- WHY THREE TABLES AND NOT ONE
-- ----------------------------
-- The one-row-per-conversation mistake is already documented as a known
-- limitation for chat (docs/CHAT_DELIVERY_2026-09-11.md §4.1): `unread_count`,
-- `is_online` and `last_message` live on a single shared `chat_channels` row,
-- so two devices fight last-write-wins over the same cosmetic fields. Per-viewer
-- state must have its own rows. The same rule applies to calls — whether *I*
-- accepted a call is not something anyone else should overwrite — so:
--
--   calls            → one row per call session (shared facts: when, how long)
--   call_participants→ one row PER USER per call (per-viewer state)
--   call_signals     → WebRTC offer / answer / ICE candidates (ephemeral)
--
-- CONVENTIONS FOLLOWED (same as the rest of this repo)
--   * `text` primary keys minted by the client (see src/lib/localId.ts)
--   * `timestamptz` for every instant
--   * RLS enabled, `TO authenticated`, membership resolved via `auth.uid()::text`
--   * tables added to the `supabase_realtime` publication so the callee's open
--     client rings WITHOUT polling (this is the same lesson as migration
--     20260908120000: a table outside the publication is invisible live)
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. calls — one row per call session
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS calls (
  id                text PRIMARY KEY,
  -- The conversation this call belongs to; NULL if you ever add standalone
  -- calls that are not tied to a chat thread.
  channel_id        text REFERENCES chat_channels (id) ON DELETE CASCADE,
  -- 'audio' | 'video'
  kind              text NOT NULL DEFAULT 'audio',
  -- 'ringing' | 'active' | 'ended' | 'missed' | 'declined' | 'failed'
  status            text NOT NULL DEFAULT 'ringing',
  caller_id         text NOT NULL,
  -- Denormalised for the history list so it renders without joining profiles.
  caller_name       text DEFAULT '',
  -- Owning school, NULL for peer/independent calls — same semantics as
  -- chat_channels.institution_id, so staff views can scope call history too.
  institution_id    text,
  created_at        timestamptz DEFAULT now(),
  -- First participant to accept; NULL while still ringing.
  answered_at       timestamptz,
  ended_at          timestamptz,
  -- Wall-clock length, filled on end. NULL while in flight.
  duration_seconds  integer,
  -- 'completed' | 'caller_hangup' | 'callee_declined' | 'no_answer' | 'error'
  end_reason        text
);

ALTER TABLE calls ENABLE ROW LEVEL SECURITY;

-- Indexes: the call-history list filters by channel and by school, and the
-- "am I being rung right now?" query filters status + recency.
CREATE INDEX IF NOT EXISTS idx_calls_channel_id  ON calls (channel_id);
CREATE INDEX IF NOT EXISTS idx_calls_caller_id   ON calls (caller_id);
CREATE INDEX IF NOT EXISTS idx_calls_institution ON calls (institution_id)
  WHERE institution_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_calls_status_created ON calls (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_calls_created_at ON calls (created_at DESC);

COMMENT ON TABLE calls IS
  'Voice/video call sessions. No application code reads this yet — see the header of migration 025.';


-- ----------------------------------------------------------------------------
-- 2. call_participants — per-user state (the table chat_channels is missing)
-- ----------------------------------------------------------------------------
-- One row per user per call. This is where "did *I* accept, when did *I* join"
-- lives, so two devices never overwrite each other's view of the same call.
CREATE TABLE IF NOT EXISTS call_participants (
  id          text PRIMARY KEY,
  call_id     text NOT NULL REFERENCES calls (id) ON DELETE CASCADE,
  user_id     text NOT NULL,
  user_name   text DEFAULT '',
  user_role   text DEFAULT 'student',
  -- 'caller' | 'callee'
  role        text NOT NULL DEFAULT 'callee',
  -- 'invited' | 'ringing' | 'joined' | 'left' | 'declined' | 'missed'
  state       text NOT NULL DEFAULT 'invited',
  -- Media capability the client negotiated — drives the "mic off / camera off"
  -- indicators without a second source of truth.
  is_muted    boolean NOT NULL DEFAULT false,
  is_video_on boolean NOT NULL DEFAULT false,
  joined_at   timestamptz,
  left_at     timestamptz,
  created_at  timestamptz DEFAULT now(),
  -- One row per user per call: a duplicate would let a client create two
  -- conflicting states for the same person.
  CONSTRAINT call_participants_unique UNIQUE (call_id, user_id)
);

ALTER TABLE call_participants ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_call_participants_call  ON call_participants (call_id);
CREATE INDEX IF NOT EXISTS idx_call_participants_user  ON call_participants (user_id);
-- "Ring the phone for everyone this user has an unanswered invite on."
CREATE INDEX IF NOT EXISTS idx_call_participants_inbox
  ON call_participants (user_id, state)
  WHERE state IN ('invited', 'ringing');

COMMENT ON TABLE call_participants IS
  'Per-user call state. Separate from `calls` on purpose: shared-row per-viewer state causes last-write-wins races (see docs/CHAT_DELIVERY_2026-09-11.md §4.1).';


-- ----------------------------------------------------------------------------
-- 3. call_signals — WebRTC offer / answer / ICE relay
-- ----------------------------------------------------------------------------
-- Peers cannot dial each other directly; they exchange SDP and ICE candidates
-- through the server. Rows are short-lived — delete them once the call ends.
CREATE TABLE IF NOT EXISTS call_signals (
  id            text PRIMARY KEY,
  call_id       text NOT NULL REFERENCES calls (id) ON DELETE CASCADE,
  from_user_id  text NOT NULL,
  -- NULL = broadcast to every other participant in the call.
  to_user_id    text,
  -- 'offer' | 'answer' | 'ice-candidate' | 'hangup' | 'renegotiate'
  kind          text NOT NULL,
  payload       jsonb NOT NULL DEFAULT '{}',
  created_at    timestamptz DEFAULT now()
);

ALTER TABLE call_signals ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_call_signals_call ON call_signals (call_id, created_at);
-- The callee polls/subscribes: "signals addressed to me, in order".
CREATE INDEX IF NOT EXISTS idx_call_signals_inbox
  ON call_signals (to_user_id, created_at)
  WHERE to_user_id IS NOT NULL;

COMMENT ON TABLE call_signals IS
  'WebRTC signalling relay (SDP offer/answer + ICE candidates). Ephemeral — clean up after a call ends.';


-- ============================================================================
-- ROW LEVEL SECURITY
--
-- Rule in one line: you can only ever touch a call YOU are part of.
-- Membership is resolved through `call_participants`, EXCEPT for the INSERT
-- that creates a call and its first participants — at that moment no
-- participant row exists yet, so the caller is taken from `caller_id` and the
-- participant rows from `user_id`.
--
-- Every policy is scoped `TO authenticated`; `anon` gets nothing.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- calls
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "call_member_select" ON calls;
CREATE POLICY "call_member_select" ON calls FOR SELECT
  TO authenticated
  USING (
    caller_id = auth.uid()::text
    OR EXISTS (
      SELECT 1 FROM call_participants p
       WHERE p.call_id = calls.id
         AND p.user_id = auth.uid()::text
    )
  );

-- Anyone authenticated may start a call, but only as themselves.
DROP POLICY IF EXISTS "call_insert_as_caller" ON calls;
CREATE POLICY "call_insert_as_caller" ON calls FOR INSERT
  TO authenticated
  WITH CHECK (caller_id = auth.uid()::text);

-- Only participants may change a call (accepting, ending, renaming).
-- WITH CHECK mirrors USING so a participant cannot hand the call to someone else.
DROP POLICY IF EXISTS "call_member_update" ON calls;
CREATE POLICY "call_member_update" ON calls FOR UPDATE
  TO authenticated
  USING (
    caller_id = auth.uid()::text
    OR EXISTS (
      SELECT 1 FROM call_participants p
       WHERE p.call_id = calls.id
         AND p.user_id = auth.uid()::text
    )
  )
  WITH CHECK (
    caller_id = auth.uid()::text
    OR EXISTS (
      SELECT 1 FROM call_participants p
       WHERE p.call_id = calls.id
         AND p.user_id = auth.uid()::text
    )
  );

-- Deliberately NO DELETE policy: `call_signals` and `call_participants` cascade
-- from this row, and a client that can delete a call can silently erase another
-- participant's history. Expire old calls from a scheduled job instead.

-- ----------------------------------------------------------------------------
-- call_participants
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "call_participant_select" ON call_participants;
CREATE POLICY "call_participant_select" ON call_participants FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()::text
    OR EXISTS (
      SELECT 1 FROM call_participants p
       WHERE p.call_id = call_participants.call_id
         AND p.user_id = auth.uid()::text
    )
  );

-- Add yourself to a call, or add a peer to a call you are already in.
-- The caller seeding the first rows is covered by the first branch.
DROP POLICY IF EXISTS "call_participant_insert" ON call_participants;
CREATE POLICY "call_participant_insert" ON call_participants FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()::text
    OR EXISTS (
      SELECT 1 FROM calls c
       WHERE c.id = call_participants.call_id
         AND c.caller_id = auth.uid()::text
    )
  );

-- You may only ever edit YOUR OWN participant row — mute, video, join/leave,
-- decline. This is the whole point of splitting this out of `calls`: my state
-- is mine, and no peer's write can clobber it.
DROP POLICY IF EXISTS "call_participant_update_own" ON call_participants;
CREATE POLICY "call_participant_update_own" ON call_participants FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid()::text)
  WITH CHECK (user_id = auth.uid()::text);

-- ----------------------------------------------------------------------------
-- call_signals
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "call_signal_select" ON call_signals;
CREATE POLICY "call_signal_select" ON call_signals FOR SELECT
  TO authenticated
  USING (
    -- signals I sent…
    from_user_id = auth.uid()::text
    -- …signals addressed to me…
    OR to_user_id = auth.uid()::text
    -- …or broadcast signals inside a call I belong to.
    OR (
      to_user_id IS NULL
      AND EXISTS (
        SELECT 1 FROM call_participants p
         WHERE p.call_id = call_signals.call_id
           AND p.user_id = auth.uid()::text
      )
    )
  );

-- Only send signals as yourself, and only inside a call you belong to.
DROP POLICY IF EXISTS "call_signal_insert" ON call_signals;
CREATE POLICY "call_signal_insert" ON call_signals FOR INSERT
  TO authenticated
  WITH CHECK (
    from_user_id = auth.uid()::text
    AND EXISTS (
      SELECT 1 FROM call_participants p
       WHERE p.call_id = call_signals.call_id
         AND p.user_id = auth.uid()::text
    )
  );

-- Signals are immutable: a renegotiation is a new row, never an edit of an old
-- one. No UPDATE / DELETE policy is defined on purpose.


-- ============================================================================
-- Realtime
--
-- This is the single most important block in this file. Without it the callee's
-- open client never hears the ring — they only discover the call on the next
-- poll or reload, which reads as "calls are broken". Same root cause as
-- migration 20260908120000 fixed for chat_messages.
--
-- Guarded so the file can run on a project where the publication (or the
-- tables) does not exist yet without aborting.
-- ============================================================================
DO $$
DECLARE
  v_table text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY['calls', 'call_participants', 'call_signals'] LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_table);
    EXCEPTION
      WHEN duplicate_object THEN NULL;  -- already published
      WHEN undefined_object THEN NULL;  -- publication missing (non-Supabase Postgres)
      WHEN undefined_table   THEN NULL;  -- table missing
    END;
  END LOOP;
END $$;


-- ============================================================================
-- Housekeeping — call_signals is unbounded and its rows are worthless after a
-- call ends. Run this from a cron / pg_cron job (e.g. hourly):
--
--   DELETE FROM call_signals
--    WHERE created_at < now() - interval '24 hours';
--
--   DELETE FROM calls
--    WHERE ended_at IS NOT NULL
--      AND ended_at < now() - interval '90 days';   -- cascades participants + signals
--
-- Until that job exists, `call_signals` grows forever. It is cheap per row, but
-- it is not free and it is all post-call garbage.
-- ============================================================================

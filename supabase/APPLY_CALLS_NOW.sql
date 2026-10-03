-- ============================================================================
-- APPLY_CALLS_NOW.sql — live project me calling chalu karne ka EK-HI kadam
-- ============================================================================
--
-- KAB chalayein: jab `npm run check:chat` bole
--     ❌ call table: calls  /  call_participants  /  call_signals
-- Yaani migration 025 is project par abhi tak run nahi hui.
--
-- KAISE chalayein (2 minute):
--   1. Supabase dashboard → apna project → SQL Editor → New query
--   2. Is file ka POORA content copy karke paste karo
--   3. Run (Ctrl/Cmd + Enter)
--   4. Niche 'VERIFY' wali query ka output dekho — 3 tables, realtime ON,
--      RLS ON dikhna chahiye.
--   5. Terminal me dobara chalao:
--        npm run check:chat -- --site https://school-connect-4-btv.vercel.app
--      (apni site ka URL) → saare ❌ ✅ ho jayenge.
--
-- YE FILE KYA KARTI HAI
--   * `uploads` storage bucket (agar nahi hai to) — voice notes ke liye,
--     PRIVATE banaya gaya hai (public bucket = har purana upload kisi bhi link
--     wale ke liye hamesha khula). PUBLIC chahiye to section 0 me `false` ko
--     `true` kar do — dono tarah app chalta hai.
--   * `calls`, `call_participants`, `call_signals` + indexes
--   * RLS policies (TO authenticated)
--   * tables ko `supabase_realtime` publication me daalna — iske bina doosra
--     device ring hi nahi hoga
--   * end me ek VERIFY query jo result grid me dikha degi ki sab ban gaya
--
-- SURAKSHA
--   * Poori tarah idempotent (IF NOT EXISTS / ON CONFLICT DO NOTHING) — do
--     baar chalane se kuch nahi bigdega, purana data delete nahi hota.
--   * Ye file kisi bhi maujuda table ko DROP nahi karti.
--   * Isme koi secret nahi hai; ise SQL Editor (jo service_role se chalta hai)
--     me hi chalayein. Anon key se DDL nahi chal sakta.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 0a. Guard — calling ka schema chat ke UPAR banta hai (calls.channel_id →
--     chat_channels.id). Agar base schema hi missing ho to seedha, samajhne
--     layak error do, warna Postgres ka raw FK error padh kar confuse hoge.
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.chat_channels') IS NULL THEN
    RAISE EXCEPTION
      '`chat_channels` table nahi mili — pehle base schema run karo (supabase/dashboard_setup.sql, ya purani migrations 001..023), phir ye file dobara chalao.';
  END IF;
END $$;


-- ----------------------------------------------------------------------------
-- 0. uploads bucket (voice notes / attachments) — 024 se liya, idempotent
--
-- PUBLIC ya PRIVATE?  Niche `false` likha hai = PRIVATE (recommended).
--   * App kahin bhi getPublicUrl use nahi karta — sab kuch SIGNED URL se chalta
--     hai (server.ts:4752), aur signed URL private bucket me bhi kaam karta hai.
--     Isliye private rakhne se kuch nahi tootega, purane uploads sirf
--     authorized users ko milenge.
--   * Phir bhi PUBLIC chahiye to niche `false` ki jagah `true` kar do — app
--     waise bhi chalega (signed URL public bucket par bhi valid hota hai).
--     Farq sirf itna: public me link milte hi wo hamesha ke liye chal jata hai.
--   * NOTE: agar bucket PEHLE SE maujood hai to ye block use CHHOTA nahi karega
--     (ON CONFLICT DO NOTHING). Public/private badalna ho to dashboard se karo:
--     Storage → buckets → uploads → "Public" toggle.
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public)
    VALUES ('uploads', 'uploads', false)
    ON CONFLICT (id) DO NOTHING;
  ELSE
    RAISE NOTICE 'storage.buckets not present (not a Supabase project?) — skipping bucket creation.';
  END IF;
END $$;


-- ----------------------------------------------------------------------------
-- 1 se aage: migration 025_voice_calls.sql verbatim
-- ----------------------------------------------------------------------------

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
  'Voice/video call sessions (1:1 and group mesh). Written by src/services/callService.ts, driven by src/context/CallContext.tsx and src/lib/webrtc.ts.';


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
    caller_id = (select auth.uid())::text
    OR EXISTS (
      SELECT 1 FROM call_participants p
       WHERE p.call_id = calls.id
         AND p.user_id = (select auth.uid())::text
    )
  );

-- Anyone authenticated may start a call, but only as themselves.
DROP POLICY IF EXISTS "call_insert_as_caller" ON calls;
CREATE POLICY "call_insert_as_caller" ON calls FOR INSERT
  TO authenticated
  WITH CHECK (caller_id = (select auth.uid())::text);

-- Only participants may change a call (accepting, ending, renaming).
-- WITH CHECK mirrors USING so a participant cannot hand the call to someone else.
DROP POLICY IF EXISTS "call_member_update" ON calls;
CREATE POLICY "call_member_update" ON calls FOR UPDATE
  TO authenticated
  USING (
    caller_id = (select auth.uid())::text
    OR EXISTS (
      SELECT 1 FROM call_participants p
       WHERE p.call_id = calls.id
         AND p.user_id = (select auth.uid())::text
    )
  )
  WITH CHECK (
    caller_id = (select auth.uid())::text
    OR EXISTS (
      SELECT 1 FROM call_participants p
       WHERE p.call_id = calls.id
         AND p.user_id = (select auth.uid())::text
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
    user_id = (select auth.uid())::text
    OR EXISTS (
      SELECT 1 FROM call_participants p
       WHERE p.call_id = call_participants.call_id
         AND p.user_id = (select auth.uid())::text
    )
  );

-- Add yourself to a call, or add a peer to a call you are already in.
-- The caller seeding the first rows is covered by the first branch.
DROP POLICY IF EXISTS "call_participant_insert" ON call_participants;
CREATE POLICY "call_participant_insert" ON call_participants FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = (select auth.uid())::text
    OR EXISTS (
      SELECT 1 FROM calls c
       WHERE c.id = call_participants.call_id
         AND c.caller_id = (select auth.uid())::text
    )
  );

-- You may only ever edit YOUR OWN participant row — mute, video, join/leave,
-- decline. This is the whole point of splitting this out of `calls`: my state
-- is mine, and no peer's write can clobber it.
DROP POLICY IF EXISTS "call_participant_update_own" ON call_participants;
CREATE POLICY "call_participant_update_own" ON call_participants FOR UPDATE
  TO authenticated
  USING (user_id = (select auth.uid())::text)
  WITH CHECK (user_id = (select auth.uid())::text);

-- ----------------------------------------------------------------------------
-- call_signals
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "call_signal_select" ON call_signals;
CREATE POLICY "call_signal_select" ON call_signals FOR SELECT
  TO authenticated
  USING (
    -- signals I sent…
    from_user_id = (select auth.uid())::text
    -- …signals addressed to me…
    OR to_user_id = (select auth.uid())::text
    -- …or broadcast signals inside a call I belong to.
    OR (
      to_user_id IS NULL
      AND EXISTS (
        SELECT 1 FROM call_participants p
         WHERE p.call_id = call_signals.call_id
           AND p.user_id = (select auth.uid())::text
      )
    )
  );

-- Only send signals as yourself, and only inside a call you belong to.
DROP POLICY IF EXISTS "call_signal_insert" ON call_signals;
CREATE POLICY "call_signal_insert" ON call_signals FOR INSERT
  TO authenticated
  WITH CHECK (
    from_user_id = (select auth.uid())::text
    AND EXISTS (
      SELECT 1 FROM call_participants p
       WHERE p.call_id = call_signals.call_id
         AND p.user_id = (select auth.uid())::text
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


-- ============================================================================
-- VERIFY — Run ke baad niche wali query ka output dekho.
-- Har row ka `expected` / `got` milna chahiye, warna kuch adhoora rah gaya.
-- ============================================================================
SELECT
  'calls'              AS thing,
  (SELECT count(*) FROM information_schema.columns
     WHERE table_schema='public' AND table_name='calls')::text AS got,
  '12' AS expected
UNION ALL SELECT 'call_participants',
  (SELECT count(*) FROM information_schema.columns
     WHERE table_schema='public' AND table_name='call_participants')::text, '12'
UNION ALL SELECT 'call_signals',
  (SELECT count(*) FROM information_schema.columns
     WHERE table_schema='public' AND table_name='call_signals')::text, '7'
UNION ALL SELECT 'realtime: calls',
  (SELECT count(*)::text FROM pg_publication_tables
     WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='calls'), '1'
UNION ALL SELECT 'realtime: call_participants',
  (SELECT count(*)::text FROM pg_publication_tables
     WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='call_participants'), '1'
UNION ALL SELECT 'realtime: call_signals',
  (SELECT count(*)::text FROM pg_publication_tables
     WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='call_signals'), '1'
UNION ALL SELECT 'rls: calls',
  (SELECT rowsecurity::text FROM pg_tables WHERE schemaname='public' AND tablename='calls'), 'true'
UNION ALL SELECT 'rls: call_participants',
  (SELECT rowsecurity::text FROM pg_tables WHERE schemaname='public' AND tablename='call_participants'), 'true'
UNION ALL SELECT 'rls: call_signals',
  (SELECT rowsecurity::text FROM pg_tables WHERE schemaname='public' AND tablename='call_signals'), 'true'
UNION ALL SELECT 'bucket: uploads',
  (SELECT count(*)::text FROM storage.buckets WHERE id='uploads'), '1'
ORDER BY thing;

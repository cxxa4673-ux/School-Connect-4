-- ============================================================================
-- 024 — Backfill the columns `dashboard_setup.sql` never created
--
-- WHY THIS FILE EXISTS
-- --------------------
-- `supabase/dashboard_setup.sql` is the documented "paste this into the SQL
-- editor on a fresh project" script. It concatenates every migration EXCEPT
-- two, and nobody noticed because the script still runs clean:
--
--   * 020_profile_preferences.sql  → `profiles.preferences`      (never added)
--   * 021_staff_institution_scoping.sql → `institution_id` on
--        test_attempts / chat_channels / student_syllabus_records
--        (+ their 3 stamping triggers and 3 indexes)             (never added)
--
-- So a project built from `dashboard_setup.sql` looks healthy and then quietly
-- misbehaves:
--
--   * `profiles.preferences` missing → `src/lib/preferences.ts` cannot sync
--     theme / font-size / language / notification prefs across devices. It
--     swallows the error on purpose (`isMissingColumnError`), so the symptom is
--     "my settings don't follow me", not a crash.
--
--   * `chat_channels.institution_id` missing → `WRITABLE_COLUMNS.channels`
--     sends `institutionId`, PostgREST rejects it with
--     "Could not find the 'institution_id' column of 'chat_channels' in the
--     schema cache", and `dataService` marks the column unsupported and retries
--     without it. Chat still saves — but `filterScopedChannels()` in
--     `src/lib/userScope.ts` has nothing to compare against, so a teacher is
--     shown the class groups of EVERY school on the platform, not just theirs.
--     Same story for `filterScopedAttempts()` (test_attempts) and
--     `filterScopedSyllabusRecords()` (student_syllabus_records).
--
--   * the 3 BEFORE INSERT/UPDATE triggers missing → nothing stamps
--     `institution_id` server-side, so the value is whatever the client claims.
--     The trigger is meant to be authoritative ("a client that forgets, or
--     lies, must not park a row outside its own school's scope").
--
-- SAFE TO RUN ANYTIME
-- -------------------
-- Fully idempotent and additive-only: every statement is
-- `ADD COLUMN IF NOT EXISTS` / `CREATE ... IF NOT EXISTS` / `DROP ... IF EXISTS`
-- before create, the backfills are guarded with `IS DISTINCT FROM`, and no
-- policy is narrowed or column dropped. Re-running it (or running it on a
-- project that ALREADY has 020 + 021 applied) changes nothing.
--
-- Prerequisite: migrations 003–019 (the tables must exist). It creates nothing
-- from scratch, it only fills gaps.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. profiles.preferences  (was migration 020)
-- ----------------------------------------------------------------------------
-- Written by src/lib/preferences.ts (`supabase.from('profiles').update({
-- preferences })`). Own-row access needs no new policy: `profile_update_own`
-- (migration 003/017) already restricts UPDATE to id = auth.uid(), and
-- `get_my_profile()` (018) returns the full own row.
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS preferences jsonb;

-- ----------------------------------------------------------------------------
-- 2. institution_id on the three staff-scoped tables  (was migration 021)
-- ----------------------------------------------------------------------------
-- Semantics of NULL: "belongs to no school" — an independent student's attempt,
-- or a peer DM / doubt thread. The client filters treat NULL as *not mine*,
-- never as a wildcard.
ALTER TABLE test_attempts
  ADD COLUMN IF NOT EXISTS institution_id text;

ALTER TABLE chat_channels
  ADD COLUMN IF NOT EXISTS institution_id text;

ALTER TABLE student_syllabus_records
  ADD COLUMN IF NOT EXISTS institution_id text;

COMMENT ON COLUMN test_attempts.institution_id IS
  'Institution of the attempt''s author, denormalised for client-side staff scoping. NULL = independent student (no school).';
COMMENT ON COLUMN chat_channels.institution_id IS
  'Owning institution of the channel, denormalised for client-side staff scoping. NULL = not a school channel (peer DM / doubt thread).';
COMMENT ON COLUMN student_syllabus_records.institution_id IS
  'Institution of the student, denormalised for client-side staff scoping. NULL = independent student (no school).';

-- ----------------------------------------------------------------------------
-- 3. Backfill existing rows from profiles
-- ----------------------------------------------------------------------------
-- test_attempts: the author IS the student.
UPDATE test_attempts a
   SET institution_id = p.institution_id
  FROM profiles p
 WHERE p.id = a.user_id
   AND a.institution_id IS DISTINCT FROM p.institution_id;

-- chat_channels: the school of the staff member who owns it — assigned teacher
-- first, then moderator. Peer DMs and doubt threads have neither and stay NULL.
-- (Written as a sub-select, not `FROM profiles t LEFT JOIN profiles m ON m.id =
-- c.moderator_id`: that form references the UPDATE target `c` inside a JOIN's ON
-- clause, which Postgres rejects with `invalid reference to FROM-clause entry
-- for table "c"`. That exact bug is why migration 021 aborted and never applied
-- anywhere — see the BUGFIX note in 021.)
UPDATE chat_channels c
   SET institution_id = v.institution_id
  FROM (
    SELECT ch.id,
           COALESCE(t.institution_id, m.institution_id) AS institution_id
      FROM chat_channels ch
      LEFT JOIN profiles t ON t.id = ch.teacher_id
      LEFT JOIN profiles m ON m.id = ch.moderator_id
  ) v
 WHERE v.id = c.id
   AND c.institution_id IS DISTINCT FROM v.institution_id;

-- student_syllabus_records: the owner IS the student.
UPDATE student_syllabus_records s
   SET institution_id = p.institution_id
  FROM profiles p
 WHERE p.id = s.student_id
   AND s.institution_id IS DISTINCT FROM p.institution_id;

-- ----------------------------------------------------------------------------
-- 4. Auto-stamp new rows server-side
-- ----------------------------------------------------------------------------
-- SECURITY DEFINER is deliberately NOT used: these functions only read
-- `profiles`, which `authenticated` can already read for the directory columns,
-- so they run with the caller's own privileges and add no privilege surface.
CREATE OR REPLACE FUNCTION public.stamp_attempt_institution()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_inst text;
BEGIN
  SELECT p.institution_id INTO v_inst
    FROM profiles p
   WHERE p.id = NEW.user_id;
  -- Always overwrite: the school of record is the author's profile, never
  -- whatever the client claimed.
  NEW.institution_id := v_inst;
  RETURN NEW;
END;
$$;

-- ⚠️ BODY CORRECTED IN PLACE (see migration 030). This function originally read
--
--     SELECT COALESCE(t.institution_id, m.institution_id) INTO v_inst
--       FROM profiles t
--       FULL JOIN profiles m ON m.id = NEW.moderator_id
--      WHERE (NEW.teacher_id IS NOT NULL AND t.id = NEW.teacher_id)
--         OR (NEW.teacher_id IS NULL AND m.id = NEW.moderator_id);
--
-- Inside plpgsql `NEW.moderator_id` is a PARAMETER, not a column of `profiles t`,
-- so that ON clause named only one relation and the FULL JOIN had no joinable
-- condition at all. plpgsql runs the first five executions on a custom plan
-- (nested loop — legal, but it stamped a moderator's channel with a random
-- teacher's school, because the join degenerated to a cartesian product) and
-- switches to a generic plan from the sixth, which raises
--     ERROR: FULL JOIN is only supported with merge-joinable or hash-joinable
--            join conditions
-- on EVERY `chat_channels` write. That is the pinned "Sync issue: chats" banner.
-- The file is corrected here rather than left to 030 alone so that re-running
-- this migration can never put the broken body back on a project.
CREATE OR REPLACE FUNCTION public.stamp_channel_institution()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_inst text;
BEGIN
  -- Owning school: the assigned teacher's, else the moderator's. Two
  -- primary-key scalar sub-queries — no join, so no plan to get wrong.
  SELECT COALESCE(
           (SELECT p.institution_id FROM profiles p WHERE p.id = NEW.teacher_id),
           (SELECT p.institution_id FROM profiles p WHERE p.id = NEW.moderator_id)
         )
    INTO v_inst;
  NEW.institution_id := v_inst;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.stamp_syllabus_institution()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_inst text;
BEGIN
  SELECT p.institution_id INTO v_inst
    FROM profiles p
   WHERE p.id = NEW.student_id;
  NEW.institution_id := v_inst;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_stamp_attempt_institution ON test_attempts;
CREATE TRIGGER trg_stamp_attempt_institution
  BEFORE INSERT OR UPDATE OF user_id ON test_attempts
  FOR EACH ROW EXECUTE FUNCTION public.stamp_attempt_institution();

DROP TRIGGER IF EXISTS trg_stamp_channel_institution ON chat_channels;
CREATE TRIGGER trg_stamp_channel_institution
  BEFORE INSERT OR UPDATE OF teacher_id, moderator_id ON chat_channels
  FOR EACH ROW EXECUTE FUNCTION public.stamp_channel_institution();

DROP TRIGGER IF EXISTS trg_stamp_syllabus_institution ON student_syllabus_records;
CREATE TRIGGER trg_stamp_syllabus_institution
  BEFORE INSERT OR UPDATE OF student_id ON student_syllabus_records
  FOR EACH ROW EXECUTE FUNCTION public.stamp_syllabus_institution();

-- ----------------------------------------------------------------------------
-- 5. Indexes — the client filters and PostgREST equality filters both read this
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_test_attempts_institution
  ON test_attempts (institution_id)
  WHERE institution_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_chat_channels_institution
  ON chat_channels (institution_id)
  WHERE institution_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_student_syllabus_records_institution
  ON student_syllabus_records (institution_id)
  WHERE institution_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 6. The `uploads` storage bucket
-- ----------------------------------------------------------------------------
-- Voice notes, images, videos and PDFs go through POST /api/uploads (server.ts),
-- which writes to this bucket with the SERVICE ROLE key and hands the client a
-- time-boxed signed URL. No migration ever created the bucket, so on a project
-- set up from `dashboard_setup.sql` every attachment upload failed with
-- "Bucket not found" while the message itself saved fine.
--
-- It stays PRIVATE on purpose: /api/uploads/signed re-issues short-lived URLs,
-- so a permanent public bucket would make every past upload enumerable.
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
-- 7. Self-check — returns one row of booleans so you can confirm the fix
-- ----------------------------------------------------------------------------
-- Run this block on its own after the migration:
--
--   select
--     (select count(*) from information_schema.columns
--       where table_name='profiles' and column_name='preferences')          = 1 as profiles_preferences,
--     (select count(*) from information_schema.columns
--       where table_name='chat_channels' and column_name='institution_id')  = 1 as channels_institution_id,
--     (select count(*) from information_schema.columns
--       where table_name='test_attempts' and column_name='institution_id')  = 1 as attempts_institution_id,
--     (select count(*) from information_schema.columns
--       where table_name='student_syllabus_records'
--         and column_name='institution_id')                                 = 1 as syllabus_institution_id;
--
-- All four must be true.

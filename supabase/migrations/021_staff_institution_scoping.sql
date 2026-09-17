-- ============================================================================
-- 021 — Denormalise `institution_id` onto test_attempts, chat_channels
--       and student_syllabus_records
--
-- WHY
-- ---
-- Staff scoping ("a teacher / institution admin sees only THEIR OWN school's
-- attempts and class groups") is enforced in the database by
-- `attempt_select_staff` (migration 016), which resolves the student's school
-- through a `profiles` join:
--
--     EXISTS (SELECT 1 FROM profiles stu
--             WHERE stu.id = test_attempts.user_id
--               AND stu.institution_id = me.institution_id)
--
-- The CLIENT cannot run that join. `filterScopedAttempts()` /
-- `filterScopedChannels()` in src/lib/userScope.ts only have the rows already
-- in memory, and neither `test_attempts` nor `chat_channels` carried the
-- institution, so the filters had nothing to compare against and degraded to
-- "show every non-demo row":
--
--     // filterScopedAttempts — teacher / institution_admin
--     return !DEMO_USER_IDS.has(a.userId);        // ← ANY school
--
--     // filterScopedChannels — teacher
--     ch.type === 'class_group' && user.institutionId   // ← EVERY class group
--
--     // filterScopedSyllabusRecords — teacher / institution_admin
--     return !DEMO_USER_IDS.has(r.studentId);           // ← ANY school
--
-- That is LOOSER than the database. In Supabase mode RLS hides the rows so the
-- gap is invisible, but any path RLS does not cover — local/demo storage mode,
-- a relaxed policy, a future Realtime subscription, a cached offline bundle —
-- renders another school's data to the wrong staff member. This migration gives
-- the client the one column it needs so its filter can match the database
-- instead of guessing.
--
-- WHAT THIS DOES
-- --------------
--   1. Adds `institution_id` to `test_attempts`, `chat_channels` and
--      `student_syllabus_records`.
--   2. Backfills existing rows from `profiles`.
--   3. Adds BEFORE INSERT/UPDATE triggers so NEW rows are stamped server-side
--      from the author's profile. The trigger is authoritative on purpose: the
--      client also sends the value, but a client that forgets (or lies) must not
--      be able to park a row outside its own school's scope.
--   4. Indexes the column — the staff filters and the PostgREST equality filter
--      `{ institution_id: … }` both read it.
--
-- SEMANTICS OF NULL
-- -----------------
-- `institution_id IS NULL` means "belongs to no school" — an independent
-- (non-institutional) student's attempt, or a peer DM / doubt thread. The client
-- filters treat NULL as *not mine*, never as a wildcard, so an independent
-- student's data is not swept into some school's staff view.
--
-- COMPATIBILITY
-- -------------
-- Additive only. No column is dropped, no policy is narrowed, and RLS is
-- untouched — `attempt_select_staff` keeps working exactly as before. A client
-- built BEFORE this migration simply does not read the new column and behaves
-- as it did. Applying this migration is required for the client-side staff
-- scoping to take effect.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Columns
-- ----------------------------------------------------------------------------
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
-- 2. Backfill existing rows from profiles
-- ----------------------------------------------------------------------------
-- test_attempts: the author IS the student, so their school is the row's school.
UPDATE test_attempts a
   SET institution_id = p.institution_id
  FROM profiles p
 WHERE p.id = a.user_id
   AND a.institution_id IS DISTINCT FROM p.institution_id;

-- chat_channels: a school channel belongs to the school of the staff member who
-- owns it — the assigned teacher first, then the moderator. Peer DMs and doubt
-- threads have neither and correctly stay NULL.
-- BUGFIX 2026-09-11: the previous form joined `profiles m ON m.id = c.moderator_id`
-- and then referenced `c` inside that JOIN's ON clause. Postgres rejects that
-- with `invalid reference to FROM-clause entry for table "c"`, which aborted
-- the WHOLE migration (the SQL editor runs it as one transaction) — so this
-- file never once applied successfully and `institution_id` was never created
-- on any project. Resolved via a sub-select so the target table is joined last.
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

-- student_syllabus_records: the owner IS the student, so their school is the
-- row's school. Same shape as test_attempts.
UPDATE student_syllabus_records s
   SET institution_id = p.institution_id
  FROM profiles p
 WHERE p.id = s.student_id
   AND s.institution_id IS DISTINCT FROM p.institution_id;

-- ----------------------------------------------------------------------------
-- 3. Auto-stamp new rows server-side
-- ----------------------------------------------------------------------------
-- SECURITY DEFINER is NOT used: the function only reads `profiles`, which the
-- `authenticated` role can already read for the directory columns, so it runs
-- with the caller's own privileges and adds no privilege surface.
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

DROP TRIGGER IF EXISTS trg_stamp_attempt_institution ON test_attempts;
CREATE TRIGGER trg_stamp_attempt_institution
  BEFORE INSERT OR UPDATE OF user_id ON test_attempts
  FOR EACH ROW EXECUTE FUNCTION public.stamp_attempt_institution();

DROP TRIGGER IF EXISTS trg_stamp_channel_institution ON chat_channels;
CREATE TRIGGER trg_stamp_channel_institution
  BEFORE INSERT OR UPDATE OF teacher_id, moderator_id ON chat_channels
  FOR EACH ROW EXECUTE FUNCTION public.stamp_channel_institution();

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

DROP TRIGGER IF EXISTS trg_stamp_syllabus_institution ON student_syllabus_records;
CREATE TRIGGER trg_stamp_syllabus_institution
  BEFORE INSERT OR UPDATE OF student_id ON student_syllabus_records
  FOR EACH ROW EXECUTE FUNCTION public.stamp_syllabus_institution();

-- ----------------------------------------------------------------------------
-- 4. Indexes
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

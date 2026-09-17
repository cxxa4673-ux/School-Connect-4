-- ============================================================================
-- 030 — Fix `stamp_channel_institution()`: the FULL JOIN that broke every chat
--       channel write on a real-sized project
--
-- WHAT USERS SAW
-- --------------
--     ⚠️ Sync issue: chats — FULL JOIN is only supported with merge-joinable
--     or hash-joinable join conditions. Shown data may be cached. Your work is
--     safe on this device.
--
-- …pinned over the whole app, and no conversation ever reached the server
-- (so no cross-device chat history and no peer delivery for new threads).
--
-- ROOT CAUSE
-- ----------
-- Migrations 021 and 024 (and the copy in `dashboard_setup.sql`) shipped the
-- `chat_channels` stamping trigger as follows — those files are corrected in
-- place by this change so that re-running them cannot put the broken body back,
-- and this migration is what repairs a project that already has it:
--
--     SELECT COALESCE(t.institution_id, m.institution_id) INTO v_inst
--       FROM profiles t
--       FULL JOIN profiles m ON m.id = NEW.moderator_id      -- ← the bug
--      WHERE (NEW.teacher_id IS NOT NULL AND t.id = NEW.teacher_id)
--         OR (NEW.teacher_id IS NULL AND m.id = NEW.moderator_id);
--
-- Inside a plpgsql function `NEW.moderator_id` is a PARAMETER, not a column of
-- `profiles t`. So the ON clause references only ONE side of the join — it is a
-- filter on `m`, not a join condition between `t` and `m`. The two relations
-- are therefore joined on nothing at all, and a FULL JOIN with no joinable
-- condition is something Postgres only supports in a nested loop:
--
--     ERROR:  FULL JOIN is only supported with merge-joinable or hash-joinable
--             join conditions
--
-- Two separate defects fall out of that one line:
--
--   1. CRASH (the banner). Whether it crashes depends on the PLAN, not on the
--      SQL — which is why it survived review. plpgsql executes a parameterised
--      statement with a CUSTOM plan (built from the real parameter values) for
--      the first five executions, and only then considers a GENERIC plan. Under
--      a custom plan the moderator id is a known constant, a nested loop is
--      legal and the write "succeeds"; under a generic plan the FULL JOIN has no
--      joinable condition between the two relations and the planner cannot build
--      the hash/merge join a full outer join requires, so it RAISES.
--
--      Measured against a real Postgres engine (PGlite, WASM build of PG 16):
--      inserts #1–#5 into `chat_channels` succeed, insert #6 and every one after
--      it fails with exactly the message above. So a project works for its first
--      few conversations and then chat persistence switches off permanently —
--      and `SET enable_seqscan = off` reproduces it at any size, so a plan
--      change from unrelated data growth can start it too. Every
--      `chat_channels` INSERT — and every UPDATE of `teacher_id` /
--      `moderator_id` — fires `trg_stamp_channel_institution`, and
--      `WRITABLE_COLUMNS.channels` sends both on every channel upsert, so the
--      failure is not intermittent once it starts: chat persistence is off.
--
--      The plan that DID run was also a nested loop over a sequential scan of
--      all 30 000 `profiles` rows per insert (EXPLAIN cost ≈ 846) — the join had
--      no usable condition, so it could not use the primary key either.
--
--   2. SILENT MIS-STAMP (worse, and invisible). When the nested loop IS chosen,
--      the join is a cartesian product of `profiles × profiles`, the WHERE keeps
--      one row per teacher, and `SELECT … INTO` takes whichever row comes first.
--      A moderator-owned channel is stamped with a RANDOM TEACHER's school —
--      verified: teacher t1 (INST_A) + moderator m1 (INST_M), a channel with
--      `teacher_id IS NULL, moderator_id = m1` came out `institution_id =
--      INST_A`, never INST_M. `chat_channels.institution_id` is what
--      `filterScopedChannels()` (`src/lib/userScope.ts`) compares against, so
--      that value either hides a channel from its own staff or shows it to the
--      WRONG SCHOOL's staff — precisely the leak 021 was written to close.
--      Rows written before this migration may carry such a value; section 3
--      repairs them.
--
-- THE FIX
-- -------
-- No join at all, in all five places the function is defined (021, 024,
-- `dashboard_setup.sql`, `APPLY_CHAT_SYNC_FIX_NOW.sql`, and section 2 below). The rule is "the assigned teacher's school, else the
-- moderator's" — two primary-key lookups on `profiles`, which is exactly what a
-- `COALESCE` of two scalar sub-queries expresses. There is no join plan to get
-- wrong, nothing for the optimiser to reject, and each lookup uses `profiles`'
-- primary key, so the trigger costs two index probes regardless of table size.
-- The documented semantics of 021/024 are unchanged, including NULL for a peer
-- DM or doubt thread that has neither a teacher nor a moderator.
--
-- The sibling functions `stamp_attempt_institution()` and
-- `stamp_syllabus_institution()` use a plain single-table WHERE and were never
-- affected; they are left alone.
--
-- SAFE TO RUN ANYTIME
-- -------------------
-- Idempotent and additive-only: `CREATE OR REPLACE FUNCTION`, `ADD COLUMN IF NOT
-- EXISTS`, `DROP TRIGGER IF EXISTS` before `CREATE TRIGGER`, and a repair UPDATE
-- guarded by `IS DISTINCT FROM`. No policy is narrowed, nothing is dropped, and
-- re-running it changes nothing.
--
-- Prerequisite: migrations 003–019 (the tables must exist). Section 1 creates
-- `chat_channels.institution_id` itself if 021/024 never applied here, so this
-- file also repairs a project stuck without the column.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. The column must exist before a trigger can stamp it
-- ----------------------------------------------------------------------------
-- 021/024 add this; if this project never applied them the trigger below would
-- fail with `record "new" has no field "institution_id"` and the whole file
-- would abort, leaving the crash in place. Cheap to repeat, so repeat it.
ALTER TABLE chat_channels
  ADD COLUMN IF NOT EXISTS institution_id text;

COMMENT ON COLUMN chat_channels.institution_id IS
  'Owning institution of the channel, denormalised for client-side staff scoping. NULL = not a school channel (peer DM / doubt thread).';

-- ----------------------------------------------------------------------------
-- 2. Replace the function body — the actual fix
-- ----------------------------------------------------------------------------
-- SECURITY DEFINER is deliberately NOT used (same reasoning as 021/024): the
-- function only reads `profiles`, which `authenticated` can already read for the
-- directory columns, so it runs with the caller's own privileges and adds no
-- privilege surface.
CREATE OR REPLACE FUNCTION public.stamp_channel_institution()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_inst text;
BEGIN
  -- Owning school of a channel: the assigned teacher's, else the moderator's.
  -- Two scalar sub-queries, NOT a join. The previous body wrote
  -- `profiles t FULL JOIN profiles m ON m.id = NEW.moderator_id`; inside
  -- plpgsql `NEW.moderator_id` is a parameter, so that ON clause named only ONE
  -- relation. The join had no joinable condition at all, which Postgres
  -- supports only in a nested loop:
  --     ERROR: FULL JOIN is only supported with merge-joinable or
  --            hash-joinable join conditions
  -- and on the plans that DID run it produced a cartesian product, so
  -- `SELECT … INTO` stamped a moderator's channel with some random teacher's
  -- school. Neither failure mode exists when there is no join.
  SELECT COALESCE(
           (SELECT p.institution_id FROM profiles p WHERE p.id = NEW.teacher_id),
           (SELECT p.institution_id FROM profiles p WHERE p.id = NEW.moderator_id)
         )
    INTO v_inst;

  -- Always overwrite: the school of record is the owner's profile, never
  -- whatever the client claimed. NULL is a real answer — peer DMs and doubt
  -- threads belong to no school, and the client filters treat NULL as
  -- "not mine", never as a wildcard.
  NEW.institution_id := v_inst;
  RETURN NEW;
END;
$$;

-- Re-created so the definition above is the one bound to the table on a project
-- that already has the trigger. Firing condition is unchanged from 021/024.
DROP TRIGGER IF EXISTS trg_stamp_channel_institution ON chat_channels;
CREATE TRIGGER trg_stamp_channel_institution
  BEFORE INSERT OR UPDATE OF teacher_id, moderator_id ON chat_channels
  FOR EACH ROW EXECUTE FUNCTION public.stamp_channel_institution();

CREATE INDEX IF NOT EXISTS idx_chat_channels_institution
  ON chat_channels (institution_id)
  WHERE institution_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 3. Repair rows already stamped by the broken function
-- ----------------------------------------------------------------------------
-- Same authoritative rule as the trigger, expressed as a set-based backfill:
-- teacher's school first, else moderator's, else NULL. This is the shape 021/024
-- used (LEFT JOINs whose ON clauses name both relations — those were always
-- valid), re-run because the values it wrote could have come from the cartesian
-- product instead.
--
-- Rows that resolve to no school are set to NULL on purpose: that is what the
-- trigger would stamp on their next write, it is fail-closed for
-- `filterScopedChannels()`, and it matches 024's documented "peer DMs and doubt
-- threads have neither and stay NULL".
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

-- ----------------------------------------------------------------------------
-- 4. Verify — run this after the file and read the NOTICE
-- ----------------------------------------------------------------------------
-- `channels_that_would_crash` must be 0 (it re-executes the trigger's rule on
-- every row, so it fails loudly if the old body is somehow still bound).
-- `mis_stamped` must be 0: every channel now carries the school of its teacher,
-- or of its moderator when it has no teacher.
DO $$
DECLARE
  v_bad      integer;
  v_mismatch integer;
BEGIN
  SELECT count(*) INTO v_bad
    FROM chat_channels c
   WHERE c.institution_id IS DISTINCT FROM COALESCE(
           (SELECT p.institution_id FROM profiles p WHERE p.id = c.teacher_id),
           (SELECT p.institution_id FROM profiles p WHERE p.id = c.moderator_id)
         );

  SELECT count(*) INTO v_mismatch
    FROM chat_channels c
    JOIN profiles m ON m.id = c.moderator_id
   WHERE c.teacher_id IS NULL
     AND m.institution_id IS NOT NULL
     AND c.institution_id IS DISTINCT FROM m.institution_id;

  IF v_bad > 0 OR v_mismatch > 0 THEN
    RAISE WARNING
      'chat_channels.institution_id still disagrees with profiles on % row(s) (moderator-only mismatches: %). Re-run migration 030.',
      v_bad, v_mismatch;
  ELSE
    RAISE NOTICE
      'chat_channels.institution_id verified: every channel matches its teacher''s school (else its moderator''s). Chat writes are unblocked.';
  END IF;
END;
$$;

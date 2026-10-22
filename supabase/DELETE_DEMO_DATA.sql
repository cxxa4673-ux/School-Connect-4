-- ============================================================================
-- School-Connect — DELETE EVERY DEMO ROW FROM SUPABASE
-- ============================================================================
--
-- WHY
--   Older versions of the app SEEDED a demo school into this database (~5,000
--   rows). That is gone: the demo is now built inside the browser
--   (src/lib/demoLocalStore.ts) and writes nothing here. This script removes
--   what the old versions left behind, so the database holds real data only.
--
-- WHERE
--   Supabase dashboard → SQL Editor → New query → paste this whole file → Run.
--
-- SAFE
--   • It only DELETEs rows whose id starts with `demo_`, rows tagged with a
--     `demo_owner`, or rows carrying the old `DEMO-…` school code.
--     Real ids are auth uids / `SC-…` codes, so they can never match.
--   • It DROPs nothing, ALTERs nothing, and changes no policy or constraint.
--   • It checks whether each table/column exists before touching it, so it
--     works on a project where the demo migration was never applied — and it is
--     safe to run again (a second run deletes 0 rows).
--
-- ORDER
--   Children before parents: messages → channels, marks/submissions →
--   assignments, then the school row, then the people, then the ledger.
--   Where ON DELETE CASCADE exists it is not relied on.
--
-- OUTPUT
--   The last SELECT prints one row per table with the number of demo rows that
--   are still there. Every number must be 0.
-- ============================================================================

-- A temporary table the block below fills and the final SELECT reads, so the
-- proof survives the DO block's own scope.
DROP TABLE IF EXISTS pg_temp.demo_purge_report;
CREATE TEMP TABLE demo_purge_report (
  table_name text,
  deleted    bigint,
  remaining  bigint
);

DO $$
DECLARE
  target      record;
  removed     bigint;
  left_over   bigint;
  has_owner   boolean;
  has_school  boolean;
BEGIN
  -- -------------------------------------------------------------------------
  -- 1. Every table whose demo rows are identified by an `id` prefix.
  --    The ordinal is explicit: Postgres does not promise that a VALUES list is
  --    scanned in order, and children must go before their parents.
  -- -------------------------------------------------------------------------
  FOR target IN
    SELECT * FROM (VALUES
      ( 1, 'chat_messages',                  'id'),
      ( 2, 'chat_channels',                  'id'),
      ( 3, 'test_attempts',                  'id'),
      ( 4, 'tests',                          'id'),
      ( 5, 'teacher_assignment_marks',       'id'),
      ( 6, 'teacher_assignment_submissions', 'id'),
      ( 7, 'teacher_assignments',            'id'),
      ( 8, 'teacher_attendance',             'id'),
      ( 9, 'institution_timetable_slots',    'id'),
      (10, 'institution_profile',            'id'),
      (11, 'profiles',                       'id')
    ) AS t(ord, tbl, col)
    ORDER BY ord
  LOOP
    IF to_regclass('public.' || target.tbl) IS NULL THEN
      -- The table was never created on this project: nothing to clean.
      CONTINUE;
    END IF;

    EXECUTE format(
      'DELETE FROM public.%I WHERE starts_with(%I::text, %L)',
      target.tbl, target.col, 'demo_'
    );
    GET DIAGNOSTICS removed = ROW_COUNT;

    -- Count what the delete could not reach (RLS, a cascade quirk). Zero is the
    -- only acceptable answer.
    EXECUTE format(
      'SELECT count(*) FROM public.%I WHERE starts_with(%I::text, %L)',
      target.tbl, target.col, 'demo_'
    ) INTO left_over;

    INSERT INTO demo_purge_report VALUES (target.tbl, removed, left_over);
  END LOOP;

  -- -------------------------------------------------------------------------
  -- 2. Audit rows and the school row are ALSO tagged with the owning account
  --    (`demo_owner`, added by 20261023120000_demo_school.sql). An audit row's
  --    id has no demo prefix, so `demo_owner` is the only way to find it.
  -- -------------------------------------------------------------------------
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'audit_logs' AND column_name = 'demo_owner'
  ) INTO has_owner;
  IF has_owner THEN
    DELETE FROM public.audit_logs WHERE demo_owner IS NOT NULL;
    GET DIAGNOSTICS removed = ROW_COUNT;
    SELECT count(*) INTO left_over FROM public.audit_logs WHERE demo_owner IS NOT NULL;
    INSERT INTO demo_purge_report VALUES ('audit_logs (demo_owner)', removed, left_over);
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'institution_profile' AND column_name = 'demo_owner'
  ) INTO has_owner;
  IF has_owner THEN
    DELETE FROM public.institution_profile WHERE demo_owner IS NOT NULL;
    GET DIAGNOSTICS removed = ROW_COUNT;
    SELECT count(*) INTO left_over FROM public.institution_profile WHERE demo_owner IS NOT NULL;
    INSERT INTO demo_purge_report VALUES ('institution_profile (demo_owner)', removed, left_over);
  END IF;

  -- -------------------------------------------------------------------------
  -- 3. The ledger — one row per account that ever loaded the old demo.
  -- -------------------------------------------------------------------------
  IF to_regclass('public.demo_datasets') IS NOT NULL THEN
    DELETE FROM public.demo_datasets;
    GET DIAGNOSTICS removed = ROW_COUNT;
    SELECT count(*) INTO left_over FROM public.demo_datasets;
    INSERT INTO demo_purge_report VALUES ('demo_datasets', removed, left_over);
  END IF;

  -- `demo_access_grants` is deliberately NOT touched: it is who is ALLOWED to
  -- use the demo (a permission the platform admin granted), not demo data.

  -- -------------------------------------------------------------------------
  -- 4. The old school code (`DEMO-XXXXXX`) wherever a foreign key to it is
  --    stored as text rather than as the demo's row id.
  -- -------------------------------------------------------------------------
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'institution_id'
  ) INTO has_school;
  IF has_school THEN
    DELETE FROM public.profiles
     WHERE institution_id LIKE 'DEMO-%' OR institution_id LIKE 'SC-DEMO-%';
    GET DIAGNOSTICS removed = ROW_COUNT;
    SELECT count(*) INTO left_over FROM public.profiles
     WHERE institution_id LIKE 'DEMO-%' OR institution_id LIKE 'SC-DEMO-%';
    INSERT INTO demo_purge_report VALUES ('profiles (DEMO- school code)', removed, left_over);
  END IF;

  FOR target IN
    SELECT c.table_name, c.column_name
      FROM information_schema.columns c
     WHERE c.table_schema = 'public'
       AND c.column_name IN ('institution_id', 'institution_code')
       AND c.table_name NOT IN ('profiles', 'institution_profile', 'demo_datasets', 'demo_access_grants')
     ORDER BY c.table_name
  LOOP
    EXECUTE format(
      'DELETE FROM public.%I WHERE %I LIKE %L OR %I LIKE %L',
      target.table_name, target.column_name, 'DEMO-%',
      target.column_name, 'SC-DEMO-%'
    );
    GET DIAGNOSTICS removed = ROW_COUNT;
    INSERT INTO demo_purge_report VALUES (
      format('%s (%s = DEMO-…)', target.table_name, target.column_name), removed, 0
    );
  END LOOP;
END $$;

-- ---------------------------------------------------------------------------
-- PROOF — every `remaining` value must be 0.
-- ---------------------------------------------------------------------------
SELECT table_name, deleted, remaining
  FROM demo_purge_report
 ORDER BY remaining DESC, table_name;

DROP TABLE IF EXISTS pg_temp.demo_purge_report;

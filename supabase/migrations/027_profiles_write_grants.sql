-- ============================================================================
-- 027 — Let a signed-in client WRITE its own `profiles` row again, without
--       re-opening the column lockdown migration 018 put in place
--
-- THE SYMPTOM (production console, 2026-09-12)
-- --------------------------------------------
--     ⚠️ Sync issue: profiles — permission denied for table profiles
--     [dataService] Upsert to profiles rejected: permission denied for table profiles
--     [prefs] Failed to sync from server: Object
--
--     …repeated on every profile save and on every boot. Profile edits stayed in
--     localStorage only, cross-device preferences never synced, and — because the
--     very first write of a brand-new account is an upsert too — a signed-up user
--     could end up with NO `profiles` row at all while the UI looked fine.
--
-- THE CAUSE (verified against a real PostgreSQL 18, see docs/…PERMISSION_DENIED)
-- ----------------------------------------------------------------------------
-- Migration 018 hardened `profiles` against a full-table dump:
--
--     REVOKE SELECT ON profiles FROM anon;
--     REVOKE SELECT ON profiles FROM authenticated;
--     GRANT SELECT (id, name, role, school_connect_id, avatar, standard_class,
--                   institution_id, institution_name, linked_child_ids)
--       ON profiles TO anon, authenticated;
--
-- An upsert READS every column it writes: `ON CONFLICT (id) DO UPDATE SET
-- email = excluded.email` is a SELECT on `email`, so Postgres wants SELECT
-- privilege on it and refuses the whole statement for the first column the role
-- may not read. Measured on PostgreSQL 18 against exactly the grants above:
--
--     INSERT … ON CONFLICT (id) DO UPDATE SET name = excluded.name        → OK
--     INSERT … ON CONFLICT (id) DO UPDATE SET name = …, email = excl.email → 42501
--     INSERT INTO profiles (id, name, email, phone, preferences) …        → OK
--     UPDATE profiles SET email = …, preferences = … WHERE id = …         → OK
--     SELECT email FROM profiles                                          → 42501
--
-- A profile payload always carries `email` (and usually phone / city / bio /
-- preferences / purchased_items …), none of them in the granted set, so
-- `supabase-js`'s `.upsert(…, { onConflict: 'id' })` could never succeed — it died
-- with `42501 permission denied for table profiles` even though INSERT and UPDATE
-- were both granted and every RLS policy was satisfied. Migration 004 left
-- `questions` in the same shape for the same reason (the answer key), which is why
-- a teacher's question-bank edits failed identically.
--
-- The `[prefs]` line is the read side of the same lockdown: `select('preferences')`
-- asks for a column that is not in the granted set. What did NOT fail is the tell
-- — `update({ preferences })` and `update({ name })` need no SELECT and send no
-- RETURNING, and they both went through.
--
-- THE FIX
-- -------
-- The client no longer sends `ON CONFLICT` to these two tables. It writes
-- "UPDATE … WHERE id = …, and INSERT when nothing matched" — statements that need
-- only INSERT / UPDATE, never SELECT. See `UPSERT_BLOCKED_TABLES` +
-- `writeRowWithoutUpsert()` in src/services/dataService.ts, and
-- `readServerPreferences()` in src/lib/preferences.ts (own-row reads go through
-- `get_my_profile()`, which 018 already added).
--
-- ⚠️  DO NOT "fix" the banner with
--        GRANT SELECT ON profiles TO authenticated;
--    It makes an old cached bundle work again, and it also hands every signed-in
--    user everybody's email, phone, city, bio and child-link requests through a
--    one-line PostgREST call — the exact HIGH finding 018 closed. Narrowing the
--    SELECT *policy* to `id = auth.uid()` is not a workaround either:
--    `attempt_select_parent`, `attempt_select_staff` and the friends/directory
--    lookups all read OTHER people's `profiles` rows from inside their own USING
--    clauses, so an own-row-only policy would silently break parent linking and
--    every teacher's view of their own school's attempts.
--
-- WHAT THIS FILE DOES
-- -------------------
--   1. Re-asserts the INSERT / UPDATE / DELETE grants the new client path needs
--      (idempotent; repairs a project where someone ran a blanket REVOKE).
--   2. Re-asserts `get_my_profile()` (018), which the preferences sync now reads
--      through.
--   3. Prints the effective privilege state as NOTICEs, so the next person who
--      sees a sync banner can tell a missing grant from a missing migration in
--      one look — and counts auth users left without a profile row by this bug.
--
-- Safe to run more than once, and safe on a project that is missing one of the
-- tables (it reports and skips instead of aborting). Additive only: no policy is
-- dropped, no column is widened, no grant is taken away.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Own full-row read (re-asserted from migration 018). SECURITY DEFINER, so
--    the column grants do not limit it — but the WHERE clause pins it to the
--    caller's own row, so it can never return anybody else's.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_my_profile()
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT to_jsonb(p)
  FROM public.profiles p
  WHERE p.id = (SELECT auth.uid())::text
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_my_profile() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_my_profile() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_my_profile() TO authenticated;

-- ----------------------------------------------------------------------------
-- 2. Write grants the client path needs (table-level, all columns) + a report of
--    the resulting privilege state.
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_table        text;
  v_locked       boolean;
  v_writable     boolean;
  v_orphans      integer := 0;
BEGIN
  FOREACH v_table IN ARRAY ARRAY['profiles', 'questions'] LOOP
    IF to_regclass('public.' || v_table) IS NULL THEN
      RAISE NOTICE '%: table does not exist — skipped. Apply the base migration first.', v_table;
      CONTINUE;
    END IF;

    EXECUTE format(
      'GRANT INSERT, UPDATE, DELETE ON public.%I TO authenticated', v_table);

    EXECUTE format(
      'SELECT has_table_privilege(''authenticated'', ''public.%I'', ''SELECT'')', v_table)
      INTO v_locked;
    EXECUTE format(
      'SELECT has_table_privilege(''authenticated'', ''public.%I'', ''INSERT'')
         AND has_table_privilege(''authenticated'', ''public.%I'', ''UPDATE'')',
      v_table, v_table)
      INTO v_writable;

    IF v_locked THEN
      RAISE NOTICE
        '%: authenticated HAS unrestricted SELECT, so .upsert() would work — but that is wider '
        'than migration % intends (profiles: everybody''s private columns; questions: the answer '
        'key during a live test). Re-run 018 / 004+016 if this project should be locked down.',
        v_table, CASE v_table WHEN 'profiles' THEN '018' ELSE '004' END;
    ELSE
      RAISE NOTICE
        '%: SELECT is narrowed to specific columns for authenticated (the lockdown is in place). '
        'Clients must NOT use .upsert() on it — ON CONFLICT DO UPDATE reads every column it writes, '
        'so the first ungranted one in the payload is a 42501. src/services/dataService.ts writes '
        'it with UPDATE-then-INSERT instead, which needs no SELECT at all.',
        v_table;
    END IF;

    IF NOT v_writable THEN
      RAISE WARNING
        '%: authenticated STILL has no INSERT/UPDATE after the GRANT above — writes cannot work. '
        'Check that the role exists and that this migration ran as the table owner.', v_table;
    END IF;
  END LOOP;

  -- Cross-device settings live in profiles.preferences (migration 020).
  IF to_regclass('public.profiles') IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'preferences'
  ) THEN
    RAISE NOTICE
      'profiles.preferences is missing — apply 020_profile_preferences.sql or cross-device '
      'theme/font/language settings will stay device-local.';
  END IF;

  -- Accounts whose FIRST profile write was rejected by the ON CONFLICT rule had
  -- no row created at all. They self-heal on their next sign-in (the client
  -- inserts the row), but it is worth knowing how many there are — and an
  -- institution_admin among them needs an operator, because migration 018's
  -- trg_enforce_profile_role_gate refuses to let a client mint that role.
  BEGIN
    SELECT count(*) INTO v_orphans
      FROM auth.users u
     WHERE NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = u.id::text);
    IF v_orphans > 0 THEN
      RAISE NOTICE
        'profiles: % auth user(s) have no profiles row (their first write was rejected). They are '
        'recreated on next sign-in. List them with: SELECT u.id, u.email, '
        'u.raw_user_meta_data->>''role'' AS role FROM auth.users u WHERE NOT EXISTS '
        '(SELECT 1 FROM public.profiles p WHERE p.id = u.id::text);',
        v_orphans;
    END IF;
  EXCEPTION
    WHEN insufficient_privilege OR undefined_table OR undefined_column THEN
      RAISE NOTICE
        'profiles: could not read auth.users to count accounts with no profile row '
        '(needs a role that can read the auth schema).';
  END;

  RAISE NOTICE 'profiles/questions write path checked.';
END;
$$;

-- ============================================================================
-- 20260920120000 — Every account's role, visible in the Supabase dashboard
--
-- RENAMED + REWRITTEN (was 20260920120000_auth_users_role_column.sql). Same
-- version, so an engine that already recorded 20260920120000 does not re-run it.
--
-- WHY. The first version of this file put the role on auth.users itself
-- (ALTER TABLE auth.users ADD COLUMN role … + two sync triggers) so the
-- dashboard's Authentication > Users table would render it in its "All columns"
-- dropdown. It passed on a scratch engine — where the migration runner is a
-- superuser — and then failed on the hosted platform. Supabase Preview check
-- 106039782455, commit 2ecadb8 (PR #88 merge):
--
--   ERROR: must be owner of table users (SQLSTATE 42501)
--   At statement: 0
--   ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS role text NOT NULL …
--
-- That is not fixable from a migration, and it is not a misconfiguration:
--   * auth.users is owned by supabase_auth_admin. ALTER TABLE, ADD CONSTRAINT
--     and COMMENT ON all require ownership of the table.
--   * Migrations and the SQL editor run as `postgres`, which is NOT a superuser
--     on hosted Supabase, and `GRANT supabase_auth_admin TO postgres` is refused
--     ("role memberships are reserved, only superusers can grant them").
--   * Supabase restricts the auth schema on purpose: GoTrue depends on its exact
--     shape, so custom columns there are unsupported by design.
-- Worse, had the column and its BEFORE INSERT trigger somehow split across
-- environments (created locally, missing on hosted), every sign-up on hosted
-- would have died at runtime inside the trigger. The whole file rolled back
-- instead — statement 0 — so nothing anywhere is half-applied.
--
-- WHAT REPLACES IT (same goal, supported primitives only):
--   1. public.user_roles — a security_invoker VIEW over public.profiles. The
--      dashboard lists it under Table Editor > public > Views, so "who has which
--      role" is one click away, sortable and filterable like a table, and the
--      SQL editor can query it directly. public.profiles.role stays the single
--      source of truth; 016 lock_profile_role and 018's role gate are untouched.
--      Limitation, stated plainly: an account that signed up but never wrote a
--      profiles row has no role row yet, so it is not in this view. It appears
--      on its next sign-in, and 027's diagnostics NOTICE counts them.
--   2. Per-account, Authentication > Users > <user> already shows the sign-up
--      role: src/services/authService.ts sends it in user metadata
--      (options.data.role), i.e. auth.users.raw_user_meta_data->>'role'. That is
--      a GoTrue-managed column, so it needs no DDL from us.
--   3. Cleanup — if the previous version of this file DID apply somewhere with a
--      superuser runner (local `supabase start`, self-hosted), its auth.users
--      column, trigger and helper functions are removed again, so no environment
--      keeps a second, stale copy of the role. Every auth.* attempt is guarded:
--      on hosted Supabase there is nothing to clean and nothing here can fail.
--
-- Changing a role stays an operator action on profiles, exactly as before:
--   UPDATE public.profiles SET role = 'teacher' WHERE id = '<uid>';
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Undo the previous version of this migration (best effort, never fatal).
-- ----------------------------------------------------------------------------

-- 1a. The profiles-side trigger is ours to drop: migrations run as the owner of
--     every public table.
DROP TRIGGER IF EXISTS trg_sync_user_role_from_profile ON public.profiles;

-- 1b. Anything on auth.users needs the table owner, which `postgres` is not on
--     the hosted platform. Detect through pg_catalog (readable by every role —
--     unlike information_schema, which hides rows the caller has no privilege
--     on and would report "no column" exactly where we cannot look), then try
--     the drop, and downgrade a refusal to a WARNING.
DO $$
DECLARE
  v_has_trigger boolean;
  v_has_column  boolean;
BEGIN
  SELECT count(*) > 0 INTO v_has_trigger
    FROM pg_trigger t
    JOIN pg_class c     ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'auth' AND c.relname = 'users'
     AND t.tgname = 'trg_user_role_from_metadata'
     AND NOT t.tgisinternal;

  SELECT count(*) > 0 INTO v_has_column
    FROM pg_attribute a
    JOIN pg_class c     ON c.oid = a.attrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'auth' AND c.relname = 'users'
     AND a.attname = 'role' AND a.attnum > 0 AND NOT a.attisdropped;

  IF NOT v_has_trigger AND NOT v_has_column THEN
    RAISE NOTICE
      'auth.users: nothing to clean — the previous version of this migration '
      'never applied here (hosted Supabase rolled it back at statement 0).';
    RETURN;
  END IF;

  BEGIN
    -- Trigger first: it depends on the function dropped in 1c.
    IF v_has_trigger THEN
      EXECUTE 'DROP TRIGGER trg_user_role_from_metadata ON auth.users';
      RAISE NOTICE 'auth.users: dropped leftover trigger trg_user_role_from_metadata.';
    END IF;
    IF v_has_column THEN
      EXECUTE 'ALTER TABLE auth.users DROP CONSTRAINT IF EXISTS auth_users_role_valid';
      EXECUTE 'ALTER TABLE auth.users DROP COLUMN IF EXISTS role';
      RAISE NOTICE
        'auth.users: dropped the leftover role column — public.profiles.role is '
        'the only copy of the role again.';
    END IF;
  EXCEPTION
    WHEN insufficient_privilege THEN
      RAISE WARNING
        'auth.users: a leftover from the previous version of this migration is '
        'still there but only its owner (supabase_auth_admin) can remove it, and '
        'this session is `%`. It is inert — nothing in the app reads auth.users.role — '
        'but it can show a stale role to any tool that sees auth columns. Remove '
        'it as the table owner if you want it gone: '
        'ALTER TABLE auth.users DROP COLUMN IF EXISTS role CASCADE;',
        current_user;
  END;
END;
$$;

-- 1c. Helper functions last: a trigger we were not allowed to drop may still
--     depend on one of them, so each gets its own guarded block — a refusal
--     must neither fail the migration nor block the other function's removal.
DO $$
DECLARE
  v_fn text;
BEGIN
  FOREACH v_fn IN ARRAY ARRAY[
    'public.sync_user_role_from_profile()',
    'public.set_user_role_from_metadata()'
  ]
  LOOP
    BEGIN
      EXECUTE format('DROP FUNCTION IF EXISTS %s', v_fn);
    EXCEPTION
      WHEN dependent_objects_still_exist OR insufficient_privilege THEN
        RAISE WARNING
          'public: kept % — a trigger on auth.users still depends on it and only '
          'that table''s owner can drop the trigger. It is inert: no trigger on '
          'public.profiles calls it and the app never does.', v_fn;
    END;
  END LOOP;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. The dashboard-facing replacement: one row per account, role included.
-- ----------------------------------------------------------------------------

-- security_invoker (never definer) so the view runs with the querying role's own
-- grants + RLS: it can never widen what public.profiles itself allows, and it
-- keeps Supabase advisor rule 0010_security_definer_view quiet — the same
-- reasoning as 20260912100002_questions_safe_security_invoker.sql.
--
-- The REVOKEs are load-bearing, not decoration: Supabase's default privileges
-- GRANT ALL on every new public relation to anon + authenticated, and this view
-- carries every account's email — exactly the column 018 keeps out of every
-- cross-row client read.
DROP VIEW IF EXISTS public.user_roles;

CREATE VIEW public.user_roles
WITH (security_invoker = true)
AS
SELECT
  p.id,
  p.name,
  p.email,
  p.role,
  p.account_type,
  p.school_connect_id,
  p.standard_class,
  p.target_exam,
  p.institution_id,
  p.institution_name,
  p.created_at
FROM public.profiles p;

REVOKE ALL    ON public.user_roles FROM PUBLIC;
REVOKE ALL    ON public.user_roles FROM anon, authenticated;
GRANT  SELECT ON public.user_roles TO service_role;

COMMENT ON VIEW public.user_roles IS
  'Operator directory: every account with its role, for the Supabase dashboard '
  '(Table Editor > public > Views > user_roles) and the SQL editor. Read-only '
  'mirror of public.profiles — auth.users cannot carry a column on hosted '
  'Supabase (postgres does not own the auth schema). Change a role with the '
  'service role: UPDATE public.profiles SET role = ''teacher'' WHERE id = ''<uid>''. '
  'Not exposed to anon/authenticated: it carries email, which migration 018 '
  'keeps out of cross-row client reads.';

-- ----------------------------------------------------------------------------
-- 3. Self-check — the runner's own output says whether this worked, instead of
--    leaving it to someone re-reading the header in the SQL editor.
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_rows        int;
  v_invoker     boolean;
  v_client_leak boolean;
BEGIN
  EXECUTE 'SELECT count(*) FROM public.user_roles' INTO v_rows;
  RAISE NOTICE 'public.user_roles: % account(s) readable by `%`.', v_rows, current_user;

  SELECT coalesce((
           SELECT array_to_string(c.reloptions, ',') LIKE '%security_invoker=true%'
             FROM pg_class c
             JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = 'public' AND c.relname = 'user_roles'
         ), false)
    INTO v_invoker;
  IF NOT v_invoker THEN
    RAISE WARNING
      'public.user_roles is NOT security_invoker — it would run with its owner''s '
      'privileges and bypass the profiles column grants (018). Re-run section 2.';
  END IF;

  SELECT has_table_privilege('authenticated', 'public.user_roles', 'SELECT')
      OR has_table_privilege('anon', 'public.user_roles', 'SELECT')
    INTO v_client_leak;
  IF v_client_leak THEN
    RAISE WARNING
      'public.user_roles is still SELECTable by a client role — it exposes every '
      'account''s email. Re-run the REVOKEs in section 2.';
  ELSE
    RAISE NOTICE
      'public.user_roles: anon/authenticated hold no SELECT (email stays server-side).';
  END IF;
END;
$$;

NOTIFY pgrst, 'reload schema';

-- --------------------------------------------------------------------------
-- WHERE TO LOOK IN THE DASHBOARD NOW
--
--   Table Editor > public > Views > user_roles
--       every account with its role — sortable, filterable, read-only.
--   SQL editor
--       SELECT * FROM public.user_roles ORDER BY created_at DESC;
--       SELECT role, count(*) FROM public.user_roles GROUP BY role ORDER BY 2 DESC;
--   Authentication > Users > <user>
--       the sign-up role in User metadata (raw_user_meta_data->>'role').
--       auth.users itself can NOT be given a column on hosted Supabase — that is
--       the 42501 this migration was rewritten around.
--
-- CHANGE A ROLE (operator, service role / SQL editor)
--       UPDATE public.profiles SET role = 'teacher' WHERE id = '<uid>';
--   The view picks it up immediately; 016/018 still stop any client from
--   self-promoting to institution_admin.
-- --------------------------------------------------------------------------

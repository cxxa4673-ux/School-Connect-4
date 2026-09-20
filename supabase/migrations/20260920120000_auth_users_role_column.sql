-- ============================================================================
-- 20260920120000 — Show the account role in the Supabase dashboard Users list
--
-- The dashboard's Authentication > Users table renders `auth.users`, which has
-- no role of its own — the app's role lives in public.profiles.role (chosen at
-- signup, sent as user metadata). This migration adds `role` directly to
-- auth.users so it appears in the dashboard's "All columns" dropdown, and
-- keeps it in sync with profiles so the two never diverge.
--
-- Sync paths (deliberately narrow — mirrors the 016/018 security model):
--   1. Sign-up: the app sends `role` in user metadata (options.data.role).
--      A BEFORE INSERT trigger on auth.users copies it to the new row.
--      'institution_admin' is NEVER self-served at sign-up (018 role gate) —
--      unknown values fall back to 'student'.
--   2. Operator change: profiles.role is locked against clients (016
--      lock_profile_role / 018 role gate), so the ONLY way it changes is a
--      service-role write (dashboard SQL / backend). An AFTER trigger on
--      profiles mirrors those changes back to auth.users.
--   3. Backfill: existing auth users get their role from profiles (one-off).
--
-- NOT mirrored on auth.users UPDATE: clients may edit their own user metadata
-- via the auth API (updateUser). Mirroring metadata->role there would let a
-- client self-promote, re-opening exactly the escalation 016/018 close.
-- To change an existing user's role, update profiles.role with the service
-- role:  UPDATE public.profiles SET role = 'teacher' WHERE id = '<uid>';
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. The column (idempotent: constraint added separately so a partially
--    applied earlier run still converges).
-- ----------------------------------------------------------------------------
ALTER TABLE auth.users
  ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'student';

ALTER TABLE auth.users DROP CONSTRAINT IF EXISTS auth_users_role_valid;
ALTER TABLE auth.users ADD CONSTRAINT auth_users_role_valid
  CHECK (role IN ('student','parent','teacher','institution_admin'));

COMMENT ON COLUMN auth.users.role IS
  'Account role, mirrored from public.profiles.role for the dashboard Users '
  'list. Keep in sync via the trg_user_role_from_metadata / '
  'trg_sync_user_role_from_profile triggers — operators change roles on '
  'public.profiles (service role), not here.';

-- ----------------------------------------------------------------------------
-- 2. Sign-up: stamp role from user metadata.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_user_role_from_metadata()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_role text;
BEGIN
  v_role := NEW.raw_user_meta_data->>'role';
  IF v_role IN ('student','parent','teacher') THEN
    NEW.role := v_role;
  ELSE
    -- Missing / unknown metadata, or 'institution_admin' — the latter is
    -- granted by an operator via profiles (018 role gate), never self-served.
    NEW.role := 'student';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.set_user_role_from_metadata() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_user_role_from_metadata() FROM anon;
REVOKE ALL ON FUNCTION public.set_user_role_from_metadata() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.set_user_role_from_metadata() TO service_role;

DROP TRIGGER IF EXISTS trg_user_role_from_metadata ON auth.users;
CREATE TRIGGER trg_user_role_from_metadata
  BEFORE INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.set_user_role_from_metadata();

-- ----------------------------------------------------------------------------
-- 3. Operator role changes on profiles mirror back to auth.users.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sync_user_role_from_profile()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.role IN ('student','parent','teacher','institution_admin') THEN
    UPDATE auth.users
       SET role = NEW.role
     WHERE id::text = NEW.id
       AND role IS DISTINCT FROM NEW.role;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_user_role_from_profile() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.sync_user_role_from_profile() FROM anon;
REVOKE ALL ON FUNCTION public.sync_user_role_from_profile() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.sync_user_role_from_profile() TO service_role;

DROP TRIGGER IF EXISTS trg_sync_user_role_from_profile ON public.profiles;
CREATE TRIGGER trg_sync_user_role_from_profile
  AFTER INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.sync_user_role_from_profile();

-- ----------------------------------------------------------------------------
-- 4. One-off backfill for accounts that predate the column.
--    (Local demo profile ids like 'user_stu_1' never match a uuid — the
--    join is a no-op for them.)
-- ----------------------------------------------------------------------------
UPDATE auth.users u
   SET role = p.role
  FROM public.profiles p
 WHERE u.id::text = p.id
   AND p.role IN ('student','parent','teacher','institution_admin')
   AND u.role IS DISTINCT FROM p.role;

-- ----------------------------------------------------------------------------
-- 5. Privilege hygiene: the dashboard edit path is service-role only; the
--    client roles must not be able to touch auth.users at all. (No-op on a
--    stock project, where they already hold none of these — kept so a
--    mis-GRANTed setup can never grant a client self-promotion.)
-- ----------------------------------------------------------------------------
REVOKE INSERT, UPDATE, DELETE ON auth.users FROM anon, authenticated;

NOTIFY pgrst, 'reload schema';

-- --------------------------------------------------------------------------
-- Verification (run by hand in the SQL editor after applying):
--
--   SELECT email, role FROM auth.users ORDER BY created_at;
--   SELECT u.email, u.role, p.role
--     FROM auth.users u JOIN public.profiles p ON p.id = u.id::text
--    WHERE u.role IS DISTINCT FROM p.role;   -- expect: 0 rows
--
-- Dashboard: Authentication > Users > "All columns" dropdown -> tick "role".
-- --------------------------------------------------------------------------

-- ============================================================================
-- 018 — Close the authenticated half of the profiles dump + harden the role gate
--
-- Security scan 2026-09-09:
--   HIGH #1  The base migration's `anon_select_profiles` policy was the ONLY
--            SELECT policy on `profiles` and targeted BOTH anon and
--            authenticated with `USING (true)`. Migration 016 only REVOKE'd
--            the anon columns, so `authenticated` still had full-column SELECT
--            on EVERY profile row (email / phone / city / bio / requests …) via
--            Supabase's default privileges. Any signed-in user could dump the
--            whole table with a direct PostgREST call. The client only ever
--            needs other users' directory columns (src/services/dataService.ts
--            findProfileBySchoolConnectId) or its own full row (authService).
--   C2-gap   profiles.role is locked only on UPDATE (016 lock_profile_role).
--            A client could still become institution_admin by INSERTing a fresh
--            row, or DELETEing its own row and re-INSERTing as institution_admin
--            (profile_insert_own + profile_delete_own both allow it), which
--            re-opens the privilege-escalation C2 was meant to close.
--
-- Design:
--   * Row-level: one "directory" SELECT policy (anon + authenticated) with
--     USING(true) — row visibility is wide (directory browsing) but the column
--     GRANTs below are the actual gate.
--   * Column-level: revoke only the table-level SELECT from anon + authenticated
--     and grant back exactly the columns that non-owner flows and RLS/trigger
--     subqueries need:
--        id, name, role, school_connect_id, avatar, standard_class,
--        institution_id, institution_name, linked_child_ids
--     email / phone / city / bio / qualifications / blood_group /
--     sent_child_requests / incoming_child_requests / purchased_items / … stay
--     OUT of every cross-row read.
--     UPDATE / INSERT / DELETE grants on profiles are NOT touched, so the
--     client can keep editing its own row (profile_update_own) exactly as
--     before; only cross-row SELECT is narrowed. The staff-gating policy
--     subqueries that read profiles (role / institution_id / linked_child_ids /
--     school_connect_id / name — see 005/008/012/015/016/017) are all satisfied
--     by this column set, so those policies keep working under authenticated.
--   * Own full-row reads go through get_my_profile() — a SECURITY DEFINER
--     function pinned to id = auth.uid(), so column grants do not limit it but
--     the WHERE clause lets it return only the caller's own row.
--   * Role gate: a non-service-role client may never INSERT a profile whose
--     role is 'institution_admin' (closes the delete+reinsert escalation and
--     the user_metadata-driven insert). UPDATE stays immutable via 016's
--     lock_profile_role trigger; this mirrors that trigger's JWT-role check so
--     the two match exactly (service_role writes the row; clients never do).
--
-- NOTE: institution_admin / teacher / parent / student remain legitimate roles.
-- institution_admin is simply not SELF-assignable from a client request; it is
-- granted by an operator through the service role (dashboard / backend), exactly
-- as UPDATE already required.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Row-level SELECT: replace the over-broad all-rows policy.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "anon_select_profiles" ON profiles;
DROP POLICY IF EXISTS "profile_select_dir"    ON profiles;
CREATE POLICY "profile_select_dir" ON profiles FOR SELECT
  TO anon, authenticated
  USING (true);

-- ----------------------------------------------------------------------------
-- 2. Column-level lockdown (this is the real gate for cross-row reads).
-- ----------------------------------------------------------------------------
REVOKE SELECT ON profiles FROM anon;
REVOKE SELECT ON profiles FROM authenticated;

GRANT SELECT (
  id, name, role, school_connect_id, avatar,
  standard_class, institution_id, institution_name, linked_child_ids
) ON profiles TO anon, authenticated;

-- service_role bypasses RLS but keep the explicit grant for clarity/parity.
GRANT SELECT ON profiles TO service_role;

-- ----------------------------------------------------------------------------
-- 3. Own full-row read via a SECURITY DEFINER function (returns own row only).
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
-- 4. Role gate on INSERT: non-service-role clients cannot mint an
--    institution_admin profile (the escape hatch around the 016 UPDATE lock).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_profile_role_gate()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF coalesce((current_setting('request.jwt.claims', true)::jsonb)->>'role', '') <> 'service_role'
     AND NEW.role = 'institution_admin' THEN
    RAISE EXCEPTION 'institution_admin is assigned by an operator, not self-served.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_profile_role_gate ON profiles;
CREATE TRIGGER trg_enforce_profile_role_gate
  BEFORE INSERT ON profiles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_profile_role_gate();

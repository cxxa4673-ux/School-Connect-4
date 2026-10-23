-- ============================================================================
-- 20261015090000 — institute designation: what a person does INSIDE a campus
-- ============================================================================
-- A student is independent (nobody manages them) or dependent (linked to an
-- institute). A teacher had no such split, but the market has one obvious
-- third shape: the tuition / coaching owner who teaches their own batch,
-- prepares their own papers and also enrols students and publishes the
-- institute listing.
--
-- The account ROLE stays `institution_admin` — that string is what the data
-- layer trusts for "this uid owns an institution row" (RLS, the service-role
-- enrollment routes, the roster writes) and a fifth role would have had to be
-- re-implemented in every one of them. This column adds the missing fact:
-- what the person does INSIDE the institute.
--
--   'owner'         → founder of the institute: the whole campus + teaching
--   'teacher'       → teaches here AND runs it (the tuition owner) — both
--   'director'      → academic head: campus + papers/tests/doubts
--   'principal'     → school head: the campus, no teaching desk. This is
--                      exactly what every legacy admin could do, so a NULL
--                      (legacy) row keeps its behaviour untouched.
--   'coordinator'   → batches, students, tests
--   'administrator' → admissions and records
--
-- NULL means "a principal" — the pre-existing behaviour — so this migration
-- only ADDS a column and rewrites no row.
--
-- A CHECK constraint keeps the column to the known values. It is NOT VALID so
-- historical rows (all NULL) are accepted as they are, while any new/updated
-- value has to be one of the six.
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS institute_designation text;

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_institute_designation_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_institute_designation_check
  CHECK (institute_designation IS NULL OR institute_designation IN
    ('owner', 'teacher', 'director', 'principal', 'coordinator', 'administrator'))
  NOT VALID;

-- The one index that matters: the platform directory and the "who is in this
-- campus" queries read by designation.
CREATE INDEX IF NOT EXISTS idx_profiles_institute_designation
  ON public.profiles (institute_designation)
  WHERE institute_designation IS NOT NULL;

-- ----------------------------------------------------------------------------
-- THE DESIGNATION IS NOT A PROFILE FIELD THE BROWSER MAY WRITE.
--
-- A designation GRANTS permissions: it opens the faculty roster (C4), the
-- public listing (C5), the campus console and the teaching desk. The
-- `profiles` UPDATE policy is permissive (USING (true)), and the client
-- write-through sends the WHOLE profile row on every save — so without a
-- lock, a coordinator could write `institute_designation = 'owner'` on their
-- own row and hand themselves the whole campus.
--
-- The server route (POST /api/institution/designation) enforces the product
-- rule — "no campus power for yourself, only the owner for anybody else" —
-- and it runs on the service role, so it passes this trigger. An INSERT is
-- not blocked: the sign-up path chooses the designation once, and a row that
-- already exists cannot have it changed by the browser afterwards.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.lock_profile_designation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.institute_designation IS DISTINCT FROM OLD.institute_designation THEN
    -- The server (service-role key) and the DB owner may write it. Everybody
    -- else -- including the browser, whose UPDATE policy on `profiles` is
    -- permissive (`USING (true)`) -- is silently reverted to the stored
    -- value, exactly like `lock_profile_role` does for `role`.
    IF coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb)->>'role' = 'service_role'
       OR current_user IN ('postgres', 'supabase_admin') THEN
      RETURN NEW;
    END IF;
    NEW.institute_designation := OLD.institute_designation;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lock_profile_designation ON profiles;
CREATE TRIGGER trg_lock_profile_designation
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION public.lock_profile_designation();

NOTIFY pgrst, 'reload schema';

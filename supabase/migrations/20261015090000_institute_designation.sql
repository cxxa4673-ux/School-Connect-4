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

NOTIFY pgrst, 'reload schema';

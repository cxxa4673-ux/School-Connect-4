-- ============================================================================
-- 20261015090000 — institute role: the account that teaches AND runs the place
-- ============================================================================
-- A student is independent (nobody manages them) or dependent (linked to an
-- institute). A teacher had no such split, but the market has one obvious
-- third shape: the tuition / coaching owner who teaches their own batch,
-- prepares their own papers and also enrols students, takes the fees and
-- publishes the institute listing.
--
-- The account role stays `institution_admin` — that string is what the data
-- layer trusts for "this uid owns an institute row" (RLS, the service-role
-- enrollment routes, the roster writes) and a fifth role would have had to be
-- re-implemented in every one of them. This column adds the missing fact:
-- what the person does INSIDE the institute.
--
--   'admin'   → runs the campus (batches, roster, staff, public listing)
--   'teacher' → FOUNDER: teaches there AND runs it (campus console + the
--               teaching desk: question papers, tests, doubts)
--
-- NULL means "a plain admin" — every existing row keeps the behaviour it had,
-- so this migration only ADDs a column and rewrites no row.
--
-- A CHECK constraint keeps the column to the two known values. It is NOT
-- VALID so historical rows (all NULL) are accepted as they are, while any
-- new/updated value has to be one of the two.
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS institution_role text;

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_institution_role_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_institution_role_check
  CHECK (institution_role IS NULL OR institution_role IN ('admin', 'teacher'))
  NOT VALID;

NOTIFY pgrst, 'reload schema';

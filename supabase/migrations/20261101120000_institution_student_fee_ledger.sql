-- FILE: 20261101120000_institution_student_fee_ledger.sql
-- Keep school fee entries private to the owning institution profile row. The
-- app stores both charges and payments here; seat-plan/top-up payments remain
-- in the separate institution license ledger.
ALTER TABLE public.institution_profile
  ADD COLUMN IF NOT EXISTS student_fee_ledger jsonb NOT NULL DEFAULT '[]'::jsonb;

COMMENT ON COLUMN public.institution_profile.student_fee_ledger IS
  'Private school-level student fee charges and payment receipts; never seat-plan/top-up charges.';

-- The table's existing row-level policy only distinguishes row ownership. A
-- browser client must also be barred from writing fee data unless its profile
-- has the C6-bearing institution designation; UI checks alone are bypassable.
CREATE OR REPLACE FUNCTION public.guard_institution_student_fee_ledger()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  can_manage_fees boolean := false;
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    -- Creating a normal institution row with an empty default ledger is not a
    -- fee write. Seeded records must only come from a trusted server.
    IF NEW.student_fee_ledger = '[]'::jsonb THEN RETURN NEW; END IF;
    RAISE EXCEPTION 'Student fee records must be appended after institution creation';
  ELSIF NEW.student_fee_ledger IS NOT DISTINCT FROM OLD.student_fee_ledger THEN
    RETURN NEW;
  END IF;

  SELECT
    p.role = 'institution_admin'
    AND COALESCE(p.institute_designation, 'principal') IN ('owner', 'teacher', 'director', 'principal')
  INTO can_manage_fees
  FROM public.profiles AS p
  WHERE p.id = auth.uid()::text;

  IF NOT COALESCE(can_manage_fees, false) THEN
    RAISE EXCEPTION 'C6 campus capability required to write student fee records';
  END IF;

  IF jsonb_typeof(OLD.student_fee_ledger) <> 'array'
    OR jsonb_typeof(NEW.student_fee_ledger) <> 'array'
    OR jsonb_array_length(NEW.student_fee_ledger) < jsonb_array_length(OLD.student_fee_ledger)
    OR (
      SELECT COALESCE(jsonb_agg(item ORDER BY ordinal), '[]'::jsonb)
      FROM jsonb_array_elements(NEW.student_fee_ledger) WITH ORDINALITY AS new_items(item, ordinal)
      WHERE ordinal <= jsonb_array_length(OLD.student_fee_ledger)
    ) IS DISTINCT FROM OLD.student_fee_ledger THEN
    RAISE EXCEPTION 'Student fee ledger is append-only; existing records cannot be changed or removed';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_institution_student_fee_ledger ON public.institution_profile;
CREATE TRIGGER guard_institution_student_fee_ledger
  BEFORE INSERT OR UPDATE OF student_fee_ledger ON public.institution_profile
  FOR EACH ROW EXECUTE FUNCTION public.guard_institution_student_fee_ledger();

-- Do not expose the private fee JSONB through the row-level SELECT policy:
-- RLS can hide rows, but it cannot hide one column from a lower campus role
-- that owns the row. Grant authenticated users access to every other current
-- institution column, and give ordinary reads a security-invoker view that
-- omits the fee ledger. The dynamic list keeps this correct for the complete
-- schema assembled by the migrations that precede this one.
DO $$
DECLARE
  safe_columns text;
BEGIN
  SELECT string_agg(format('%I', column_name), ', ' ORDER BY ordinal_position)
  INTO safe_columns
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'institution_profile'
    AND column_name <> 'student_fee_ledger';

  IF safe_columns IS NULL THEN
    RAISE EXCEPTION 'institution_profile has no readable columns';
  END IF;

  EXECUTE format(
    'CREATE OR REPLACE VIEW public.institution_profile_safe WITH (security_invoker = true) AS SELECT %s FROM public.institution_profile',
    safe_columns
  );
  EXECUTE 'REVOKE SELECT, UPDATE ON TABLE public.institution_profile FROM PUBLIC, anon, authenticated';
  EXECUTE format('GRANT SELECT (%s) ON TABLE public.institution_profile TO authenticated', safe_columns);
  EXECUTE format('GRANT UPDATE (%s) ON TABLE public.institution_profile TO authenticated', safe_columns);
END;
$$;
GRANT SELECT ON public.institution_profile_safe TO authenticated;

-- Reading the private ledger is capability-gated independently from the
-- institution row. SECURITY DEFINER is needed because authenticated no longer
-- has SELECT on the JSONB column; the function still checks the caller's
-- profile before returning it.
CREATE OR REPLACE FUNCTION public.read_institution_student_fee_ledger()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  ledger jsonb;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()::text
      AND p.role = 'institution_admin'
      AND COALESCE(p.institute_designation, 'principal') IN ('owner', 'teacher', 'director', 'principal')
  ) THEN
    RAISE EXCEPTION 'C6 campus capability required to read student fee records';
  END IF;

  SELECT ip.student_fee_ledger INTO ledger
  FROM public.institution_profile ip
  WHERE ip.id = auth.uid()::text;
  RETURN COALESCE(ledger, '[]'::jsonb);
END;
$$;
REVOKE ALL ON FUNCTION public.read_institution_student_fee_ledger() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.read_institution_student_fee_ledger() TO authenticated;

-- Append with a single row-locked UPDATE so concurrent devices cannot replace
-- each other's snapshots. Replaying the same id and same payload is idempotent.
CREATE OR REPLACE FUNCTION public.append_institution_student_fee_ledger(p_entry jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  old_ledger jsonb;
  existing_entry jsonb;
  new_ledger jsonb;
  entry_id text;
  amount_value numeric;
  entry_date date;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()::text
      AND p.role = 'institution_admin'
      AND COALESCE(p.institute_designation, 'principal') IN ('owner', 'teacher', 'director', 'principal')
  ) THEN
    RAISE EXCEPTION 'C6 campus capability required to write student fee records';
  END IF;

  IF jsonb_typeof(p_entry) <> 'object'
    OR NULLIF(btrim(p_entry->>'id'), '') IS NULL
    OR NULLIF(btrim(p_entry->>'studentId'), '') IS NULL
    OR COALESCE(p_entry->>'kind' NOT IN ('charge', 'payment'), true) THEN
    RAISE EXCEPTION 'Invalid student fee entry';
  END IF;

  BEGIN
    amount_value := (p_entry->>'amountInr')::numeric;
    entry_date := (p_entry->>'date')::date;
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'Invalid student fee amount or date';
  END;
  IF amount_value IS NULL OR entry_date IS NULL
    OR amount_value <= 0 OR round(amount_value, 2) <> amount_value
    OR amount_value > 90071992547409.91
    OR to_char(entry_date, 'YYYY-MM-DD') <> p_entry->>'date' THEN
    RAISE EXCEPTION 'Invalid student fee amount or date';
  END IF;

  entry_id := btrim(p_entry->>'id');
  SELECT COALESCE(ip.student_fee_ledger, '[]'::jsonb) INTO old_ledger
  FROM public.institution_profile ip
  WHERE ip.id = auth.uid()::text
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Institution fee ledger not found';
  END IF;
  IF jsonb_typeof(old_ledger) <> 'array' THEN
    RAISE EXCEPTION 'Institution fee ledger is malformed';
  END IF;

  SELECT item INTO existing_entry
  FROM jsonb_array_elements(old_ledger) AS items(item)
  WHERE item->>'id' = entry_id
  LIMIT 1;
  IF existing_entry IS NOT NULL THEN
    IF existing_entry = p_entry THEN RETURN old_ledger; END IF;
    RAISE EXCEPTION 'Student fee entry id already exists';
  END IF;

  new_ledger := old_ledger || jsonb_build_array(p_entry);
  UPDATE public.institution_profile
  SET student_fee_ledger = new_ledger
  WHERE id = auth.uid()::text;
  RETURN new_ledger;
END;
$$;
REVOKE ALL ON FUNCTION public.append_institution_student_fee_ledger(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.append_institution_student_fee_ledger(jsonb) TO authenticated;

NOTIFY pgrst, 'reload schema';

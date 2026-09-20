-- Idempotent, owner-scoped conflict guard. Does not reset users or seed content.
-- A stale offline tab must not overwrite a newer collection tombstone or page.
CREATE OR REPLACE FUNCTION public.guard_preparation_update()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.kind IS DISTINCT FROM OLD.kind THEN
    RAISE EXCEPTION 'Preparation owner and kind cannot change' USING ERRCODE = '23514';
  END IF;
  -- Preserve the first checked answer per question/day, including cross-device retries.
  IF OLD.kind = 'practice' OR OLD.updated_at >= NEW.updated_at THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_preparation_update() FROM PUBLIC;
DROP TRIGGER IF EXISTS preparation_update_guard ON public.preparation_records;
CREATE TRIGGER preparation_update_guard BEFORE UPDATE ON public.preparation_records
  FOR EACH ROW EXECUTE FUNCTION public.guard_preparation_update();
NOTIFY pgrst, 'reload schema';

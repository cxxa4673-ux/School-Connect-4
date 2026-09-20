/*
# School-Connect: institution↔student approval flows (join requests + invites)

## Why
Affiliation between a student and an institution is now approval-gated in BOTH
directions — nothing links instantly any more (same contract as parent↔child
linking in 20260912100001):

- Student → institution "join request": the student files it; it lands on the
  institution admin's record and stays pending until the admin approves.
- Institution → student "enrollment invite": an admin sends it; it lands on
  the student's profile and stays pending until the student accepts.

Cross-row writes go through the service-role endpoints
(`/api/institution-link endpoints`), so these columns only need to EXIST; RLS stays
owner-only (no policy changes).

Columns (all idempotent, purely additive):

- `profiles.sent_institution_request`         the join request THIS student filed
- `profiles.incoming_institution_invites`     invites waiting for THIS student
- `institution_profile.join_requests`         students asking to join THIS institution
- `institution_profile.pending_invites`       invites THIS institution sent

## Apply
Supabase Dashboard → SQL Editor → paste → Run.
Until applied, the server's `/api/institution-link endpoints` endpoints answer 503
honestly and the client surfaces a clear message (nothing pretends to work).
*/

-- profiles: the student side of both directions
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS sent_institution_request jsonb;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS incoming_institution_invites jsonb DEFAULT '[]';

-- institution_profile: the admin side of both directions
ALTER TABLE institution_profile ADD COLUMN IF NOT EXISTS join_requests jsonb DEFAULT '[]';
ALTER TABLE institution_profile ADD COLUMN IF NOT EXISTS pending_invites jsonb DEFAULT '[]';

-- All mirrors and the roster commit together; optimistic checks reject stale
-- decisions from another admin/device instead of overwriting them.
CREATE OR REPLACE FUNCTION public.apply_institution_link_changes(changes jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c jsonb; old_row jsonb; assignments text; k text;
BEGIN
  -- Stable locking order prevents two decisions deadlocking their mirrors.
  FOR c IN SELECT value FROM jsonb_array_elements(changes) ORDER BY value->>'table', value->'row'->>'id' LOOP
    IF c->>'table' NOT IN ('profiles', 'institution_profile') THEN RAISE EXCEPTION 'Invalid table'; END IF;
    EXECUTE format('SELECT to_jsonb(t) FROM public.%I t WHERE id::text=$1 FOR UPDATE', c->>'table')
      INTO old_row USING c->'row'->>'id';
    IF old_row IS NULL THEN RAISE EXCEPTION 'Record missing'; END IF;
    FOR k IN SELECT jsonb_object_keys(c->'patch') LOOP
      IF old_row->k IS DISTINCT FROM c->'row'->k THEN RAISE EXCEPTION 'Affiliation changed; refresh and retry'; END IF;
    END LOOP;
  END LOOP;
  FOR c IN SELECT value FROM jsonb_array_elements(changes) LOOP
    SELECT string_agg(format('%I = r.%I', key, key), ', ') INTO assignments FROM jsonb_object_keys(c->'patch') key;
    EXECUTE format('UPDATE public.%I t SET %s FROM jsonb_populate_record(NULL::public.%I, $1) r WHERE t.id::text=$2', c->>'table', assignments, c->>'table')
      USING c->'patch', c->'row'->>'id';
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.apply_institution_link_changes(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_institution_link_changes(jsonb) TO service_role;

-- Browser writes cannot forge pending requests/invites or bypass approval by
-- assigning an institution directly. Service-role API/RPC remains authoritative.
CREATE OR REPLACE FUNCTION public.guard_institution_affiliation()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF auth.role() = 'service_role' OR current_user IN ('postgres', 'supabase_admin') THEN RETURN NEW; END IF;
  IF TG_TABLE_NAME = 'profiles' THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.sent_institution_request IS NOT NULL OR NEW.incoming_institution_invites <> '[]'::jsonb THEN RAISE EXCEPTION 'Use institution approval API'; END IF;
      IF NEW.role = 'student' AND coalesce(NEW.institution_id, '') NOT IN ('', 'indep') THEN RAISE EXCEPTION 'Institution approval required'; END IF;
    ELSE
      IF NEW.sent_institution_request IS DISTINCT FROM OLD.sent_institution_request OR NEW.incoming_institution_invites IS DISTINCT FROM OLD.incoming_institution_invites THEN RAISE EXCEPTION 'Use institution approval API'; END IF;
      IF OLD.role = 'student' AND NEW.institution_id IS DISTINCT FROM OLD.institution_id AND coalesce(NEW.institution_id, '') NOT IN ('', 'indep') THEN RAISE EXCEPTION 'Institution approval required'; END IF;
    END IF;
  ELSE
    IF TG_OP = 'INSERT' THEN
      IF NEW.join_requests <> '[]'::jsonb OR NEW.pending_invites <> '[]'::jsonb THEN RAISE EXCEPTION 'Use institution approval API'; END IF;
    ELSIF NEW.join_requests IS DISTINCT FROM OLD.join_requests OR NEW.pending_invites IS DISTINCT FROM OLD.pending_invites THEN RAISE EXCEPTION 'Use institution approval API'; END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_institution_affiliation ON public.profiles;
CREATE TRIGGER guard_institution_affiliation BEFORE INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.guard_institution_affiliation();
DROP TRIGGER IF EXISTS guard_institution_affiliation ON public.institution_profile;
CREATE TRIGGER guard_institution_affiliation BEFORE INSERT OR UPDATE ON public.institution_profile FOR EACH ROW EXECUTE FUNCTION public.guard_institution_affiliation();

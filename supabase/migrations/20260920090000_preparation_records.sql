-- Account-owned preparation state. Collections use tombstones inside data so
-- a late/offline client cannot resurrect a deleted collection on hydration.
CREATE TABLE IF NOT EXISTS public.preparation_records (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('practice','stages','collection','template','reading','goal')),
  data jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(data) = 'object'),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS preparation_records_owner_kind ON public.preparation_records(user_id, kind);
ALTER TABLE public.preparation_records ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.preparation_records FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.preparation_records TO authenticated;
DROP POLICY IF EXISTS preparation_owner ON public.preparation_records;
CREATE POLICY preparation_owner ON public.preparation_records FOR ALL TO authenticated
  USING (user_id = auth.uid()::text) WITH CHECK (user_id = auth.uid()::text);

ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS series_title text;
ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS scheduled_at timestamptz;

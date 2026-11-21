-- Repository-backed question banks — activation metadata ONLY. Additive: one new table, one index, RLS on, no policies, no existing objects touched.

CREATE TABLE IF NOT EXISTS public.bank_activations (
  bank_id text PRIMARY KEY,
  active boolean NOT NULL DEFAULT true,
  content_version text NOT NULL,
  question_count integer NOT NULL DEFAULT 0,
  test_count integer NOT NULL DEFAULT 0,
  activated_at timestamptz NOT NULL DEFAULT now(),
  activated_by text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.bank_activations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.bank_activations FROM PUBLIC, anon, authenticated;

CREATE INDEX IF NOT EXISTS idx_bank_activations_active
  ON public.bank_activations (active)
  WHERE active;

NOTIFY pgrst, 'reload schema';

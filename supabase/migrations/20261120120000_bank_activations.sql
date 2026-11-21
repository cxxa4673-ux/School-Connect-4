-- ============================================================================
-- 20261120120000_bank_activations.sql
-- Repository-backed question banks — activation metadata ONLY
-- ============================================================================
-- The ten community PYQ banks (JEE Advanced, BITSAT, MHT CET, KCET PCM,
-- KCET Biology, AP EAPCET, TG EAPCET, GUJCET, COMEDK, VITEEE) ship their
-- questions and images INSIDE this repository (data/question-banks/… +
-- public/question-assets/…). Their content is versioned with the codebase,
-- deployed with the server, and served from it. It is deliberately NOT copied
-- into `public.questions` / `public.tests`.
--
-- Supabase keeps only the tiny activation record an admin writes when they
-- switch one of these banks on: which bank, whether it is on, the content
-- hash that was active when they flipped, and the counts shown in the Admin
-- panel. No question text, no options, no answer keys, no images, no papers
-- are written to any table by the activation flow.
--
--   • One row per bank (`bank_id` primary key). Re-activating refreshes the
--     row in place (content hash + timestamps), it never duplicates.
--   • Deactivating sets `active = false`; the row is kept so the Admin panel
--     can still say "deactivated on <date> by <staff>". Nothing is deleted.
--   • `content_version` is sha256 of the bank content as shipped in this
--     deployment — a deploy that changes any question/option/key/explanation
--     gets a new version, and the client stub cache invalidates itself.
--   • RLS is ON and there are NO anon/authenticated policies: activation
--     state is read and written only through the server (service role), so
--     students never query this table directly and browsers need no grants.
--
-- Additive only: creates one new table, one new index, no changes to any
-- existing table/column/policy/function. Safe to re-run.
-- ============================================================================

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

-- Server (service role) only. No policies => anon/authenticated get nothing;
-- the service role bypasses RLS by design. Revoke the default PUBLIC grants
-- explicitly so a fresh project behaves the same as an upgraded one.
REVOKE ALL ON public.bank_activations FROM PUBLIC, anon, authenticated;

CREATE INDEX IF NOT EXISTS idx_bank_activations_active
  ON public.bank_activations (active)
  WHERE active;

NOTIFY pgrst, 'reload schema';

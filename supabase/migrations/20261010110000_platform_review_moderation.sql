-- Platform Admin public institute-review moderation.
-- This is a moderation queue over real public reviews, not a user-report inbox.

ALTER TABLE public.institution_reviews
  ADD COLUMN IF NOT EXISTS moderation_status text NOT NULL DEFAULT 'visible';
ALTER TABLE public.institution_reviews
  ADD COLUMN IF NOT EXISTS moderation_reason text;
ALTER TABLE public.institution_reviews
  ADD COLUMN IF NOT EXISTS moderated_at timestamptz;
ALTER TABLE public.institution_reviews
  ADD COLUMN IF NOT EXISTS moderated_by text;

ALTER TABLE public.institution_reviews
  DROP CONSTRAINT IF EXISTS institution_reviews_moderation_status_check;
ALTER TABLE public.institution_reviews
  ADD CONSTRAINT institution_reviews_moderation_status_check
  CHECK (moderation_status IN ('visible', 'hidden'));

CREATE INDEX IF NOT EXISTS idx_institution_reviews_moderation_created
  ON public.institution_reviews (moderation_status, created_at DESC);

-- Actions are written only through the server's protected service-role route.
-- The audit captures who decided, why, the state transition, and the outcome.
CREATE TABLE IF NOT EXISTS public.platform_safety_audit (
  id text PRIMARY KEY,
  actor_id text NOT NULL,
  actor_email text NOT NULL,
  action text NOT NULL CHECK (action IN ('hide_review', 'restore_review')),
  entity_id text NOT NULL,
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 3 AND 500),
  previous_status text NOT NULL CHECK (previous_status IN ('visible', 'hidden')),
  new_status text NOT NULL CHECK (new_status IN ('visible', 'hidden')),
  outcome text NOT NULL DEFAULT 'started'
    CHECK (outcome IN ('started', 'succeeded', 'failed', 'conflict')),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.platform_safety_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.platform_safety_audit FROM anon, authenticated;
GRANT ALL ON TABLE public.platform_safety_audit TO service_role;

CREATE INDEX IF NOT EXISTS idx_platform_safety_audit_created
  ON public.platform_safety_audit (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_platform_safety_audit_entity
  ON public.platform_safety_audit (entity_id, created_at DESC);

NOTIFY pgrst, 'reload schema';

-- Platform Admin Store & Payments: confirmed gateway failures + audited refunds.
-- This feed contains only persisted store orders; it never manufactures rows.

ALTER TABLE public.store_orders
  ADD COLUMN IF NOT EXISTS payment_failure_reason text;

ALTER TABLE public.store_payouts
  ADD COLUMN IF NOT EXISTS settled_at timestamptz;
ALTER TABLE public.store_payouts
  ADD COLUMN IF NOT EXISTS settlement_reference text;

ALTER TABLE public.store_orders
  DROP CONSTRAINT IF EXISTS store_orders_failure_reason_status_check;
ALTER TABLE public.store_orders
  ADD CONSTRAINT store_orders_failure_reason_status_check
  CHECK (
    (status = 'failed' AND nullif(btrim(payment_failure_reason), '') IS NOT NULL)
    OR (status <> 'failed' AND payment_failure_reason IS NULL)
  ) NOT VALID;

CREATE INDEX IF NOT EXISTS idx_store_orders_status_created
  ON public.store_orders (status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.platform_commerce_audit (
  id text PRIMARY KEY,
  actor_id text NOT NULL,
  actor_email text NOT NULL,
  action text NOT NULL CHECK (action IN ('refund', 'resolve_support', 'settle_payout')),
  entity_id text NOT NULL,
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 3 AND 500),
  payment_gateway text NOT NULL DEFAULT 'unknown',
  external_reference text,
  outcome text NOT NULL DEFAULT 'started'
    CHECK (outcome IN ('started', 'succeeded', 'failed', 'conflict')),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.platform_commerce_audit
  DROP CONSTRAINT IF EXISTS platform_commerce_audit_action_check;
ALTER TABLE public.platform_commerce_audit
  ADD CONSTRAINT platform_commerce_audit_action_check
  CHECK (action IN ('refund', 'resolve_support', 'settle_payout'));

ALTER TABLE public.platform_commerce_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.platform_commerce_audit FROM anon, authenticated;
GRANT ALL ON TABLE public.platform_commerce_audit TO service_role;

CREATE INDEX IF NOT EXISTS idx_platform_commerce_audit_created
  ON public.platform_commerce_audit (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_platform_commerce_audit_entity
  ON public.platform_commerce_audit (entity_id, created_at DESC);

NOTIFY pgrst, 'reload schema';

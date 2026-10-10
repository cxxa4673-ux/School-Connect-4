-- Allow Platform Admin to record verified outcomes for ambiguous Razorpay refunds.
-- The protected server route writes the audit record before changing the order,
-- then records a terminal outcome. This migration does not issue provider calls.

ALTER TABLE public.store_orders
  ADD COLUMN IF NOT EXISTS refund_reference text;

COMMENT ON COLUMN public.store_orders.refund_reference IS
  'Provider-issued refund identifier for an order; its presence alone does not mean the refund was processed.';

ALTER TABLE public.platform_commerce_audit
  DROP CONSTRAINT IF EXISTS platform_commerce_audit_action_check;
ALTER TABLE public.platform_commerce_audit
  ADD CONSTRAINT platform_commerce_audit_action_check
  CHECK (action IN ('refund', 'resolve_support', 'settle_payout', 'reconcile_refund'));

NOTIFY pgrst, 'reload schema';

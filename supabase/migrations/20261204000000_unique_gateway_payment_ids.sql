-- ============================================================================
-- 20261204000000 — Enforce single-use gateway payment/order IDs (anti-replay)
-- ============================================================================
-- Prevents one captured Razorpay payment from settling multiple pending
-- `store_orders` rows (or minting duplicate seller payout earnings), and adds
-- a service-role redemption ledger for plan/booster payments.
-- SAFE TO RUN ANYTIME: idempotent IF NOT EXISTS guards.
-- ============================================================================

CREATE UNIQUE INDEX IF NOT EXISTS uq_store_orders_gateway_payment_id
  ON public.store_orders (gateway_payment_id)
  WHERE gateway_payment_id IS NOT NULL AND gateway_payment_id <> '';

CREATE UNIQUE INDEX IF NOT EXISTS uq_store_orders_gateway_order_id
  ON public.store_orders (gateway_order_id)
  WHERE gateway_order_id IS NOT NULL AND gateway_order_id <> '';

CREATE TABLE IF NOT EXISTS public.plan_payment_redemptions (
  gateway_payment_id text PRIMARY KEY,
  gateway_order_id text NOT NULL UNIQUE,
  user_id text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('plan', 'booster')),
  plan_id text NOT NULL,
  amount_paise integer NOT NULL CHECK (amount_paise >= 0),
  redeemed_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.plan_payment_redemptions ENABLE ROW LEVEL SECURITY;

-- Service-role only: browsers never read or insert payment redemptions directly.
REVOKE ALL ON TABLE public.plan_payment_redemptions FROM PUBLIC, anon, authenticated;

NOTIFY pgrst, 'reload schema';

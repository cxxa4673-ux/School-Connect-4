-- ============================================================================
-- FILE: 20261025120000_plan_ledger.sql
-- ============================================================================
-- Plan money, recorded by the SERVER — a ledger and an event log.
--
-- WHY THIS EXISTS
-- ---------------
-- Two gaps were documented as "open" and both were the same shape: the money
-- and the counts lived in the browser.
--
--   * `plan_payments` — a plan purchase produced a verified Razorpay payment
--     and then only a RECEIPT on the device (`lastPayment` inside the local
--     subscription). A second device, a cleared cache or a reinstalled PWA left
--     no record of the payment anywhere, so "how many passes did we sell in
--     July?" could not be answered from the database at all.
--
--   * `plan_analytics_events` — `/api/plan-analytics` merged its counters into
--     the monetization KV blob, with the last 500 event ids kept for
--     idempotency. That works for a single instance and a bounded window, but
--     an event is a FACT, not a config value: it grew the config row without
--     bound, the id window silently forgot itself, and a second instance could
--     not see the first one's events.
--
-- Both tables are ADDITIVE: nothing existing is dropped, renamed or narrowed,
-- so a frozen `v1.0.0` build keeps working against this schema. v1 simply never
-- reads them.
--
-- WHO WRITES
-- ----------
-- Only the server, with the service_role key. A plan purchase is money: a
-- browser that can INSERT its own "paid ₹399" row is worse than no ledger.
--   * `plan_payments`       — service_role writes; a signed-in user may SELECT
--                             their own rows (receipts), nobody else's.
--   * `plan_analytics_events` — service_role only. Platform-admin reads go
--                             through `/api/platform-admin/monetization/analytics`.
--
-- IDEMPOTENCY
-- -----------
-- Gateways retry, browsers retry, humans double-tap. One order/payment must be
-- one row:
--   * `(gateway, provider_order_id)` is unique — the order row is upserted from
--     `created` to `paid`, never duplicated. NULL is allowed and non-unique in
--     Postgres, so a payment verified without a prior order row still lands.
--   * `(gateway, provider_payment_id)` is unique — the same captured payment
--     cannot be recorded twice under different orders.
--   * `plan_analytics_events.id` is the client/gateway event id, so a retried
--     event insert conflicts instead of double-counting.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.plan_payments (
  -- Server-generated (`scpay_<…>`); text so it survives an id-scheme change.
  id text PRIMARY KEY,
  -- Profile id of the buyer. text, like every other id column in this schema
  -- (`store_orders.buyer_id`), so local/demo ids and uuid ids both fit.
  user_id text NOT NULL,
  plan_id text NOT NULL,
  -- 'plan' | 'booster'
  kind text NOT NULL DEFAULT 'plan',
  amount_paise integer NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'INR',
  -- 'razorpay' | 'upi'
  gateway text NOT NULL DEFAULT 'razorpay',
  -- Razorpay order id, or the SCP reference a UPI transfer carries.
  provider_order_id text,
  -- Razorpay payment id / UPI UTR. Null until the money is actually captured.
  provider_payment_id text,
  -- 'created' | 'paid' | 'failed' | 'refunded'
  status text NOT NULL DEFAULT 'created',
  failure_code text,
  -- The pass this payment bought, when the plan has a duration.
  period_start date,
  period_end date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Non-partial ON PURPOSE: PostgREST's `on_conflict=` inference cannot use a
-- partial index, and Postgres already treats NULLs as distinct, so these two
-- plain unique indexes allow many in-flight rows while still pinning one row
-- per real order/payment.
CREATE UNIQUE INDEX IF NOT EXISTS plan_payments_order_uidx
  ON public.plan_payments (gateway, provider_order_id);
CREATE UNIQUE INDEX IF NOT EXISTS plan_payments_payment_uidx
  ON public.plan_payments (gateway, provider_payment_id);
CREATE INDEX IF NOT EXISTS plan_payments_user_idx ON public.plan_payments (user_id);
CREATE INDEX IF NOT EXISTS plan_payments_created_idx ON public.plan_payments (created_at DESC);

ALTER TABLE public.plan_payments ENABLE ROW LEVEL SECURITY;
-- Writes are the server's alone.
REVOKE INSERT, UPDATE, DELETE ON TABLE public.plan_payments FROM anon, authenticated;
GRANT SELECT ON TABLE public.plan_payments TO authenticated;
GRANT ALL ON TABLE public.plan_payments TO service_role;

DROP POLICY IF EXISTS "plan_payments_select_own" ON public.plan_payments;
CREATE POLICY "plan_payments_select_own" ON public.plan_payments FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid())::text);

-- ----------------------------------------------------------------------------
-- The event log. One row per thing that happened, not a rolling total.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.plan_analytics_events (
  -- The id the client (or the payment route) generated. Its primary key is what
  -- makes a retry a no-op instead of a second purchase.
  id text PRIMARY KEY,
  -- 'purchase' | 'refund' | 'upgrade_from_free' | 'free_user_started' | 'free_user_seen'
  event_type text NOT NULL,
  plan_id text NOT NULL DEFAULT '',
  user_id text,
  amount_paise integer NOT NULL DEFAULT 0,
  -- 'client' | 'payment_route' — so a number can always be traced to its writer.
  source text NOT NULL DEFAULT 'client',
  -- The product's calendar day in Asia/Kolkata. Stored, not computed on read:
  -- the whole repo keys days by IST (see src/lib/appDate.ts), and a UTC default
  -- here would split one IST evening's purchases across two rows.
  event_date date NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Kolkata')::date),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS plan_analytics_events_date_idx
  ON public.plan_analytics_events (event_date DESC);
CREATE INDEX IF NOT EXISTS plan_analytics_events_plan_date_idx
  ON public.plan_analytics_events (plan_id, event_date DESC);

ALTER TABLE public.plan_analytics_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.plan_analytics_events FROM anon, authenticated;
GRANT ALL ON TABLE public.plan_analytics_events TO service_role;

NOTIFY pgrst, 'reload schema';

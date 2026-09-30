-- ============================================================================
-- 20260930100000 — STORE PAYOUT double-claim guard (security fix)
--
-- BUG: `sp_insert_own` (035_book_store.sql) let a seller claim payout only up
-- to `net_paid_earnings - SUM(pending payouts)`. It forgot to also subtract
-- payouts that are already `status = 'paid'` (settled).
--
-- Sequence that exploited this:
--   1. Seller earns ₹1000 (one paid order). Requests a payout of ₹1000 —
--      RLS allows it (1000 - 0 pending = 1000). Row A: amount=1000, pending.
--   2. Platform settles row A -> status='paid'. Seller has now genuinely been
--      paid ₹1000 in full.
--   3. Seller (or anyone scripting a direct PostgREST insert with their own
--      JWT — the Supabase URL + anon key are public, RLS is the only real
--      gate here) inserts a SECOND payout row for ₹1000. The check re-runs:
--      net_paid_earnings is still ₹1000 (unchanged — the order itself didn't
--      change), and SUM(pending payouts) is now 0 because row A is 'paid',
--      not 'pending'. So 1000 - 0 = 1000 is allowed again -> the seller can
--      claim the *same* ₹1000 a second time, and repeat this forever.
--
-- The app's own client-side helper (`availableForPayout` in
-- src/services/storeService.ts) already sums payouts of ANY status when
-- computing what's left to claim — only the DB-side policy had the gap. This
-- migration makes the two match: subtract ALL of the seller's existing
-- payout rows (any status), not just the pending ones.
--
-- SAFE TO RUN ANYTIME: DROP POLICY IF EXISTS + CREATE POLICY, no data or
-- table shape changes, fully idempotent.
-- ============================================================================

DROP POLICY IF EXISTS "sp_insert_own" ON store_payouts;
CREATE POLICY "sp_insert_own" ON store_payouts FOR INSERT
  TO authenticated
  WITH CHECK (
    seller_id = auth.uid()::text
    AND amount_paise > 0
    AND amount_paise <= GREATEST(
      COALESCE(
        (SELECT SUM(o.seller_earning_paise) FROM store_orders o
          WHERE o.seller_id = auth.uid()::text AND o.status = 'paid'),
        0
      )
      - COALESCE(
        -- FIX: was `WHERE ... AND p.status = 'pending'` — now counts every
        -- existing payout row for this seller (pending AND already-paid),
        -- so a settled payout can never be claimed again.
        (SELECT SUM(p.amount_paise) FROM store_payouts p
          WHERE p.seller_id = auth.uid()::text),
        0
      ),
      0
    )
  );

NOTIFY pgrst, 'reload schema';

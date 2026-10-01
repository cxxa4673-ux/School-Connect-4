-- ============================================================================
-- 20261001110000 — Reassert the STORE PAYOUT double-claim guard
--
-- `20260930100000` was accidentally assigned to both this guard and the NEET
-- PYQ catalog migration. Supabase records only the numeric prefix, so a project
-- that applied the catalog first has that version in its history and correctly
-- skips the original payout file after the filename collision is repaired.
--
-- Apply the policy again under a distinct migration version so every affected
-- deployment gets the security fix. This includes the later pending-status
-- restriction from 20260930130000, so it cannot weaken the current policy.
-- Safe to run where the original guard was already applied.
-- ============================================================================

DROP POLICY IF EXISTS "sp_insert_own" ON public.store_payouts;
CREATE POLICY "sp_insert_own" ON public.store_payouts FOR INSERT
  TO authenticated
  WITH CHECK (
    seller_id = auth.uid()::text
    AND amount_paise > 0
    AND status = 'pending'
    AND amount_paise <= GREATEST(
      COALESCE(
        (SELECT SUM(o.seller_earning_paise) FROM public.store_orders o
          WHERE o.seller_id = auth.uid()::text AND o.status = 'paid'),
        0
      )
      - COALESCE(
        (SELECT SUM(p.amount_paise) FROM public.store_payouts p
          WHERE p.seller_id = auth.uid()::text),
        0
      ),
      0
    )
  );

NOTIFY pgrst, 'reload schema';

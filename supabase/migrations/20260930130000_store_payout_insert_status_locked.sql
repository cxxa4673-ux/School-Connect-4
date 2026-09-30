-- ============================================================================
-- 20260930130000 — store_payouts: naya payout hamesha 'pending' se hi shuru
-- ============================================================================
--
-- BUG: `sp_insert_own` (035, 20260930100000 se patch hui) kabhi bhi `status`
-- column ki value check nahi karti thi. 038 ne `authenticated` se
-- store_payouts par UPDATE poori tarah revoke kar diya hai — matlab ek baar
-- row ban jaaye to seller use kabhi khud badal nahi sakta. Isliye INSERT hi
-- WAHID mauka hai jab status set hota hai, aur seller seedha
--
--   INSERT INTO store_payouts (id, seller_id, amount_paise, status)
--   VALUES ('p_x', '<khud>', <cap ke andar>, 'paid')
--
-- chala kar apna payout record HAMESHA KE LIYE 'paid' (settled) declare kar
-- sakta tha — bina platform ne kabhi asli paisa bheje. `availableForPayout`
-- ke hisaab se wo kamai turant "khatam ho chuki" maani jaati (claimed sum me
-- gin jaati), matlab admin ka settlement-tracking record hamesha ke liye
-- galat ho jaata (seller ko kabhi pata nahi chalta ki uska paisa asal me
-- pending hi reh gaya — server-side koi asli bank transfer trigger nahi hai,
-- isliye ye seller ke apne fayde me nahi par record-integrity ke liye galat
-- hai, aur admin ka payout-tracking process ispar bharosa karta hai).
--
-- FIX: naya payout hamesha `status = 'pending'` se hi ban sakta hai. Sirf
-- service_role (platform ka settlement process) use baad me 'paid' kar
-- sakta hai.
--
-- SAFE TO RUN ANYTIME: DROP POLICY IF EXISTS + CREATE POLICY, idempotent.
-- ============================================================================

DROP POLICY IF EXISTS "sp_insert_own" ON store_payouts;
CREATE POLICY "sp_insert_own" ON store_payouts FOR INSERT
  TO authenticated
  WITH CHECK (
    seller_id = auth.uid()::text
    AND amount_paise > 0
    -- NEW (20260930130000) — sirf platform (service_role) kisi payout ko
    -- 'paid' bana sakta hai, seller khud INSERT ke waqt bhi nahi.
    AND status = 'pending'
    AND amount_paise <= GREATEST(
      COALESCE(
        (SELECT SUM(o.seller_earning_paise) FROM store_orders o
          WHERE o.seller_id = auth.uid()::text AND o.status = 'paid'),
        0
      )
      - COALESCE(
        (SELECT SUM(p.amount_paise) FROM store_payouts p
          WHERE p.seller_id = auth.uid()::text),
        0
      ),
      0
    )
  );

NOTIFY pgrst, 'reload schema';

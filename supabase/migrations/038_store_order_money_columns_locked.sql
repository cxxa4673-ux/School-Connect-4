-- ============================================================================
-- 038 — Order ke paise wale columns browser se badle na ja sakein
--
-- WHY
-- ---
-- 035 ne payout claim par sahi pehra lagaya: seller utna hi maang sakta hai
-- jitni uski asli kamai hai —
--
--   amount_paise <= SUM(paid orders.seller_earning_paise) - pending claims
--
-- Lekin usi migration ki `so_update_seller` policy seller ko apne order ki
-- POORI row update karne deti hai. Matlab pehra ek line se hat jata tha:
--
--   UPDATE store_orders SET seller_earning_paise = 9999999 WHERE id = '…';
--   INSERT INTO store_payouts …  -- ab "asli kamai" 99,999.99 rupaye hai
--
-- (PGlite par reproduce kiya gaya — dono statements chal jate the.) Isi tarah
-- seller `amount_paise` / `platform_fee_paise` badal kar platform commission
-- bhi mita sakta tha, aur buyer_id badal kar order kisi aur ke naam kar sakta
-- tha.
--
-- WHAT
-- ----
-- RLS row chunti hai, column nahi. Column-level pehra GRANT se lagta hai
-- (wahi tareeka migration 004 `questions` par istemal karti hai): table-level
-- UPDATE le lo, aur sirf wahi columns wapas do jo offline settlement ke liye
-- chahiye — status, gateway, gateway_payment_id, updated_at.
--
-- INSERT par koi asar nahi (buyer apna order pehle jaisa hi banata hai, aur
-- `so_insert_buyer` abhi bhi 'paid' rokti hai), SELECT par koi asar nahi, aur
-- service_role (dono server routes) poori tarah aazad rehta hai — isi liye
-- gateway verify / mark-paid wahan se chalte hain.
--
-- SAFE TO RUN ANYTIME: sirf GRANT/REVOKE, idempotent, data ko haath nahi lagta.
-- ============================================================================

REVOKE UPDATE ON public.store_orders FROM authenticated;
GRANT UPDATE (status, gateway, gateway_payment_id, updated_at)
  ON public.store_orders TO authenticated;

-- Reviews aur payouts client ke liye insert-only hain (koi UPDATE policy hai hi
-- nahi) — grant bhi wahi kahani bole, taaki koi baad me policy jodte waqt
-- galti se rating/rakam badalne ka rasta na khol de.
REVOKE UPDATE ON public.store_reviews FROM authenticated;
REVOKE UPDATE ON public.store_payouts FROM authenticated;

-- Server routes (service role) par koi rok nahi.
GRANT ALL ON public.store_orders, public.store_reviews, public.store_payouts
  TO service_role;

NOTIFY pgrst, 'reload schema';

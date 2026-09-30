-- ============================================================================
-- 20260930120000 — store_orders.seller_id: item ke ASLI malik se pin (CRITICAL)
-- ============================================================================
--
-- BUG (security, sabse severe is audit me):
--   041_store_order_amount_integrity.sql ne `amount_paise`/`platform_fee_paise`/
--   `seller_earning_paise` ko item ki listed keemat se pin kar diya tha — par
--   `seller_id` (kiski kamai bani) par koi rok nahi thi! `so_insert_buyer`
--   sirf `buyer_id = auth.uid()` check karti thi, `seller_id` column ka
--   koi cross-check hi nahi.
--
--   Matlab koi bhi student, seedha Supabase REST call se (server bypass
--   karke — is app ka URL + anon key client bundle me hi hote hain, RLS hi
--   asli pehra hai), kisi bhi paid book ke liye khud ka order bana sakta tha
--   jisme `seller_id = <apna hi id>` ho (na ki asli author/teacher ka):
--
--     INSERT INTO store_orders (item_id, buyer_id, seller_id, amount_paise,
--       platform_fee_paise, seller_earning_paise, status)
--     VALUES ('itm_teacher_ka_book', 'main', 'main', 29900, 4485, 25415, 'pending')
--
--   Amount/fee/split sab 041 ke hisaab se sahi hone se ye insert ho jaata
--   (item ki asli keemat se match karta tha). Phir wahi student seedha
--   `/api/payments/store/orders/mark-paid` (manual/offline settlement route)
--   call karta — us route ka authorization check tha "caller == order.seller_id
--   YA item.author_id" — aur `order.seller_id` khud attacker ne set kiya tha,
--   isliye check paas ho jaata. Natija:
--
--     * order 'paid' ban jaata — BINA EK RUPAYA DIYE — aur buyer (khud
--       attacker) ko store_content RLS se paid PDF/material turant mil jaata.
--     * `seller_earning_paise` attacker ke apne seller_id par credit ho
--       jaata, jise wo turant payout claim (`sp_insert_own`) me bhi bhuna
--       sakta tha — matlab asli author/teacher ki jagah attacker paisa
--       nikaal sakta tha, jo kabhi bana hi nahi (bina real payment).
--
--   Razorpay wale asli-paisa path ko bhi yahi hit karta: attacker apna
--   khud ka order banata (seller_id=khud), REAL paisa bhi de deta (chhota sa
--   real purchase), aur seller_earning_paise phir bhi asli author ki jagah
--   khud ko milta — matlab asli author ko us bikri ka ek paisa nahi milta.
--
-- FIX
--   `so_insert_buyer` me ek naya cross-check: order ka `seller_id` hamesha
--   item ke LIVE `author_id` (ya, agar wo khaali ho, `seller_id`; dono khaali
--   ho to platform-default `'school-connect'`) ke barabar hona chahiye —
--   bilkul wahi resolution jo client khud karta hai
--   (`item.authorId || item.sellerId || 'school-connect'`, BookStore.tsx).
--
--   src/server/paymentRoutes.ts ka `orderAndAuthorizeSeller` helper bhi isi
--   commit me harden kiya gaya hai (ab order.seller_id ko blindly nahi
--   maanta, item ka LIVE author_id/seller_id dobara nikaalta hai) — taaki
--   is migration se PEHLE ki koi zeher-di-hui row bhi retroactively safe ho
--   jaaye us application-layer check ke through.
--
-- NOTE — yeh migration sirf NAYE inserts ko rokti hai. Agar ye is fix se
-- pehle already exploit ho chuka ho, to production `store_orders` me
-- `seller_id <> COALESCE(NULLIF(author_id,''), NULLIF(seller_id,''),
-- 'school-connect')` (marketplace_items se join) chala kar purani zeher-di
-- hui rows dhoondhna aur unki kamai/payout manually audit karna chahiye.
--
-- SAFE TO RUN ANYTIME: DROP POLICY IF EXISTS + CREATE POLICY, idempotent.
-- ============================================================================

DROP POLICY IF EXISTS "so_insert_buyer" ON store_orders;
CREATE POLICY "so_insert_buyer" ON store_orders FOR INSERT
  TO authenticated
  WITH CHECK (
    buyer_id = auth.uid()::text
    -- Paise kabhi negative nahi, aur platform fee + seller ki kamai
    -- hamesha poori rakam ke barabar (041).
    AND amount_paise >= 0
    AND platform_fee_paise >= 0
    AND seller_earning_paise >= 0
    AND platform_fee_paise + seller_earning_paise = amount_paise
    AND platform_fee_paise = round(amount_paise * sc_platform_fee_pct() / 100.0)
    -- Rakam wahi jo item par likhi hai (free item = 0). (041)
    AND amount_paise = COALESCE(
      (SELECT sc_price_paise(m.price) FROM marketplace_items m WHERE m.id = item_id),
      0
    )
    -- NEW (20260930120000) — kamai jaaye to sirf item ke ASLI malik ke paas,
    -- kisi bhi manmaana seller_id ke paas nahi.
    AND seller_id = COALESCE(
      NULLIF((SELECT m.author_id FROM marketplace_items m WHERE m.id = item_id), ''),
      NULLIF((SELECT m.seller_id FROM marketplace_items m WHERE m.id = item_id), ''),
      'school-connect'
    )
    AND (
      status IN ('pending', 'created')
      -- 'paid' sirf tab jab item waqai free hai (amount upar pin ho chuka).
      OR (status = 'paid' AND amount_paise = 0)
    )
  );

NOTIFY pgrst, 'reload schema';

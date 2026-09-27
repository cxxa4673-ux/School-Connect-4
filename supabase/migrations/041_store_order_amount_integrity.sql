-- ============================================================================
-- 041_store_order_amount_integrity.sql
-- ============================================================================
-- Order ki rakam aur uska fee-split browser se gadha na ja sake.
--
-- PROBLEM 1 — buyer khud order ki rakam aur split likh raha tha.
--   `so_insert_buyer` (035) sirf yeh dekhti thi ki buyer apna hi order bana
--   raha hai aur status 'paid' na ho. Paise ke teen columns par koi rok nahi
--   thi, isliye browser console se yeh teeno chal jate the (asli engine par
--   verify kiya):
--       amount 29900, platform_fee 0,   seller_earning 29900   -- platform fee gayab
--       amount 29900, platform_fee 0,   seller_earning 299000  -- kamai 10 guna
--       amount -100,  platform_fee 0,   seller_earning -100    -- negative order
--   Seller apne order ka status 'paid' kar sakta hai (offline settle), aur
--   payout ki limit "paid orders ki seller_earning" se banti hai -- yaani
--   yeh gadhi hui kamai seedha payout claim me badal jati thi.
--
-- PROBLEM 2 — `sc_price_paise()` ka naam paise kehta tha, lauta rupaye raha tha.
--   Purana version sirf non-digit hata deta tha: '₹299' -> 299 (jabki asli
--   299 rupaye = 29900 paise). App dono jagah (src/types.store.ts
--   `parsePriceToPaise`, src/server/paymentRoutes.ts `priceToPaise`) x100
--   karti hai. Ab tak yeh farq chhupa raha kyunki function sirf "free hai ya
--   nahi" ke liye use hota tha (0 dono me 0), par is migration ko asli keemat
--   chahiye -- aur agla banda ise kisi aur jagah use karta to 100 guna kam
--   paisa charge hota.
--
-- FIX
--   a) `sc_price_paise` ab TS wale parser ka hubahu jodidar hai
--      (digits + dashamlav -> numeric -> x100, kachra -> 0).
--   b) `so_insert_buyer` me paise ke rules: non-negative, fee + earning =
--      amount, aur amount = item ki listed keemat.
--   c) Table-level CHECK (NOT VALID, taki purani rows deploy na roke) --
--      seller/offline settle ke raste bhi split ko tod na sakein.
--
-- Idempotent. Baar-baar chalana safe hai.

-- a0) Platform commission ek hi jagah se: TS ka `PLATFORM_FEE_PCT`
--     (src/types.store.ts) aur yeh function hamesha barabar hone chahiye --
--     `scripts/check-store-migrations.mjs` dono ko padh kar milata hai. Iske
--     bina buyer fee = 0 bhej kar platform ka poora commission seller ko gift
--     kar sakta tha (split ka jod to phir bhi sahi rehta tha).
CREATE OR REPLACE FUNCTION sc_platform_fee_pct() RETURNS integer
LANGUAGE sql IMMUTABLE AS $$ SELECT 15 $$;

-- a) Rupaye label -> asli paise.
CREATE OR REPLACE FUNCTION sc_price_paise(p text) RETURNS integer
LANGUAGE sql IMMUTABLE AS $$
  WITH parsed AS (
    SELECT
      lower(btrim(coalesce(p, ''))) AS raw,
      regexp_replace(lower(btrim(coalesce(p, ''))), '[^0-9.]', '', 'g') AS digits
  )
  SELECT CASE
    WHEN raw IN ('', 'free', '0') THEN 0
    -- '1.2.3' jaisa kachra: TS me Number() NaN deta hai, yahan 0.
    WHEN digits !~ '^[0-9]*\.?[0-9]+$' THEN 0
    WHEN digits::numeric <= 0 THEN 0
    ELSE LEAST(round(digits::numeric * 100), 2147483647)::integer
  END
  FROM parsed;
$$;

-- b) Buyer ka insert: apna order, asli keemat, seedha split.
DROP POLICY IF EXISTS "so_insert_buyer" ON store_orders;
CREATE POLICY "so_insert_buyer" ON store_orders FOR INSERT
  TO authenticated
  WITH CHECK (
    buyer_id = auth.uid()::text
    -- Paise kabhi negative nahi, aur platform fee + seller ki kamai
    -- hamesha poori rakam ke barabar.
    AND amount_paise >= 0
    AND platform_fee_paise >= 0
    AND seller_earning_paise >= 0
    AND platform_fee_paise + seller_earning_paise = amount_paise
    -- ...aur fee wahi jo app leti hai (round(amount * pct / 100)) --
    -- warna buyer fee 0 bhej kar platform ka commission seller ko de deta.
    AND platform_fee_paise = round(amount_paise * sc_platform_fee_pct() / 100.0)
    -- Rakam wahi jo item par likhi hai (free item = 0).
    AND amount_paise = COALESCE(
      (SELECT sc_price_paise(m.price) FROM marketplace_items m WHERE m.id = item_id),
      0
    )
    AND (
      status IN ('pending', 'created')
      -- 'paid' sirf tab jab item waqai free hai (amount upar pin ho chuka).
      OR (status = 'paid' AND amount_paise = 0)
    )
  );

-- c) Wahi ganit table par bhi, har raste ke liye. NOT VALID: purani rows
--    check nahi hotin (deploy kabhi fail na ho), nayi/badli hui rows hoti hain.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'store_orders_money_split_chk'
      AND conrelid = 'public.store_orders'::regclass
  ) THEN
    ALTER TABLE public.store_orders
      ADD CONSTRAINT store_orders_money_split_chk
      CHECK (
        amount_paise >= 0
        AND platform_fee_paise >= 0
        AND seller_earning_paise >= 0
        AND platform_fee_paise + seller_earning_paise = amount_paise
      ) NOT VALID;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';

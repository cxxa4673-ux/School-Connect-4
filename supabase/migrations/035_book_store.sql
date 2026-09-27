-- ============================================================================
-- 035 — BOOK STORE tables (orders → entitlement → reviews → payouts)
--
-- WHY THIS FILE EXISTS (drift fix, 2026-09-26)
-- --------------------------------------------
-- The Book Store shipped on 2026-09-24 (+ the paid-content lockdown on
-- 2026-09-25) but its schema was written ONLY into
-- `supabase/dashboard_setup.sql`. The migrations folder never got a file, so
-- every project that upgrades by applying migrations has NO `store_orders`,
-- `store_reviews`, `store_payouts` or `store_content` table:
--
--   * buying a book -> PostgREST 404 (`relation "store_orders" does not exist`)
--   * seller panel earnings/payout claim -> always empty
--   * paid material URL -> nowhere to store it, so `store_content` reads fail
--   * `/api/payments/razorpay/verify` and the seller "mark paid" route (both
--     service-role writers in src/server/paymentRoutes.ts) -> 502
--
-- `npm run check:schema` reported all four tables as MISSING ENTIRELY. This
-- file is a verbatim copy of the block already present in dashboard_setup.sql,
-- so a migrated project and a freshly set-up project end up identical.
--
-- SAFE TO RUN ANYTIME: CREATE TABLE IF NOT EXISTS / DROP POLICY IF EXISTS
-- before every CREATE POLICY / CREATE OR REPLACE FUNCTION — fully idempotent.
--
-- DEPENDS ON: 006 (marketplace_items), 034 (seller_id, school_id, audience,
-- total_ratings columns that the policies and the rating trigger read).
-- ============================================================================
-- (student ko access) → review (sirf kharidne wala rating de sakta hai) →
-- payout (seller ki earning, platform commission ke baad).
--
-- Gateway abhi manual/offline hai (UPI/cash par seller panel se "Payment
-- received" mark). Jab Razorpay/Stripe add hoga to sirf `gateway`/
-- `gateway_order_id`/`gateway_payment_id` bharne honge — table same rahegi.
-- ============================================================================

CREATE TABLE IF NOT EXISTS store_orders (
  id text PRIMARY KEY,
  item_id text NOT NULL,
  item_title text DEFAULT '',
  buyer_id text NOT NULL,
  buyer_name text DEFAULT '',
  seller_id text NOT NULL,
  amount_paise integer NOT NULL DEFAULT 0,
  currency text DEFAULT 'INR',
  status text NOT NULL DEFAULT 'pending',
  gateway text DEFAULT 'manual',
  gateway_order_id text,
  gateway_payment_id text,
  platform_fee_paise integer NOT NULL DEFAULT 0,
  seller_earning_paise integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Purane projects par bhi columns add ho jayein (idempotent).
ALTER TABLE store_orders ADD COLUMN IF NOT EXISTS item_title text DEFAULT '';
ALTER TABLE store_orders ADD COLUMN IF NOT EXISTS buyer_name text DEFAULT '';
ALTER TABLE store_orders ADD COLUMN IF NOT EXISTS currency text DEFAULT 'INR';
ALTER TABLE store_orders ADD COLUMN IF NOT EXISTS status text DEFAULT 'pending';
ALTER TABLE store_orders ADD COLUMN IF NOT EXISTS gateway text DEFAULT 'manual';
ALTER TABLE store_orders ADD COLUMN IF NOT EXISTS gateway_order_id text;
ALTER TABLE store_orders ADD COLUMN IF NOT EXISTS gateway_payment_id text;
ALTER TABLE store_orders ADD COLUMN IF NOT EXISTS platform_fee_paise integer DEFAULT 0;
ALTER TABLE store_orders ADD COLUMN IF NOT EXISTS seller_earning_paise integer DEFAULT 0;
ALTER TABLE store_orders ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

CREATE INDEX IF NOT EXISTS store_orders_buyer_idx ON store_orders (buyer_id);
CREATE INDEX IF NOT EXISTS store_orders_seller_idx ON store_orders (seller_id);
CREATE INDEX IF NOT EXISTS store_orders_item_idx ON store_orders (item_id);

CREATE TABLE IF NOT EXISTS store_reviews (
  id text PRIMARY KEY,
  item_id text NOT NULL,
  order_id text NOT NULL,
  user_id text NOT NULL,
  user_name text DEFAULT '',
  rating integer NOT NULL DEFAULT 5,
  text text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE store_reviews ADD COLUMN IF NOT EXISTS user_name text DEFAULT '';
ALTER TABLE store_reviews ADD COLUMN IF NOT EXISTS text text;

CREATE INDEX IF NOT EXISTS store_reviews_item_idx ON store_reviews (item_id);

CREATE TABLE IF NOT EXISTS store_payouts (
  id text PRIMARY KEY,
  seller_id text NOT NULL,
  amount_paise integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending',
  period_from timestamptz,
  period_to timestamptz,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS store_payouts_seller_idx ON store_payouts (seller_id);

ALTER TABLE store_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_payouts ENABLE ROW LEVEL SECURITY;

-- Price text se "free hai ya nahi" — sirf isi faisle ke liye (₹299 -> 299,
-- 'Free'/'' -> 0). Rupaye-paise ka poora hisaab app me integer paise me hota
-- hai; ye function sirf itna batata hai ki item free hai ya paid.
CREATE OR REPLACE FUNCTION sc_price_paise(p text) RETURNS integer
LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN p IS NULL THEN 0
    WHEN lower(btrim(p)) IN ('', 'free', '0', '₹0', 'rs 0', 'rs.0') THEN 0
    ELSE COALESCE(
      NULLIF(regexp_replace(p, '[^0-9]', '', 'g'), '')::bigint,
      0
    )::integer
  END;
$$;

-- Orders: sirf apne (buyer) ya apni bikri (seller) dikhte hain.
DROP POLICY IF EXISTS "so_select_own" ON store_orders;
CREATE POLICY "so_select_own" ON store_orders FOR SELECT
  TO authenticated USING (buyer_id = auth.uid()::text OR seller_id = auth.uid()::text);

-- SECURITY (2026-09-25): buyer join kar sakta hai, par **paid khud nahi bana
-- sakta**. Pehle insert me sirf buyer_id check hota tha aur update me buyer ko
-- chhoot thi — matlab student browser console se apna order 'paid' kar leta aur
-- usko bina paise ke book mil jati (+ seller ki kamai jhoothi ban jati).
-- Ab: client sirf 'pending'/'created' order bana sakta hai; 'paid' sirf tab
-- jab item waqai free ho (price 0/Free). Baaki 'paid' sirf server (service
-- role) se ya seller ke offline settle se aata hai.
DROP POLICY IF EXISTS "so_insert_buyer" ON store_orders;
CREATE POLICY "so_insert_buyer" ON store_orders FOR INSERT
  TO authenticated
  WITH CHECK (
    buyer_id = auth.uid()::text
    AND (
      status IN ('pending', 'created')
      OR (
        status = 'paid'
        AND amount_paise = 0
        AND COALESCE(
          (SELECT sc_price_paise(m.price) FROM marketplace_items m WHERE m.id = item_id),
          0
        ) = 0
      )
    )
  );

-- Status update sirf bechne wale ka haq hai (offline/UPI settle, ya cancel).
-- Buyer ki taraf ka 'paid' server route se hota hai: gateway verify
-- (/api/payments/razorpay/verify) ya seller ka mark-paid — dono service role
-- se likhte hain, isliye buyer ko UPDATE ki zarurat hi nahi.
DROP POLICY IF EXISTS "so_update_parties" ON store_orders;
DROP POLICY IF EXISTS "so_update_seller" ON store_orders;
CREATE POLICY "so_update_seller" ON store_orders FOR UPDATE
  TO authenticated USING (seller_id = auth.uid()::text)
  WITH CHECK (seller_id = auth.uid()::text);

-- Reviews: sab padh sakte hain (store par rating dikhti hai), par likhne ke
-- liye us item ka **paid order** hona chahiye — warna koi bhi kisi bhi book par
-- jhoothi 1-star/5-star barsa sakta tha (fake rating + review bombing).
DROP POLICY IF EXISTS "sr_select_all" ON store_reviews;
CREATE POLICY "sr_select_all" ON store_reviews FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "sr_insert_own" ON store_reviews;
CREATE POLICY "sr_insert_own" ON store_reviews FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()::text
    AND EXISTS (
      SELECT 1 FROM store_orders o
      WHERE o.item_id = store_reviews.item_id
        AND o.buyer_id = auth.uid()::text
        AND o.status = 'paid'
    )
  );

-- Item par average rating + kitni ratings — ye aggregate server par banta hai
-- (neeche trigger), client se nahi likha jata. Isse koi author apni hi rating
-- badha kar nahi dikha sakta.
CREATE OR REPLACE FUNCTION sc_sync_item_rating() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  target text := COALESCE(NEW.item_id, OLD.item_id);
BEGIN
  UPDATE marketplace_items m
     SET rating = COALESCE(
           (SELECT ROUND(AVG(r.rating)::numeric, 2) FROM store_reviews r WHERE r.item_id = target),
           0
         ),
         total_ratings = (SELECT COUNT(*)::integer FROM store_reviews r WHERE r.item_id = target)
   WHERE m.id = target;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_store_reviews_sync ON store_reviews;
CREATE TRIGGER trg_store_reviews_sync
  AFTER INSERT OR UPDATE OR DELETE ON store_reviews
  FOR EACH ROW EXECUTE FUNCTION sc_sync_item_rating();

-- ---------------------------------------------------------------------------
-- PAID/SCHOOL CONTENT (2026-09-25) — file ka asli URL yahan rehta hai.
--
-- Pehle paid book ka PDF link `marketplace_items.url` me tha, aur wo row har
-- signed-in user ko dikhti hai (store catalog) — matlab bina kharide bhi link
-- mil jata tha. Ab paid material ka URL is table me hai, aur RLS sirf unhe
-- deta hai jinhone kharida, ya jinka wo material hai, ya us school ka ho.
-- FREE items ka URL listing me hi rehta hai (use chhupane ka koi matlab nahi).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS store_content (
  item_id text PRIMARY KEY,
  url text NOT NULL,
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE store_content ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sc_select_entitled" ON store_content;
CREATE POLICY "sc_select_entitled" ON store_content FOR SELECT
  TO authenticated USING (
    -- Kharidne wala (paise de chuka)
    EXISTS (
      SELECT 1 FROM store_orders o
      WHERE o.item_id = store_content.item_id
        AND o.buyer_id = auth.uid()::text
        AND o.status = 'paid'
    )
    -- Ya material jiska hai (author / seller)
    OR EXISTS (
      SELECT 1 FROM marketplace_items m
      WHERE m.id = store_content.item_id
        AND (m.author_id = auth.uid()::text OR m.seller_id = auth.uid()::text)
    )
    -- Ya us school ka (school-scoped material)
    OR EXISTS (
      SELECT 1 FROM marketplace_items m
      WHERE m.id = store_content.item_id
        AND m.audience = 'school'
        AND m.school_id IS NOT NULL
        AND m.school_id = (SELECT p.institution_id FROM profiles p WHERE p.id = auth.uid()::text)
    )
  );

DROP POLICY IF EXISTS "sc_insert_author" ON store_content;
CREATE POLICY "sc_insert_author" ON store_content FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (
      SELECT 1 FROM marketplace_items m
      WHERE m.id = store_content.item_id
        AND (m.author_id = auth.uid()::text OR m.seller_id = auth.uid()::text)
    )
  );

DROP POLICY IF EXISTS "sc_update_author" ON store_content;
CREATE POLICY "sc_update_author" ON store_content FOR UPDATE
  TO authenticated USING (
    EXISTS (
      SELECT 1 FROM marketplace_items m
      WHERE m.id = store_content.item_id
        AND (m.author_id = auth.uid()::text OR m.seller_id = auth.uid()::text)
    )
  ) WITH CHECK (
    EXISTS (
      SELECT 1 FROM marketplace_items m
      WHERE m.id = store_content.item_id
        AND (m.author_id = auth.uid()::text OR m.seller_id = auth.uid()::text)
    )
  );

DROP POLICY IF EXISTS "sc_delete_author" ON store_content;
CREATE POLICY "sc_delete_author" ON store_content FOR DELETE
  TO authenticated USING (
    EXISTS (
      SELECT 1 FROM marketplace_items m
      WHERE m.id = store_content.item_id
        AND (m.author_id = auth.uid()::text OR m.seller_id = auth.uid()::text)
    )
  );

-- Payouts: seller apna record dekh sakta hai; banata admin/payout process hai.
DROP POLICY IF EXISTS "sp_select_own" ON store_payouts;
CREATE POLICY "sp_select_own" ON store_payouts FOR SELECT
  TO authenticated USING (seller_id = auth.uid()::text);

-- Claim sirf apni asli kamai tak: paid orders ki earning minus jo pending
-- claims ho chuki hain. Pehle koi bhi seller manmaani rakam claim kar sakta tha
-- (chahe ek bhi book na biki ho).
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
        (SELECT SUM(p.amount_paise) FROM store_payouts p
          WHERE p.seller_id = auth.uid()::text AND p.status = 'pending'),
        0
      ),
      0
    )
  );

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- APPLY_STORE_NOW.sql — live project me Book Store + Library chalu karne ka
-- EK-HI kadam (2026-09-26)
-- ============================================================================
--
-- KAB chalayein: jab `npm run check:schema` bole
--     ❌ storeOrders -> store_orders: TABLE MISSING ENTIRELY
--     ❌ marketplaceItems -> marketplace_items: 9 column(s) missing
-- Yaani 034 / 035 is project par abhi tak run nahi hui.
--
-- KYUN zaroorat padi: Book Store (2026-09-24) aur paid-content lockdown
-- (2026-09-25) ki SQL sirf `dashboard_setup.sql` me likhi gayi thi, migration
-- file banai hi nahi gayi thi. Naya project theek chalta tha, par har PURANE
-- project me ye tables/columns the hi nahi — aur `dataService` missing column
-- ko chupchap drop karke retry karta hai, isliye UI "chalta hua" dikhta tha
-- aur cloud me kuch save nahi hota tha:
--     * "Publish to Store" kabhi stick nahi hota (store_visible/approval_status)
--     * book kharidna -> store_orders missing -> order cloud par jata hi nahi
--     * seller panel ki kamai/payout hamesha khali
--     * paid PDF ka URL rakhne ki jagah (store_content) hi nahi
--
-- KAISE chalayein (2 minute):
--   1. Supabase dashboard -> apna project -> SQL Editor -> New query
--   2. Is file ka POORA content copy karke paste karo
--   3. Run (Ctrl/Cmd + Enter)
--   4. Niche 'VERIFY' wali query ka output dekho — har row ka got = expected
--   5. Terminal me: npm run check:schema  -> sab CLEAN aana chahiye
--
-- Idempotent hai: dobara chalane se kuch nahi bigadta.
--
-- Ye file = supabase/migrations/034_library_store_metadata.sql
--         + supabase/migrations/035_book_store.sql
--         + supabase/migrations/036_exam_class_options_admin_only.sql
--           (036 optional-but-recommended: global exam/class catalogue sirf
--            institution_admin likh sake — 029 ne _staff policies chhod di thi)
-- ============================================================================


-- ============================================================================
-- FILE: 034_library_store_metadata.sql
-- ============================================================================
-- Library (2026-09-24): class -> subject -> chapter browse + school scoping.
-- Purani rows chalti rahengi (sab nullable, default global audience).
-- NOTE: subject/description/topics/sections are already added by 033 for
-- projects that ran it; IF NOT EXISTS keeps this file safe in both orders.
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS subject text;
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS topics jsonb;
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS sections jsonb;
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS is_bundled boolean DEFAULT false;
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS class_level text;
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS chapter text;
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS chapter_number integer;
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS audience text DEFAULT 'global';
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS school_id text;

-- Book Store (2026-09-24): global visibility + publish checklist + rating count.
-- Purane rows safe: kuch bhi nullable/default hai.
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS total_ratings integer DEFAULT 0;
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS store_visible boolean DEFAULT false;
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS approval_status text DEFAULT 'draft';
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS seller_id text;

-- Store catalog query: "har wo item jo store me dikhni chahiye aur approved hai".
CREATE INDEX IF NOT EXISTS idx_marketplace_store_visible
  ON marketplace_items (store_visible, approval_status);
-- Library query: school-scoped material.
CREATE INDEX IF NOT EXISTS idx_marketplace_school
  ON marketplace_items (school_id, class_level);
-- Seller panel: "meri bikri wali books".
CREATE INDEX IF NOT EXISTS idx_marketplace_seller
  ON marketplace_items (seller_id);

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 035_book_store.sql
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
  TO authenticated USING (buyer_id = (select auth.uid())::text OR seller_id = (select auth.uid())::text);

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
    buyer_id = (select auth.uid())::text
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
  TO authenticated USING (seller_id = (select auth.uid())::text)
  WITH CHECK (seller_id = (select auth.uid())::text);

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
    user_id = (select auth.uid())::text
    AND EXISTS (
      SELECT 1 FROM store_orders o
      WHERE o.item_id = store_reviews.item_id
        AND o.buyer_id = (select auth.uid())::text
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
        AND o.buyer_id = (select auth.uid())::text
        AND o.status = 'paid'
    )
    -- Ya material jiska hai (author / seller)
    OR EXISTS (
      SELECT 1 FROM marketplace_items m
      WHERE m.id = store_content.item_id
        AND (m.author_id = (select auth.uid())::text OR m.seller_id = (select auth.uid())::text)
    )
    -- Ya us school ka (school-scoped material)
    OR EXISTS (
      SELECT 1 FROM marketplace_items m
      WHERE m.id = store_content.item_id
        AND m.audience = 'school'
        AND m.school_id IS NOT NULL
        AND m.school_id = (SELECT p.institution_id FROM profiles p WHERE p.id = (select auth.uid())::text)
    )
  );

DROP POLICY IF EXISTS "sc_insert_author" ON store_content;
CREATE POLICY "sc_insert_author" ON store_content FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (
      SELECT 1 FROM marketplace_items m
      WHERE m.id = store_content.item_id
        AND (m.author_id = (select auth.uid())::text OR m.seller_id = (select auth.uid())::text)
    )
  );

DROP POLICY IF EXISTS "sc_update_author" ON store_content;
CREATE POLICY "sc_update_author" ON store_content FOR UPDATE
  TO authenticated USING (
    EXISTS (
      SELECT 1 FROM marketplace_items m
      WHERE m.id = store_content.item_id
        AND (m.author_id = (select auth.uid())::text OR m.seller_id = (select auth.uid())::text)
    )
  ) WITH CHECK (
    EXISTS (
      SELECT 1 FROM marketplace_items m
      WHERE m.id = store_content.item_id
        AND (m.author_id = (select auth.uid())::text OR m.seller_id = (select auth.uid())::text)
    )
  );

DROP POLICY IF EXISTS "sc_delete_author" ON store_content;
CREATE POLICY "sc_delete_author" ON store_content FOR DELETE
  TO authenticated USING (
    EXISTS (
      SELECT 1 FROM marketplace_items m
      WHERE m.id = store_content.item_id
        AND (m.author_id = (select auth.uid())::text OR m.seller_id = (select auth.uid())::text)
    )
  );

-- Payouts: seller apna record dekh sakta hai; banata admin/payout process hai.
DROP POLICY IF EXISTS "sp_select_own" ON store_payouts;
CREATE POLICY "sp_select_own" ON store_payouts FOR SELECT
  TO authenticated USING (seller_id = (select auth.uid())::text);

-- Claim sirf apni asli kamai tak: paid orders ki earning minus jo pending
-- claims ho chuki hain. Pehle koi bhi seller manmaani rakam claim kar sakta tha
-- (chahe ek bhi book na biki ho).
DROP POLICY IF EXISTS "sp_insert_own" ON store_payouts;
CREATE POLICY "sp_insert_own" ON store_payouts FOR INSERT
  TO authenticated
  WITH CHECK (
    seller_id = (select auth.uid())::text
    AND amount_paise > 0
    AND amount_paise <= GREATEST(
      COALESCE(
        (SELECT SUM(o.seller_earning_paise) FROM store_orders o
          WHERE o.seller_id = (select auth.uid())::text AND o.status = 'paid'),
        0
      )
      - COALESCE(
        -- FIX (20260930100000): pehle sirf 'pending' payouts subtract hote
        -- the, isliye ek baar payout 'paid'/settle ho jaane ke baad seller
        -- wahi kamai dobara claim kar sakta tha (double-payout). Ab har
        -- status ka apna payout row count hota hai.
        (SELECT SUM(p.amount_paise) FROM store_payouts p
          WHERE p.seller_id = (select auth.uid())::text),
        0
      ),
      0
    )
  );

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 036_exam_class_options_admin_only.sql  (skip karo agar 029 nahi chali)
-- ============================================================================
-- NOTE: ye block `public.is_institution_admin()` maangta hai, jo migration 029
-- banati hai. Agar 029 nahi chali to niche wala DO block usko bana dega.
DO $$
BEGIN
  IF to_regprocedure('public.is_institution_admin()') IS NULL THEN
    CREATE FUNCTION public.is_institution_admin()
    RETURNS boolean LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public
    AS $fn$
      SELECT EXISTS (
        SELECT 1 FROM public.profiles p
         WHERE p.id = (SELECT auth.uid())::text AND p.role = 'institution_admin'
      );
    $fn$;
    REVOKE ALL ON FUNCTION public.is_institution_admin() FROM PUBLIC;
    REVOKE ALL ON FUNCTION public.is_institution_admin() FROM anon;
    GRANT EXECUTE ON FUNCTION public.is_institution_admin() TO authenticated;
  END IF;
END;
$$;

DROP POLICY IF EXISTS "eo_insert_staff" ON exam_options;
DROP POLICY IF EXISTS "eo_update_staff" ON exam_options;
DROP POLICY IF EXISTS "eo_delete_staff" ON exam_options;

DROP POLICY IF EXISTS "co_insert_staff" ON class_options;
DROP POLICY IF EXISTS "co_update_staff" ON class_options;
DROP POLICY IF EXISTS "co_delete_staff" ON class_options;

-- 029 created these; re-assert them so a project that somehow applied 022
-- AFTER 029 (out-of-order dashboard paste) still ends up admin-only.
DROP POLICY IF EXISTS "eo_insert_admin" ON exam_options;
CREATE POLICY "eo_insert_admin" ON exam_options
  FOR INSERT TO authenticated
  WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "eo_update_admin" ON exam_options;
CREATE POLICY "eo_update_admin" ON exam_options
  FOR UPDATE TO authenticated
  USING (public.is_institution_admin())
  WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "eo_delete_admin" ON exam_options;
CREATE POLICY "eo_delete_admin" ON exam_options
  FOR DELETE TO authenticated
  USING (public.is_institution_admin());

DROP POLICY IF EXISTS "co_insert_admin" ON class_options;
CREATE POLICY "co_insert_admin" ON class_options
  FOR INSERT TO authenticated
  WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "co_update_admin" ON class_options;
CREATE POLICY "co_update_admin" ON class_options
  FOR UPDATE TO authenticated
  USING (public.is_institution_admin())
  WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "co_delete_admin" ON class_options;
CREATE POLICY "co_delete_admin" ON class_options
  FOR DELETE TO authenticated
  USING (public.is_institution_admin());

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- VERIFY — Run ke baad niche wali query ka output dekho.
-- Har row ka `expected` / `got` milna chahiye, warna kuch adhoora rah gaya.
-- ============================================================================
SELECT 'cols: store_orders' AS thing,
  (SELECT count(*) FROM information_schema.columns
     WHERE table_schema='public' AND table_name='store_orders')::text AS got,
  '16' AS expected
UNION ALL SELECT 'cols: store_reviews',
  (SELECT count(*) FROM information_schema.columns
     WHERE table_schema='public' AND table_name='store_reviews')::text, '8'
UNION ALL SELECT 'cols: store_payouts',
  (SELECT count(*) FROM information_schema.columns
     WHERE table_schema='public' AND table_name='store_payouts')::text, '7'
UNION ALL SELECT 'cols: store_content',
  (SELECT count(*) FROM information_schema.columns
     WHERE table_schema='public' AND table_name='store_content')::text, '3'
UNION ALL SELECT 'marketplace_items: store columns',
  (SELECT count(*) FROM information_schema.columns
     WHERE table_schema='public' AND table_name='marketplace_items'
       AND column_name IN ('is_bundled','class_level','chapter','chapter_number',
                           'school_id','total_ratings','store_visible',
                           'approval_status','seller_id'))::text, '9'
UNION ALL SELECT 'rls: store_orders',
  (SELECT rowsecurity::text FROM pg_tables WHERE schemaname='public' AND tablename='store_orders'), 'true'
UNION ALL SELECT 'rls: store_reviews',
  (SELECT rowsecurity::text FROM pg_tables WHERE schemaname='public' AND tablename='store_reviews'), 'true'
UNION ALL SELECT 'rls: store_payouts',
  (SELECT rowsecurity::text FROM pg_tables WHERE schemaname='public' AND tablename='store_payouts'), 'true'
UNION ALL SELECT 'rls: store_content',
  (SELECT rowsecurity::text FROM pg_tables WHERE schemaname='public' AND tablename='store_content'), 'true'
UNION ALL SELECT 'trigger: rating sync',
  (SELECT count(*)::text FROM pg_trigger WHERE tgname='trg_store_reviews_sync'), '1'
UNION ALL SELECT 'policies: store_orders',
  (SELECT count(*)::text FROM pg_policies WHERE schemaname='public' AND tablename='store_orders'), '3'
UNION ALL SELECT 'exam_options: staff write policies left',
  (SELECT count(*)::text FROM pg_policies
     WHERE schemaname='public' AND tablename='exam_options' AND policyname LIKE '%_staff'), '0'
ORDER BY thing;

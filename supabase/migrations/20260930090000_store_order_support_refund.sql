-- ============================================================================
-- 20260930090000 — STORE ORDER SUPPORT + REFUND columns
--
-- Book Store ka lifecycle ab tak sirf pending -> paid tak jaata tha. Agar
-- buyer complain kare ("paisa diya, access nahi mila") ya seller paisa wapas
-- kare, koi column hi nahi tha isko record karne ke liye — status 'refunded'
-- type me tha, par kabhi kisi ne likha hi nahi.
--
-- Ye migration sirf naye (optional) columns add karti hai `store_orders` par
-- — koi existing column, policy ya table nahi badalti.
--
-- LIKHTA KAUN HAI: sirf server (service role), naye routes
-- (`/store/orders/refund`, `/store/orders/support`,
-- `/store/orders/support/resolve`, `/store/orders/expire` — sab
-- `src/server/paymentRoutes.ts` me). In columns ko jaan-boojh kar
-- `WRITABLE_COLUMNS.storeOrders` (src/services/dataService.ts) me shamil
-- nahi kiya — buyer/seller apna khud ka support/refund status client se
-- seedha nahi likh sakta, sirf guarded server route se.
--
-- SAFE TO RUN ANYTIME: ADD COLUMN IF NOT EXISTS — fully idempotent.
-- ============================================================================

ALTER TABLE store_orders ADD COLUMN IF NOT EXISTS support_status text NOT NULL DEFAULT 'none';
ALTER TABLE store_orders ADD COLUMN IF NOT EXISTS support_note text;
ALTER TABLE store_orders ADD COLUMN IF NOT EXISTS support_resolution text;
ALTER TABLE store_orders ADD COLUMN IF NOT EXISTS refunded_at timestamptz;

-- DB-level guard (service-role routes ke upar ek extra safety net) — sirf
-- jaana-pehchana teen states hi likhe ja sakte hain.
ALTER TABLE store_orders DROP CONSTRAINT IF EXISTS store_orders_support_status_check;
ALTER TABLE store_orders ADD CONSTRAINT store_orders_support_status_check
  CHECK (support_status IN ('none', 'open', 'resolved'));

-- Seller/admin ke "open complaints" dashboard ke liye — chhota index (sirf
-- non-default rows), poori table scan na ho.
CREATE INDEX IF NOT EXISTS store_orders_support_idx
  ON store_orders (support_status) WHERE support_status <> 'none';

NOTIFY pgrst, 'reload schema';

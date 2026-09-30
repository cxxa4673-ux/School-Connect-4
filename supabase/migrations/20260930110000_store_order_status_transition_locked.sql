-- ============================================================================
-- 20260930110000 — store_orders.status: sirf jaani-pehchani transitions
-- ============================================================================
--
-- BUG (security):
--   038_store_order_money_columns_locked.sql ne seller ko sirf 4 columns ka
--   UPDATE diya tha — status, gateway, gateway_payment_id, updated_at — taaki
--   woh amount/buyer/seller_earning jaisi money columns na badal sake. Lekin
--   `status` khud kisi bhi VALUE par jaa sakta tha, kyunki RLS
--   (`so_update_seller`) sirf `seller_id = auth.uid()::text` check karti hai,
--   status ki purani/nayi value ka koi hisaab nahi.
--
--   Matlab seller apne hi order par, seedha Supabase REST call se (server ki
--   `src/server/paymentRoutes.ts` ko bilkul bypass karke — is app ka Supabase
--   URL + anon key client bundle me hi hote hain, RLS hi asli pehra hai), koi
--   bhi transition kar sakta tha:
--
--     * 'paid' -> 'refunded'  seedha, bina `/store/orders/refund` route ke.
--       Razorpay order ke liye ye route asli Razorpay refund API call karta
--       hai (buyer ko paisa wapas); seedha flip karne se sirf status badalta
--       hai, buyer ka access chala jata hai (store_content RLS status='paid'
--       maangti hai) par paisa kabhi wapas nahi jaata — buyer ke saath seedha
--       dhokha, seller ke fayde me.
--     * 'refunded' -> 'paid' wapas — `availableForPayout`/`sp_insert_own`
--       sirf paid orders ki kamai ginte hain, to ye ek refund ho chuki
--       kamai ko DOBARA payout ke liye "asli" bana deta (double-claim, isi
--       tarah ka bug jo 20260930100000 me store_payouts par fix hua).
--     * 'paid' -> 'cancelled' seedha — `/store/orders/cancel` route jaan-
--       boojh kar sirf pending/created order cancel karne deta hai
--       (`not_cancellable`); seedha flip se wahi pehra bypass ho jata.
--     * 'cancelled'/'refunded' -> 'paid' wapas — bina kisi asli payment ke
--       order dobara "successful sale" dikhne lagta (fake bikri, fake rating
--       eligibility bhi — store_reviews insert `status='paid'` maangta hai).
--
-- FIX:
--   BEFORE UPDATE trigger — sirf wahi transitions allow karta hai jo koi bhi
--   `paymentRoutes.ts` route seedha DB me likhta hai (side-effect-free hone
--   ki wajah se hi seller ko GRANT se direct likhne diya gaya tha):
--
--     pending/created -> paid        (offline/UPI "Payment received")
--     pending/created -> cancelled   (seller apna hi unpaid order cancel kare)
--     <same> -> <same>               (sirf gateway/gateway_payment_id/
--                                      updated_at touch karna, status same)
--
--   Baaki har transition (khaaskar kisi bhi cheez ka 'refunded' ban'na, ya
--   'paid'/'refunded'/'cancelled' se wapas kisi aur state me jaana) sirf
--   service_role (server ke guarded, idempotent, race-safe routes) se ho
--   sakta hai — waise hi jaise 039/040 pehle se is app me service_role ko
--   trigger se exempt karte hain.
--
-- SAFE TO RUN ANYTIME: idempotent (CREATE OR REPLACE FUNCTION + DROP/CREATE
-- TRIGGER), data ko haath nahi lagata.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.lock_store_order_status_transition()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF auth.role() = 'service_role' OR current_user IN ('postgres', 'supabase_admin') THEN
    RETURN NEW;
  END IF;

  IF NEW.status = OLD.status THEN
    RETURN NEW;
  END IF;

  IF OLD.status IN ('pending', 'created') AND NEW.status IN ('paid', 'cancelled') THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'store_orders.status: % -> % is not allowed directly — use the server payment route', OLD.status, NEW.status
    USING ERRCODE = '42501'; -- insufficient_privilege, PostgREST turns this into 403
END $$;

DROP TRIGGER IF EXISTS lock_store_order_status_transition ON public.store_orders;
CREATE TRIGGER lock_store_order_status_transition
  BEFORE UPDATE ON public.store_orders
  FOR EACH ROW EXECUTE FUNCTION public.lock_store_order_status_transition();

NOTIFY pgrst, 'reload schema';

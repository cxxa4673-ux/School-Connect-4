-- ============================================================================
-- 040_item_rating_aggregate_locked.sql
-- ============================================================================
-- Book Store ki star-rating browser se likhi na ja sake.
--
-- PROBLEM:
--   `marketplace_items.rating` aur `.total_ratings` review trigger
--   (`sc_sync_item_rating` / `trg_store_reviews_sync`) se bante hain -- yaani
--   sirf asli `store_reviews` rows se. Lekin seller ko apni hi item row par
--   UPDATE ka haq hai (policy `item_write_own` / 035), aur RLS row chunti hai,
--   column nahi. To seller console se seedha
--       UPDATE marketplace_items SET rating = 5, total_ratings = 120 ...
--   chala kar ek bhi review ke bina "4.9★ (120 ratings)" chipka sakta tha --
--   ek paid book par yeh seedha kharidaar ke saath dhokha hai. (Asli engine
--   par verify kiya gaya: yeh UPDATE accept ho raha tha.)
--
--   Non-malicious roop bhi utna hi asli hai: app har item save me `rating` /
--   `totalRatings` bhejti hai, isliye teacher ka sirf title badalna bhi purani
--   (stale) local value se asli aggregate ko overwrite kar deta tha.
--
-- FIX:
--   BEFORE INSERT OR UPDATE trigger jo non-service-role writes me in dono
--   columns ko chup-chaap wapas asli value par pin kar deta hai (naye row par
--   0). Chup-chaap isliye -- exception phenkne se poora item save toot jata,
--   aur client in columns ko bhejna band nahi karega. Wahi pattern
--   `guard_channel_members` pehle se use karta hai.
--
--   `sc_sync_item_rating` SECURITY DEFINER hai (owner = postgres), isliye asli
--   review-sync is pehre se nahi rukta. service_role (server routes) bhi azaad.
--
-- Idempotent. Baar-baar chalana safe hai.

CREATE OR REPLACE FUNCTION public.lock_item_rating_aggregate()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF auth.role() = 'service_role' OR current_user IN ('postgres', 'supabase_admin') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    -- Nayi item ki rating hamesha 0 se shuru hoti hai; reviews hi use badlenge.
    NEW.rating := 0;
    NEW.total_ratings := 0;
  ELSE
    NEW.rating := OLD.rating;
    NEW.total_ratings := OLD.total_ratings;
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS lock_item_rating_aggregate ON public.marketplace_items;
CREATE TRIGGER lock_item_rating_aggregate
  BEFORE INSERT OR UPDATE ON public.marketplace_items
  FOR EACH ROW EXECUTE FUNCTION public.lock_item_rating_aggregate();

NOTIFY pgrst, 'reload schema';

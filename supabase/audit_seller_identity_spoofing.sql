-- ============================================================================
-- AUDIT (READ-ONLY, SAFE) — seller_id spoofing / earnings-theft history check
-- ============================================================================
-- Related to migration 20260930120000 (bug #15 — the most severe finding of
-- the 2026-09-30 payment-system security audit).
--
-- WHAT THIS CHECKS
-- -----------------
-- Before that migration, `store_orders.seller_id` was set from the BUYER'S
-- own browser at insert time, with no server-side check that it actually
-- matched the book's real owner. A buyer could insert an order for someone
-- else's paid book with `seller_id` = himself, then use the offline
-- "mark-paid" settlement path to grant himself free access + a fake
-- seller_earning_paise payout claim, without paying anything real.
--
-- The fix (migration 20260930120000) closes this for every order inserted
-- FROM NOW ON. It does NOT retroactively repair any row that may already
-- have been poisoned before the fix shipped. This script finds those rows so
-- you (a human) can look at them and decide what to do — it changes NOTHING
-- by itself. 100% SELECT statements, zero UPDATE/DELETE.
--
-- HOW TO RUN
-- ----------
-- Supabase Dashboard → SQL Editor → paste this whole file → Run.
-- Read the two result sets below. If both come back EMPTY, no evidence of
-- this bug being exploited was found — you're clean.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) Orders whose recorded seller_id does NOT match the item's real owner.
--    (For orders whose item was since deleted, "real owner" can't be
--    re-derived any more — those are listed separately in query #2 below.)
-- ---------------------------------------------------------------------------
select
  o.id                                as order_id,
  o.item_id,
  o.buyer_id,
  o.seller_id                        as order_claims_seller,
  coalesce(
    nullif(m.author_id, ''),
    nullif(m.seller_id, ''),
    'school-connect'
  )                                   as item_real_owner,
  o.status,
  o.amount_paise,
  o.seller_earning_paise,
  o.gateway,
  o.created_at,
  o.updated_at,
  -- The two most damaging combinations to look at first:
  case
    when o.status = 'paid' and o.buyer_id = o.seller_id
      then 'CRITICAL: buyer marked himself both buyer AND seller, order is paid'
    when o.status = 'paid'
      then 'paid order with a mismatched seller_id — check who actually got the payout'
    else 'mismatched seller_id, but order never reached paid — likely harmless, still worth a look'
  end                                 as risk_note
from store_orders o
left join marketplace_items m on m.id = o.item_id
where m.id is not null  -- item still exists, so we can compare against its real owner
  and o.seller_id <> coalesce(nullif(m.author_id, ''), nullif(m.seller_id, ''), 'school-connect')
order by
  (o.status = 'paid') desc,
  (o.buyer_id = o.seller_id) desc,
  o.created_at desc;

-- ---------------------------------------------------------------------------
-- 2) Orders whose item was deleted — real owner can no longer be checked
--    against marketplace_items, so these need a manual look (e.g. cross-check
--    against your own records of who used to own that item_id, if you have
--    any, such as an audit_logs entry from when the item was created).
-- ---------------------------------------------------------------------------
select
  o.id            as order_id,
  o.item_id       as deleted_item_id,
  o.buyer_id,
  o.seller_id     as order_claims_seller,
  o.status,
  o.amount_paise,
  o.seller_earning_paise,
  o.created_at
from store_orders o
left join marketplace_items m on m.id = o.item_id
where m.id is null
order by o.created_at desc;

-- ---------------------------------------------------------------------------
-- 3) INFORMATIONAL ONLY (bug #16 side-effect) — every payout ever marked
--    'paid'. The database itself cannot tell a legitimate settlement apart
--    from a self-declared one (there was no audit-trail column before this
--    fix), so this is NOT proof of anything by itself — just a convenient
--    list to eyeball against your own bank/UPI settlement records.
-- ---------------------------------------------------------------------------
select
  p.id            as payout_id,
  p.seller_id,
  p.amount_paise,
  p.status,
  p.period_from,
  p.period_to,
  p.created_at
from store_payouts p
where p.status = 'paid'
order by p.created_at desc;

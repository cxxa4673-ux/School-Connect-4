#!/usr/bin/env node
/**
 * check-store-migrations.mjs — Book Store schema regression on a REAL engine.
 *
 * Isolated in-memory PostgreSQL (PGlite). Never connects to or mutates
 * production. Mirrors scripts/check-preparation-migrations.mjs.
 *
 * Guards migrations 034 / 035 / 036, which were missing from
 * `supabase/migrations/` until 2026-09-26 (they existed only inside
 * `supabase/dashboard_setup.sql`, so every already-deployed project had no
 * store tables at all). Beyond "do they apply", it pins the money rules that
 * live in RLS, because those are the ones an attacker reaches from the browser
 * console:
 *
 *   - a buyer cannot hand himself a PAID order for a paid book
 *   - a review needs a real paid order for that item
 *   - the item rating aggregate is trigger-computed, not client-written
 *   - a seller cannot claim a payout larger than his actual earnings
 *   - a seller cannot REWRITE that earning (038: money columns are not grantable)
 *   - a seller cannot FAKE his own star rating (040: aggregate is trigger-only)
 *   - a buyer cannot invent the amount or the fee split (041)
 *   - the buyer's "save my orders again" write does not need an UPDATE right
 *   - paid material URLs (store_content) are readable only by entitled users
 *   - exam/class option catalogues are writable by institution_admin only
 */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const repo = new URL('../', import.meta.url).pathname;
const sqlFile = (f) => readFileSync(`${repo}/supabase/migrations/${f}`, 'utf8');
const db = new PGlite();

const ADMIN = '11111111-1111-4111-8111-111111111111';
const TEACHER = '22222222-2222-4222-8222-222222222222';
const STUDENT = '33333333-3333-4333-8333-333333333333';
const OUTSIDER = '44444444-4444-4444-8444-444444444444';

/** Minimal slice of the pre-existing schema the store migrations build on. */
await db.exec(`
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$
  SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
-- 040's guard asks WHO is writing, exactly like the institution guard does.
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS
  $$ SELECT coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), 'anon') $$;
GRANT USAGE ON SCHEMA public, auth TO authenticated, anon;

CREATE TABLE public.profiles (
  id text PRIMARY KEY,
  role text,
  institution_id text
);
INSERT INTO public.profiles VALUES
  ('${ADMIN}',    'institution_admin', 'inst_1'),
  ('${TEACHER}',  'teacher',           'inst_1'),
  ('${STUDENT}',  'student',           'inst_1'),
  ('${OUTSIDER}', 'student',           'inst_2');

-- marketplace_items as created by migration 006 (pre-034 shape).
CREATE TABLE public.marketplace_items (
  id text PRIMARY KEY,
  title text,
  tag text,
  price text,
  downloads integer DEFAULT 0,
  rating numeric DEFAULT 0,
  author_name text DEFAULT '',
  author_id text DEFAULT '',
  created_at timestamptz DEFAULT now(),
  content_type text DEFAULT 'Notes',
  url text
);

-- exam_options / class_options + the permissive 022 "_staff" policies that
-- migration 036 has to clean up.
CREATE TABLE public.exam_options (id text PRIMARY KEY, label text, created_at timestamptz DEFAULT now());
CREATE TABLE public.class_options (id text PRIMARY KEY, label text, created_at timestamptz DEFAULT now());
ALTER TABLE public.exam_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_options ENABLE ROW LEVEL SECURITY;
CREATE POLICY "eo_select_auth" ON exam_options FOR SELECT TO authenticated USING (true);
CREATE POLICY "eo_insert_staff" ON exam_options FOR INSERT TO authenticated
  WITH CHECK ((SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin'));
CREATE POLICY "eo_delete_staff" ON exam_options FOR DELETE TO authenticated
  USING ((SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin'));
CREATE POLICY "co_select_auth" ON class_options FOR SELECT TO authenticated USING (true);
CREATE POLICY "co_insert_staff" ON class_options FOR INSERT TO authenticated
  WITH CHECK ((SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin'));

GRANT SELECT ON public.profiles TO authenticated;
GRANT ALL ON public.marketplace_items, public.exam_options, public.class_options TO authenticated;
`);

// ---------------------------------------------------------------------------
// 1. The migrations apply — twice (idempotent), like a re-paste in the SQL editor
// ---------------------------------------------------------------------------
const FILES = [
  '034_library_store_metadata.sql',
  '035_book_store.sql',
  '029_restrict_exam_class_options.sql',
  '036_exam_class_options_admin_only.sql',
];
for (let pass = 0; pass < 2; pass++) for (const f of FILES) await db.exec(sqlFile(f));
// Supabase's default privileges GRANT ALL on every new public relation to
// anon + authenticated, so reproduce that BEFORE 038 — the whole point of that
// migration is to take the dangerous half of those grants back.
await db.exec(`GRANT ALL ON public.store_orders, public.store_reviews, public.store_payouts, public.store_content TO authenticated;`);
for (let pass = 0; pass < 2; pass++) await db.exec(sqlFile('038_store_order_money_columns_locked.sql'));
for (let pass = 0; pass < 2; pass++) await db.exec(sqlFile('040_item_rating_aggregate_locked.sql'));
for (let pass = 0; pass < 2; pass++) await db.exec(sqlFile('041_store_order_amount_integrity.sql'));
for (let pass = 0; pass < 2; pass++)
  await db.exec(sqlFile('20260930100000_store_payout_double_claim_guard.sql'));
for (let pass = 0; pass < 2; pass++)
  await db.exec(sqlFile('20260930110000_store_order_status_transition_locked.sql'));
for (let pass = 0; pass < 2; pass++)
  await db.exec(sqlFile('20260930120000_store_order_seller_identity_locked.sql'));
for (let pass = 0; pass < 2; pass++)
  await db.exec(sqlFile('20260930130000_store_payout_insert_status_locked.sql'));
// Reassertion migration covers projects whose migration history recorded the
// colliding NEET catalog under the original payout-guard version.
for (let pass = 0; pass < 2; pass++)
  await db.exec(sqlFile('20261001110000_reassert_store_payout_double_claim_guard.sql'));
console.log('PASS: store migrations apply twice (idempotent), real PostgreSQL engine');

// Every column the app writes (WRITABLE_COLUMNS in src/services/dataService.ts).
const cols = async (t) =>
  (await db.query(`SELECT column_name FROM information_schema.columns WHERE table_name = $1`, [t]))
    .rows.map((r) => r.column_name);
for (const [table, needed] of Object.entries({
  marketplace_items: ['is_bundled', 'class_level', 'chapter', 'chapter_number', 'school_id',
    'total_ratings', 'store_visible', 'approval_status', 'seller_id'],
  store_orders: ['id', 'item_id', 'item_title', 'buyer_id', 'buyer_name', 'seller_id',
    'amount_paise', 'currency', 'status', 'gateway', 'gateway_order_id', 'gateway_payment_id',
    'platform_fee_paise', 'seller_earning_paise', 'created_at', 'updated_at'],
  store_reviews: ['id', 'item_id', 'order_id', 'user_id', 'user_name', 'rating', 'text', 'created_at'],
  store_payouts: ['id', 'seller_id', 'amount_paise', 'status', 'period_from', 'period_to', 'created_at'],
  store_content: ['item_id', 'url'],
})) {
  const have = await cols(table);
  const missing = needed.filter((c) => !have.includes(c));
  assert.deepEqual(missing, [], `${table} missing columns: ${missing.join(', ')}`);
}
console.log('PASS: every column the app writes exists (marketplace_items + all four store tables)');

// Seed two books: one paid, one free.
await db.exec(`
INSERT INTO marketplace_items (id, title, price, author_id, seller_id, store_visible, approval_status, audience, school_id)
VALUES ('itm_paid', 'Physics Master', '₹299', '${TEACHER}', '${TEACHER}', true, 'approved', 'global', NULL),
       ('itm_free', 'Free Formula Sheet', 'Free', '${TEACHER}', '${TEACHER}', true, 'approved', 'global', NULL);
INSERT INTO store_content (item_id, url) VALUES ('itm_paid', 'https://files/paid.pdf');
`);

const asUser = (uid) => db.exec(
  `SET ROLE authenticated; SET request.jwt.claim.sub='${uid}'; SET request.jwt.claim.role='authenticated';`
);
const asOwner = () => db.exec(
  `RESET ROLE; SET request.jwt.claim.sub=''; SET request.jwt.claim.role='service_role';`
);
const denied = async (sql, params = []) => {
  try {
    await db.query(sql, params);
    return false;
  } catch {
    return true;
  }
};

// ---------------------------------------------------------------------------
// 2. Money rules that only RLS can enforce
// ---------------------------------------------------------------------------
await asUser(STUDENT);
assert.ok(
  await denied(
    `INSERT INTO store_orders (id, item_id, buyer_id, seller_id, amount_paise, status)
     VALUES ('o_hack', 'itm_paid', '${STUDENT}', '${TEACHER}', 0, 'paid')`
  ),
  'buyer was able to self-issue a PAID order for a paid book'
);
console.log('PASS: buyer cannot mark his own order paid for a priced book');

await db.query(
  `INSERT INTO store_orders (id, item_id, buyer_id, seller_id, amount_paise, platform_fee_paise, seller_earning_paise, status)
   VALUES ('o_pending', 'itm_paid', '${STUDENT}', '${TEACHER}', 29900, 4485, 25415, 'pending')`
);
await db.query(
  `INSERT INTO store_orders (id, item_id, buyer_id, seller_id, amount_paise, platform_fee_paise, seller_earning_paise, status)
   VALUES ('o_free', 'itm_free', '${STUDENT}', '${TEACHER}', 0, 0, 0, 'paid')`
);
console.log("PASS: a pending order and a genuinely free 'paid' order are allowed");

// 2a. The money on that order is not the buyer's to choose (041).
//     Before it, the browser could file a pending order with fee 0 / earning
//     10x / a negative amount — and since the seller may settle status
//     offline and the payout cap is "paid orders' seller_earning", that
//     invented number turned straight into a withdrawable balance.
const orderSql = (id, item, amount, fee, earning, status = 'pending') =>
  `INSERT INTO store_orders (id, item_id, buyer_id, seller_id, amount_paise, platform_fee_paise, seller_earning_paise, status)
   VALUES ('${id}', '${item}', '${STUDENT}', '${TEACHER}', ${amount}, ${fee}, ${earning}, '${status}')`;
await asUser(STUDENT);
for (const [label, sql] of [
  ['platform fee dropped to zero', orderSql('o_nofee', 'itm_paid', 29900, 0, 29900)],
  ['seller earning inflated 10x', orderSql('o_fat', 'itm_paid', 29900, 4485, 299000)],
  ['negative amount', orderSql('o_neg', 'itm_paid', -100, 0, -100)],
  ['amount that is not the listed price', orderSql('o_rich', 'itm_paid', 10000000, 1500000, 8500000)],
  ['split that does not add up', orderSql('o_bad', 'itm_paid', 29900, 1, 1)],
]) {
  assert.ok(await denied(sql), `buyer could file an order with ${label}`);
}
// The honest one still goes through.
await db.query(orderSql('o_honest', 'itm_paid', 29900, 4485, 25415));
await asOwner();
await db.query(`DELETE FROM store_orders WHERE id='o_honest'`);
console.log('PASS: order amount = listed price, and fee + earning = amount (041)');

// ---------------------------------------------------------------------------
// 2a-tris. …and the EARNING must go to the item's real owner, not to whoever
// the buyer decides to type into `seller_id` (20260930120000).
//
// 041 pinned amount/fee/split to the item's listed price, but nothing pinned
// WHO the earning belongs to. Before this fix, a student could insert his own
// pending order for the TEACHER's paid book with `seller_id = himself`
// (everything else honest and 041-compliant), then either (a) call
// `/store/orders/mark-paid` himself — the old `orderAndAuthorizeSeller`
// trusted `order.seller_id`, which he'd set to his own id, so it happily
// treated him as "the seller" and paid HIMSELF for a book he never bought —
// free access AND a fake payout-eligible earning that was never TEACHER's to
// begin with — or (b) actually pay via Razorpay and still walk away with the
// real seller's cut, since `/razorpay/verify` never re-derives seller_id at
// all. This is why the check belongs in the INSERT policy itself, not just
// in the settlement routes.
// ---------------------------------------------------------------------------
await asUser(STUDENT); // previous section ended as asOwner() (service_role bypasses RLS)
assert.ok(
  await denied(
    `INSERT INTO store_orders (id, item_id, buyer_id, seller_id, amount_paise, platform_fee_paise, seller_earning_paise, status)
     VALUES ('o_steal', 'itm_paid', '${STUDENT}', '${STUDENT}', 29900, 4485, 25415, 'pending')`
  ),
  'buyer redirected a paid book\'s earning to himself via a spoofed seller_id'
);
assert.ok(
  await denied(
    `INSERT INTO store_orders (id, item_id, buyer_id, seller_id, amount_paise, platform_fee_paise, seller_earning_paise, status)
     VALUES ('o_steal2', 'itm_paid', '${STUDENT}', '${OUTSIDER}', 29900, 4485, 25415, 'pending')`
  ),
  'buyer redirected a paid book\'s earning to an accomplice via a spoofed seller_id'
);
// The honest seller_id (the item's real author_id) still works.
await db.query(orderSql('o_honest_seller', 'itm_paid', 29900, 4485, 25415));
await asOwner();
await db.query(`DELETE FROM store_orders WHERE id='o_honest_seller'`);
await asUser(STUDENT);
console.log("PASS: an order's earning can only go to the item's real author/seller (20260930120000)");

// 2a-bis. The commission percentage lives in TWO places — TS and SQL. If they
//         drift, every real purchase starts failing the insert policy.
const feePctSql = Number(
  (await db.query('SELECT sc_platform_fee_pct() AS pct')).rows[0].pct
);
const feePctTs = Number(
  /PLATFORM_FEE_PCT\s*=\s*(\d+)/.exec(readFileSync(`${repo}/src/types.store.ts`, 'utf8'))?.[1]
);
assert.equal(
  feePctSql,
  feePctTs,
  `sc_platform_fee_pct() is ${feePctSql}% but src/types.store.ts says ${feePctTs}% — purchases would be rejected`
);
console.log(`PASS: platform fee agrees in TS and SQL (${feePctTs}%)`);
await asUser(STUDENT); // the checks below continue as the buyer

assert.ok(
  await denied(
    `INSERT INTO store_reviews (id, item_id, order_id, user_id, rating, text)
     VALUES ('r_fake', 'itm_paid', 'o_pending', '${STUDENT}', 1, 'never bought it')`
  ),
  'review accepted without a paid order (review bombing possible)'
);
console.log('PASS: review needs a paid order for that item');

// Seller settles the pending order offline (service-role/seller path).
await asOwner();
await db.query(
  `UPDATE store_orders SET status='paid', seller_earning_paise=26910, platform_fee_paise=2990 WHERE id='o_pending'`
);

await asUser(STUDENT);
await db.query(
  `INSERT INTO store_reviews (id, item_id, order_id, user_id, rating, text)
   VALUES ('r_real', 'itm_paid', 'o_pending', '${STUDENT}', 4, 'solid book')`
);
await asOwner();
const item = (await db.query(`SELECT rating, total_ratings FROM marketplace_items WHERE id='itm_paid'`)).rows[0];
assert.equal(Number(item.rating), 4);
assert.equal(Number(item.total_ratings), 1);
console.log('PASS: item rating aggregate is computed by the trigger, not by the client');

// 2b. …and the seller cannot simply write the aggregate himself (040).
//     RLS picks rows, not columns, so `item_write_own` let the seller run
//     `UPDATE marketplace_items SET rating=5, total_ratings=120` — a "4.9★
//     (120 ratings)" badge on a paid book with no reviews behind it. The same
//     hole also let an ordinary item save overwrite the real aggregate with
//     whatever stale number the browser happened to hold.
await asUser(TEACHER);
await db.query(`UPDATE marketplace_items SET rating=5, total_ratings=120 WHERE id='itm_paid'`);
await asOwner();
const tampered = (await db.query(`SELECT rating, total_ratings FROM marketplace_items WHERE id='itm_paid'`)).rows[0];
assert.equal(Number(tampered.rating), 4, 'seller rewrote his own star rating');
assert.equal(Number(tampered.total_ratings), 1, 'seller rewrote his own rating count');

// A brand-new item cannot arrive pre-rated either.
await asUser(TEACHER);
await db.query(
  `INSERT INTO marketplace_items (id, title, tag, price, author_name, author_id, seller_id, store_visible, approval_status, rating, total_ratings)
   VALUES ('itm_prerated', 'Pre-rated', 'Book', 199, 'T', '${TEACHER}', '${TEACHER}', true, 'approved', 5, 250)`
);
// Editing the row must still work — the guard pins two columns, it never
// rejects the write (that would break every ordinary "save item" click).
await db.query(`UPDATE marketplace_items SET title='Pre-rated v2' WHERE id='itm_prerated'`);
await asOwner();
const fresh = (await db.query(`SELECT title, rating, total_ratings FROM marketplace_items WHERE id='itm_prerated'`)).rows[0];
assert.equal(fresh.title, 'Pre-rated v2', 'seller could no longer edit his own item');
assert.equal(Number(fresh.rating), 0, 'a new item arrived pre-rated');
assert.equal(Number(fresh.total_ratings), 0, 'a new item arrived with a rating count');
console.log('PASS: seller cannot fake (or stale-overwrite) his own star rating');

// ---------------------------------------------------------------------------
// 3. Payouts: a seller can only claim what he actually earned
// ---------------------------------------------------------------------------
await asUser(TEACHER);
assert.ok(
  await denied(
    `INSERT INTO store_payouts (id, seller_id, amount_paise, status)
     VALUES ('p_greedy', '${TEACHER}', 5000000, 'pending')`
  ),
  'seller claimed a payout larger than his earnings'
);
// ---------------------------------------------------------------------------
// 3a-quad. …and a payout can never be born 'paid' (20260930130000). UPDATE on
// store_payouts is fully revoked for `authenticated` (038), so INSERT is the
// only moment the client ever controls `status` — without this check a
// seller could self-declare a payout already 'paid' the instant he creates
// it, permanently skipping the platform's real settlement step. (Checked
// here, before the cap below gets consumed by p_ok, so this fails on the
// status check itself — not just because the cap ran out.)
// ---------------------------------------------------------------------------
assert.ok(
  await denied(
    `INSERT INTO store_payouts (id, seller_id, amount_paise, status)
     VALUES ('p_fakepaid', '${TEACHER}', 1, 'paid')`
  ),
  'seller inserted a payout that was already "paid" from birth'
);
console.log('PASS: a new payout can only ever start out pending (20260930130000)');

await db.query(
  `INSERT INTO store_payouts (id, seller_id, amount_paise, status)
   VALUES ('p_ok', '${TEACHER}', 26910, 'pending')`
);
assert.ok(
  await denied(
    `INSERT INTO store_payouts (id, seller_id, amount_paise, status)
     VALUES ('p_twice', '${TEACHER}', 26910, 'pending')`
  ),
  'seller claimed the same earnings twice'
);
console.log('PASS: payout claim capped at (paid earnings − pending claims)');

// ---------------------------------------------------------------------------
// 3a-bis. …and a SETTLED (paid) payout can never be claimed a second time
// (20260930100000). The original policy only subtracted 'pending' payouts
// from the cap, so once the platform marked p_ok 'paid' (settlement done,
// money genuinely sent), the exact same earning became claimable again —
// forever, on repeat.
// ---------------------------------------------------------------------------
await asOwner();
await db.query(`UPDATE store_payouts SET status='paid' WHERE id='p_ok'`);
await asUser(TEACHER);
assert.ok(
  await denied(
    `INSERT INTO store_payouts (id, seller_id, amount_paise, status)
     VALUES ('p_reclaim', '${TEACHER}', 26910, 'pending')`
  ),
  'seller re-claimed an already-settled (paid) payout — double payout possible'
);
console.log('PASS: a settled (paid) payout can never be claimed again');

// ---------------------------------------------------------------------------
// 3b. …and he cannot rewrite the earning the cap is computed from (038)
//
// `so_update_seller` lets the seller update his own order row, and RLS picks
// rows, not columns — so before 038 the cap above was one statement away from
// meaningless: UPDATE the order's seller_earning_paise, then claim it.
// ---------------------------------------------------------------------------
assert.ok(
  await denied(`UPDATE store_orders SET seller_earning_paise = 9999999 WHERE id='o_pending'`),
  'seller rewrote his own earning — the payout cap can be inflated at will'
);
assert.ok(
  await denied(`UPDATE store_orders SET amount_paise = 1 WHERE id='o_pending'`),
  'seller rewrote the order amount'
);
assert.ok(
  await denied(`UPDATE store_orders SET buyer_id = '${TEACHER}' WHERE id='o_pending'`),
  'seller reassigned the buyer of an order'
);
// Offline settlement must still work — that is the whole point of the policy.
await db.query(`UPDATE store_orders SET status='paid', updated_at=now() WHERE id='o_pending'`);
console.log('PASS: seller may settle status, but amount/earning/buyer are not writable from a browser');

// ---------------------------------------------------------------------------
// 3b-bis. …and even within the one column he IS granted, only the well-known,
// side-effect-free transitions go through (20260930110000). 'paid' ->
// 'refunded'/'cancelled' must always go through the server's guarded route
// (real Razorpay refund call, race-safe CAS, idempotency) — a seller flipping
// the column himself would revoke the buyer's access without ever actually
// sending the money back, or resurrect a refunded/cancelled order back to
// 'paid' to fake a sale (and double-dip on payout, on top of 20260930100000).
// ---------------------------------------------------------------------------
await asOwner();
await db.query(
  `INSERT INTO store_orders (id, item_id, buyer_id, seller_id, amount_paise, platform_fee_paise, seller_earning_paise, status)
   VALUES ('o_lock_paid', 'itm_paid', '${STUDENT}', '${TEACHER}', 29900, 4485, 25415, 'paid'),
          ('o_lock_pend', 'itm_paid', '${STUDENT}', '${TEACHER}', 29900, 4485, 25415, 'pending')`
);

await asUser(TEACHER);
assert.ok(
  await denied(`UPDATE store_orders SET status='refunded' WHERE id='o_lock_paid'`),
  'seller flipped a paid order straight to refunded — bypassing the real refund route'
);
assert.ok(
  await denied(`UPDATE store_orders SET status='cancelled' WHERE id='o_lock_paid'`),
  'seller cancelled an already-paid order directly (not_cancellable guard bypassed)'
);
// The allowed pending -> {paid, cancelled} transitions still work.
await db.query(`UPDATE store_orders SET status='cancelled' WHERE id='o_lock_pend'`);
console.log('PASS: pending->cancelled still works directly, but a paid order cannot be refunded/cancelled from the browser');

await asOwner();
await db.query(`UPDATE store_orders SET status='refunded' WHERE id='o_lock_paid'`);
await asUser(TEACHER);
assert.ok(
  await denied(`UPDATE store_orders SET status='paid' WHERE id='o_lock_paid'`),
  'seller revived a refunded order back to paid — the refunded earning becomes claimable again'
);
assert.ok(
  await denied(`UPDATE store_orders SET status='paid' WHERE id='o_lock_pend'`), // now 'cancelled'
  'seller revived a cancelled order back to paid to fake a sale'
);
console.log('PASS: refunded/cancelled orders can never be flipped back to paid directly');

// ---------------------------------------------------------------------------
// 3c. The buyer re-saving his order list must not need an UPDATE right
//
// The client re-sends the WHOLE list on every save. With ON CONFLICT DO UPDATE
// that hit the missing buyer UPDATE policy and PostgreSQL threw away the whole
// statement — including the brand-new order in the same batch. dataService now
// sends these tables with `ignoreDuplicates` (DO NOTHING), which is what this
// pins.
// ---------------------------------------------------------------------------
await asUser(STUDENT);
assert.ok(
  await denied(
    `INSERT INTO store_orders (id, item_id, buyer_id, seller_id, amount_paise, platform_fee_paise, seller_earning_paise, status)
     VALUES ('o_pending', 'itm_paid', '${STUDENT}', '${TEACHER}', 29900, 4485, 25415, 'pending'),
            ('o_new', 'itm_paid', '${STUDENT}', '${TEACHER}', 29900, 4485, 25415, 'pending')
     ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status`
  ),
  'buyer could UPDATE an existing order — the store policies changed'
);
assert.equal(
  (await db.query(`SELECT 1 FROM store_orders WHERE id='o_new'`)).rows.length,
  0,
  'sanity: the rejected DO UPDATE batch must not have written anything'
);
await db.query(
  `INSERT INTO store_orders (id, item_id, buyer_id, seller_id, amount_paise, platform_fee_paise, seller_earning_paise, status)
   VALUES ('o_pending', 'itm_paid', '${STUDENT}', '${TEACHER}', 29900, 4485, 25415, 'pending'),
          ('o_new', 'itm_paid', '${STUDENT}', '${TEACHER}', 29900, 4485, 25415, 'pending')
   ON CONFLICT (id) DO NOTHING`
);
assert.equal(
  (await db.query(`SELECT 1 FROM store_orders WHERE id='o_new'`)).rows.length,
  1,
  'insert-or-ignore did not land the new order'
);
await asOwner();
await db.query(`DELETE FROM store_orders WHERE id='o_new'`);
await asUser(TEACHER);
console.log('PASS: buyer can re-send his order list (insert-or-ignore) without an UPDATE right');

// ---------------------------------------------------------------------------
// 4. Paid material URL is entitlement-gated
// ---------------------------------------------------------------------------
await asUser(OUTSIDER);
assert.equal(
  (await db.query(`SELECT url FROM store_content WHERE item_id='itm_paid'`)).rows.length,
  0,
  'a non-buyer could read the paid file URL'
);
await asUser(STUDENT);
assert.equal((await db.query(`SELECT url FROM store_content WHERE item_id='itm_paid'`)).rows.length, 1);
await asUser(TEACHER);
assert.equal((await db.query(`SELECT url FROM store_content WHERE item_id='itm_paid'`)).rows.length, 1);
console.log('PASS: store_content URL visible to the buyer and the owner, hidden from everyone else');

// ---------------------------------------------------------------------------
// 5. Global exam/class catalogues: institution_admin only (029 + 036)
// ---------------------------------------------------------------------------
await asOwner();
await db.query(`INSERT INTO exam_options (id, label) VALUES ('JEE Main', 'JEE Main')`);

await asUser(STUDENT);
assert.ok(await denied(`DELETE FROM exam_options WHERE id='JEE Main'`) ||
  (await db.query(`SELECT 1 FROM exam_options WHERE id='JEE Main'`)).rows.length === 1,
  'a student deleted a global exam option');
await asUser(TEACHER);
await db.query(`DELETE FROM exam_options WHERE id='JEE Main'`); // RLS filters the row out
await asOwner();
assert.equal(
  (await db.query(`SELECT 1 FROM exam_options WHERE id='JEE Main'`)).rows.length,
  1,
  'a teacher deleted a global exam option — 022 _staff policy is still live'
);
await asUser(ADMIN);
await db.query(`DELETE FROM exam_options WHERE id='JEE Main'`);
await asOwner();
assert.equal((await db.query(`SELECT 1 FROM exam_options WHERE id='JEE Main'`)).rows.length, 0);
console.log('PASS: only institution_admin may write exam_options/class_options');

console.log(
  '\nPASS: supabase/migrations/034,035,036,038,040,041,20260930100000,20261001110000,20260930110000,20260930120000,20260930130000 are deployment-safe — schema + RLS verified on a real PostgreSQL engine.'
);
await db.close();

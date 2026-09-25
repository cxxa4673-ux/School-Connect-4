/**
 * Security pins — Book Store ka paisa.
 *
 * Ye test "kaunsa SQL chala" nahi dekhta, ye **invariants** pin karta hai jo
 * ek baar toot gaye to poora marketplace bekar ho jata hai:
 *
 *  1. Buyer apne browser se apna order 'paid' nahi bana sakta (RLS + server).
 *  2. Rating sirf paid order wala likh sakta hai (review bombing band).
 *  3. Payout claim apni asli kamai se zyada nahi ho sakti.
 *  4. Item ka average rating client se nahi, server (trigger) se banta hai.
 *
 * Koi bhi future migration/edit in lines ko hata de to ye test fail hoga.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const setup = readFileSync(resolve(process.cwd(), 'supabase/dashboard_setup.sql'), 'utf8');
const publicSetup = readFileSync(resolve(process.cwd(), 'public/dashboard_setup.sql'), 'utf8');
const storeBlock = setup.slice(
  setup.indexOf('-- Orders: sirf apne (buyer) ya apni bikri'),
  setup.indexOf('sp_insert_own') + 1200,
);

describe('store RLS — paisa browser se nahi ban sakta', () => {
  it('buyer ka insert sirf pending/created, ya waqai free item ka paid', () => {
    expect(storeBlock).toMatch(/so_insert_buyer/);
    expect(storeBlock).toMatch(/status IN \('pending', 'created'\)/);
    // Paid ka ek hi bahana: price 0 (free item).
    expect(storeBlock).toMatch(/status = 'paid'\s*\n\s*AND amount_paise = 0/);
    expect(storeBlock).toMatch(/sc_price_paise\(m\.price\)/);
  });

  it('order update ka haq sirf seller ko hai (buyer nahi)', () => {
    // Purani "buyer bhi update kar sakta hai" policy sirf DROP honi chahiye
    // (purane databases se hatane ke liye) — CREATE kabhi nahi.
    expect(storeBlock).toMatch(/DROP POLICY IF EXISTS "so_update_parties" ON store_orders;/);
    expect(storeBlock).not.toMatch(/CREATE POLICY "so_update_parties"/);
    expect(storeBlock).toMatch(/so_update_seller/);
    const updatePolicy = storeBlock.slice(storeBlock.indexOf('so_update_seller'));
    expect(updatePolicy).toMatch(/USING \(seller_id = auth\.uid\(\)::text\)/);
    expect(updatePolicy).not.toMatch(/buyer_id = auth\.uid\(\)::text\s*\n\s*WITH CHECK/);
  });

  it('review likhne ke liye us item ka paid order zaroori hai', () => {
    const review = storeBlock.slice(storeBlock.indexOf('sr_insert_own'));
    expect(review).toMatch(/user_id = auth\.uid\(\)::text/);
    expect(review).toMatch(/FROM store_orders o/);
    expect(review).toMatch(/o\.buyer_id = auth\.uid\(\)::text/);
    expect(review).toMatch(/o\.status = 'paid'/);
  });

  it('payout claim kamai se zyada nahi — pending claims bhi gini jati hain', () => {
    const payout = setup.slice(setup.indexOf('sp_insert_own'));
    expect(payout).toMatch(/amount_paise > 0/);
    expect(payout).toMatch(/SUM\(o\.seller_earning_paise\)/);
    expect(payout).toMatch(/o\.status = 'paid'/);
    expect(payout).toMatch(/SUM\(p\.amount_paise\)/);
    expect(payout).toMatch(/p\.status = 'pending'/);
    expect(payout).toMatch(/GREATEST\(/);
  });

  it('item rating/kitni ratings server trigger se banta hai (client se nahi)', () => {
    expect(setup).toMatch(/CREATE OR REPLACE FUNCTION sc_sync_item_rating/);
    expect(setup).toMatch(/AFTER INSERT OR UPDATE OR DELETE ON store_reviews/);
    expect(setup).toMatch(/trg_store_reviews_sync/);
  });

  it('dono SQL copies (supabase + public) same rehni chahiye', () => {
    // Ek jagah fix karke doosri bhool jana = deploy par wahi purana hole.
    const a = setup.slice(setup.indexOf('CREATE OR REPLACE FUNCTION sc_price_paise'));
    const b = publicSetup.slice(publicSetup.indexOf('CREATE OR REPLACE FUNCTION sc_price_paise'));
    const len = Math.min(a.length, b.length, 8000);
    expect(a.slice(0, len)).toBe(b.slice(0, len));
  });
});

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
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const setup = readFileSync(resolve(process.cwd(), 'supabase/dashboard_setup.sql'), 'utf8');
const setupParts = [1, 2, 3, 4]
  .map((n) => readFileSync(resolve(process.cwd(), `supabase/setup/setup_part${n}.sql`), 'utf8'))
  .join('\n');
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

  it('payout claim kamai se zyada nahi — har purana payout (pending ya paid dono) gina jaata hai', () => {
    // `CREATE POLICY "sp_insert_own"` do baar milta hai: 035_book_store.sql
    // ka original (jisme bug tha) aur 20260930100000's fix, jo DROP POLICY +
    // CREATE POLICY se usko replace karta hai. DB par jo AAKHRI CREATE POLICY
    // chalti hai wahi asli/effective policy hai — isliye LAST occurrence of
    // the actual `CREATE POLICY` statement check karo (sirf "sp_insert_own"
    // dhoondna kaafi nahi — baad ki migrations ise prose/comments me bhi
    // mention kar sakti hain, jo policy body nahi hota).
    const payout = setup.slice(setup.lastIndexOf('CREATE POLICY "sp_insert_own"'));
    expect(payout).toMatch(/amount_paise > 0/);
    expect(payout).toMatch(/SUM\(o\.seller_earning_paise\)/);
    expect(payout).toMatch(/o\.status = 'paid'/);
    expect(payout).toMatch(/SUM\(p\.amount_paise\)/);
    expect(payout).toMatch(/GREATEST\(/);
    // REGRESSION (20260930100000) — pehle yahan sirf status='pending' wale
    // payouts subtract hote the, isliye ek baar payout 'paid'/settle hone ke
    // baad seller wahi kamai DOBARA claim kar sakta tha (double-payout). Ab
    // seller ke SAARE payout rows (kisi bhi status ke) subtract hote hain,
    // isliye WHERE clause me sirf `p.seller_id = ...` hona chahiye —
    // `AND p.status = 'pending'` wapas kabhi nahi aana chahiye.
    const subtractClause = payout.slice(
      payout.indexOf('SUM(p.amount_paise)'),
      payout.indexOf('SUM(p.amount_paise)') + 200,
    );
    expect(subtractClause).toMatch(/WHERE p\.seller_id = (?:auth\.uid\(\)|\(\s*select\s+auth\.uid\(\)\s*\))::text\)/);
    expect(subtractClause).not.toMatch(/p\.status\s*=\s*'pending'/);
  });

  it('item rating/kitni ratings server trigger se banta hai (client se nahi)', () => {
    expect(setup).toMatch(/CREATE OR REPLACE FUNCTION sc_sync_item_rating/);
    expect(setup).toMatch(/AFTER INSERT OR UPDATE OR DELETE ON store_reviews/);
    expect(setup).toMatch(/trg_store_reviews_sync/);
  });

  it('canonical SQL aur generated setup parts me same policies hain', () => {
    // supabase/setup/dashboard_setup.sql was an exact duplicate of the
    // canonical file. Now there is one source of truth; the four parts the
    // setup page actually pastes must be generated from it, not hand-copied.
    expect(existsSync(resolve(process.cwd(), 'supabase/setup/dashboard_setup.sql'))).toBe(false);
    const a = setup.slice(setup.indexOf('CREATE OR REPLACE FUNCTION sc_price_paise'));
    const b = setupParts.slice(setupParts.indexOf('CREATE OR REPLACE FUNCTION sc_price_paise'));
    const len = Math.min(a.length, b.length, 8000);
    expect(len).toBeGreaterThan(0);
    expect(a.slice(0, len)).toBe(b.slice(0, len));
  });

  it('does not ship database setup SQL or setup.html in public/ and strips hardcoded credentials from setup.html', () => {
    const forbiddenPublicFiles = [
      'public/dashboard_setup.sql',
      'public/setup_part1.sql',
      'public/setup_part2.sql',
      'public/setup_part3.sql',
      'public/setup_part4.sql',
      'public/reset_public.sql',
      'public/setup.html',
    ];
    for (const rel of forbiddenPublicFiles) {
      expect(existsSync(resolve(process.cwd(), rel)), `${rel} must not be in public/`).toBe(false);
    }
    const setupHtml = readFileSync(resolve(process.cwd(), 'supabase/setup/setup.html'), 'utf8');
    expect(setupHtml).not.toMatch(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/);
    expect(setupHtml).not.toContain('igntipwjfzrcyvzikjql');
  });
});

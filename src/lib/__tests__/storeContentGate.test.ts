/** @vitest-environment jsdom */
/**
 * Paid content gate — file ka link bina kharide na mile.
 *
 * Pehle paid book ka PDF link `marketplace_items.url` me tha aur wo row har
 * signed-in user ko dikhti hai, isliye koi bhi link copy kar ke bina paise ke
 * padh sakta tha. Ab wo link `store_content` me hai jahan RLS sirf kharidne
 * wale (ya author / usi school) ko deta hai — aur UI link seedha nahi, resolve
 * karke kholta hai.
 *
 * Ye test teen cheezein pin karta hai: SQL policy, service helper, aur UI wiring.
 */
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  contentUrlFor,
  fetchItemContentUrl,
  saveItemContent,
  usesPrivateContent,
} from '../../services/storeService';

const read = (p: string) => readFileSync(resolve(process.cwd(), p), 'utf8');
const setup = read('supabase/dashboard_setup.sql');
const block = setup.slice(
  setup.indexOf('CREATE TABLE IF NOT EXISTS store_content'),
  setup.indexOf('-- Payouts: seller apna record dekh sakta hai'),
);

describe('store_content RLS — link sirf haq wale ko', () => {
  it('table + RLS maujood hai', () => {
    expect(block).toMatch(/CREATE TABLE IF NOT EXISTS store_content/);
    expect(block).toMatch(/ENABLE ROW LEVEL SECURITY/);
    expect(block).toMatch(/sc_select_entitled/);
  });

  it('select sirf paid buyer / author / usi school ko', () => {
    const select = block.slice(block.indexOf('sc_select_entitled'));
    expect(select).toMatch(/FROM store_orders o/);
    expect(select).toMatch(/o\.buyer_id = auth\.uid\(\)::text/);
    expect(select).toMatch(/o\.status = 'paid'/);
    expect(select).toMatch(/m\.author_id = auth\.uid\(\)::text OR m\.seller_id = auth\.uid\(\)::text/);
    expect(select).toMatch(/m\.audience = 'school'/);
    expect(select).toMatch(/m\.school_id = \(SELECT p\.institution_id FROM profiles p/);
  });

  it('likhne ka haq sirf material ke author/seller ko', () => {
    for (const policy of ['sc_insert_author', 'sc_update_author', 'sc_delete_author']) {
      const part = block.slice(block.indexOf(policy));
      expect(part).toMatch(/FROM marketplace_items m/);
      expect(part).toMatch(/m\.author_id = auth\.uid\(\)::text OR m\.seller_id = auth\.uid\(\)::text/);
    }
  });

  it('generated setup parts me bhi yahi block hai (koi doosri copy nahi)', () => {
    // supabase/setup/dashboard_setup.sql was an exact 497 KB duplicate. The
    // canonical file is now the only source; the setup page's four generated
    // parts must still carry the same policies.
    const parts = [1, 2, 3, 4]
      .map((n) => read(`supabase/setup/setup_part${n}.sql`))
      .join('\n');
    expect(parts).toContain('CREATE TABLE IF NOT EXISTS store_content');
    expect(parts).toContain('sc_select_entitled');
    expect(parts).toContain("o.status = 'paid'");
    expect(existsSync(resolve(process.cwd(), 'supabase/setup/dashboard_setup.sql'))).toBe(false);
  });
});

describe('usesPrivateContent — kab link chhupana hai', () => {
  it('cloud par paid aur school material private hai', () => {
    expect(usesPrivateContent({ cloud: true, price: '₹299' })).toBe(true);
    expect(usesPrivateContent({ cloud: true, price: 'Free' })).toBe(false);
    expect(usesPrivateContent({ cloud: true, price: '', audience: 'school' })).toBe(true);
  });

  it('local/demo mode me kuch nahi chhupta (koi cloud hi nahi)', () => {
    expect(usesPrivateContent({ cloud: false, price: '₹299' })).toBe(false);
    expect(usesPrivateContent({ cloud: false, audience: 'school' })).toBe(false);
  });
});

describe('contentUrlFor — local mode', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it('local mode me listing ka url hi file hai', async () => {
    await expect(contentUrlFor({ id: 'x', url: 'https://e/x.pdf' })).resolves.toBe(
      'https://e/x.pdf',
    );
  });

  it('url na ho to null (crash nahi)', async () => {
    await expect(contentUrlFor({ id: 'x' })).resolves.toBeNull();
    await expect(fetchItemContentUrl('x')).resolves.toBeNull();
  });

  it('local mode me private table write skip hota hai', async () => {
    await expect(saveItemContent('x', 'https://e/x.pdf')).resolves.toBe(false);
  });
});

describe('UI wiring — link seedha open na ho', () => {
  const files = [
    'src/components/store/BookStore.tsx',
    'src/components/study/StudyHub.tsx',
    'src/components/study/Library.tsx',
    'src/components/study/LibraryManage.tsx',
  ];

  it('har file-open wali jagah contentUrlFor se link leti hai', () => {
    for (const f of files) {
      expect(read(f), f).toMatch(/contentUrlFor/);
    }
  });

  it('paid content listing me nahi likha jata (LibraryManage route karta hai)', () => {
    const manage = read('src/components/study/LibraryManage.tsx');
    expect(manage).toMatch(/usesPrivateContent\(/);
    expect(manage).toMatch(/saveItemContent\(/);
    // url field private hone par row me nahi jaata.
    expect(manage).toMatch(/url: privateContent \? undefined : fileUrl/);
  });
});

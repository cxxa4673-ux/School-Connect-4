/**
 * @vitest-environment jsdom
 *
 * "Jo button zyada use hota hai wo pehle dikhe."
 *
 * Shelf chips (Books / Guides / Notes / Concept Maps / Formula Sheets / ...)
 * har student ke liye ek jaise nahi hote — koi roz Formula Sheets kholta hai,
 * koi Practice. Ye test us yaaddasht ko pin karta hai:
 *   • per-account (dusre ka taste leak nahi),
 *   • `All` hamesha pehla (reset kabhi neeche nahi khisakta),
 *   • tie par purana order (row naache nahi),
 *   • kharab/na-mila data aur storage band hone par bhi page chalta rahe.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import {
  SHELF_USAGE_KEY,
  orderShelvesByUsage,
  readShelfUsage,
  recordShelfUse,
  shelfUsageStorageKey,
} from '../shelfUsage';

const SHELVES = [
  'All',
  'Books',
  'Guides',
  'Notes',
  'Concept Maps',
  'Formula Sheets',
  'Practice',
  'Revision Papers',
] as const;

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('shelf usage yaaddasht', () => {
  it('naya account = khali hisaab, aur key account ke naam par hoti hai', () => {
    expect(readShelfUsage('user-a')).toEqual({});
    expect(shelfUsageStorageKey('user-a')).toBe(`${SHELF_USAGE_KEY}::user-a`);
    expect(shelfUsageStorageKey('')).toBe(`${SHELF_USAGE_KEY}::anon`);
    expect(shelfUsageStorageKey(null)).toBe(`${SHELF_USAGE_KEY}::anon`);
  });

  it('tap ginti badhata hai aur save rehta hai', () => {
    recordShelfUse('user-a', 'Formula Sheets');
    recordShelfUse('user-a', 'Formula Sheets');
    recordShelfUse('user-a', 'Notes');
    expect(readShelfUsage('user-a')).toEqual({ 'Formula Sheets': 2, Notes: 1 });

    // Naye session me bhi wahi (localStorage se padha jata hai).
    expect(readShelfUsage('user-a')['Formula Sheets']).toBe(2);
  });

  it('hisaab per account hai — dusre student ko apna hi order milta hai', () => {
    recordShelfUse('user-a', 'Practice');
    recordShelfUse('user-b', 'Concept Maps');
    expect(readShelfUsage('user-a')).toEqual({ Practice: 1 });
    expect(readShelfUsage('user-b')).toEqual({ 'Concept Maps': 1 });
    expect(orderShelvesByUsage(SHELVES, readShelfUsage('user-a'))[1]).toBe('Practice');
    expect(orderShelvesByUsage(SHELVES, readShelfUsage('user-b'))[1]).toBe('Concept Maps');
  });

  it('kharab/na-mila data par crash nahi — bas purana order', () => {
    localStorage.setItem(shelfUsageStorageKey('user-a'), '{not json');
    expect(readShelfUsage('user-a')).toEqual({});

    localStorage.setItem(shelfUsageStorageKey('user-a'), JSON.stringify([1, 2, 3]));
    expect(readShelfUsage('user-a')).toEqual({});

    localStorage.setItem(
      shelfUsageStorageKey('user-a'),
      JSON.stringify({ Notes: -5, Books: 'lots', Guides: 3.7, '': 9 }),
    );
    // Sirf asli ginti bachti hai (negative/NaN/khali key nahi).
    expect(readShelfUsage('user-a')).toEqual({ Guides: 3 });
  });

  it('storage band ho (setItem throw) to bhi tap kaam karta hai', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    expect(() => recordShelfUse('user-a', 'Notes')).not.toThrow();
    spy.mockRestore();
  });
});

describe('orderShelvesByUsage', () => {
  it('bina kisi use ke purana (canonical) order — All pehla', () => {
    expect(orderShelvesByUsage(SHELVES, {})).toEqual([...SHELVES]);
  });

  it('sabse zyada use hui shelf `All` ke turant baad aati hai', () => {
    const order = orderShelvesByUsage(SHELVES, { 'Revision Papers': 4, Notes: 1 });
    expect(order.slice(0, 3)).toEqual(['All', 'Revision Papers', 'Notes']);
  });

  it('`All` apni ginti se neeche nahi khisakta', () => {
    const order = orderShelvesByUsage(SHELVES, { All: 99, Books: 2 });
    expect(order[0]).toBe('All');
    expect(order[1]).toBe('Books');
  });

  it('barabar ginti par purana order bana rehta hai (row naache nahi)', () => {
    const usage = { Books: 3, Guides: 3, Notes: 3 };
    expect(orderShelvesByUsage(SHELVES, usage)).toEqual([
      'All',
      'Books',
      'Guides',
      'Notes',
      'Concept Maps',
      'Formula Sheets',
      'Practice',
      'Revision Papers',
    ]);
  });

  it('list ke bahar ki key order nahi badalti', () => {
    const order = orderShelvesByUsage(SHELVES, { 'Kuch Aur': 50 } as never);
    expect(order).toEqual([...SHELVES]);
  });
});

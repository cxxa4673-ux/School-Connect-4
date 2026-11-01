/**
 * feesLine — batch fees are free text typed by a school admin, and it is shown
 * on the PUBLIC institute profile. "₹" is prefixed by the renderer, so a value
 * that already carries a currency word used to print "₹₹4,500" / "₹Rs. 4500".
 */
import { describe, expect, it } from 'vitest';
import { feesLine } from '../../components/discovery/discoveryHelpers';

describe('feesLine', () => {
  it('prefixes a single ₹', () => {
    expect(feesLine('4,500 / month')).toBe('₹4,500 / month');
  });

  it('does not double a ₹ the school typed', () => {
    expect(feesLine('₹4,500')).toBe('₹4,500');
    expect(feesLine('  ₹ 4,500 / month ')).toBe('₹4,500 / month');
  });

  it('drops a written currency word', () => {
    expect(feesLine('Rs. 4500')).toBe('₹4500');
    expect(feesLine('Rs 4500')).toBe('₹4500');
    expect(feesLine('INR 4500')).toBe('₹4500');
  });

  it('keeps the honest empty state', () => {
    expect(feesLine()).toBe('Fees publish nahi ki');
    expect(feesLine('   ')).toBe('Fees publish nahi ki');
    expect(feesLine('₹')).toBe('Fees publish nahi ki');
  });
});

describe('parseSeatCount', () => {
  it('reads a plain or noisy number', async () => {
    const { parseSeatCount } = await import('../validate');
    expect(parseSeatCount('30')).toBe(30);
    expect(parseSeatCount(' 1,200 ')).toBe(1200);
  });

  it('never invents a number for a typo', async () => {
    const { parseSeatCount } = await import('../validate');
    // These used to become NaN (stored as null) or a silent 1-seat batch.
    expect(parseSeatCount('twenty')).toBeUndefined();
    expect(parseSeatCount('')).toBeUndefined();
    expect(parseSeatCount('   ')).toBeUndefined();
    expect(parseSeatCount('0')).toBeUndefined();
    expect(parseSeatCount(undefined)).toBeUndefined();
    expect(parseSeatCount(Number.NaN)).toBeUndefined();
    expect(parseSeatCount(-4)).toBeUndefined();
  });
});

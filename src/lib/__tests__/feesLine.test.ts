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

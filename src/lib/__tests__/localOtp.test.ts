// @vitest-environment jsdom
/**
 * localOtp: the demo-mode 6-digit code store.
 *
 * Pins the contract the sweep verified: codes are 6 digits, freshly minted
 * codes differ, keys are namespaced per flow (a signup code can never be
 * spent on another flow's gate), and validation enforces expiry + attempt
 * caps. The mint uses WebCrypto entropy (see issueLocalCode).
 */

import { beforeEach, describe, expect, it } from 'vitest';
import { issueLocalCode, checkLocalCode } from '../localOtp';

beforeEach(() => {
  localStorage.clear();
});

describe('issueLocalCode', () => {
  it('mints 6-digit codes that differ across calls', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const code = issueLocalCode(`key:${i}`);
      expect(code).toMatch(/^\d{6}$/);
      seen.add(code);
    }
    // 20 fresh mints from a real entropy source never all collide.
    expect(seen.size).toBeGreaterThan(1);
  });
});

describe('checkLocalCode', () => {
  it('accepts the minted code for its own key only', () => {
    const code = issueLocalCode('confirm:a@example.com');
    expect(checkLocalCode('confirm:a@example.com', code)).toEqual({ ok: true });
    // Same code, different flow namespace → rejected.
    expect(checkLocalCode('link:email:a@example.com', code).ok).toBe(false);
    expect(checkLocalCode('sms:+911234567890', code).ok).toBe(false);
  });

  it('rejects wrong codes and kills the code after five attempts', () => {
    const code = issueLocalCode('confirm:b@example.com');
    for (let i = 0; i < 4; i++) {
      expect(checkLocalCode('confirm:b@example.com', '000000').ok).toBe(false);
    }
    const fifth = checkLocalCode('confirm:b@example.com', '000000');
    expect(fifth.ok).toBe(false);
    // Even the correct code is dead now — a re-mint is required.
    expect(checkLocalCode('confirm:b@example.com', code).ok).toBe(false);
    const fresh = issueLocalCode('confirm:b@example.com');
    expect(checkLocalCode('confirm:b@example.com', fresh)).toEqual({ ok: true });
  });

  it('rejects expired codes', () => {
    const code = issueLocalCode('confirm:c@example.com');
    const map = JSON.parse(localStorage.getItem('sc_pending_confirmation') as string);
    map['confirm:c@example.com'].expiresAt = Date.now() - 1000;
    localStorage.setItem('sc_pending_confirmation', JSON.stringify(map));
    const res = checkLocalCode('confirm:c@example.com', code);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/expired/i);
  });
});

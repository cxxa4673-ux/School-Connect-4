// @vitest-environment jsdom
/**
 * A minted School-Connect ID must not already belong to someone else.
 *
 * Local phone sign-up used `SC-STU-${random 1000–9999}` — 9000 values. With a few
 * dozen demo accounts on one device two students share an id, and a parent who
 * types that id is linked to whichever record is found first. `pickUnusedScId()`
 * never returns a taken code, and `localSchoolConnectIds()` collects the taken
 * ones from the local registry.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const ACCOUNTS_KEY = 'sc_demo_accounts';

const account = (id: string) => ({
  profile: { id: `u-${id}`, name: id, schoolConnectId: id },
  salt: 's',
  hash: 'h',
  algo: 'fnv1a-1000',
  updatedAt: '2026-10-27T00:00:00Z',
  confirmed: true,
});

beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
});

describe('minting a unique School-Connect ID', () => {
  it('skips a code another local account already has', async () => {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify({ 'phone:1': account('SC-STU-4821') }));
    const { localSchoolConnectIds, pickUnusedScId } = await import('../authService');
    const taken = localSchoolConnectIds();
    expect(taken.has('SC-STU-4821')).toBe(true);
    // A "random" that keeps proposing the taken code must fall through to a free one.
    let first = true;
    const random = () => {
      if (first) {
        first = false;
        return (4821 - 1000) / 9000;
      }
      return 0.5;
    };
    expect(pickUnusedScId(taken, random)).toBe('SC-STU-5500');
  });

  it('never returns a code from the taken set', async () => {
    const { pickUnusedScId } = await import('../authService');
    const taken = new Set(['SC-STU-1000', 'SC-STU-1001']);
    for (let i = 0; i < 200; i += 1) {
      expect(taken.has(pickUnusedScId(taken))).toBe(false);
    }
  });

  it('falls back to a six-digit code when the short space is exhausted', async () => {
    const { pickUnusedScId } = await import('../authService');
    const taken = new Set<string>();
    for (let code = 1000; code <= 9999; code += 1) taken.add(`SC-STU-${code}`);
    const picked = pickUnusedScId(taken, () => 0);
    expect(picked).toMatch(/^SC-STU-\d{6}$/);
    expect(taken.has(picked)).toBe(false);
  });

  it('keeps the documented short format when nothing is taken', async () => {
    const { pickUnusedScId } = await import('../authService');
    expect(pickUnusedScId(new Set(), () => 0)).toBe('SC-STU-1000');
  });
});

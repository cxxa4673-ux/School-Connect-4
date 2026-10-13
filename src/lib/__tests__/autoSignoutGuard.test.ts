/**
 * @vitest-environment jsdom
 */
/**
 * PINNED BEHAVIOUR: automatic sign-outs are budgeted.
 *
 * The visible bug was never a single wrong check — it was a wrong check allowed
 * to repeat (signed in → tick → signed out → boot restores → signed in → …).
 * These tests keep the repetition impossible: the first genuine rejection still
 * signs the user out, the third one inside 30 minutes does not.
 */
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import {
  AUTO_SIGNOUT_WINDOW_MS,
  MAX_AUTOMATIC_SIGNOUTS,
  automaticSignOutCount,
  autoSignOutTripped,
  clearAutomaticSignOutLog,
  requestAutomaticSignOut,
} from '../autoSignoutGuard';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const T0 = 1_700_000_000_000;

describe('automatic sign-out circuit breaker', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('allows the first genuine rejection — a deleted account still signs out', () => {
    const first = requestAutomaticSignOut(T0);
    expect(first.allowed).toBe(true);
    expect(first.recent).toBe(1);
  });

  it('blocks the third automatic sign-out inside the window', () => {
    expect(requestAutomaticSignOut(T0).allowed).toBe(true);
    expect(requestAutomaticSignOut(T0 + 60_000).allowed).toBe(true);

    const third = requestAutomaticSignOut(T0 + 120_000);
    expect(third.allowed).toBe(false);
    expect(third.recent).toBe(MAX_AUTOMATIC_SIGNOUTS);
    expect(third.retryInMs).toBeGreaterThan(0);
    // A refused sign-out must not be recorded, or the window would never drain.
    expect(automaticSignOutCount(T0 + 120_000)).toBe(MAX_AUTOMATIC_SIGNOUTS);
  });

  it('stays blocked for the rest of the window, then lets go', () => {
    requestAutomaticSignOut(T0);
    requestAutomaticSignOut(T0 + 1_000);

    expect(requestAutomaticSignOut(T0 + AUTO_SIGNOUT_WINDOW_MS - 1).allowed).toBe(false);
    // The oldest record has now aged out of the window.
    expect(requestAutomaticSignOut(T0 + AUTO_SIGNOUT_WINDOW_MS + 1).allowed).toBe(true);
  });

  it('resets when a real Supabase session hydrates', () => {
    requestAutomaticSignOut(T0);
    requestAutomaticSignOut(T0 + 1_000);
    expect(autoSignOutTripped(T0 + 2_000)).toBe(true);

    clearAutomaticSignOutLog();

    expect(autoSignOutTripped(T0 + 2_000)).toBe(false);
    expect(automaticSignOutCount(T0 + 2_000)).toBe(0);
    expect(requestAutomaticSignOut(T0 + 3_000).allowed).toBe(true);
  });

  it('a corrupt log is treated as no history (never traps anyone signed out)', () => {
    localStorage.setItem('sc_auto_signout_log', '{not json');
    expect(requestAutomaticSignOut(T0).allowed).toBe(true);

    localStorage.setItem('sc_auto_signout_log', JSON.stringify({ nope: true }));
    expect(requestAutomaticSignOut(T0).allowed).toBe(true);

    // NaN serialises to null and non-numbers are dropped; a real recent entry
    // still counts. (A future timestamp would be dropped too — see below.)
    localStorage.setItem('sc_auto_signout_log', JSON.stringify([NaN, 'x', T0 - 5]));
    expect(automaticSignOutCount(T0)).toBe(1);
  });

  it('fails open when storage itself throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied');
    });

    expect(requestAutomaticSignOut(T0).allowed).toBe(true);
    expect(requestAutomaticSignOut(T0).allowed).toBe(true);
    expect(requestAutomaticSignOut(T0).allowed).toBe(true);
  });

  it('ignores timestamps from the future and from before the window', () => {
    localStorage.setItem(
      'sc_auto_signout_log',
      JSON.stringify([T0 - AUTO_SIGNOUT_WINDOW_MS - 5, T0 + 10_000])
    );
    expect(automaticSignOutCount(T0)).toBe(0);
    expect(requestAutomaticSignOut(T0).allowed).toBe(true);
  });
});

describe('AppContext wiring (source scan)', () => {
  const src = readFileSync(join(process.cwd(), 'src/context/AppContext.tsx'), 'utf8');

  it('asks the breaker before every automatic sign-out', () => {
    const fn = src.slice(
      src.indexOf('const hardSignOutDeadSession = async'),
      src.indexOf('useEffect(() => {', src.indexOf('const hardSignOutDeadSession = async'))
    );
    expect(fn).toContain('requestAutomaticSignOut()');
    // Refused → put the device shell up, label it honestly, back off, keep
    // repairing, and never reach the sign-out below.
    const warnIdx = fn.indexOf('logger.warn(') !== -1 ? fn.indexOf('logger.warn(') : fn.indexOf('console.warn(');
    const refused = fn.slice(fn.indexOf('if (!guard.allowed) {'), warnIdx);
    expect(refused).toContain('restoreLocalSession()');
    expect(refused).toContain("noteSessionBacking(kept ? 'local' : 'none')");
    expect(refused).toContain('setIsAuthenticated(true)');
    expect(refused).toContain('setIsAuthLoading(false)');
    expect(refused).toContain("void attemptSessionUpgrade('signout-guard')");
    // …and it bails out before the real sign-out below can run.
    expect(refused).toMatch(/return;/);
    expect(refused).not.toContain('await signout()');
  });

  it('resets the budget only on a SERVER-CONFIRMED healthy session', () => {
    // Mere hydration must not reset it: a loop re-hydrates the same session on
    // every boot, so that would let the loop run forever.
    const hydrate = src.slice(
      src.indexOf('const noteSessionBacking ='),
      src.indexOf('// Seed from the address bar')
    );
    expect(hydrate).not.toContain('clearAutomaticSignOutLog');

    const verify = src.slice(
      src.indexOf('const confirmSessionIsDead = async'),
      src.indexOf('const hardSignOutDeadSession = async')
    );
    expect(verify).toContain('clearAutomaticSignOutLog()');
    // A transient (network / 5xx) answer is not proof of health either.
    expect(verify).toMatch(/Boolean\(r\.valid\) && !r\.transient/);
  });
});

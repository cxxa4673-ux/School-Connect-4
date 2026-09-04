/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { shouldClearStaleDemoOnMount } from '../../context/AppContext';
import { INITIAL_PROFILES } from '../../data/mockData';
import {
  writeSession,
  readSession,
  restoreLocalSession,
  clearSession,
  setRememberMe,
} from '../../services/authService';
import type { UserProfile } from '../../types';

// Regression guard for the bug where the site opened straight on the seeded demo
// dashboard and real logins failed with "No matching demo account": a stale demo
// session (Aarav) was auto-restored and occupied the session key. The app now
// clears that stale session on mount unless demo mode was explicitly requested.

const KEY = 'sc_auth_session';

// A genuine account, exactly the shape buildProfile() produces (timestamp id).
const realAccount: UserProfile = {
  id: `user_${Date.now()}`,
  name: 'Riya Verma',
  email: 'riya.verma@gmail.com',
  role: 'student',
  accountType: 'independent',
  schoolConnectId: 'SC-STU-9001',
  avatar: '',
  targetExam: 'JEE Main',
  createdAt: new Date().toISOString(),
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  setRememberMe(true);
});

describe('shouldClearStaleDemoOnMount', () => {
  it('clears the seeded demo profile when demo was NOT requested', () => {
    expect(shouldClearStaleDemoOnMount(INITIAL_PROFILES.student, false)).toBe(true);
  });

  it('keeps the seeded demo profile when demo WAS requested (?demo=1 / flag)', () => {
    expect(shouldClearStaleDemoOnMount(INITIAL_PROFILES.student, true)).toBe(false);
  });

  it('never clears a genuine account (timestamp id != demo id)', () => {
    expect(shouldClearStaleDemoOnMount(realAccount, false)).toBe(false);
    expect(shouldClearStaleDemoOnMount(realAccount, true)).toBe(false);
  });

  it('is a no-op when there is no stored session', () => {
    expect(shouldClearStaleDemoOnMount(null, false)).toBe(false);
    expect(shouldClearStaleDemoOnMount(null, true)).toBe(false);
  });
});

describe('stale demo session end-to-end (restore -> clear -> real login)', () => {
  it('a stored demo session restores as the demo profile, then is dropped', () => {
    // Simulate what an earlier build's auto-login left in storage.
    writeSession(
      JSON.stringify({ mode: 'local', profile: INITIAL_PROFILES.student, email: INITIAL_PROFILES.student.email })
    );
    const restored = restoreLocalSession();
    expect(restored?.id).toBe(INITIAL_PROFILES.student.id);
    expect(shouldClearStaleDemoOnMount(restored, false)).toBe(true);

    // The mount effect's action: clear it so the login page shows.
    clearSession();
    expect(readSession()).toBeNull();
    expect(restoreLocalSession()).toBeNull();
  });

  it('after the stale demo is cleared, a real sign-up session is kept', () => {
    clearSession();
    // User signs up -> a genuine local session is written.
    writeSession(JSON.stringify({ mode: 'local', profile: realAccount, email: realAccount.email }));
    const restored = restoreLocalSession();
    expect(restored?.id).toBe(realAccount.id);
    // Must NOT be treated as stale demo.
    expect(shouldClearStaleDemoOnMount(restored, false)).toBe(false);
    expect(readSession()).not.toBeNull();
    expect(readSession()).toContain(realAccount.email);
    expect(localStorage.getItem(KEY)).not.toBeNull();
  });
});

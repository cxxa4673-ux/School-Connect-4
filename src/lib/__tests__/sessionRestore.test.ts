/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach } from 'vitest';
import {
  writeSession,
  readSession,
  restoreLocalSession,
  clearSession,
  setRememberMe,
} from '../../services/authService';
import type { UserProfile } from '../../types';

/**
 * Session restore, now that there is only one kind of account.
 *
 * This file used to guard a different bug: the site opened straight on a seeded
 * demo dashboard and real logins failed with "No matching demo account",
 * because an auto-restored demo session (Aarav) occupied the session key. The
 * seed data and the demo mount-clear are both gone, so what has to hold now is
 * simpler and stricter — the ONLY session that can ever be restored is one a
 * real sign-in wrote, and signing out must leave nothing behind.
 */

const KEY = 'sc_auth_session';

/** A genuine account, exactly the shape buildProfile() produces. */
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

describe('a cold start with nothing stored', () => {
  it('restores no session at all', () => {
    expect(readSession()).toBeNull();
    expect(restoreLocalSession()).toBeNull();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('is unaffected by the legacy demo flag an older build may have left', () => {
    sessionStorage.setItem('sc_dev_demo', '1');
    expect(restoreLocalSession()).toBeNull();
  });
});

describe('a real session round-trips', () => {
  it('writes, restores and keeps the signed-in account', () => {
    writeSession(JSON.stringify({ mode: 'local', profile: realAccount, email: realAccount.email }));
    const restored = restoreLocalSession();
    expect(restored?.id).toBe(realAccount.id);
    expect(restored?.email).toBe(realAccount.email);
    expect(readSession()).toContain(realAccount.email);
    expect(localStorage.getItem(KEY)).not.toBeNull();
  });

  it('stores no password or password-equivalent alongside it', () => {
    writeSession(JSON.stringify({ mode: 'local', profile: realAccount, email: realAccount.email }));
    const raw = localStorage.getItem(KEY) || '';
    expect(raw.toLowerCase()).not.toContain('password');
  });

  it('signing out leaves nothing to restore', () => {
    writeSession(JSON.stringify({ mode: 'local', profile: realAccount, email: realAccount.email }));
    expect(restoreLocalSession()).not.toBeNull();

    clearSession();
    expect(readSession()).toBeNull();
    expect(restoreLocalSession()).toBeNull();
    expect(localStorage.getItem(KEY)).toBeNull();
  });
});

describe('a corrupt or foreign session is not restored', () => {
  it('ignores malformed JSON instead of throwing', () => {
    localStorage.setItem(KEY, '{not json');
    expect(() => restoreLocalSession()).not.toThrow();
    expect(restoreLocalSession()).toBeNull();
  });

  it('ignores a session with no profile', () => {
    writeSession(JSON.stringify({ mode: 'local', email: realAccount.email }));
    expect(restoreLocalSession()).toBeFalsy();
  });
});

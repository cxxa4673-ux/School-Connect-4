/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { setRememberMe, writeSession, readSession, clearSession } from '../../services/authService';

// Verifies the "Remember me" persistence contract:
//   remember ON  -> session in localStorage  (survives restart)
//   remember OFF -> session in sessionStorage (cleared on tab close)

const KEY = 'sc_auth_session';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  setRememberMe(true);
});

describe('remember-me session persistence', () => {
  it('remember ON writes to localStorage only', () => {
    setRememberMe(true);
    writeSession('{"a":1}');
    expect(localStorage.getItem(KEY)).toBe('{"a":1}');
    expect(sessionStorage.getItem(KEY)).toBeNull();
    expect(readSession()).toBe('{"a":1}');
  });

  it('remember OFF writes to sessionStorage only and clears localStorage', () => {
    setRememberMe(true);
    writeSession('{"a":1}');
    setRememberMe(false);
    writeSession('{"b":2}');
    expect(sessionStorage.getItem(KEY)).toBe('{"b":2}');
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(readSession()).toBe('{"b":2}');
  });

  it('readSession prefers sessionStorage then localStorage', () => {
    localStorage.setItem(KEY, 'L');
    expect(readSession()).toBe('L');
    sessionStorage.setItem(KEY, 'S');
    expect(readSession()).toBe('S');
  });

  it('clearSession removes both', () => {
    setRememberMe(true);
    writeSession('x');
    setRememberMe(false);
    writeSession('y');
    clearSession();
    expect(readSession()).toBeNull();
  });
});

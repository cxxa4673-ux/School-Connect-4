// @vitest-environment jsdom
/**
 * Phone-OTP flow tests.
 *
 * These pin the behaviour that is easy to get wrong in this flow and hard to
 * debug in a browser: single-use reCAPTCHA verifier handling, the
 * "no pending challenge" guard, retry-after-wrong-code, and — most importantly
 * — that the browser never sends or derives a password. The last one is the
 * security property that the common copy-paste version of this feature gets wrong
 * (it derives the Supabase password from the public Firebase UID, which anyone
 * holding that UID can replay), so it is asserted explicitly here rather than
 * left to code review. See the guard block in bugSweep.test.ts for the pattern
 * that must never come back.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Controllable config: which providers this "deployment" has.
const config = vi.hoisted(() => ({
  supabase: false,
  firebase: false,
  storageMode: 'local' as 'local' | 'supabase',
  /** What `supabase.auth.signInWithOtp` resolves to for the next call. */
  supabaseOtp: { error: null as { message: string } | null },
}));

vi.mock('../../lib/config', () => ({
  getStorageMode: () => config.storageMode,
  isSupabaseConfigured: () => config.supabase,
  isFirebaseConfigured: () => config.firebase,
  getFirebaseConfig: () =>
    config.firebase
      ? {
          apiKey: 'k',
          authDomain: 'p.firebaseapp.com',
          projectId: 'p',
          storageBucket: 'p.appspot.com',
          messagingSenderId: '1',
          appId: '1:1:web:1',
        }
      : null,
}));

// The Supabase client, only for the provider-selection assertions.
vi.mock('../../lib/supabase', () => ({
  getSupabase: () =>
    config.supabase
      ? {
          auth: {
            // Resolves to `config.supabaseOtp` so a test can simulate the
            // "Phone provider is switched off" rejection this project actually
            // returns (its /auth/v1/settings has "phone": false).
            signInWithOtp: vi.fn(async () => ({ ...config.supabaseOtp })),
            verifyOtp: vi.fn(async () => ({ data: null, error: { message: 'not used' } })),
          },
        }
      : null,
}));

// `ensureProfile` hits the network in the real app; the phone path only needs
// "a profile came back".
//
// The mock has to cover the WHOLE surface phoneAuthService imports, not just
// ensureProfile. A successful Firebase verify also writes the local session and
// adopts the server-minted app session; with those imports left undefined the
// call threw a TypeError *inside* the verify try-block, which the catch read as
// an unrecoverable error and reported as a failed login — so "wrong code, then
// retry" looked broken when the retry had actually succeeded.
vi.mock('../../services/authService', () => ({
  ensureProfile: vi.fn(async (id: string) => ({ id, name: 'Test User', email: '', role: 'student' })),
  writeSession: vi.fn(),
  syncServerSession: vi.fn(async () => ({ ok: true })),
  absorbLoginServerSession: vi.fn(),
  findLocalPhoneAccount: vi.fn(() => null),
  rememberLocalPhoneAccount: vi.fn(),
}));

// Fake Firebase SDK: records calls, lets a test decide whether a send succeeds.
const firebaseState = vi.hoisted(() => ({
  constructed: 0,
  cleared: 0,
  sendError: null as Error | null,
  confirmError: null as Error | null,
  idToken: 'firebase.id.token',
  phoneNumber: '+919876543210',
  lastPhone: '' as string,
}));

vi.mock('../../firebaseClient', () => ({
  loadFirebaseAuth: async () => ({
    auth: {},
    RecaptchaVerifierCtor: class {
      constructor() {
        firebaseState.constructed += 1;
      }
      clear() {
        firebaseState.cleared += 1;
      }
    },
    signInWithPhoneNumber: async (_auth: unknown, phone: string, _verifier: unknown) => {
      firebaseState.lastPhone = phone;
      if (firebaseState.sendError) throw firebaseState.sendError;
      return {
        confirm: async (code: string) => {
          if (firebaseState.confirmError) throw firebaseState.confirmError;
          if (code !== '654321') {
            const err = new Error('auth/invalid-verification-code: The SMS code does not match.');
            throw err;
          }
          return {
            user: {
              uid: 'fb-uid-1',
              phoneNumber: firebaseState.phoneNumber,
              getIdToken: async () => firebaseState.idToken,
            },
          };
        },
      };
    },
  }),
  isFirebaseAvailable: () => config.firebase,
  firebaseProjectId: () => 'p',
}));

import {
  activePhoneProvider,
  initRecaptcha,
  normalizePhoneE164,
  phoneOtpPendingFor,
  resetPhoneOtpFlow,
  sendSmsOtp,
  verifySmsOtp,
  __resetPhoneAuthForTests,
} from '../../services/phoneAuthService';

const fetchMock = vi.fn();

beforeEach(() => {
  config.supabase = false;
  config.firebase = false;
  config.storageMode = 'local';
  config.supabaseOtp = { error: null };
  firebaseState.constructed = 0;
  firebaseState.cleared = 0;
  firebaseState.sendError = null;
  firebaseState.confirmError = null;
  firebaseState.lastPhone = '';
  __resetPhoneAuthForTests();
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('normalizePhoneE164', () => {
  it('assumes India for a bare 10-digit number and strips formatting', () => {
    expect(normalizePhoneE164('98765 43210')).toEqual({ ok: true, value: '+919876543210' });
    expect(normalizePhoneE164('+91 (98765) 43210')).toEqual({ ok: true, value: '+919876543210' });
    expect(normalizePhoneE164('00919876543210')).toEqual({ ok: true, value: '+919876543210' });
  });

  it('refuses to guess a country code for non-10-digit input', () => {
    const bad = normalizePhoneE164('5551234');
    if (bad.ok) throw new Error('expected a rejection');
    expect(bad.error).toMatch(/country code/i);
  });

  it('rejects empty and non-numeric junk', () => {
    expect(normalizePhoneE164('   ').ok).toBe(false);
    expect(normalizePhoneE164('+91abcdefg').ok).toBe(false);
  });
});

describe('provider selection', () => {
  it('FIREBASE-FIRST: prefers Firebase when both backends are configured', () => {
    // Owner's rule: "pehle Firebase se hoga, agar Firebase na ho tab Supabase
    // se". With both configured the SMS goes through Firebase Phone Auth.
    config.supabase = true;
    config.storageMode = 'supabase';
    config.firebase = true;
    expect(activePhoneProvider()).toBe('firebase');
  });

  it('falls back to Supabase when only Supabase is configured (no Firebase)', () => {
    config.supabase = true;
    config.storageMode = 'supabase';
    config.firebase = false;
    expect(activePhoneProvider()).toBe('supabase');
  });

  it('uses Firebase when only Firebase is configured', () => {
    config.firebase = true;
    expect(activePhoneProvider()).toBe('firebase');
  });

  it('says so plainly when nothing can send an SMS', async () => {
    // A real-backend deployment without any SMS provider still gets the plain
    // configuration error. (Local/demo mode intentionally falls back to a
    // demo-inbox code instead — covered in contactLink.test.ts.)
    config.storageMode = 'supabase';
    const res = await sendSmsOtp('9876543210');
    expect(res.ok).toBe(false);
    expect(res.providerUnavailable).toBe(true);
    expect(String(res.error)).toMatch(/not configured/i);
    // No network call, no half-started flow.
    expect(fetchMock).not.toHaveBeenCalled();
    expect(phoneOtpPendingFor()).toBeNull();
  });
});

/**
 * FIREBASE-FIRST: with both backends configured the SMS always goes through
 * Firebase Phone Auth first. Firebase's OWN Phone provider can still be switched
 * off / region-blocked (the live project's "SMS unable to be sent until this
 * region enabled" case), in which case the send REVERSE-falls back to Supabase's
 * Phone provider rather than dead-ending. When Supabase Phone is off too (or
 * Firebase's error is not a config-class one), the error must say so honestly.
 */
describe('Firebase → Supabase reverse fallthrough when Firebase SMS is blocked', () => {
  const supabasePhoneOff = () => {
    config.supabase = true;
    config.storageMode = 'supabase';
    config.supabaseOtp = { error: { message: 'Phone provider is not enabled' } };
  };

  it('uses Firebase directly when both are configured and Firebase works', async () => {
    supabasePhoneOff(); // Supabase phone off should not even matter on the happy path
    config.firebase = true;
    __resetPhoneAuthForTests();

    expect(activePhoneProvider()).toBe('firebase');
    const res = await sendSmsOtp('9876543210');

    expect(res.ok).toBe(true);
    expect(res.provider).toBe('firebase');
    expect(firebaseState.lastPhone).toBe('+919876543210');
    expect(phoneOtpPendingFor()).toBe('+919876543210');
  });

  it('reverse-falls back to Supabase when Firebase Phone is region-blocked / off', async () => {
    // Supabase Phone is ON here; Firebase reports the region/OPERATION_NOT_ALLOWED
    // blocker that the live deployment hit.
    config.supabase = true;
    config.storageMode = 'supabase';
    config.supabaseOtp = { error: null }; // Supabase send succeeds
    config.firebase = true;
    firebaseState.sendError = new Error(
      'auth/operation-not-allowed: SMS unable to be sent until this region enabled.'
    );
    __resetPhoneAuthForTests();

    const res = await sendSmsOtp('9876543210');
    expect(res.ok).toBe(true);
    expect(res.provider).toBe('supabase'); // the reverse fallback carried it
    expect(phoneOtpPendingFor()).toBe('+919876543210');
  });

  it('reports BOTH providers dead when Firebase is blocked and Supabase Phone is off', async () => {
    supabasePhoneOff();
    config.firebase = true;
    firebaseState.sendError = new Error(
      'auth/operation-not-allowed: SMS unable to be sent until this region enabled.'
    );
    __resetPhoneAuthForTests();

    const res = await sendSmsOtp('9876543210');
    expect(res.ok).toBe(false);
    expect(res.providerUnavailable).toBe(true);
    // The combined message names the Firebase console fix AND Supabase phone.
    expect(String(res.error)).toMatch(/Firebase SMS/i);
    expect(String(res.error)).toMatch(/Supabase SMS/i);
    expect(phoneOtpPendingFor()).toBeNull();
  });

  it('recognises the snake_case / prose Firebase provider-off errors as reverse-fallback triggers', async () => {
    for (const message of [
      'auth/operation-not-allowed: SMS unable to be sent until this region enabled.',
      'auth/configuration-not-found: Identity Toolkit API has not been used',
      'auth/api-key-not-valid: please verify your API key',
    ]) {
      config.supabase = true;
      config.storageMode = 'supabase';
      config.supabaseOtp = { error: null };
      config.firebase = true;
      firebaseState.sendError = new Error(message);
      firebaseState.lastPhone = '';
      __resetPhoneAuthForTests();

      const res = await sendSmsOtp('9876543210');
      expect(res.ok, message).toBe(true);
      expect(res.provider, message).toBe('supabase');
    }
  });

  it('does NOT reverse-fall back for a non-config Firebase error (rate limit etc.)', async () => {
    config.supabase = true;
    config.storageMode = 'supabase';
    config.supabaseOtp = { error: null };
    config.firebase = true;
    // A rate limit is not a dead-provider error; switching providers must not
    // silently mask it by burning a Supabase send too.
    firebaseState.sendError = new Error('auth/too-many-requests: We have blocked all requests.');
    __resetPhoneAuthForTests();

    const res = await sendSmsOtp('9876543210');
    expect(res.ok).toBe(false);
    expect(String(res.error)).toMatch(/too many codes|too-many-requests/i);
    expect(phoneOtpPendingFor()).toBeNull();
  });

  it('still reports the Firebase console fix when there is no Supabase to fall back to', async () => {
    config.firebase = true;
    config.supabase = false;
    config.storageMode = 'local';
    firebaseState.sendError = new Error(
      'auth/operation-not-allowed: SMS unable to be sent until this region enabled.'
    );
    __resetPhoneAuthForTests();

    const res = await sendSmsOtp('9876543210');
    expect(res.ok).toBe(false);
    expect(String(res.error)).toMatch(/Firebase Console|Phone/i);
    expect(phoneOtpPendingFor()).toBeNull();
  });
});

describe('recaptcha verifier lifecycle', () => {
  it('constructs the verifier once and reuses it', async () => {
    config.firebase = true;
    await initRecaptcha();
    await initRecaptcha();
    expect(firebaseState.constructed).toBe(1);
  });

  it('rebuilds the verifier after a failed send (a used reCAPTCHA token is not reusable)', async () => {
    config.firebase = true;
    firebaseState.sendError = new Error('auth/network-request-failed');
    const first = await sendSmsOtp('9876543210');
    expect(first.ok).toBe(false);
    expect(firebaseState.cleared).toBeGreaterThanOrEqual(1);

    firebaseState.sendError = null;
    const second = await sendSmsOtp('9876543210');
    expect(second.ok).toBe(true);
    expect(firebaseState.constructed).toBe(2);
  });

  it('creates #recaptcha-container when the page forgot it', async () => {
    document.getElementById('recaptcha-container')?.remove();
    config.firebase = true;
    await initRecaptcha();
    expect(document.getElementById('recaptcha-container')).toBeTruthy();
  });
});

describe('send / verify guards', () => {
  it('refuses to verify before a code was requested', async () => {
    config.firebase = true;
    const res = await verifySmsOtp('654321');
    expect(res.ok).toBe(false);
    expect(String(res.error)).toMatch(/no code is pending/i);
  });

  it('requires all six digits', async () => {
    config.firebase = true;
    await sendSmsOtp('9876543210');
    const res = await verifySmsOtp('1234');
    expect(res.ok).toBe(false);
    expect(String(res.error)).toMatch(/6-digit/i);
  });

  it('keeps the challenge alive after a wrong code, then signs in on the retry', async () => {
    config.firebase = true;
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, user: { id: 'u1', name: 'A', role: 'student' } }),
    } as never);

    await sendSmsOtp('9876543210');
    const wrong = await verifySmsOtp('111111');
    expect(wrong.ok).toBe(false);
    expect(String(wrong.error)).toMatch(/does not match/i);
    expect(phoneOtpPendingFor()).toBe('+919876543210'); // still pending

    const right = await verifySmsOtp('654321');
    expect(right.ok).toBe(true);
    expect(right.user?.id).toBe('u1');
    expect(phoneOtpPendingFor()).toBeNull(); // consumed
  });
});

describe('the exchange request itself', () => {
  it('sends only the ID token — never a password, never a synthetic email', async () => {
    config.firebase = true;
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, user: { id: 'u1', name: 'A', role: 'student' } }),
    } as never);

    await sendSmsOtp('9876543210');
    await verifySmsOtp('654321');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/auth/phone-session');
    const body = JSON.parse(String(init.body));
    expect(Object.keys(body)).toEqual(['idToken']);
    expect(body.idToken).toBe('firebase.id.token');
    const serialised = JSON.stringify(body).toLowerCase();
    expect(serialised).not.toContain('password');
    expect(serialised).not.toContain('internal');
  });

  it('surfaces the server reason when the exchange fails', async () => {
    config.firebase = true;
    fetchMock.mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ ok: false, error: 'ID token signature is not valid.' }),
    } as never);

    await sendSmsOtp('9876543210');
    const res = await verifySmsOtp('654321');
    expect(res.ok).toBe(false);
    expect(String(res.error)).toMatch(/signature is not valid/i);
  });
});

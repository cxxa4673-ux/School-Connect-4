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
  /** The server's own SMS sender (Twilio/2Factor) — from /api/public-config. */
  serverSms: false,
  storageMode: 'local' as 'local' | 'supabase',
  /** What `supabase.auth.signInWithOtp` resolves to for the next call. */
  supabaseOtp: { error: null as { message: string } | null },
}));

vi.mock('../../lib/config', () => ({
  getStorageMode: () => config.storageMode,
  isSupabaseConfigured: () => config.supabase,
  isFirebaseConfigured: () => config.firebase,
  isServerSmsAvailable: () => config.serverSms,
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
//
// The server-OTP channel goes through requestLoginOtp / verifyLoginOtp, driven
// by `serverOtp` below.
const serverOtp = vi.hoisted(() => ({
  send: {
    ok: true,
    message: 'sent',
    devOtp: '',
    error: '',
    smsUnavailable: false,
  } as { ok: boolean; message: string; devOtp: string; error: string; smsUnavailable?: boolean },
  verify: { ok: true, user: null as unknown, error: '' },
  calls: [] as Array<{ fn: string; a1: string; a2: string }>,
}));

vi.mock('../../services/authService', () => ({
  ensureProfile: vi.fn(async (id: string) => ({ id, name: 'Test User', email: '', role: 'student' })),
  writeSession: vi.fn(),
  syncServerSession: vi.fn(async () => ({ ok: true })),
  absorbLoginServerSession: vi.fn(),
  findLocalPhoneAccount: vi.fn(() => null),
  rememberLocalPhoneAccount: vi.fn(),
  requestLoginOtp: vi.fn(async (identifier: string, channel: string) => {
    serverOtp.calls.push({ fn: 'send', a1: identifier, a2: channel });
    return serverOtp.send.ok
      ? { ok: true, message: serverOtp.send.message, devOtp: serverOtp.send.devOtp || undefined }
      : {
          ok: false,
          error: serverOtp.send.error || 'send failed',
          // The server's 503 "no SMS channel" body carries this flag; the send
          // chain must surface it as providerUnavailable (owner-guide trigger).
          smsUnavailable: serverOtp.send.smsUnavailable === true,
        };
  }),
  verifyLoginOtp: vi.fn(async (identifier: string, code: string, channel: string) => {
    serverOtp.calls.push({ fn: 'verify', a1: identifier, a2: `${code}/${channel}` });
    return serverOtp.verify.ok
      ? { ok: true, user: (serverOtp.verify.user as never) || { id: 'u9', name: 'Server User', role: 'student' } }
      : { ok: false, error: serverOtp.verify.error || 'bad code' };
  }),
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
  resolvePhoneProvider,
  sendSmsOtp,
  verifySmsOtp,
  __resetPhoneAuthForTests,
} from '../../services/phoneAuthService';
import {
  normalizePhoneOtpChannel,
  resetPhoneOtpChannelPreference,
  setPhoneOtpChannelPreference,
} from '../../lib/phoneOtpChannel';

const fetchMock = vi.fn();

beforeEach(() => {
  config.supabase = false;
  config.firebase = false;
  config.serverSms = false;
  config.storageMode = 'local';
  config.supabaseOtp = { error: null };
  serverOtp.send = { ok: true, message: 'sent', devOtp: '', error: '', smsUnavailable: false };
  serverOtp.verify = { ok: true, user: null, error: '' };
  serverOtp.calls = [];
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

  it('refuses a too-short local number instead of silently guessing', () => {
    const bad = normalizePhoneE164('5551234');
    if (bad.ok) throw new Error('expected a rejection');
    expect(bad.error).toMatch(/country code/i);
  });

  it('uses the selected country code for national numbers and accepts 8/9-digit local formats', () => {
    expect(normalizePhoneE164('81234567', '+65')).toEqual({ ok: true, value: '+6581234567' });
    expect(normalizePhoneE164('501234567', '+971')).toEqual({ ok: true, value: '+971501234567' });
    expect(normalizePhoneE164('07911123456', '+44')).toEqual({ ok: true, value: '+447911123456' });
    expect(normalizePhoneE164('919876543210', '+91')).toEqual({ ok: true, value: '+919876543210' });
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

/**
 * SERVER provider — the server mints the code and texts it itself (Twilio or
 * 2Factor per SMS_PROVIDER). Last in the selection order, but the one that
 * works with NO card and NO Firebase Blaze: a 2Factor key is enough.
 */
describe('server SMS provider (no card, no Blaze)', () => {
  it('is selected only when Firebase and Supabase Phone are both absent', () => {
    config.storageMode = 'supabase';
    config.serverSms = true;
    expect(activePhoneProvider()).toBe('server');

    config.supabase = true;
    expect(activePhoneProvider()).toBe('supabase');

    config.firebase = true;
    expect(activePhoneProvider()).toBe('firebase'); // Firebase-first preserved
  });

  it('sends through the server OTP endpoint with the E.164 number', async () => {
    config.storageMode = 'supabase';
    config.serverSms = true;
    serverOtp.send = { ok: true, message: 'A 6-digit code was sent by SMS (2Factor).', devOtp: '', error: '' };

    const res = await sendSmsOtp('98765 43210');

    expect(res.ok).toBe(true);
    expect(res.provider).toBe('server');
    expect(res.sentTo).toBe('+919876543210');
    expect(res.message).toMatch(/2Factor/);
    expect(phoneOtpPendingFor()).toBe('+919876543210');
    expect(serverOtp.calls).toEqual([{ fn: 'send', a1: '+919876543210', a2: 'phone' }]);
  });

  it('passes the dev code through in development instead of pretending', async () => {
    config.storageMode = 'supabase';
    config.serverSms = true;
    serverOtp.send = { ok: true, message: 'dev code', devOtp: '445566', error: '' };

    const res = await sendSmsOtp('9876543210');

    expect(res.ok).toBe(true);
    expect(res.devOtp).toBe('445566');
  });

  it('reports the server reason when the server cannot text', async () => {
    config.storageMode = 'supabase';
    config.serverSms = true;
    serverOtp.send = { ok: false, message: '', devOtp: '', error: '2Factor ne API key reject ki.' };

    const res = await sendSmsOtp('9876543210');

    expect(res.ok).toBe(false);
    expect(res.provider).toBe('server');
    expect(String(res.error)).toMatch(/2Factor/);
    expect(phoneOtpPendingFor()).toBeNull();
  });

  it('verifies through the server and consumes the challenge on success', async () => {
    config.storageMode = 'supabase';
    config.serverSms = true;

    await sendSmsOtp('9876543210');
    const res = await verifySmsOtp('123456');

    expect(res.ok).toBe(true);
    expect(res.provider).toBe('server');
    expect(res.user?.id).toBe('u9');
    expect(phoneOtpPendingFor()).toBeNull();
    expect(serverOtp.calls.at(-1)).toEqual({ fn: 'verify', a1: '+919876543210', a2: '123456/phone' });
  });

  it('keeps a mistyped code retryable, but drops an expired one', async () => {
    config.storageMode = 'supabase';
    config.serverSms = true;

    await sendSmsOtp('9876543210');
    serverOtp.verify = { ok: false, user: null, error: 'Invalid code.' };
    const wrong = await verifySmsOtp('111111');
    expect(wrong.ok).toBe(false);
    expect(phoneOtpPendingFor()).toBe('+919876543210'); // retry allowed

    serverOtp.verify = { ok: false, user: null, error: 'That code has expired. Request a new one.' };
    const expired = await verifySmsOtp('222222');
    expect(expired.ok).toBe(false);
    expect(phoneOtpPendingFor()).toBeNull(); // must request a new code
  });

  it('carries the send when Firebase is billing-blocked (Spark/free plan)', async () => {
    // The live project's exact case: Firebase configured, but the free plan
    // refuses to text. Supabase Phone is off too — the server sender (2Factor)
    // must carry it instead of dead-ending.
    for (const message of [
      'auth/quota-exceeded: Quota exceeded for phone auth (Spark plan billing required).',
      'auth/operation-not-allowed: Billing account required for phone authentication.',
    ]) {
      config.firebase = true;
      config.supabase = false;
      config.serverSms = true;
      config.storageMode = 'supabase';
      firebaseState.sendError = new Error(message);
      __resetPhoneAuthForTests();

      const res = await sendSmsOtp('9876543210');
      expect(res.ok, message).toBe(true);
      expect(res.provider, message).toBe('server');
      expect(phoneOtpPendingFor(), message).toBe('+919876543210');
    }
  });

  it('names the server channel in the combined message when everything is dead', async () => {
    config.firebase = true;
    config.supabase = false;
    config.serverSms = true;
    config.storageMode = 'supabase';
    firebaseState.sendError = new Error('auth/quota-exceeded: Quota exceeded.');
    serverOtp.send = { ok: false, message: '', devOtp: '', error: 'No SMS sender is configured.' };
    __resetPhoneAuthForTests();

    const res = await sendSmsOtp('9876543210');
    expect(res.ok).toBe(false);
    expect(res.providerUnavailable).toBe(true);
    expect(String(res.error)).toMatch(/Firebase SMS/i);
    expect(String(res.error)).toMatch(/Server SMS/i);
    expect(phoneOtpPendingFor()).toBeNull();
  });

  it('marks the dead end when Firebase is billing-blocked and NO other channel exists', async () => {
    // The owner's live case: Firebase configured on the free plan, no Supabase
    // phone, no server SMS key. The old `tried.length > 1` guard skipped the
    // providerUnavailable flag when there was nothing to fall back TO, so the
    // UI could not tell "no channel exists — owner must enable one" apart from
    // an ordinary retryable failure, and the owner setup guide never showed.
    config.firebase = true;
    config.supabase = false;
    config.serverSms = false;
    config.storageMode = 'supabase';
    firebaseState.sendError = new Error(
      'auth/billing-not-configured: Billing must be enabled on the project to use Phone Authentication.'
    );
    __resetPhoneAuthForTests();

    const res = await sendSmsOtp('9876543210');
    expect(res.ok).toBe(false);
    expect(res.providerUnavailable).toBe(true);
    expect(String(res.error)).toMatch(/SMS channel/i);
    // The message still names the exact fixes (dev panel renders them raw).
    expect(String(res.error)).toMatch(/TWOFACTOR_API_KEY/i);
    expect(phoneOtpPendingFor()).toBeNull();
  });

  it('propagates the server smsUnavailable flag as providerUnavailable', async () => {
    // Server channel is the ONLY provider here, and the server answers its
    // 503 "cannot text" (no sender in its env). That is a dead end, not a
    // retryable failure — providerUnavailable must reach the UI.
    config.firebase = false;
    config.supabase = false;
    config.serverSms = true;
    config.storageMode = 'supabase';
    serverOtp.send = {
      ok: false,
      message: '',
      devOtp: '',
      error: 'This server cannot text a code right now. Please sign in with your email instead.',
      smsUnavailable: true,
    };
    __resetPhoneAuthForTests();

    const res = await sendSmsOtp('9876543210');
    expect(res.ok).toBe(false);
    expect(res.provider).toBe('server');
    expect(res.providerUnavailable).toBe(true);
    expect(phoneOtpPendingFor()).toBeNull();
  });

  it('carries the send when Supabase Phone is off and there is no Firebase', async () => {
    config.supabase = true;
    config.storageMode = 'supabase';
    config.supabaseOtp = { error: { message: 'Phone provider is not enabled' } };
    config.serverSms = true;

    const res = await sendSmsOtp('9876543210');
    expect(res.ok).toBe(true);
    expect(res.provider).toBe('server');
  });

  it('does NOT burn a paid server send on a Firebase rate limit', async () => {
    config.firebase = true;
    config.supabase = false;
    config.serverSms = true;
    config.storageMode = 'supabase';
    firebaseState.sendError = new Error('auth/too-many-requests: We have blocked all requests.');
    __resetPhoneAuthForTests();

    const res = await sendSmsOtp('9876543210');
    expect(res.ok).toBe(false);
    expect(String(res.error)).toMatch(/too many codes|too-many-requests/i);
    expect(serverOtp.calls).toHaveLength(0); // no paid fallback send
    expect(phoneOtpPendingFor()).toBeNull();
  });
});


/**
 * PHONE_OTP_PROVIDER — the "mujhe SMS chahiye, call nahi" switch.
 *
 * WHY THIS IS PINNED BY A TEST: the voice-call OTP was never a broken SMS
 * sender. With Firebase configured the app asks Firebase, Firebase asks Google,
 * and GOOGLE decides whether the code goes as an SMS, a reCAPTCHA challenge or a
 * voice call — Indian operators filter the SMS leg (TRAI/DLT), so "call par OTP"
 * is the expected outcome of a healthy Firebase setup. Nothing in the app can
 * choose Google's channel; the only lever is to stop routing the login through
 * Google and use the server's own sender, which texts. That lever must keep
 * working, and it must never become a dead end.
 */
describe('pinned phone channel (PHONE_OTP_PROVIDER)', () => {
  afterEach(() => {
    resetPhoneOtpChannelPreference();
    __resetPhoneAuthForTests();
  });

  it('"sms" pins the server sender WITHOUT changing the default order', () => {
    config.firebase = true;
    config.serverSms = true;
    config.storageMode = 'supabase';

    // The default order is untouched (Firebase-first is still the product rule)…
    expect(activePhoneProvider()).toBe('firebase');
    // …but the deployment's pin wins for everything that sends or labels.
    setPhoneOtpChannelPreference('sms');
    expect(resolvePhoneProvider()).toBe('server');
  });

  it('sends through the server sender when pinned, and never touches Firebase', async () => {
    config.firebase = true;
    config.serverSms = true;
    config.storageMode = 'supabase';
    setPhoneOtpChannelPreference('sms');
    serverOtp.send = { ok: true, message: 'A 6-digit code was sent to +919876543210 by SMS.', devOtp: '', error: '' };
    __resetPhoneAuthForTests();

    const res = await sendSmsOtp('9876543210');

    expect(res.ok).toBe(true);
    expect(res.provider).toBe('server');
    expect(serverOtp.calls).toEqual([{ fn: 'send', a1: '+919876543210', a2: 'phone' }]);
    // No reCAPTCHA verifier was built: this code does not come from Firebase.
    expect(firebaseState.lastPhone).toBe('');
    expect(firebaseState.constructed).toBe(0);
  });

  it('falls through to Firebase when the pinned sender refuses, so a pin is never a dead end', async () => {
    config.firebase = true;
    config.serverSms = true;
    config.storageMode = 'supabase';
    setPhoneOtpChannelPreference('sms');
    serverOtp.send = { ok: false, message: '', devOtp: '', error: '2Factor ne API key reject ki' };
    __resetPhoneAuthForTests();

    const res = await sendSmsOtp('9876543210');

    expect(res.ok).toBe(true);
    expect(res.provider).toBe('firebase');
    expect(firebaseState.lastPhone).toBe('+919876543210');
  });

  it('reports every channel that refused when the pin and the fallbacks all fail', async () => {
    config.firebase = true;
    config.serverSms = true;
    config.storageMode = 'supabase';
    setPhoneOtpChannelPreference('sms');
    serverOtp.send = { ok: false, message: '', devOtp: '', error: 'balance khatam' };
    firebaseState.sendError = new Error('auth/internal-error: SMS delivery failed.');
    __resetPhoneAuthForTests();

    const res = await sendSmsOtp('9876543210');

    expect(res.ok).toBe(false);
    expect(String(res.error)).toMatch(/Server SMS/i);
    expect(String(res.error)).toMatch(/Firebase SMS/i);
    expect(phoneOtpPendingFor()).toBeNull();
  });

  it('ignores a pin for a channel this build cannot use', () => {
    config.firebase = true;
    config.serverSms = false; // no sender on the server at all
    config.storageMode = 'supabase';
    setPhoneOtpChannelPreference('sms');
    expect(resolvePhoneProvider()).toBe('firebase');
  });

  it('treats a typo or an unknown value as "no pin", never as "no SMS"', () => {
    expect(normalizePhoneOtpChannel('totally-bogus')).toBeNull();
    expect(normalizePhoneOtpChannel('')).toBeNull();
    expect(normalizePhoneOtpChannel(undefined)).toBeNull();
    config.firebase = true;
    setPhoneOtpChannelPreference('twilio-otp-pls');
    expect(resolvePhoneProvider()).toBe('firebase');
  });
});

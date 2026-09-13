import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  getPhoneOtpChannelPreference,
  setPhoneOtpChannelPreference,
} from '../../lib/phoneOtpChannel';
import {
  applyRuntimeConfig,
  loadRuntimeConfig,
  resetRuntimeConfig,
  isRuntimeConfigLoaded,
  getSupabaseUrl,
  getSupabaseAnonKey,
  getFirebaseConfig,
  getStorageMode,
} from '../../lib/config';

/**
 * RUNTIME PUBLIC CONFIG (GET /api/public-config)
 *
 * A deployment can be built without the VITE_* values while the server still
 * holds the same PUBLIC credentials. These tests pin the contract the boot
 * sequence relies on (main.tsx loads this BEFORE the first render):
 *   - the runtime layer fills ONLY the gaps; build-time values always win;
 *   - a failed/absent fetch never throws and never blocks the app;
 *   - garbage values are ignored instead of corrupting the config;
 *   - the Supabase client's mode decision flips once the config lands.
 */

const BUILD_TIME_URL = 'https://build-time.supabase.co';
const BUILD_TIME_KEY = 'build-time-anon-key';

beforeEach(() => {
  resetRuntimeConfig();
  vi.unstubAllGlobals();
});

afterEach(() => {
  resetRuntimeConfig();
  vi.unstubAllGlobals();
});

/** import.meta.env is frozen per-bundle; these tests emulate a build WITHOUT
 *  the VITE_ vars by asking the getters directly around the runtime layer. */
describe('applyRuntimeConfig', () => {
  it('fills Supabase credentials the bundle is missing', () => {
    applyRuntimeConfig({ supabaseUrl: 'https://runtime.supabase.co/', supabaseAnonKey: 'rt-anon' });

    expect(getSupabaseUrl()).toBe('https://runtime.supabase.co'); // trailing slash normalised
    expect(getSupabaseAnonKey()).toBe('rt-anon');
    expect(getStorageMode()).toBe('supabase');
  });

  it('normalises a /rest/v1 suffix the same way the build path does', () => {
    applyRuntimeConfig({ supabaseUrl: 'https://rt.supabase.co/rest/v1' });
    expect(getSupabaseUrl()).toBe('https://rt.supabase.co');
  });

  it('learns the pinned phone-OTP channel, and only the channel', () => {
    // The deployment's PHONE_OTP_PROVIDER arrives here; 'sms' is the value that
    // makes a login code arrive as a text instead of Google's voice-call
    // fallback. Anything unparseable must leave the default order alone.
    applyRuntimeConfig({ phoneOtpProvider: 'sms' });
    expect(getPhoneOtpChannelPreference()).toBe('server');

    resetRuntimeConfig();
    applyRuntimeConfig({ phoneOtpProvider: 'garbage-value' });
    expect(getPhoneOtpChannelPreference()).toBeNull();

    // A value baked into the bundle wins over the server's copy, same rule as
    // every other field here — so the runtime layer fills the gap, once.
    resetRuntimeConfig();
    setPhoneOtpChannelPreference('firebase');
    applyRuntimeConfig({ phoneOtpProvider: 'sms' });
    expect(getPhoneOtpChannelPreference()).toBe('firebase');
  });

  it('ignores empty and non-string values instead of corrupting the config', () => {
    applyRuntimeConfig({ supabaseUrl: 'https://first.supabase.co', supabaseAnonKey: 'k1' });
    applyRuntimeConfig({ supabaseUrl: '', supabaseAnonKey: undefined, firebase: undefined });

    expect(getSupabaseUrl()).toBe('https://first.supabase.co');
    expect(getSupabaseAnonKey()).toBe('k1');
    // @ts-expect-error — defensive against a malformed server payload
    applyRuntimeConfig({ supabaseUrl: { malicious: true } });
    expect(getSupabaseUrl()).toBe('https://first.supabase.co');
  });

  it('fills missing Firebase web-config fields field by field', () => {
    applyRuntimeConfig({
      firebase: { apiKey: 'rt-key', projectId: 'rt-project', authDomain: 'rt.firebaseapp.com' },
    });
    // Incomplete on purpose: a Firebase client needs ALL six fields, so a
    // partial runtime payload must NOT produce a half-configured client.
    expect(getFirebaseConfig()).toBeNull();
  });

  it('a complete runtime Firebase payload makes Firebase usable', () => {
    applyRuntimeConfig({
      firebase: {
        apiKey: 'rt-key',
        authDomain: 'rt.firebaseapp.com',
        projectId: 'rt-project',
        storageBucket: 'rt.appspot.com',
        messagingSenderId: '123',
        appId: '1:123:web:abc',
      },
    });
    expect(getFirebaseConfig()?.projectId).toBe('rt-project');
  });
});

describe('loadRuntimeConfig', () => {
  it('applies a successful /api/public-config response exactly once', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ supabaseUrl: 'https://boot.supabase.co', supabaseAnonKey: 'boot-key' })
    );
    vi.stubGlobal('fetch', fetchMock);

    await loadRuntimeConfig();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(getSupabaseUrl()).toBe('https://boot.supabase.co');

    // A second call must not re-fetch (the boot runs this from main.tsx; any
    // later caller gets the cached outcome).
    await loadRuntimeConfig();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(isRuntimeConfigLoaded()).toBe(true);
  });

  it('swallows a 404 (static host without the API) and stays unconfigured', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ error: 'not found' }, 404)));

    await expect(loadRuntimeConfig()).resolves.toBeUndefined();
    expect(getSupabaseUrl()).toBe('');
    expect(getStorageMode()).toBe('local');
  });

  it('swallows a network failure without throwing', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new Error('offline');
    }));

    await expect(loadRuntimeConfig()).resolves.toBeUndefined();
    expect(isRuntimeConfigLoaded()).toBe(true);
  });
});

describe('runtime layer merge semantics', () => {
  it('a later runtime call fills NEW gaps without losing earlier values', async () => {
    applyRuntimeConfig({ supabaseUrl: BUILD_TIME_URL, supabaseAnonKey: BUILD_TIME_KEY });
    applyRuntimeConfig({ firebase: { apiKey: 'late-key' } });

    expect(getSupabaseUrl()).toBe(BUILD_TIME_URL);
    expect(getSupabaseAnonKey()).toBe(BUILD_TIME_KEY);
    // Partial Firebase payload → still not usable (all six fields required).
    expect(getFirebaseConfig()).toBeNull();
  });
});

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
    headers: new Headers(),
  } as unknown as Response;
}

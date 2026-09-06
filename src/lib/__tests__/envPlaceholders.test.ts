import { describe, it, expect, afterEach, vi } from 'vitest';
import { configuredValue } from '../envValue';
import {
  getFirebaseConfig,
  getStorageMode,
  getSupabaseAnonKey,
  getSupabaseUrl,
  isFirebaseConfigured,
  isSupabaseConfigured,
} from '../config';

/**
 * "Is this variable configured?" is answered in one place
 * (`src/lib/envValue.ts`), shared by the browser config and `server.ts`.
 *
 * The scenario this exists for: a `.env` copied from a tutorial, where the lines
 * that were never filled in still say `your_supabase_url` / `your_firebase_api_key`.
 * Read literally, that is "a backend exists" — so the app leaves demo mode and
 * every request then aims at a URL that is not one. Both files must instead see
 * an unset value.
 */

describe('configuredValue', () => {
  it('accepts values that look like real config', () => {
    expect(configuredValue('https://abcdef123456.supabase.co')).toBe('https://abcdef123456.supabase.co');
    expect(configuredValue('  sb_publishable_AbC-123_x  ')).toBe('sb_publishable_AbC-123_x');
    expect(configuredValue('fake-api-key-1234567890abcdefghij')).toBe('fake-api-key-1234567890abcdefghij');
    expect(configuredValue('1:1234567890:web:abc123def')).toBe('1:1234567890:web:abc123def');
    expect(configuredValue('my-project.appspot.com')).toBe('my-project.appspot.com');
  });

  /**
   * Regression: the filler pattern used to be `x+`, which matches any value
   * merely STARTING with 'x'. Brevo issues API keys as `xkeysib-…` and SMTP
   * passwords as `xsmtpsib-…`, so both were read as template text and dropped —
   * the app then reported "no email provider is configured" and every login OTP
   * email silently never left the server.
   */
  it('accepts real Brevo credentials that happen to start with x', () => {
    expect(configuredValue('xkeysib-0000000000000000000000000000000000000000-SAMPLE01')).toBe(
      'xkeysib-0000000000000000000000000000000000000000-SAMPLE01'
    );
    expect(configuredValue('xsmtpsib-00000000000000000000000000000000-SAMPLE02')).toBe(
      'xsmtpsib-00000000000000000000000000000000-SAMPLE02'
    );
  });

  it('still reads x-only filler as unset', () => {
    expect(configuredValue('xxx')).toBe('');
    expect(configuredValue('xxxxxxxx')).toBe('');
  });

  it('reads unfilled template text as unset', () => {
    for (const value of [
      'your_supabase_url',
      'your_supabase_anon_key',
      'your_firebase_api_key',
      'your_firebase_project_id',
      '<paste me>',
      'changeme',
      'replace-me',
      'placeholder',
      'TODO',
      'N/A',
      'xxx',
      '  ',
      '',
      '"quoted value"',
    ]) {
      expect(configuredValue(value), value).toBe('');
    }
  });
});

describe('client config treats placeholders as unset', () => {
  const restore: Array<() => void> = [];
  const set = (key: string, value: string) => {
    vi.stubEnv(key, value);
    restore.push(() => vi.unstubAllEnvs());
  };

  afterEach(() => {
    restore.splice(0).forEach((fn) => fn());
  });

  it('stays in demo mode when VITE_SUPABASE_URL is still the tutorial text', () => {
    set('VITE_SUPABASE_URL', 'your_supabase_url');
    set('VITE_SUPABASE_ANON_KEY', 'your_supabase_anon_key');
    expect(getSupabaseUrl()).toBe('');
    expect(getSupabaseAnonKey()).toBe('');
    expect(isSupabaseConfigured()).toBe(false);
    expect(getStorageMode()).toBe('local');
  });

  it('leaves demo mode only for a real-looking Supabase pair', () => {
    set('VITE_SUPABASE_URL', 'https://abcdef123456.supabase.co');
    set('VITE_SUPABASE_ANON_KEY', 'sb_publishable_AbC-123_x');
    expect(isSupabaseConfigured()).toBe(true);
    expect(getStorageMode()).toBe('supabase');

    // A URL without a key is not a configuration either.
    set('VITE_SUPABASE_ANON_KEY', 'your_supabase_anon_key');
    expect(isSupabaseConfigured()).toBe(false);
  });

  it('does not consider Firebase "configured" from the six placeholder values', () => {
    const keys = [
      ['VITE_FIREBASE_API_KEY', 'your_firebase_api_key'],
      ['VITE_FIREBASE_AUTH_DOMAIN', 'your_firebase_auth_domain'],
      ['VITE_FIREBASE_PROJECT_ID', 'your_firebase_project_id'],
      ['VITE_FIREBASE_STORAGE_BUCKET', 'your_firebase_storage_bucket'],
      ['VITE_FIREBASE_MESSAGING_SENDER_ID', 'your_firebase_messaging_sender_id'],
      ['VITE_FIREBASE_APP_ID', 'your_firebase_app_id'],
    ] as const;
    for (const [k, v] of keys) set(k, v);
    expect(isFirebaseConfigured()).toBe(false);
    expect(getFirebaseConfig()).toBeNull();
  });

  it('picks up a complete Firebase web config, and rejects an incomplete one', () => {
    set('VITE_FIREBASE_API_KEY', 'fake-api-key-1234567890abcdefghij');
    set('VITE_FIREBASE_AUTH_DOMAIN', 'demo-app.firebaseapp.com');
    set('VITE_FIREBASE_PROJECT_ID', 'demo-app');
    set('VITE_FIREBASE_STORAGE_BUCKET', 'demo-app.appspot.com');
    set('VITE_FIREBASE_MESSAGING_SENDER_ID', '123456789012');
    set('VITE_FIREBASE_APP_ID', '1:420000000000:web:deadbeef');
    expect(isFirebaseConfigured()).toBe(true);
    expect(getFirebaseConfig()).toMatchObject({ projectId: 'demo-app' });

    // Any single missing field switches the whole provider off, rather than
    // letting Firebase reject the build with `auth/invalid-api-key`.
    set('VITE_FIREBASE_APP_ID', '');
    expect(isFirebaseConfigured()).toBe(false);
  });
});

describe('the server follows the same rule', () => {
  const read = (file: string) => {
    const fs = require('node:fs') as typeof import('node:fs');
    return fs.readFileSync(file, 'utf8');
  };

  it('never falls back to a baked-in Supabase project', () => {
    const text = read('server.ts');
    expect(text).not.toMatch(/DEFAULT_SUPABASE_URL\s*=\s*['"`]https?:\/\//);
    // The env read is shared, not re-derived from `process.env` directly.
    expect(text).toMatch(/envValue\('SUPABASE_URL'\)/);
  });

  it('reads the phone-auth project id through the placeholder filter', () => {
    const text = read('server.ts');
    expect(text).toMatch(/envValue\('FIREBASE_PROJECT_ID'\)/);
    expect(text).not.toMatch(/String\(process\.env\.FIREBASE_PROJECT_ID/);
    expect(text).toMatch(/envValue\('TWILIO_ACCOUNT_SID'\)/);
  });
});

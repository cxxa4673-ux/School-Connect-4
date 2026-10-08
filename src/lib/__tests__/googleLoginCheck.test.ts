import { describe, it, expect, vi } from 'vitest';
import {
  buildSteps,
  choosePreferredRoute,
  classifyGoogleLanding,
  decodeAuthError,
  firebaseHandlerUri,
  firebasePopupUrl,
  googleAuthorizeUrl,
  normalizeBase,
  parseGoogleAuthParams,
  runGoogleLoginCheck,
  supabaseCallbackUri,
  type GoogleCheckDeps,
} from '../../server/googleLoginCheck';
import type { GoogleRouteCheck } from '../googleCheckTypes';
import { preferredGoogleRoute } from '../googleCheckTypes';

/**
 * The server-side "Google login doctor".
 *
 * These tests pin the thing that actually broke twice in production: knowing
 * WHICH redirect URI Google rejects, for WHICH route, before a user is ever sent
 * to Google's "Access blocked: This app's request is invalid" page.
 *
 * `fetch` is faked, so nothing here touches the network — the assertions are on
 * the classification of Google's landing URLs and on the report the browser and
 * the auth card consume.
 */

const SUPABASE_URL = 'https://testproject.supabase.co';
const ANON_KEY = 'anon-key';
const FIREBASE_KEY = 'fake-firebase-web-key';
const AUTH_DOMAIN = 'testproject.firebaseapp.com';
const CLIENT_ID = '1234567890-abcdefghijklmnop.apps.googleusercontent.com';

/**
 * Google packs the rejected redirect URI into a base64 blob (`authError`). This
 * builds one with the same field markers the real payload uses, so the tests
 * exercise the decoder against the URI they actually care about instead of a
 * single canned string.
 */
function authErrorFor(rejectedUri: string): string {
  const inner = `\x12\x0credirect_uri\x12${String.fromCharCode(rejectedUri.length)}${rejectedUri}`;
  return Buffer.from(`redirect_uri_mismatch${inner}`, 'latin1').toString('base64');
}

const googleOkUrl = (redirectUri: string) =>
  `https://accounts.google.com/v3/signin/identifier?client_id=${encodeURIComponent(
    CLIENT_ID
  )}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&flowName=GeneralOAuthFlow`;

const googleMismatchUrl = (redirectUri: string) =>
  `https://accounts.google.com/signin/oauth/error?authError=${encodeURIComponent(
    authErrorFor(redirectUri)
  )}&flowName=GeneralOAuthFlow&client_id=${encodeURIComponent(CLIENT_ID)}`;

interface FakeSpec {
  url: string;
  status?: number;
  json?: unknown;
}

/** A fetch double that answers from a list of {match → response} rules. */
function fakeFetch(rules: Array<{ match: RegExp | string; spec: FakeSpec }>) {
  return vi.fn(async (input: unknown) => {
    const url = String(typeof input === 'string' ? input : (input as { url?: string })?.url || '');
    const rule = rules.find((r) =>
      typeof r.match === 'string' ? url.includes(r.match) : r.match.test(url)
    );
    const spec = rule?.spec || { url, status: 200 };
    return {
      ok: (spec.status ?? 200) < 400,
      status: spec.status ?? 200,
      url: spec.url || url,
      headers: new Headers(),
      body: { cancel: async () => undefined },
      json: async () => spec.json ?? {},
    } as unknown as Response;
  });
}

const baseDeps = (overrides: Partial<GoogleCheckDeps> = {}): GoogleCheckDeps => ({
  supabaseUrl: SUPABASE_URL,
  supabaseAnonKey: ANON_KEY,
  firebaseApiKey: FIREBASE_KEY,
  firebaseAuthDomain: AUTH_DOMAIN,
  appOrigin: 'https://app.example.com',
  timeoutMs: 500,
  ...overrides,
});

describe('URL helpers', () => {
  it('derives the Supabase callback URI Google must whitelist', () => {
    expect(supabaseCallbackUri('https://proj.supabase.co')).toBe('https://proj.supabase.co/auth/v1/callback');
    expect(supabaseCallbackUri('https://proj.supabase.co/rest/v1/')).toBe(
      'https://proj.supabase.co/auth/v1/callback'
    );
  });

  it('derives the Firebase handler URI, with or without a scheme', () => {
    expect(firebaseHandlerUri('proj.firebaseapp.com')).toBe('https://proj.firebaseapp.com/__/auth/handler');
    expect(firebaseHandlerUri('https://proj.firebaseapp.com/')).toBe(
      'https://proj.firebaseapp.com/__/auth/handler'
    );
    expect(firebaseHandlerUri('')).toBe('');
  });

  it('normalizes a base URL', () => {
    expect(normalizeBase('https://x.co//')).toBe('https://x.co');
    expect(normalizeBase('')).toBe('');
  });

  it('parses client_id / redirect_uri out of a Google URL', () => {
    const parsed = parseGoogleAuthParams(googleOkUrl('https://proj.supabase.co/auth/v1/callback'));
    expect(parsed.clientId).toBe(CLIENT_ID);
    expect(parsed.redirectUri).toBe('https://proj.supabase.co/auth/v1/callback');
    expect(parseGoogleAuthParams('not a url')).toEqual({ clientId: '', redirectUri: '' });
  });

  it('builds an authorize URL that only ever inspects, never completes', () => {
    const url = googleAuthorizeUrl(CLIENT_ID, 'https://proj.firebaseapp.com/__/auth/handler');
    expect(url).toContain('accounts.google.com/o/oauth2/v2/auth');
    expect(url).toContain(`client_id=${encodeURIComponent(CLIENT_ID)}`);
    expect(url).toContain('redirect_uri=https%3A%2F%2Fproj.firebaseapp.com%2F__%2Fauth%2Fhandler');
    expect(url).toContain('state=school-connect-login-check');
  });

  it('builds the Firebase popup URL with the app origin as redirectUrl', () => {
    const url = firebasePopupUrl(baseDeps());
    expect(url).toContain(`https://${AUTH_DOMAIN}/__/auth/handler?`);
    expect(url).toContain('authType=signInViaPopup');
    expect(url).toContain('providerId=google.com');
    expect(url).toContain(encodeURIComponent('https://app.example.com/'));
  });
});

describe('classifyGoogleLanding', () => {
  it('reads a rejection from Google\'s error page', () => {
    expect(classifyGoogleLanding(googleMismatchUrl('https://x/__/auth/handler'), 200)).toBe('mismatch');
    expect(classifyGoogleLanding('https://accounts.google.com/o/oauth2/auth', 400)).toBe('mismatch');
  });

  it('reads an acceptance from the sign-in pages', () => {
    expect(classifyGoogleLanding(googleOkUrl('https://x/auth/v1/callback'), 200)).toBe('ok');
    expect(classifyGoogleLanding('https://accounts.google.com/signin/chooser?x=1', 200)).toBe('ok');
    expect(classifyGoogleLanding('https://accounts.google.com/o/oauth2/appconsent?x=1', 200)).toBe('ok');
  });

  it('answers unknown when Google was never reached', () => {
    expect(classifyGoogleLanding('https://proj.supabase.co/auth/v1/authorize?provider=google', 302)).toBe(
      'unknown'
    );
    expect(classifyGoogleLanding('', 0)).toBe('unknown');
  });
});

describe('decodeAuthError', () => {
  it('extracts the exact redirect URI Google rejected', () => {
    const rejected = `https://${AUTH_DOMAIN}/__/auth/handler`;
    expect(decodeAuthError(googleMismatchUrl(rejected))).toBe(rejected);
  });

  it('is empty when there is nothing to decode', () => {
    expect(decodeAuthError(googleOkUrl('https://x/'))).toBe('');
    expect(decodeAuthError('nonsense')).toBe('');
  });
});

describe('runGoogleLoginCheck', () => {
  it('reports BOTH routes as working when Google accepts both URIs', async () => {
    const doFetch = fakeFetch([
      { match: '/auth/v1/settings', spec: { url: `${SUPABASE_URL}/auth/v1/settings`, json: { external: { google: true } } } },
      { match: '/auth/v1/authorize', spec: { url: googleOkUrl(`${SUPABASE_URL}/auth/v1/callback`), status: 200 } },
      { match: 'getProjectConfig', spec: { url: 'https://www.googleapis.com/x', json: { authorizedDomains: ['app.example.com', AUTH_DOMAIN] } } },
      { match: '/__/auth/handler', spec: { url: googleOkUrl(`https://${AUTH_DOMAIN}/__/auth/handler`), status: 200 } },
    ]);

    const report = await runGoogleLoginCheck(baseDeps({ fetchImpl: doFetch as unknown as typeof fetch }));

    expect(report.routes.find((r) => r.route === 'supabase')?.verdict).toBe('ok');
    expect(report.routes.find((r) => r.route === 'firebase')?.verdict).toBe('ok');
    // The first-party Supabase redirect wins when both routes are accepted.
    expect(report.prefer).toBe('supabase');
    expect(report.addRedirectUris).toEqual([]);
    expect(report.steps.join(' ')).toMatch(/ready/i);
  });

  it('names the Firebase handler URI when that is the route Google rejects', async () => {
    const doFetch = fakeFetch([
      { match: '/auth/v1/settings', spec: { url: `${SUPABASE_URL}/auth/v1/settings`, json: { external: { google: true } } } },
      { match: '/auth/v1/authorize', spec: { url: googleOkUrl(`${SUPABASE_URL}/auth/v1/callback`), status: 200 } },
      { match: 'getProjectConfig', spec: { url: 'https://www.googleapis.com/x', json: { authorizedDomains: [AUTH_DOMAIN] } } },
      { match: '/__/auth/handler', spec: { url: googleMismatchUrl(`https://${AUTH_DOMAIN}/__/auth/handler`), status: 200 } },
    ]);

    const report = await runGoogleLoginCheck(baseDeps({ fetchImpl: doFetch as unknown as typeof fetch }));
    const firebase = report.routes.find((r) => r.route === 'firebase');

    // The whole point: the verdict is per route, and the URL named is the
    // FIREBASE one — the previous guidance only ever printed the Supabase one.
    expect(firebase?.verdict).toBe('mismatch');
    expect(firebase?.detail).toContain(`https://${AUTH_DOMAIN}/__/auth/handler`);
    expect(report.addRedirectUris).toContain(`https://${AUTH_DOMAIN}/__/auth/handler`);
    expect(report.prefer).toBe('supabase'); // the route Google DOES accept
    expect(report.steps.join('\n')).toContain('Authorized redirect URIs');
  });

  it('falls back to Firebase when the Supabase callback is the rejected one', async () => {
    const doFetch = fakeFetch([
      { match: '/auth/v1/settings', spec: { url: `${SUPABASE_URL}/auth/v1/settings`, json: { external: { google: true } } } },
      { match: '/auth/v1/authorize', spec: { url: googleMismatchUrl(`${SUPABASE_URL}/auth/v1/callback`), status: 200 } },
      { match: 'getProjectConfig', spec: { url: 'https://www.googleapis.com/x', json: { authorizedDomains: [AUTH_DOMAIN, 'app.example.com'] } } },
      { match: '/__/auth/handler', spec: { url: googleOkUrl(`https://${AUTH_DOMAIN}/__/auth/handler`), status: 200 } },
    ]);

    const report = await runGoogleLoginCheck(baseDeps({ fetchImpl: doFetch as unknown as typeof fetch }));

    expect(report.routes.find((r) => r.route === 'supabase')?.verdict).toBe('mismatch');
    expect(report.prefer).toBe('firebase');
    expect(report.addRedirectUris).toContain(`${SUPABASE_URL}/auth/v1/callback`);
  });

  it('says plainly when Supabase is not part of this build at all', async () => {
    const doFetch = fakeFetch([
      { match: 'getProjectConfig', spec: { url: 'https://www.googleapis.com/x', json: { authorizedDomains: [AUTH_DOMAIN] } } },
      { match: '/__/auth/handler', spec: { url: `https://${AUTH_DOMAIN}/__/auth/handler`, status: 200 } },
    ]);

    const report = await runGoogleLoginCheck(
      baseDeps({ supabaseUrl: '', supabaseAnonKey: '', fetchImpl: doFetch as unknown as typeof fetch })
    );
    const supabase = report.routes.find((r) => r.route === 'supabase');

    expect(supabase?.configured).toBe(false);
    expect(supabase?.verdict).toBe('not_configured');
    expect(supabase?.detail).toMatch(/local mode/i);
    // Firebase is then the only Google route, even if it could not be verified.
    expect(report.prefer).toBe('firebase');
  });

  it('reports a disabled Supabase provider instead of blaming Google', async () => {
    const doFetch = fakeFetch([
      { match: '/auth/v1/settings', spec: { url: `${SUPABASE_URL}/auth/v1/settings`, json: { external: { google: false } } } },
      { match: 'getProjectConfig', spec: { url: 'https://www.googleapis.com/x', json: { authorizedDomains: [AUTH_DOMAIN] } } },
      { match: '/__/auth/handler', spec: { url: `https://${AUTH_DOMAIN}/__/auth/handler`, status: 200 } },
    ]);

    const report = await runGoogleLoginCheck(baseDeps({ fetchImpl: doFetch as unknown as typeof fetch }));

    expect(report.routes.find((r) => r.route === 'supabase')?.verdict).toBe('provider_disabled');
    expect(report.prefer).toBe('firebase');
  });

  it('uses GOOGLE_OAUTH_CLIENT_ID to verify Firebase when the popup page is JS-only', async () => {
    const doFetch = fakeFetch([
      { match: '/auth/v1/settings', spec: { url: `${SUPABASE_URL}/auth/v1/settings`, json: { external: { google: true } } } },
      // GoTrue never hands out a Google URL (misconfigured provider) …
      { match: '/auth/v1/authorize', spec: { url: `${SUPABASE_URL}/auth/v1/authorize?provider=google`, status: 400, json: { error: 'server_error' } } },
      { match: 'getProjectConfig', spec: { url: 'https://www.googleapis.com/x', json: { authorizedDomains: [AUTH_DOMAIN] } } },
      // … and the Firebase handler page does not redirect server-side, so the
      // doctor asks Google directly with the configured client id.
      { match: '/__/auth/handler', spec: { url: `https://${AUTH_DOMAIN}/__/auth/handler`, status: 200 } },
      { match: 'accounts.google.com', spec: { url: googleMismatchUrl(`https://${AUTH_DOMAIN}/__/auth/handler`), status: 200 } },
    ]);

    const report = await runGoogleLoginCheck(
      baseDeps({ googleClientId: CLIENT_ID, fetchImpl: doFetch as unknown as typeof fetch })
    );
    const firebase = report.routes.find((r) => r.route === 'firebase');

    expect(firebase?.clientId).toBe(CLIENT_ID);
    expect(firebase?.verdict).toBe('mismatch');
    expect(firebase?.detail).toContain('redirect_uri_mismatch');
  });

  it('stays honest (unknown) when nothing can be verified', async () => {
    const doFetch = fakeFetch([
      { match: '/auth/v1/settings', spec: { url: `${SUPABASE_URL}/auth/v1/settings`, json: { external: { google: true } } } },
      { match: '/auth/v1/authorize', spec: { url: `${SUPABASE_URL}/auth/v1/authorize`, status: 500 } },
      { match: 'getProjectConfig', spec: { url: 'https://www.googleapis.com/x', json: {} } },
      { match: '/__/auth/handler', spec: { url: `https://${AUTH_DOMAIN}/__/auth/handler`, status: 200 } },
    ]);

    const report = await runGoogleLoginCheck(baseDeps({ fetchImpl: doFetch as unknown as typeof fetch }));

    expect(report.routes.find((r) => r.route === 'supabase')?.verdict).toBe('unknown');
    expect(report.routes.find((r) => r.route === 'firebase')?.verdict).toBe('unknown');
    // Both URIs are still listed: "unknown" must not mean "nothing to do".
    expect(report.addRedirectUris).toContain(`${SUPABASE_URL}/auth/v1/callback`);
    expect(report.addRedirectUris).toContain(`https://${AUTH_DOMAIN}/__/auth/handler`);
    expect(report.addOrigins).toContain('https://app.example.com');
    expect(report.addOrigins).toContain(`https://${AUTH_DOMAIN}`);
  });

  it('flags a Firebase authorized-domain that is missing the app host', async () => {
    const doFetch = fakeFetch([
      { match: '/auth/v1/settings', spec: { url: `${SUPABASE_URL}/auth/v1/settings`, json: { external: { google: true } } } },
      { match: '/auth/v1/authorize', spec: { url: googleOkUrl(`${SUPABASE_URL}/auth/v1/callback`), status: 200 } },
      { match: 'getProjectConfig', spec: { url: 'https://www.googleapis.com/x', json: { authorizedDomains: [AUTH_DOMAIN] } } },
      { match: '/__/auth/handler', spec: { url: googleOkUrl(`https://${AUTH_DOMAIN}/__/auth/handler`), status: 200 } },
    ]);

    const report = await runGoogleLoginCheck(baseDeps({ fetchImpl: doFetch as unknown as typeof fetch }));
    const firebase = report.routes.find((r) => r.route === 'firebase');

    expect(firebase?.authorizedDomains).toEqual([AUTH_DOMAIN]);
    expect(firebase?.detail).toContain('Authorized domains');
    expect(firebase?.detail).toContain('app.example.com');
  });

  it('survives a network that refuses everything', async () => {
    const doFetch = vi.fn(async () => {
      throw new Error('offline');
    });

    const report = await runGoogleLoginCheck(baseDeps({ fetchImpl: doFetch as unknown as typeof fetch }));

    expect(report.routes).toHaveLength(2);
    expect(report.routes.every((r) => r.verdict === 'unknown')).toBe(true);
    expect(report.addRedirectUris.length).toBeGreaterThan(0);
  });
});

describe('choosePreferredRoute / preferredGoogleRoute', () => {
  const route = (name: GoogleRouteCheck['route'], verdict: GoogleRouteCheck['verdict'], configured = true): GoogleRouteCheck => ({
    route: name,
    configured,
    verdict,
    clientId: '',
    redirectUri: '',
    detail: '',
  });

  it('prefers the Supabase redirect when Google accepts both routes', () => {
    expect(choosePreferredRoute([route('supabase', 'ok'), route('firebase', 'ok')])).toBe('supabase');
  });

  it('prefers Firebase when Google rejects the Supabase callback', () => {
    expect(choosePreferredRoute([route('supabase', 'mismatch'), route('firebase', 'ok')])).toBe('firebase');
  });

  it('prefers Supabase when Google rejects the Firebase handler', () => {
    expect(choosePreferredRoute([route('supabase', 'ok'), route('firebase', 'mismatch')])).toBe('supabase');
  });

  it('prefers Firebase when Supabase is not in the build', () => {
    expect(
      choosePreferredRoute([route('supabase', 'not_configured', false), route('firebase', 'unknown')])
    ).toBe('firebase');
  });

  it('gives no opinion when both routes are dead', () => {
    expect(
      choosePreferredRoute([route('supabase', 'not_configured', false), route('firebase', 'not_configured', false)])
    ).toBe(null);
  });

  it('the browser-side helper agrees with the server, and tolerates junk', () => {
    const report = {
      checkedAt: new Date().toISOString(),
      appOrigin: 'https://app.example.com',
      routes: [route('supabase', 'mismatch'), route('firebase', 'ok')],
      prefer: 'firebase' as const,
      addRedirectUris: [],
      addOrigins: [],
      steps: [],
    };
    expect(preferredGoogleRoute(report)).toBe('firebase');
    expect(preferredGoogleRoute({ ...report, prefer: null })).toBe('firebase');
    expect(preferredGoogleRoute(null)).toBe(null);
    expect(preferredGoogleRoute(undefined)).toBe(null);
    expect(preferredGoogleRoute({} as never)).toBe(null);
  });

  it('prefers Supabase when both routes are healthy, even if a cached server preference is stale', () => {
    const report = {
      checkedAt: new Date().toISOString(),
      appOrigin: 'https://app.example.com',
      routes: [route('supabase', 'ok'), route('firebase', 'ok')],
      prefer: 'firebase' as const,
      addRedirectUris: [],
      addOrigins: [],
      steps: [],
    };
    expect(preferredGoogleRoute(report)).toBe('supabase');
  });

  it('uses the Supabase redirect as the default when both configured verdicts are unknown', () => {
    const report = {
      checkedAt: new Date().toISOString(),
      appOrigin: 'https://app.example.com',
      routes: [route('supabase', 'unknown'), route('firebase', 'unknown')],
      prefer: 'firebase' as const,
      addRedirectUris: [],
      addOrigins: [],
      steps: [],
    };
    expect(preferredGoogleRoute(report)).toBe('supabase');
  });

  it('does not obey an explicit preference when that route is currently rejected', () => {
    const report = {
      checkedAt: new Date().toISOString(),
      appOrigin: 'https://app.example.com',
      routes: [route('supabase', 'ok'), route('firebase', 'mismatch')],
      prefer: 'firebase' as const,
      addRedirectUris: [],
      addOrigins: [],
      steps: [],
    };
    expect(preferredGoogleRoute(report)).toBe('supabase');
  });

  it('uses a verified-good alternate route over an unverified preference', () => {
    const report = {
      checkedAt: new Date().toISOString(),
      appOrigin: 'https://app.example.com',
      routes: [route('supabase', 'ok'), route('firebase', 'unknown')],
      prefer: 'firebase' as const,
      addRedirectUris: [],
      addOrigins: [],
      steps: [],
    };
    expect(preferredGoogleRoute(report)).toBe('supabase');
  });

  it('returns no route when both configured providers are known to be unusable', () => {
    const report = {
      checkedAt: new Date().toISOString(),
      appOrigin: 'https://app.example.com',
      routes: [route('supabase', 'provider_disabled'), route('firebase', 'mismatch')],
      prefer: 'firebase' as const,
      addRedirectUris: [],
      addOrigins: [],
      steps: [],
    };
    expect(preferredGoogleRoute(report)).toBe(null);
  });
});

describe('buildSteps', () => {
  const route = (name: GoogleRouteCheck['route'], verdict: GoogleRouteCheck['verdict']): GoogleRouteCheck => ({
    route: name,
    configured: true,
    verdict,
    clientId: '',
    redirectUri: '',
    detail: '',
  });

  it('says "ready" when nothing is broken', () => {
    const steps = buildSteps({
      routes: [route('supabase', 'ok'), route('firebase', 'ok')],
      addRedirectUris: [],
      addOrigins: [],
      prefer: 'supabase',
      appOrigin: 'https://app.example.com',
    });
    expect(steps).toHaveLength(1);
    expect(steps[0]).toMatch(/ready/i);
  });

  it('walks through the console fix, one URL per line', () => {
    const steps = buildSteps({
      routes: [route('supabase', 'ok'), route('firebase', 'mismatch')],
      addRedirectUris: ['https://proj.firebaseapp.com/__/auth/handler'],
      addOrigins: ['https://app.example.com'],
      prefer: 'supabase',
      appOrigin: 'https://app.example.com',
    });
    const text = steps.join('\n');
    expect(text).toContain('console.cloud.google.com/apis/credentials');
    expect(text).toContain('https://proj.firebaseapp.com/__/auth/handler');
    expect(text).toContain('Authorized JavaScript origins');
    expect(text).toMatch(/Email\/Password/);
    expect(text).not.toMatch(/Mobile OTP/i);
  });

  it('does not claim "ready" while a route is still unverified', () => {
    const steps = buildSteps({
      routes: [route('supabase', 'not_configured'), route('firebase', 'unknown')],
      addRedirectUris: ['https://proj.firebaseapp.com/__/auth/handler'],
      addOrigins: ['https://app.example.com'],
      prefer: 'firebase',
      appOrigin: 'https://app.example.com',
    });
    const text = steps.join('\n');

    expect(text).not.toMatch(/is ready/i);
    expect(text).toMatch(/verify nahi ho paye/i);
    expect(text).toContain('https://proj.firebaseapp.com/__/auth/handler');
    // Steps stay numbered from 1 even when the note is prepended.
    expect(text).toContain('1) Open https://console.cloud.google.com/apis/credentials');
  });

  it('adds the Supabase dashboard step only when the provider is off', () => {
    const steps = buildSteps({
      routes: [route('supabase', 'provider_disabled'), route('firebase', 'ok')],
      addRedirectUris: [],
      addOrigins: [],
      prefer: 'firebase',
      appOrigin: 'https://app.example.com',
    });
    expect(steps.join('\n')).toContain('Providers → Google → Enable');
  });
});

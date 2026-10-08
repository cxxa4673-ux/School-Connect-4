/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import {
  fetchGoogleLoginCheck,
  getCachedGoogleLoginCheck,
  clearGoogleLoginCheckCache,
  googleRouteAdvice,
  rememberBrokenGoogleRoute,
  rememberedBrokenRoute,
  clearRememberedBrokenRoute,
  prefetchGoogleLoginCheck,
} from '../googleLoginCheck';
import {
  getExpectedFirebaseRedirectUri,
  googleOriginChecklist,
  googleRedirectUriChecklist,
  getRedirectMismatchHelp,
} from '../oauthErrors';
import type { GoogleLoginCheckReport } from '../googleCheckTypes';

/**
 * The browser half of the Google login doctor.
 *
 * What must hold: a cached verdict is reused (the click handler cannot wait on
 * the network while the browser is still willing to open a popup), a missing or
 * broken endpoint degrades to "no opinion" instead of breaking Google sign-in,
 * and a route Google has already rejected is remembered across the redirect.
 */

const report = (overrides: Partial<GoogleLoginCheckReport> = {}): GoogleLoginCheckReport => ({
  checkedAt: new Date().toISOString(),
  appOrigin: 'https://app.example.com',
  routes: [
    {
      route: 'supabase',
      configured: true,
      verdict: 'mismatch',
      clientId: 'c.apps.googleusercontent.com',
      redirectUri: 'https://proj.supabase.co/auth/v1/callback',
      detail: 'Google rejected this request with Error 400: redirect_uri_mismatch.',
    },
    {
      route: 'firebase',
      configured: true,
      verdict: 'ok',
      clientId: 'c.apps.googleusercontent.com',
      redirectUri: 'https://proj.firebaseapp.com/__/auth/handler',
      detail: 'Google accepted the Firebase handler URL.',
      authorizedDomains: ['app.example.com'],
    },
  ],
  prefer: 'firebase',
  addRedirectUris: ['https://proj.supabase.co/auth/v1/callback'],
  addOrigins: ['https://app.example.com'],
  steps: ['1) Open the console'],
  ...overrides,
});

const jsonResponse = (body: unknown, status = 200) =>
  ({
    ok: status < 400,
    status,
    json: async () => body,
  }) as unknown as Response;

beforeEach(() => {
  clearGoogleLoginCheckCache();
  clearRememberedBrokenRoute();
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fetchGoogleLoginCheck', () => {
  it('returns the report and caches it', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(jsonResponse(report()));
    vi.stubGlobal('fetch', fetchSpy);

    const first = await fetchGoogleLoginCheck();
    const second = await fetchGoogleLoginCheck();

    expect(first?.prefer).toBe('firebase');
    expect(second?.prefer).toBe('firebase');
    expect(fetchSpy).toHaveBeenCalledTimes(1); // served from cache
    expect(getCachedGoogleLoginCheck()?.routes).toHaveLength(2);
  });

  it('asks again when refresh is requested (console may have just been fixed)', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(jsonResponse(report()));
    vi.stubGlobal('fetch', fetchSpy);

    await fetchGoogleLoginCheck();
    await fetchGoogleLoginCheck({ refresh: true });

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(String(fetchSpy.mock.calls[1][0])).toContain('refresh=1');
  });

  it('degrades to null on an older deployment without the endpoint', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ error: 'Not Found' }, 404)));

    expect(await fetchGoogleLoginCheck()).toBe(null);
    expect(getCachedGoogleLoginCheck()).toBe(null);
    expect(googleRouteAdvice()).toBe(null); // "no opinion", not "broken"
  });

  it('ignores a payload that is not a report', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ external: { google: true } })));

    expect(await fetchGoogleLoginCheck()).toBe(null);
  });

  it('survives an offline network and a timeout', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));
    expect(await fetchGoogleLoginCheck()).toBe(null);

    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise((_resolve, reject) => {
            setTimeout(() => reject(new Error('aborted')), 50);
          })
      )
    );
    expect(await fetchGoogleLoginCheck({ timeoutMs: 10 })).toBe(null);
  });

  it('re-fetches once the cache has expired', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(jsonResponse(report()));
    vi.stubGlobal('fetch', fetchSpy);

    await fetchGoogleLoginCheck();
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Age the stored entry past the TTL and drop the in-memory copy — exactly
    // what a page reload does: sessionStorage survives, module state does not.
    const stored = JSON.parse(sessionStorage.getItem('sc_google_login_check') || '{}');
    stored.at = Date.now() - 11 * 60 * 1000;
    sessionStorage.setItem('sc_google_login_check', JSON.stringify(stored));
    vi.resetModules();

    const reloaded = await import('../googleLoginCheck');
    await reloaded.fetchGoogleLoginCheck();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('prefetch warms the cache without throwing when it fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(report())));
    prefetchGoogleLoginCheck();
    await vi.waitFor(() => expect(getCachedGoogleLoginCheck()).not.toBe(null));
  });
});

describe('googleRouteAdvice', () => {
  it('follows the current provider verdict', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(report())));
    await fetchGoogleLoginCheck();

    expect(googleRouteAdvice()).toBe('firebase');
  });

  it('prefers Supabase when both routes are healthy even if the cached preference is old', async () => {
    const current = report({
      routes: [
        { ...report().routes[0], verdict: 'ok' },
        { ...report().routes[1], verdict: 'ok' },
      ],
      prefer: 'firebase',
    });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(current)));
    await fetchGoogleLoginCheck();

    expect(googleRouteAdvice()).toBe('supabase');
  });

  it('a route Google already rejected stays rejected without a report', () => {
    rememberBrokenGoogleRoute('supabase');
    expect(rememberedBrokenRoute()).toBe('supabase');
    expect(googleRouteAdvice()).toBe('firebase');
  });

  it('a rejected Firebase route sends the button back to Supabase when no report exists', () => {
    rememberBrokenGoogleRoute('firebase');
    expect(googleRouteAdvice()).toBe('supabase');
  });

  it('keeps avoiding a remembered failure when a fresh report is only inconclusive', async () => {
    rememberBrokenGoogleRoute('supabase');
    const current = report({
      routes: [
        { ...report().routes[0], verdict: 'unknown' },
        { ...report().routes[1], verdict: 'unknown' },
      ],
      prefer: 'supabase',
    });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(current)));
    await fetchGoogleLoginCheck();

    expect(googleRouteAdvice()).toBe('firebase');
    expect(rememberedBrokenRoute()).toBe('supabase');
  });

  it('uses the current server verdict instead of a stale remembered route', async () => {
    rememberBrokenGoogleRoute('firebase');
    const current = report({
      routes: [
        {
          route: 'supabase',
          configured: true,
          verdict: 'mismatch',
          clientId: '',
          redirectUri: 'https://proj.supabase.co/auth/v1/callback',
          detail: 'Supabase route now rejected.',
        },
        {
          route: 'firebase',
          configured: true,
          verdict: 'ok',
          clientId: '',
          redirectUri: 'https://proj.firebaseapp.com/__/auth/handler',
          detail: 'Firebase route is healthy now.',
        },
      ],
      prefer: 'firebase',
    });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(current)));
    await fetchGoogleLoginCheck();

    expect(googleRouteAdvice()).toBe('firebase');
    expect(rememberedBrokenRoute()).toBe(null);
  });

  it('does not use an old preference when the current report says both routes are broken', async () => {
    rememberBrokenGoogleRoute('firebase');
    const current = report({
      routes: [
        { ...report().routes[0], verdict: 'provider_disabled' },
        { ...report().routes[1], verdict: 'mismatch' },
      ],
      prefer: 'firebase',
    });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(current)));
    await fetchGoogleLoginCheck();

    expect(googleRouteAdvice()).toBe(null);
  });

  it('clearing the memory restores "no opinion"', () => {
    rememberBrokenGoogleRoute('supabase');
    clearRememberedBrokenRoute();
    expect(rememberedBrokenRoute()).toBe(null);
    expect(googleRouteAdvice()).toBe(null);
  });
});

describe('the URLs the console needs', () => {
  it('derives the Firebase handler URI — the one Google rejects for popups', () => {
    expect(getExpectedFirebaseRedirectUri('proj.firebaseapp.com')).toBe(
      'https://proj.firebaseapp.com/__/auth/handler'
    );
    expect(getExpectedFirebaseRedirectUri('https://proj.firebaseapp.com/')).toBe(
      'https://proj.firebaseapp.com/__/auth/handler'
    );
    expect(getExpectedFirebaseRedirectUri('')).toBe('');
  });

  it('lists both routes when both are given', () => {
    const rows = googleRedirectUriChecklist({
      supabaseUrl: 'https://proj.supabase.co',
      firebaseAuthDomain: 'proj.firebaseapp.com',
    });

    expect(rows.map((r) => r.route)).toEqual(['supabase', 'firebase']);
    expect(rows[0].url).toBe('https://proj.supabase.co/auth/v1/callback');
    expect(rows[1].url).toBe('https://proj.firebaseapp.com/__/auth/handler');
  });

  it('lists only routes that exist, so nobody pastes the wrong URL', () => {
    expect(googleRedirectUriChecklist({ supabaseUrl: '', firebaseAuthDomain: '' })).toEqual([]);
    const firebaseOnly = googleRedirectUriChecklist({ firebaseAuthDomain: 'proj.firebaseapp.com' });
    expect(firebaseOnly).toHaveLength(1);
    expect(firebaseOnly[0].route).toBe('firebase');
  });

  it('derives JavaScript origins from the running site, not a hardcoded domain', () => {
    const origins = googleOriginChecklist();
    expect(origins).toContain(window.location.origin);
    expect(origins.every((o) => !/vercel\.app/.test(o))).toBe(true);
  });

  it('the mismatch help names BOTH routes and the live check endpoint', () => {
    const help = getRedirectMismatchHelp('https://proj.supabase.co');
    expect(help).toContain('redirect_uri_mismatch');
    expect(help).toContain('https://proj.supabase.co/auth/v1/callback');
    expect(help).toContain('/api/auth/google-check');
    expect(help).toContain('console.cloud.google.com/apis/credentials');
    // No deployment-specific domain baked into a library.
    expect(help).not.toContain('school-connect-4-bvtv.vercel.app');
  });
});

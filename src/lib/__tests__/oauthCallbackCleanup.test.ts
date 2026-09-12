/**
 * @vitest-environment jsdom
 */
/**
 * PINNED BEHAVIOUR: the OAuth callback URL is cleaned once a shell exists.
 *
 * Why this file exists: a replayed OAuth callback (?code= / #access_token=)
 * always fails its exchange, and auth-js then returns from `_initialize()`
 * without ever running `_recoverAndRefresh()`. The page loses the
 * INITIAL_SESSION event and the token auto-refresh timer, so the JWT ages out
 * and the next revalidate tick reports "server rejected this session" for a user
 * who never signed out. These tests keep the address bar clean — and keep the
 * provider's error message readable after cleaning.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { consumeOAuthCallbackParams, readOAuthErrorFromUrl } from '../oauthErrors';

const STASH_KEY = 'sc_oauth_callback';

function goto(url: string): void {
  window.history.replaceState({}, '', url);
}

describe('OAuth callback URL cleanup', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    goto('/');
  });

  afterEach(() => {
    window.sessionStorage.clear();
    goto('/');
  });

  it('removes a consumed PKCE code and state so a reload cannot replay them', () => {
    goto('/?code=already-exchanged&state=xyz123');

    expect(consumeOAuthCallbackParams()).toBe(true);
    expect(window.location.search).toBe('');
    expect(window.location.href).not.toContain('code=');
  });

  it('removes implicit-grant tokens from the hash', () => {
    goto('/#access_token=ey.jwt&token_type=bearer&expires_in=3600&type=recovery');

    expect(consumeOAuthCallbackParams()).toBe(true);
    expect(window.location.hash).not.toContain('access_token');
    expect(window.location.hash).not.toContain('type=recovery');
  });

  it('keeps the app’s own query params — cleaning must not navigate anywhere', () => {
    goto('/?view=revise&code=stale&topic=math');

    consumeOAuthCallbackParams();

    const params = new URLSearchParams(window.location.search);
    expect(params.get('view')).toBe('revise');
    expect(params.get('topic')).toBe('math');
    expect(params.get('code')).toBeNull();
    expect(window.location.pathname).toBe('/');
  });

  it('does nothing when the URL is not a callback', () => {
    goto('/?view=chat');

    expect(consumeOAuthCallbackParams()).toBe(false);
    expect(window.location.search).toBe('?view=chat');
    expect(window.sessionStorage.getItem(STASH_KEY)).toBeNull();
  });

  it('stashes what it removed, so a provider error is still explainable', () => {
    goto('/?error=access_denied&error_description=User+cancelled');

    expect(consumeOAuthCallbackParams()).toBe(true);
    expect(window.location.search).toBe('');

    const { code, message } = readOAuthErrorFromUrl();
    expect(code).toBe('access_denied');
    expect(message.toLowerCase()).toContain('cancel');
  });

  it('stashes a redirect_uri_mismatch too — the message that actually helps', () => {
    goto('/?error=redirect_uri_mismatch&error_description=The+redirect+uri+MUST+match');

    consumeOAuthCallbackParams();

    const err = readOAuthErrorFromUrl();
    expect(err.code).toBe('redirect_uri_mismatch');
    expect(err.message).toContain('Google redirect URI');
  });

  it('prefers the live URL over the stash when both are present', () => {
    goto('/?error=access_denied');
    consumeOAuthCallbackParams();
    goto('/?error=server_error');

    expect(readOAuthErrorFromUrl().code).toBe('server_error');
  });

  it('an explicit search argument still bypasses the stash', () => {
    goto('/?error=access_denied');
    consumeOAuthCallbackParams();

    expect(readOAuthErrorFromUrl('?error=unauthorized_client').code).toBe('unauthorized_client');
    expect(readOAuthErrorFromUrl('').code).toBe('');
  });
});

describe('AppContext wiring (source scan)', () => {
  it('cleans the callback URL only once a signed-in shell exists', async () => {
    const { readFileSync } = await import('node:fs');
    const { join } = await import('node:path');
    const src = readFileSync(join(process.cwd(), 'src/context/AppContext.tsx'), 'utf8');

    expect(src).toMatch(/import \{ consumeOAuthCallbackParams \} from '\.\.\/lib\/oauthErrors';/);
    // Guarded on both flags: never while booting, never while signed out (the
    // LoginPage still needs the params for its handshake + Firebase fallback).
    const effect = src.slice(
      src.indexOf('useEffect(() => {\n    if (isAuthLoading || !isAuthenticated) return;'),
      src.indexOf('}, [isAuthLoading, isAuthenticated]);')
    );
    expect(effect).toContain('consumeOAuthCallbackParams()');
  });
});

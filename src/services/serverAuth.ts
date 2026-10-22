/**
 * Shared helper: attach the caller's session to same-origin API calls.
 *
 * Several server endpoints (AI, parent-link, purchase, scoring, uploads) require
 * a signed-in user so abuse is attributable. This module is the ONE place that
 * decides which credential the browser sends, and it now has two, in order:
 *
 *   1. the Supabase access token (real backend → real JWT, RLS-scoped);
 *   2. the server's own app session (`scs1.…`), minted by whichever login route
 *      verified the identity — see `src/lib/appSessionClient.ts` and
 *      `src/server/appSession.ts`.
 *
 * WHY THERE IS MORE THAN "JUST READ THE TOKEN"
 * --------------------------------------------
 * The app-level session (sc_auth_session) and the credential the API accepts are
 * two different things. A user can look fully signed in (avatar, sidebar, streak)
 * while the token those endpoints need is missing or expired — the login flows
 * tolerate a failed Google/OTP → Supabase exchange with only a logger.warn, and
 * a token that expired while the tab slept is never proactively refreshed. That
 * combination is what produced "Invalid or expired session token." on buttons for
 * a visibly logged-in user, and "AI features ke liye sign-in zaroori hai" for the
 * AI ones.
 *
 * So this module:
 *   1. refreshes an EXPIRED Supabase session quietly before handing out a token;
 *   2. falls back to (and silently re-mints) the app session;
 *   3. offers authorizedFetch(), which on a 401 forces ONE recovery — a Supabase
 *      refreshSession() and/or an app-session re-mint — and retries, healing the
 *      "token expired in flight / rotated elsewhere / server restarted" cases
 *      without any user-visible error.
 */

import { logger } from '../lib/logger';
import { demoHeaders } from '../lib/demoSession';
import {
  ensureServerToken,
  getServerTokenSync,
  readStoredServerSession,
  recoverServerToken,
} from '../lib/appSessionClient';

/** The current Supabase session, refreshed if its access token has expired. */
async function currentSupabaseSession(): Promise<import('@supabase/supabase-js').Session | null> {
  try {
    const { getSupabase } = await import('../lib/supabase');
    const supabase = getSupabase();
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    let session = data.session ?? null;

    // Expired (or expiring within the next few seconds): one quiet refresh.
    // Only when actually stale — refreshSession() rotates the refresh token,
    // so calling it on every request would needlessly hammer GoTrue.
    const expiresAtMs = session?.expires_at ? session.expires_at * 1000 : 0;
    if (session && expiresAtMs && expiresAtMs <= Date.now() + 5_000) {
      try {
        const { data: refreshed } = await supabase.auth.refreshSession();
        session = refreshed.session ?? session;
      } catch {
        /* keep the session we have — the app session below may still cover us */
      }
    } else if (!session) {
      try {
        const { data: refreshed } = await supabase.auth.refreshSession();
        session = refreshed.session ?? null;
      } catch {
        /* keep null if no refresh token */
      }
    }
    return session;
  } catch {
    return null;
  }
}

/**
 * The credential to send as `Authorization: Bearer …`, or null when signed out.
 *
 * Supabase first (it is the stronger credential — RLS trusts it), then the
 * server's own app session, which is what a backend-less deployment, a Google /
 * phone fallback login, or a slept-through JWT expiry leaves the user with.
 */
export async function getAccessToken(): Promise<string | null> {
  const supabaseToken = (await currentSupabaseSession())?.access_token ?? null;
  if (supabaseToken) return supabaseToken;
  return (await ensureServerToken()) ?? getServerTokenSync();
}

/** The token we already hold, without waiting on a refresh (sync callers). */
export function getAccessTokenSync(): string | null {
  return getServerTokenSync();
}

/**
 * The profile this browser is signed in as, for session recovery.
 *
 * Imported lazily: `authService` sits at the top of the auth import graph and a
 * static edge back from here would make the module order fragile. Returns null
 * whenever there is no app session to read (pure Supabase logins), which is
 * fine — those recover through `refreshSession()` instead.
 */
async function currentProfile(): Promise<Record<string, unknown> | null> {
  try {
    const mod = (await import('./authService')) as {
      readSession: () => string | null;
    };
    const raw = mod.readSession();
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { mode?: string; profile?: Record<string, unknown> };
    return parsed?.profile && typeof parsed.profile === 'object' ? parsed.profile : null;
  } catch {
    return null;
  }
}

export async function authJsonHeaders(): Promise<Record<string, string>> {
  const token = await getAccessToken();
  return token
    ? { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
    : { 'Content-Type': 'application/json' };
}

/** True when the browser holds ANY credential the API can accept. */
export function hasAnySessionToken(): boolean {
  return Boolean(getServerTokenSync());
}

/**
 * Which credential would be sent right now? Used by the login doctor so a
 * "why is this button 401ing?" question has a factual answer instead of a guess.
 */
export async function sessionDiagnostics(): Promise<{
  kind: 'supabase' | 'app-session' | 'none';
  appSessionStored: boolean;
  appSessionExpired: boolean;
  canRecover: boolean;
}> {
  const stored = readStoredServerSession();
  const supabaseToken = (await currentSupabaseSession())?.access_token ?? null;
  if (supabaseToken) {
    return {
      kind: 'supabase',
      appSessionStored: Boolean(stored?.token),
      appSessionExpired: Boolean(stored?.expiresAt && stored.expiresAt <= Date.now()),
      canRecover: true,
    };
  }
  return {
    kind: stored?.token ? 'app-session' : 'none',
    appSessionStored: Boolean(stored?.token),
    appSessionExpired: Boolean(stored?.expiresAt && stored.expiresAt <= Date.now()),
    canRecover: Boolean(stored?.refreshToken),
  };
}

/**
 * fetch() that carries a session and self-heals a stale one.
 *
 * First attempt uses the best stored credential. On a 401 we force ONE recovery
 * — a Supabase refreshSession(), and/or re-minting the app session from its
 * refresh token or from the profile the app is already showing — and retry. The
 * stored token may have been rotated in another tab, invalidated server-side, or
 * simply outlived its 12 hours while the laptop slept.
 *
 * If the retry also 401s (or nothing could be minted), the ORIGINAL 401 response
 * is returned and the CALLER turns it into the honest, actionable message — this
 * helper never hides the outcome, and never invents a success.
 *
 * `profile` is optional: passing the signed-in profile lets a backend-less
 * deployment re-adopt its session instead of forcing a re-login.
 */
export async function authorizedFetch(
  url: string,
  init: RequestInit = {},
  opts: { profile?: Record<string, unknown> | null } = {}
): Promise<Response> {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && typeof init.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }
  const token = await getAccessToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  // DEMO LENS. Present only while this browser is inside a loaded demo school.
  // The server verifies the token above FIRST and then checks that this account
  // really owns a demo — the header can never add access on its own.
  const demo = demoHeaders();
  for (const [name, value] of Object.entries(demo)) headers.set(name, value);

  let res: Response;
  try {
    res = await fetch(url, { ...init, headers });
  } catch (err) {
    // A dead network is not a 401 — hand the caller a response-shaped failure it
    // can report honestly instead of letting `fetch failed` reach the UI.
    throw err;
  }

  if (res.status !== 401) return res;

  // --- one recovery attempt -------------------------------------------------
  let fresh: string | null = null;
  try {
    const { getSupabase } = await import('../lib/supabase');
    const supabase = getSupabase();
    if (supabase) {
      const { data } = await supabase.auth.refreshSession();
      const supaToken = data.session?.access_token;
      if (supaToken && supaToken !== token) fresh = supaToken;
    }
  } catch {
    /* no Supabase here — the app session is the only credential */
  }
  if (!fresh) {
    fresh = await recoverServerToken(opts.profile ?? (await currentProfile()));
  }

  if (fresh && fresh !== token) {
    headers.set('Authorization', `Bearer ${fresh}`);
    try {
      res = await fetch(url, { ...init, headers });
    } catch {
      /* fall through with the original 401 */
    }
  }
  return res;
}

/**
 * Turn a failed auth response into a message a person can act on.
 *
 * Callers used to surface the raw server text ("Invalid or expired session
 * token.") — cryptic, and it leaked internal RBAC/deployment wording. The
 * server now distinguishes the causes (SESSION_EXPIRED,
 * SERVER_AUTH_NOT_CONFIGURED, AUTH_UPSTREAM_UNAVAILABLE …), and flattening all
 * of them into "session expired" is what sent users on a pointless logout loop
 * for a problem that was on the server.
 *
 * Two failure modes stay distinct:
 *   • 401 → the session died; the fix is to sign in again.
 *   • 403 → signed in, but this account's role cannot do that action; signing
 *     in again would not help, so say what would.
 */
export function explainAuthFailure(
  status: number,
  body: unknown,
  /**
   * Caller's own wording for an *uncoded* 401. The AI services have a specific
   * message for "your session never reached the AI backend"; without this hook
   * they would fall back to the server's bare diagnostic text ("unauthorized",
   * "nope"), which tells a student nothing to do.
   */
  unauthorizedFallback?: string
): string {
  const data = (body && typeof body === 'object' ? body : {}) as {
    code?: string;
    message?: string;
    error?: string;
  };
  const text = data.message || data.error || '';
  switch (data.code) {
    case 'SERVER_AUTH_NOT_CONFIGURED':
      // The deployer detail (which variables are missing, plus the server's own
      // explanation) belongs in the console, not in a student's error toast —
      // rendered copy must stay actionable for the person who cannot fix a
      // server config. The user still gets an honest, non-blaming message.
      logger.warn('[serverAuth] SERVER_AUTH_NOT_CONFIGURED:', text || 'server cannot verify logins');
      return (
        'Is kaam ke liye server par login verify karne ki service chalu nahi hai. ' +
        'Aapka account theek hai — email/OTP ya Google se sign in karein, ya thodi der me dobara koshish karein.'
      );
    case 'AUTH_UPSTREAM_UNAVAILABLE':
      return 'Login service abhi jawab nahi de rahi. Aapka session theek hai — thodi der me dobara koshish karein.';
    case 'SESSION_EXPIRED':
      return 'Aapka session samay pura hone se khatm ho gaya. Kripya dobara sign in karein.';
    case 'SESSION_MISSING':
      return 'Ye kaam karne ke liye sign in zaroori hai. Sign in karke dobara koshish karein.';
    case 'SESSION_INVALID':
      return 'Session token maany nahi hai. Logout karke dobara sign in karein.';
    default:
      if (status === 403) {
        // Signed in, wrong role. Re-login cannot fix this, so do not suggest it.
        if (text) logger.warn('[serverAuth] 403 from server:', text);
        return (
          'Aapke account ko ye kaam karne ki permission nahi hai. ' +
          'Sahi role wale account se sign in karein (student / parent / teacher / institution).'
        );
      }
      if (status === 401) {
        // No `code` means the server only sent a diagnostic string. That is
        // detail for whoever is debugging, not guidance for the person staring
        // at the screen — authorizedFetch() has already refreshed and retried
        // once, so reaching here means a real re-login is needed. Say so.
        if (text) logger.warn(`[serverAuth] 401 from server:`, text);
        return (
          unauthorizedFallback ||
          'Your session has expired. Please sign in again and retry. (Session verify nahi hua — logout karke dobara sign-in karein.)'
        );
      }
      return text || `Request fail hui (HTTP ${status}).`;
  }
}

/**
 * Sync convenience wrapper over {@link explainAuthFailure} for callers that
 * only hold the `Response` and have not (or cannot) read its body.
 *
 * Returns null for any non-auth status so the caller keeps its own wording —
 * that contract is what the PYQ / CBT / upload / parent-link call sites rely
 * on. When the body IS available, prefer explainAuthFailure(status, body): it
 * can read the server's `code` and name the exact cause.
 */
export function authFailureMessage(res: Response): string | null {
  if (res.status !== 401 && res.status !== 403) return null;
  return explainAuthFailure(res.status, null);
}

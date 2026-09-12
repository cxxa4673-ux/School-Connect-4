/**
 * Shared helper: attach the caller's Supabase session to same-origin API calls.
 *
 * Several server endpoints (AI, parent-link, purchase, scoring) require a
 * signed-in user so abuse is attributable. The SPA holds its session in
 * localStorage (supabase-js default); this reads the access token (if any) and
 * returns JSON headers carrying it. No session → plain JSON headers, and the
 * server answers 401 which each caller surfaces honestly.
 *
 * WHY THERE IS MORE THAN "JUST READ THE TOKEN"
 * --------------------------------------------
 * The app-level session (sc_auth_session) and the Supabase session are two
 * different things. A user can look fully signed in (avatar, sidebar, streak)
 * while the Supabase JWT those endpoints need is missing or expired — the
 * login flows tolerate a failed Google/OTP → Supabase exchange with only a
 * console.warn, and a token that expired while the tab slept is never
 * proactively refreshed. That combination is what produced the confusing
 * "AI features ke liye sign-in zaroori hai" for a visibly logged-in user.
 *
 * So this module now:
 *   1. refreshes an EXPIRED session quietly before handing out the token
 *      (getSession() does not reliably do this on every supabase-js version);
 *   2. offers authorizedFetch(), which on a 401 forces ONE refreshSession()
 *      and retries — healing the "token expired in flight / rotated elsewhere"
 *      case without any user-visible error.
 */

/** The current Supabase session, refreshed if its access token has expired. */
async function currentSession(): Promise<import('@supabase/supabase-js').Session | null> {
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
        /* keep the session we have — the server will 401 and callers speak up */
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

/** The caller's Supabase access token, or null when signed out / unconfigured. */
export async function getAccessToken(): Promise<string | null> {
  return (await currentSession())?.access_token ?? null;
}

export async function authJsonHeaders(): Promise<Record<string, string>> {
  const token = await getAccessToken();
  return token
    ? { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
    : { 'Content-Type': 'application/json' };
}

/**
 * fetch() that carries the Supabase session and self-heals a stale one.
 *
 * First attempt uses the stored (refreshed-if-expired) token. On a 401 we
 * force ONE refreshSession() and retry — the stored token may have been
 * rotated in another tab or invalidated server-side while a valid refresh
 * token still exists. If the retry also 401s (or no session could be minted),
 * the original 401 response is returned and the CALLER turns it into the
 * honest, actionable message — this helper never hides the outcome.
 */
export async function authorizedFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && typeof init.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }
  const token = await getAccessToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);

  let res = await fetch(url, { ...init, headers });

  if (res.status === 401) {
    try {
      const { getSupabase } = await import('../lib/supabase');
      const supabase = getSupabase();
      const { data } = (await supabase?.auth.refreshSession()) ?? { data: { session: null } };
      const fresh = data.session?.access_token;
      if (fresh && fresh !== token) {
        headers.set('Authorization', `Bearer ${fresh}`);
        res = await fetch(url, { ...init, headers });
      }
    } catch {
      /* fall through with the original 401 */
    }
  }
  return res;
}

/**
 * Map an auth-related HTTP response to an honest, actionable message.
 *
 * Callers used to surface the raw server text ("Invalid or expired session
 * token.") — cryptic, and it also leaked the internal RBAC wording. This turns
 * the two auth failure modes into plain user guidance:
 *   • 401 → the session died; the fix is to sign in again (the UI shows a
 *     Sign in button for this case).
 *   • 403 → signed in, but the account's role cannot do that action.
 * Returns null for any other status so the caller keeps its own wording.
 */
export function authFailureMessage(res: Response): string | null {
  if (res.status === 401) {
    return 'Your session has expired. Please sign in again and retry.';
  }
  if (res.status === 403) {
    return 'Your account does not have permission for this action. Switch to the right account and retry.';
  }
  return null;
}

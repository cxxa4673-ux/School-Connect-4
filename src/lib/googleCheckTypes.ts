/**
 * Shared shape of the "Google login doctor" report.
 *
 * Why this exists: `Error 400: redirect_uri_mismatch` is raised by GOOGLE, on
 * Google's own page, before the browser ever comes back to this app. The app
 * therefore cannot catch it, cannot retry another provider, and can only show a
 * generic "did not complete" screen — while the real cause is one missing line
 * in Google Cloud Console. Both this project's Google routes (Supabase OAuth
 * and Firebase popup) were broken that way, twice, and each time the guidance
 * on screen named the URL of the OTHER route.
 *
 * The server can ask Google the same question the browser would, read the
 * answer, and report which route Google will actually accept. These types are
 * the contract between that endpoint (`GET /api/auth/google-check`,
 * implemented in src/server/googleLoginCheck.ts) and the browser code that
 * picks a route and renders the verdict.
 */

/** The two ways this app can sign a user in with Google. */
export type GoogleRouteName = 'supabase' | 'firebase';

/**
 * What Google said about one route:
 *   'ok'               → Google accepted the request (sign-in page shown).
 *   'mismatch'         → Error 400: redirect_uri_mismatch. Fixable in console.
 *   'provider_disabled'→ the Supabase project has the Google provider off.
 *   'not_configured'   → this deployment has no credentials for the route.
 *   'unknown'          → could not be determined (offline, missing client id…).
 */
export type GoogleVerdict =
  | 'ok'
  | 'mismatch'
  | 'provider_disabled'
  | 'not_configured'
  | 'unknown';

export interface GoogleRouteCheck {
  route: GoogleRouteName;
  /** True when this deployment has the credentials the route needs. */
  configured: boolean;
  verdict: GoogleVerdict;
  /** The Google OAuth client id this route uses ('' when not discoverable). */
  clientId: string;
  /**
   * The EXACT redirect URI Google must have whitelisted for this route. This is
   * the line that is missing when the verdict is 'mismatch':
   *   supabase → https://<project>.supabase.co/auth/v1/callback
   *   firebase → https://<project>.firebaseapp.com/__/auth/handler
   */
  redirectUri: string;
  /** Human-readable explanation, safe to show to the user verbatim. */
  detail: string;
  /** Firebase only: the domains Firebase Auth accepts popups from. */
  authorizedDomains?: string[];
}

export interface GoogleLoginCheckReport {
  checkedAt: string;
  /** Origin the check was run for (used for the JavaScript-origin list). */
  appOrigin: string;
  routes: GoogleRouteCheck[];
  /**
   * Which route the "Continue with Google" button should use, or null when the
   * check could not decide (the caller then keeps its own default ordering).
   */
  prefer: GoogleRouteName | null;
  /** Copy-paste list for Google Cloud → Authorized redirect URIs. */
  addRedirectUris: string[];
  /** Copy-paste list for Google Cloud → Authorized JavaScript origins. */
  addOrigins: string[];
  /** Ordered, human-readable fix steps (shown in the auth card). */
  steps: string[];
}

/** True when the report says Google accepts this route right now. */
export function routeIsWorking(
  report: GoogleLoginCheckReport | null | undefined,
  route: GoogleRouteName
): boolean {
  return Boolean(report?.routes?.find((r) => r.route === route && r.verdict === 'ok'));
}

/** True when the report positively identifies a redirect_uri_mismatch. */
export function routeIsMismatched(
  report: GoogleLoginCheckReport | null | undefined,
  route: GoogleRouteName
): boolean {
  return Boolean(report?.routes?.find((r) => r.route === route && r.verdict === 'mismatch'));
}

/**
 * Which route should the Google button take? — FIREBASE-FIRST.
 *
 * Kept as a pure function (no I/O) so the decision is unit-testable and so the
 * caller can fall back to its own default when the answer is `null`:
 *   1. the server's explicit `prefer` wins (it reflects the fresh probe);
 *   2. otherwise a route Google verifiably accepts wins — FIREBASE first, then
 *      Supabase (owner's rule: "pehle Firebase, agar na ho to Supabase");
 *   3. otherwise a route that is merely configured beats one Google has already
 *      rejected or that this build cannot use at all;
 *   4. if nothing can be said, answer null and let the caller decide (the
 *      caller's default is also Firebase-first).
 */
export function preferredGoogleRoute(
  report: GoogleLoginCheckReport | null | undefined
): GoogleRouteName | null {
  if (!report || !Array.isArray(report.routes)) return null;
  if (report.prefer === 'supabase' || report.prefer === 'firebase') return report.prefer;

  const byRoute = (name: GoogleRouteName) => report.routes.find((r) => r.route === name);
  const supabase = byRoute('supabase');
  const firebase = byRoute('firebase');

  // FIREBASE-FIRST: when both routes check out, Google goes through Firebase.
  if (firebase?.verdict === 'ok') return 'firebase';
  if (supabase?.verdict === 'ok') return 'supabase';
  // Neither route is verified-good. Prefer the one that is at least configured
  // (Firebase first) over one Google has rejected or this build cannot use.
  if (firebase?.configured) return 'firebase';
  if (supabase?.configured) return 'supabase';
  return null;
}

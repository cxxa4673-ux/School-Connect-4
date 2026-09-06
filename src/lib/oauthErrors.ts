/**
 * OAuth redirect errors, parsed and classified in one place.
 *
 * When Supabase's Google provider is misconfigured (switched off, wrong client
 * id, unauthorised redirect URL) the browser does not fail on the click — it
 * navigates to the provider, bounces, and comes BACK to the app with the reason
 * in `?error=` / `#error=`. That is the moment where the app has to decide
 * between "show a dead end" and "quietly finish the sign-in another way".
 *
 * Split out of LoginPage so the classification is unit-testable on its own: it
 * decides whether a real user is looking at a broken deployment (retry with
 * Firebase) or simply changed their mind (respect that, do nothing).
 */

export interface OAuthUrlError {
  /** Provider/GoTrue error code, e.g. `unauthorized_client`. '' when none. */
  code: string;
  /** Human-readable message for the UI. '' when there is no error. */
  message: string;
}

const FRIENDLY: Record<string, string> = {
  access_denied: 'You cancelled the Google sign-in. Nothing was changed.',
  unauthorized_client: 'Google sign-in is not enabled for this app yet.',
  provider_not_enabled: 'The Google provider is switched off in this project.',
  validation_failed: 'Google rejected the sign-in request. Please try again.',
  invalid_request: 'Google rejected the sign-in request. Please try again.',
  server_error: 'Google could not complete the sign-in. Please try again.',
  temporarily_unavailable: 'Google is temporarily unavailable. Please try again shortly.',
};

/**
 * The user genuinely said no. Never "helpfully" retry these — reopening a
 * Google window after somebody clicked Cancel is hostile, and on a shared
 * device it is a way to sign in the wrong person.
 */
const USER_CANCELLED = /access_denied|user_cancelled|cancel|denied|consent_required|login_required/i;

/** Reads an OAuth failure the provider returned in the redirect URL. */
export function readOAuthErrorFromUrl(search?: string, hash?: string): OAuthUrlError {
  if (typeof window === 'undefined' && search === undefined) return { code: '', message: '' };
  const rawSearch = search ?? window.location.search;
  const rawHash = (hash ?? window.location.hash ?? '').replace(/^#/, '');
  const params = new URLSearchParams(`${rawSearch}&${rawHash}`);
  const code = params.get('error_code') || params.get('error') || '';
  if (!code) return { code: '', message: '' };
  const description = params.get('error_description') || '';
  return {
    code,
    message: FRIENDLY[code] || description.replace(/\+/g, ' ') || `Google sign-in failed (${code}).`,
  };
}

/**
 * Should the app retry this failure with Firebase instead of showing an error?
 *
 * Yes for every provider/configuration failure: those are the deployment's
 * fault, not the visitor's, and Firebase can complete the exact same Google
 * sign-in. No for a deliberate cancellation.
 */
export function shouldAutoFallbackToFirebase(code: string, description = ''): boolean {
  if (!code) return false;
  if (USER_CANCELLED.test(code) || USER_CANCELLED.test(description)) return false;
  return true;
}

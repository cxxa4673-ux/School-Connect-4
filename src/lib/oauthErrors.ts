/**
 * @dev-text-gated-downstream
 * redirect_uri_mismatch ka poora Google Cloud Console walkthrough deployer ke liye banta hai — ye sab DEPLOYER ke liye hai, visitor ke liye nahi.
 *
 * Contract: is file ki koi bhi dev-facing string UI tak SIRF sanitizer se
 * pahunchti hai — `displayError()` / `userFacingMessage()` / `forViewer()`
 * (src/lib/userFacingError.ts). Dev gate band hone par (normal visitor) wo
 * helper dev hissa hata kar saaf copy, ya diye gaye fallback, ko render karta
 * hai. Yahan detailed string add karna theek hai; use bina sanitizer ke render
 * karna nahi — src/lib/__tests__/devTextHidden.test.tsx pakad lega.
 */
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

import {
  getFirebaseAuthDomain,
  getSupabaseUrl,
  isFirebaseConfigured,
  isSupabaseConfigured,
} from './config';

export interface OAuthUrlError {
  /** Provider/GoTrue error code, e.g. `unauthorized_client`. '' when none. */
  code: string;
  /** Human-readable message for the UI. '' when there is no error. */
  message: string;
  /** Raw error_description from the URL (for redirect_uri_mismatch diagnostics). */
  description: string;
}

const FRIENDLY: Record<string, string> = {
  access_denied: 'You cancelled the Google sign-in. Nothing was changed.',
  unauthorized_client: 'Google sign-in is not enabled for this app yet.',
  provider_not_enabled: 'The Google provider is switched off in this project.',
  validation_failed: 'Google rejected the sign-in request. Please try again.',
  invalid_request: 'Google rejected the sign-in request. Please try again.',
  server_error: 'Google could not complete the sign-in. Please try again.',
  temporarily_unavailable: 'Google is temporarily unavailable. Please try again shortly.',
  // Most common cause of the "Access blocked: This app's request is invalid - redirect_uri_mismatch" error
  redirect_uri_mismatch: 'Google redirect URI mismatch — this is a configuration issue, not your fault.',
};

/**
 * Detects redirect_uri_mismatch anywhere in the error code or description.
 * This is the #1 cause of "Access blocked: This app's request is invalid" (Error 400).
 * Google shows it when the OAuth client's Authorized redirect URIs doesn't contain
 * the Supabase callback URL.
 */
export function isRedirectUriMismatch(code: string, description = ''): boolean {
  return /redirect_uri_mismatch/i.test(code) || /redirect_uri_mismatch/i.test(description);
}

/**
 * Returns the exact Supabase callback URL that MUST be in Google Cloud Console.
 * This is what Google checks for redirect_uri_mismatch.
 */
/**
 * The redirect URI the FIREBASE route sends to Google — the other half of this
 * error, and the one that was missing from every message this app used to show.
 *
 * Firebase's popup and redirect flows both come back to
 * `https://<VITE_FIREBASE_AUTH_DOMAIN>/__/auth/handler`. If the OAuth client
 * Firebase uses does not list that URL, Google answers with the very same
 * "Access blocked: This app's request is invalid / Error 400: redirect_uri_mismatch"
 * page — but telling the user to fix the SUPABASE callback (as this file used
 * to) sends them to the wrong field, and the button stays broken.
 *
 * Returns '' when this build has no Firebase auth domain.
 */
export function getExpectedFirebaseRedirectUri(authDomain?: string): string {
  let host = String(authDomain || '').trim();
  if (!host) {
    try {
      host = String(
        (import.meta as unknown as { env?: Record<string, string> })?.env?.VITE_FIREBASE_AUTH_DOMAIN || ''
      ).trim();
    } catch {
      /* import.meta unavailable (plain node) — the caller can pass it in */
    }
  }
  host = host.replace(/^https?:\/\//, '').replace(/\/+$/, '');
  return host ? `https://${host}/__/auth/handler` : '';
}

/** One row of the "paste these into Google Cloud Console" checklist. */
export interface RedirectUriRequirement {
  route: 'supabase' | 'firebase';
  url: string;
  why: string;
}

/**
 * The "Authorized JavaScript origins" that belong to THIS deployment: the origin
 * the app is served from, plus the Supabase and Firebase hosts it talks to.
 *
 * Derived at runtime rather than hardcoded, because a hardcoded domain tells the
 * owner of a different deployment to whitelist a URL that is not theirs.
 */
export function googleOriginChecklist(): string[] {
  const origins: string[] = [];
  try {
    if (typeof window !== 'undefined' && window.location?.origin) origins.push(window.location.origin);
  } catch {
    /* server render */
  }
  const supabase = isSupabaseConfigured() ? getSupabaseUrl() : '';
  if (supabase) origins.push(supabase.replace(/\/+$/, ''));
  const authDomain = (isFirebaseConfigured() ? getFirebaseAuthDomain() : '')
    .replace(/^https?:\/\//, '')
    .replace(/\/+$/, '');
  if (authDomain) origins.push(`https://${authDomain}`);
  return Array.from(new Set(origins.filter(Boolean)));
}

/**
 * Every redirect URI THIS build needs whitelisted, derived from its own config.
 *
 * Listing both routes is deliberate: which one the "Continue with Google"
 * button uses depends on how the deployment was configured (Supabase present or
 * not, provider on or off), and that is not something the person staring at
 * Google's block page can see.
 */
export function googleRedirectUriChecklist(input?: {
  supabaseUrl?: string;
  firebaseAuthDomain?: string;
}): RedirectUriRequirement[] {
  const rows: RedirectUriRequirement[] = [];

  // Only list a route this build can actually take: pointing somebody at a
  // Supabase callback when no Supabase project is configured is how the wrong
  // URL gets pasted into Google Cloud Console.
  const supabaseUrl = input?.supabaseUrl ?? (isSupabaseConfigured() ? getSupabaseUrl() : '');
  const callback = getExpectedSupabaseCallbackUrl(supabaseUrl);
  if (callback) {
    rows.push({
      route: 'supabase',
      url: callback,
      why: 'Supabase OAuth route ("Continue with Google" when a Supabase project is configured)',
    });
  }

  const authDomain = input?.firebaseAuthDomain ?? (isFirebaseConfigured() ? getFirebaseAuthDomain() : '');
  const firebase = getExpectedFirebaseRedirectUri(authDomain);
  if (firebase) {
    rows.push({
      route: 'firebase',
      url: firebase,
      why: 'Firebase popup route (used when this build has no Supabase project, or Supabase Google is off)',
    });
  }
  return rows;
}

export function getExpectedSupabaseCallbackUrl(supabaseUrl?: string): string {
  // The config getter reads VITE_SUPABASE_URL (or the boot-time public config).
  // Without a project, there is no callback to copy; never suggest another
  // tenant's hardcoded URL as a "fix" for this deployment.
  const base = (supabaseUrl === undefined ? getSupabaseUrl() : supabaseUrl)
    .trim().replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
  if (!base) return '';
  try {
    const url = new URL(base);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return '';
    return `${url.origin}/auth/v1/callback`;
  } catch {
    return '';
  }
}

/** Link to this project's provider settings, or '' if its ref is unknowable. */
export function supabaseDashboardAuthProvidersUrl(supabaseUrl?: string): string {
  const base = supabaseUrl === undefined ? getSupabaseUrl() : supabaseUrl;
  try {
    const url = new URL(base);
    // Custom domains/local Supabase do not reveal their dashboard project ref.
    if (url.protocol !== 'https:' || url.username || url.password) return '';
    const match = /^([a-z0-9-]+)\.supabase\.co$/.exec(url.hostname);
    return match ? `https://supabase.com/dashboard/project/${match[1]}/auth/providers` : '';
  } catch {
    return '';
  }
}

/** The origin this build is being served from (never a hardcoded domain). */
function currentOrigin(): string {
  try {
    if (typeof window !== 'undefined' && window.location?.origin) return window.location.origin;
  } catch {
    /* server render — no origin to report */
  }
  return '';
}

/**
 * User-friendly detailed message for redirect_uri_mismatch, in Hindi + English.
 *
 * Lists BOTH routes this app can take (Supabase callback and Firebase handler),
 * because which one Google just rejected is not visible on Google's block page.
 * Naming only the Supabase callback — as this used to — sent deployments that
 * actually run on Firebase to the wrong field, and the button stayed broken.
 */
export function getRedirectMismatchHelp(supabaseUrl?: string): string {
  const rows = googleRedirectUriChecklist({ supabaseUrl });
  const origin = currentOrigin();

  const lines = [
    '🔧 Google login fix — Error 400: redirect_uri_mismatch',
    '',
    'Google ne request isliye block ki kyunki OAuth client me ye redirect URI(s) add nahi hain.',
    'Is build ko jo route chahiye, uska URL ye hai:',
  ];

  if (rows.length) {
    rows.forEach((row) => {
      lines.push(`   • [${row.route}] ${row.url}`);
    });
  } else {
    lines.push('   • No project URL is configured. Set VITE_SUPABASE_URL before copying a callback URL.');
  }

  lines.push(
    '',
    'Thik karne ke liye (2 min, ek hi baar):',
    '1) https://console.cloud.google.com/apis/credentials kholo',
    '2) Apna OAuth 2.0 Client ID (Web application) select karo',
    '3) "Authorized redirect URIs" → + ADD URI → upar wala URL EXACTLY paste karo (dono add karna safe hai)',
    '4) SAVE → 5 minute wait karo (Google ko propagate hone me time lagta hai)',
    '5) "Continue with Google" dobara dabao'
  );

  const origins = googleOriginChecklist();
  if (origins.length || origin) {
    lines.push(
      '',
      '"Authorized JavaScript origins" me ye hone chahiye:',
      ...(origins.length ? origins : [origin]).map((o) => `• ${o}`)
    );
  }

  lines.push(
    '',
    'Agar Supabase route use ho raha hai to Client ID/Secret bhi check karo:',
    'Supabase Dashboard → Authentication → Providers → Google.',
    '',
    'Live verification: apni site par /api/auth/google-check kholo — server Google se pooch kar batata hai',
    'ki kaun sa route chalega aur kaun sa URL missing hai.'
  );

  return lines.join('\n');
}

/**
 * The user genuinely said no. Never "helpfully" retry these — reopening a
 * Google window after somebody clicked Cancel is hostile, and on a shared
 * device it is a way to sign in the wrong person.
 */
const USER_CANCELLED = /access_denied|user_cancelled|cancel|denied|consent_required|login_required/i;

/** Reads an OAuth failure the provider returned in the redirect URL. */
export function readOAuthErrorFromUrl(search?: string, hash?: string): OAuthUrlError {
  if (typeof window === 'undefined' && search === undefined) return { code: '', message: '', description: '' };
  const live = parseOAuthError(
    search ?? window.location.search,
    (hash ?? window.location.hash ?? '').replace(/^#/, '')
  );
  if (live.code) return live;
  // The address bar is cleaned as soon as boot finishes (see
  // consumeOAuthCallbackParams), so a failure the provider returned is read back
  // from the stash instead of being lost with the params.
  if (search === undefined && hash === undefined) {
    const stashed = readStashedCallback();
    if (stashed) return parseOAuthError(stashed.search, stashed.hash.replace(/^#/, ''));
  }
  return live;
}

function parseOAuthError(rawSearch: string, rawHash: string): OAuthUrlError {
  const params = new URLSearchParams(`${rawSearch}&${rawHash}`);
  const code = params.get('error_code') || params.get('error') || '';
  if (!code) return { code: '', message: '', description: '' };
  const description = params.get('error_description') || params.get('errorDescription') || '';
  // Also check for redirect_uri_mismatch in description even if code is different
  const isMismatch = isRedirectUriMismatch(code, description);
  if (isMismatch) {
    return {
      code: 'redirect_uri_mismatch',
      message:
        'Google redirect URI galat hai — Google Cloud Console me is route ka redirect URI add karna hoga ' +
        '(Supabase callback ya Firebase handler — dono ki exact list neeche hai). Details neeche dekho.',
      description,
    };
  }
  return {
    code,
    message: FRIENDLY[code] || description.replace(/\+/g, ' ') || `Google sign-in failed (${code}).`,
    description,
  };
}

/* ------------------------------------------------------------------ *
 * Cleaning the callback URL — and why it is not cosmetic
 * ------------------------------------------------------------------ */

/** sessionStorage key holding the callback URL after it was stripped. */
const OAUTH_CALLBACK_KEY = 'sc_oauth_callback';
/** A stashed callback is only meaningful for the page load that produced it. */
const OAUTH_CALLBACK_TTL_MS = 5 * 60_000;

/** Every param that marks a URL as an OAuth / OTP redirect callback. */
const OAUTH_CALLBACK_PARAMS = [
  'code',
  'state',
  'scope',
  'error',
  'error_description',
  'error_code',
  'code_challenge_method',
  'access_token',
  'refresh_token',
  'id_token',
  'token_type',
  'expires_in',
  'expires_at',
  'type',
] as const;

function carriesOAuthCallback(rawSearch: string, rawHash: string): boolean {
  const params = new URLSearchParams(
    `${rawSearch.replace(/^\?/, '')}&${rawHash.replace(/^#/, '')}`
  );
  return OAUTH_CALLBACK_PARAMS.some((key) => params.has(key));
}

function readStashedCallback(): { search: string; hash: string } | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(OAUTH_CALLBACK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { search?: string; hash?: string; at?: number };
    if (typeof parsed.at !== 'number' || Date.now() - parsed.at > OAUTH_CALLBACK_TTL_MS) return null;
    return { search: parsed.search ?? '', hash: parsed.hash ?? '' };
  } catch {
    return null;
  }
}

/**
 * Strips OAuth/OTP callback params from the address bar once they have been
 * consumed, stashing them first so the UI can still explain a failure.
 *
 * This is not tidiness. auth-js `_initialize()` treats a URL carrying `?code=`
 * or `#access_token=` as an OAuth callback, and a code that was already
 * exchanged ALWAYS fails on replay — i.e. on every reload, every service-worker
 * reload, every reopened tab. On that failure `_initialize()` returns early and
 * never runs `_recoverAndRefresh()`, which costs the whole page lifetime two
 * things: the INITIAL_SESSION event (so `subscribeAuth` stays silent and the
 * shell only learns of the session from a manual `getSession()` read) and the
 * auto-refresh timer (so the JWT simply ages out; the next `revalidateSession()`
 * tick then reports "server rejected this session" for a user who never signed
 * out). Cleaning the address bar puts the next load back on the recovery path.
 *
 * Call it only after the Supabase client has had its turn with the URL (i.e.
 * after the first awaited `getSession()`), and only when a shell exists —
 * LoginPage does its own cleanup while signed out, because it still needs the
 * params to show the handshake and to run the Firebase fallback.
 */
export function consumeOAuthCallbackParams(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const url = new URL(window.location.href);
    const rawSearch = url.search;
    const rawHash = url.hash;
    if (!carriesOAuthCallback(rawSearch, rawHash)) return false;

    try {
      window.sessionStorage.setItem(
        OAUTH_CALLBACK_KEY,
        JSON.stringify({ search: rawSearch, hash: rawHash, at: Date.now() })
      );
    } catch {
      /* storage disabled — cleaning the URL still matters more */
    }

    OAUTH_CALLBACK_PARAMS.forEach((key) => url.searchParams.delete(key));
    url.hash = rawHash
      .replace(/^#/, '')
      .split('&')
      .filter((part) => !OAUTH_CALLBACK_PARAMS.some((key) => part.startsWith(`${key}=`)))
      .join('&');
    window.history.replaceState(window.history.state ?? {}, '', url.toString());
    return true;
  } catch {
    return false;
  }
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
  // Always fallback for redirect_uri_mismatch — Firebase uses a different redirect, so it often works even when Supabase fails
  if (isRedirectUriMismatch(code, description)) return true;
  return true;
}

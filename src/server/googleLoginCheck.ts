/**
 * @dev-panel-only
 * ye module Google-route report banata hai jiska `steps`/`detail` hissa sirf developer-only panel me render hota hai; `prefer`/`verdict` routing ke liye hai aur UI text nahi.
 *
 * Isliye andar ki saari copy (provider names, env-var naam, console steps,
 * sender address) intentionally dev-facing hai — visitor tak ye pahunchta hi
 * nahi. Static sweep (devTextHidden.test.tsx) is marker ko padh kar file ko
 * exempt karta hai; marker hataya to test fail hoga.
 */
/**
 * Server-side "Google login doctor".
 *
 * `Error 400: redirect_uri_mismatch` is produced by GOOGLE, on Google's page,
 * before the browser is ever sent back to this app. Nothing that runs in the
 * browser can catch it — which is why this project shipped a "Continue with
 * Google" button that looked fine, opened Google, and dead-ended there twice.
 *
 * The server, however, can ask Google exactly the same question and READ the
 * answer: request the authorize URL and look at where Google lands.
 *
 *   accepted  → https://accounts.google.com/v3/signin/identifier?…  (or chooser)
 *   rejected  → https://accounts.google.com/signin/oauth/error?authError=…
 *
 * The rejected URL even carries the offending `redirect_uri` inside its
 * base64 `authError` blob, so the report can name the precise line that has to
 * be added in Google Cloud Console instead of guessing.
 *
 * SECURITY: no secret leaves the server. The Supabase anon key and the Firebase
 * web API key are used only as request credentials here; the response contains
 * public identifiers (OAuth client id, redirect URIs, domains) that Google
 * already shows to any visitor who clicks the button.
 */

import type {
  GoogleLoginCheckReport,
  GoogleRouteCheck,
  GoogleRouteName,
  GoogleVerdict,
} from '../lib/googleCheckTypes';

const GOOGLE_AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';

export interface GoogleCheckDeps {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  firebaseApiKey?: string;
  firebaseAuthDomain?: string;
  /**
   * Optional. The Google OAuth client id used by Firebase Auth (Google Cloud →
   * Credentials). Firebase resolves it from the API key inside its own popup
   * page, which a plain HTTP request cannot see, so providing it here is what
   * turns the Firebase verdict from 'unknown' into a real yes/no.
   */
  googleClientId?: string;
  appOrigin?: string;
  /** Injectable for tests. */
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/** Strip a trailing slash / the REST suffix so URLs concatenate predictably. */
export function normalizeBase(raw: string): string {
  return String(raw || '').replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
}

/** The redirect URI Google must whitelist for the Supabase OAuth route. */
export function supabaseCallbackUri(supabaseUrl: string): string {
  return `${normalizeBase(supabaseUrl)}/auth/v1/callback`;
}

/** The redirect URI Google must whitelist for the Firebase popup/redirect route. */
export function firebaseHandlerUri(authDomain: string): string {
  const host = normalizeBase(String(authDomain || '')).replace(/^https?:\/\//, '');
  return host ? `https://${host}/__/auth/handler` : '';
}

/** Pull `client_id` / `redirect_uri` out of any accounts.google.com URL. */
export function parseGoogleAuthParams(url: string): { clientId: string; redirectUri: string } {
  try {
    const parsed = new URL(url);
    return {
      clientId: parsed.searchParams.get('client_id') || '',
      redirectUri: parsed.searchParams.get('redirect_uri') || '',
    };
  } catch {
    return { clientId: '', redirectUri: '' };
  }
}

/**
 * Google packs the reason for a rejected request into `authError` (base64 of a
 * small protobuf). Decoding it as latin1 keeps the embedded strings readable,
 * and the rejected `redirect_uri` sits right after the literal `redirect_uri`
 * field marker — that is the exact URL the console is missing.
 */
export function decodeAuthError(finalUrl: string): string {
  try {
    const blob = new URL(finalUrl).searchParams.get('authError') || '';
    if (!blob) return '';
    const decoded = Buffer.from(blob, 'base64').toString('latin1');
    const uri = decoded.match(/redirect_uri\x12.(https?:\/\/[^\x00-\x1f]+)/);
    if (uri) return uri[1];
    const label = decoded.match(/^(redirect_uri_mismatch|[a-z_]+)/);
    return label ? label[1] : '';
  } catch {
    return '';
  }
}

/** 'ok' | 'mismatch' | 'unknown' from where Google finally landed. */
export function classifyGoogleLanding(finalUrl: string, status: number): GoogleVerdict {
  const url = String(finalUrl || '');
  if (!/accounts\.google\.com/.test(url)) return 'unknown';
  if (/\/signin\/oauth\/error/i.test(url) || /[?&]authError=/.test(url)) return 'mismatch';
  if (status === 400) return 'mismatch';
  if (/\/(v3\/)?signin\/(identifier|chooser)/i.test(url)) return 'ok';
  if (/\/o\/oauth2\/appconsent/i.test(url)) return 'ok';
  return 'unknown';
}

/** Build a minimal, valid authorize request for one redirect URI. */
export function googleAuthorizeUrl(clientId: string, redirectUri: string): string {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    // A fixed value: this request is only ever inspected, never completed.
    state: 'school-connect-login-check',
  });
  return `${GOOGLE_AUTH_ENDPOINT}?${params.toString()}`;
}

interface ProbeResult {
  verdict: GoogleVerdict;
  clientId: string;
  redirectUri: string;
  rejectedRedirectUri: string;
  finalUrl: string;
  status: number;
}

/**
 * Follow one URL and report what Google said.
 *
 * The response BODY is never read (these are HTML sign-in pages); it is
 * cancelled so a slow page cannot hold the request open.
 */
async function probe(
  url: string,
  doFetch: typeof fetch,
  timeoutMs: number
): Promise<ProbeResult> {
  const empty: ProbeResult = {
    verdict: 'unknown',
    clientId: '',
    redirectUri: '',
    rejectedRedirectUri: '',
    finalUrl: '',
    status: 0,
  };
  if (!url) return empty;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await doFetch(url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'User-Agent': 'School-Connect-Google-Login-Check/1.0' },
    });
    const finalUrl = res.url || url;
    const status = res.status;
    // Do not buffer a sign-in page we have no use for.
    try {
      await res.body?.cancel();
    } catch {
      /* already consumed */
    }
    const params = parseGoogleAuthParams(finalUrl);
    return {
      verdict: classifyGoogleLanding(finalUrl, status),
      clientId: params.clientId || parseGoogleAuthParams(url).clientId,
      redirectUri: params.redirectUri || parseGoogleAuthParams(url).redirectUri,
      rejectedRedirectUri: decodeAuthError(finalUrl),
      finalUrl,
      status,
    };
  } catch {
    return empty;
  } finally {
    clearTimeout(timer);
  }
}

/** The Firebase popup URL the SDK would open, so we can watch it server-side. */
export function firebasePopupUrl(deps: GoogleCheckDeps): string {
  const authDomain = normalizeBase(String(deps.firebaseAuthDomain || '')).replace(/^https?:\/\//, '');
  if (!authDomain || !deps.firebaseApiKey) return '';
  const params = new URLSearchParams({
    apiKey: deps.firebaseApiKey,
    appName: '[DEFAULT]',
    authType: 'signInViaPopup',
    providerId: 'google.com',
    scopes: 'openid email profile',
    redirectUrl: `${deps.appOrigin || 'https://example.com'}/`,
    v: '1',
  });
  return `https://${authDomain}/__/auth/handler?${params.toString()}`;
}

/**
 * Ask Firebase which domains it will accept a popup from. Public endpoint,
 * needs only the (public) web API key.
 */
async function firebaseAuthorizedDomains(
  deps: GoogleCheckDeps,
  doFetch: typeof fetch,
  timeoutMs: number
): Promise<string[]> {
  if (!deps.firebaseApiKey) return [];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await doFetch(
      `https://www.googleapis.com/identitytoolkit/v3/relyingparty/getProjectConfig?key=${encodeURIComponent(deps.firebaseApiKey)}`,
      { signal: controller.signal, redirect: 'follow' }
    );
    if (!res.ok) return [];
    const json = (await res.json()) as { authorizedDomains?: string[] };
    return Array.isArray(json?.authorizedDomains) ? json.authorizedDomains : [];
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

/** Does the Supabase project have the Google provider switched on? */
async function supabaseGoogleEnabled(
  deps: GoogleCheckDeps,
  doFetch: typeof fetch,
  timeoutMs: number
): Promise<boolean | null> {
  const base = normalizeBase(deps.supabaseUrl || '');
  if (!base || !deps.supabaseAnonKey) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await doFetch(`${base}/auth/v1/settings`, {
      headers: { apikey: deps.supabaseAnonKey },
      signal: controller.signal,
      redirect: 'follow',
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { external?: Record<string, boolean> };
    const google = json?.external?.google;
    return typeof google === 'boolean' ? google : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Run the whole diagnosis. Every step is individually failure-tolerant: a
 * missing credential or an offline provider produces an honest 'unknown' /
 * 'not_configured' verdict rather than throwing.
 */
export async function runGoogleLoginCheck(
  deps: GoogleCheckDeps
): Promise<GoogleLoginCheckReport> {
  const doFetch = deps.fetchImpl || fetch;
  const timeoutMs = deps.timeoutMs ?? 8000;
  const appOrigin = normalizeBase(deps.appOrigin || '');

  const routes: GoogleRouteCheck[] = [];
  const addRedirectUris: string[] = [];
  const addOrigins: string[] = [];

  if (appOrigin) addOrigins.push(appOrigin);

  // ---------------------------------------------------------------- Supabase
  let discoveredClientId = normalizeClientId(deps.googleClientId || '');
  const supabaseBase = normalizeBase(deps.supabaseUrl || '');
  const supabaseConfigured = Boolean(supabaseBase && deps.supabaseAnonKey);
  const supabaseRedirectUri = supabaseBase ? supabaseCallbackUri(supabaseBase) : '';

  if (!supabaseConfigured) {
    routes.push({
      route: 'supabase',
      configured: false,
      verdict: 'not_configured',
      clientId: '',
      redirectUri: supabaseRedirectUri,
      detail:
        'Supabase is not part of this build (SUPABASE_URL / SUPABASE_ANON_KEY missing on the server, ' +
        'VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY missing in the bundle) — the app runs in local mode ' +
        'and Google sign-in goes through Firebase instead.',
    });
  } else {
    const enabled = await supabaseGoogleEnabled(deps, doFetch, timeoutMs);
    if (enabled === false) {
      routes.push({
        route: 'supabase',
        configured: true,
        verdict: 'provider_disabled',
        clientId: '',
        redirectUri: supabaseRedirectUri,
        detail:
          'The Google provider is switched OFF in this Supabase project. ' +
          'Supabase Dashboard → Authentication → Providers → Google → Enable (Client ID + Secret).',
      });
      addRedirectUris.push(supabaseRedirectUri);
    } else {
      // Following the authorize redirect lands us on Google with the client id
      // and redirect URI in the URL — discovery and verdict in one request.
      const authorize = `${supabaseBase}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(
        `${appOrigin || supabaseBase}/`
      )}`;
      const result = await probe(authorize, doFetch, timeoutMs);
      const clientId = result.clientId || discoveredClientId;
      const redirectUri = result.redirectUri || supabaseRedirectUri;
      discoveredClientId = discoveredClientId || clientId;

      let verdict: GoogleVerdict = result.verdict;
      let detail = '';
      if (verdict === 'ok') {
        detail = 'Google accepted this request — the Supabase callback URL is whitelisted.';
      } else if (verdict === 'mismatch') {
        const rejected = result.rejectedRedirectUri || redirectUri;
        detail =
          `Google rejected this request with Error 400: redirect_uri_mismatch. ` +
          `Add "${rejected}" to that OAuth client's Authorized redirect URIs.`;
        addRedirectUris.push(rejected);
      } else {
        detail =
          'Could not be verified from the server (GoTrue did not hand out a Google URL). ' +
          `Make sure "${redirectUri}" is in the OAuth client's Authorized redirect URIs.`;
        addRedirectUris.push(redirectUri);
      }

      routes.push({ route: 'supabase', configured: true, verdict, clientId, redirectUri, detail });
    }
    if (supabaseBase) addOrigins.push(supabaseBase.replace(/\/$/, ''));
  }

  // ---------------------------------------------------------------- Firebase
  const firebaseConfigured = Boolean(deps.firebaseApiKey && deps.firebaseAuthDomain);
  const handlerUri = firebaseHandlerUri(deps.firebaseAuthDomain || '');
  if (deps.firebaseAuthDomain) {
    addOrigins.push(`https://${normalizeBase(deps.firebaseAuthDomain).replace(/^https?:\/\//, '')}`);
  }

  if (!firebaseConfigured) {
    routes.push({
      route: 'firebase',
      configured: false,
      verdict: 'not_configured',
      clientId: '',
      redirectUri: handlerUri,
      detail:
        'Firebase is not configured in this deployment (VITE_FIREBASE_API_KEY / VITE_FIREBASE_AUTH_DOMAIN missing).',
    });
  } else {
    const authorizedDomains = await firebaseAuthorizedDomains(deps, doFetch, timeoutMs);

    // The popup page itself is a JS app, so a plain fetch usually stops there —
    // but when it does reach Google we learn the client id for free.
    const popupProbe = await probe(firebasePopupUrl(deps), doFetch, timeoutMs);
    const clientId = popupProbe.clientId || discoveredClientId;

    let verdict: GoogleVerdict = 'unknown';
    let detail = '';
    let rejected = '';

    if (/accounts\.google\.com/.test(popupProbe.finalUrl) && popupProbe.verdict !== 'unknown') {
      verdict = popupProbe.verdict;
      rejected = popupProbe.rejectedRedirectUri;
    } else if (clientId) {
      const direct = await probe(googleAuthorizeUrl(clientId, handlerUri), doFetch, timeoutMs);
      verdict = direct.verdict;
      rejected = direct.rejectedRedirectUri;
    }

    if (verdict === 'ok') {
      detail = 'Google accepted the Firebase handler URL — the popup route works.';
    } else if (verdict === 'mismatch') {
      detail =
        `Error 400: redirect_uri_mismatch on the Firebase route. Google rejected ` +
        `"${rejected || handlerUri}". Add exactly that URL to the OAuth client's Authorized redirect URIs ` +
        `(Google Cloud Console → Credentials → client ${clientId || '(see console)'}).`;
      // Google names the URI it refused; list that first. When it differs from
      // the handler URI this build would use, list both — a custom OAuth client
      // (Firebase → Google → "Web SDK configuration") is usually the reason.
      addRedirectUris.push(rejected || handlerUri);
      if (rejected && rejected !== handlerUri && handlerUri) addRedirectUris.push(handlerUri);
    } else {
      // 'unknown' has two very different causes, and only one of them is fixed by
      // an env var — say which one it was instead of blaming both.
      detail = clientId
        ? `Firebase needs "${handlerUri}" in the OAuth client's Authorized redirect URIs. ` +
          `The server could not reach Google to confirm it just now (outbound request blocked or timed out) — ` +
          `client ${clientId}. Re-check dabao, ya URL console me khud verify karo.`
        : `Firebase needs "${handlerUri}" in the OAuth client's Authorized redirect URIs. ` +
          `The server could not confirm it automatically (client id unknown — set GOOGLE_OAUTH_CLIENT_ID ` +
          `to enable the live check).`;
      if (handlerUri) addRedirectUris.push(handlerUri);
    }

    const appHost = appOrigin.replace(/^https?:\/\//, '');
    const domainMissing = Boolean(
      appHost && authorizedDomains.length && !authorizedDomains.includes(appHost)
    );
    if (domainMissing) {
      detail += ` Also add "${appHost}" to Firebase → Authentication → Settings → Authorized domains.`;
    }

    routes.push({
      route: 'firebase',
      configured: true,
      verdict,
      clientId,
      redirectUri: handlerUri,
      detail,
      authorizedDomains,
    });
  }

  const prefer = choosePreferredRoute(routes);
  const steps = buildSteps({ routes, addRedirectUris, addOrigins, prefer, appOrigin });

  return {
    checkedAt: new Date().toISOString(),
    appOrigin,
    routes,
    prefer,
    addRedirectUris: unique(addRedirectUris.filter(Boolean)),
    addOrigins: unique(addOrigins.filter(Boolean)),
    steps,
  };
}

function normalizeClientId(raw: string): string {
  const value = String(raw || '').trim();
  return /\.apps\.googleusercontent\.com$/.test(value) ? value : '';
}

function unique(list: string[]): string[] {
  return Array.from(new Set(list));
}

/**
 * Which route should the button take, given what Google told us?
 *
 * FIREBASE-FIRST (owner's rule: "pehle Firebase, agar Firebase na ho to
 * Supabase"): when Google accepts the Firebase handler URI, Google sign-in goes
 * through Firebase. Supabase OAuth wins only when Firebase cannot be used for
 * this deployment — Firebase not configured, or Google has rejected the
 * Firebase handler while the Supabase callback is accepted. A dead button is
 * never preferred over a working route either way.
 */
export function choosePreferredRoute(routes: GoogleRouteCheck[]): GoogleRouteName | null {
  const byRoute = (name: GoogleRouteName) => routes.find((r) => r.route === name);
  const supabase = byRoute('supabase');
  const firebase = byRoute('firebase');

  // Firebase is the primary route when Google verifiably accepts it.
  if (firebase?.verdict === 'ok') return 'firebase';
  if (supabase?.verdict === 'ok') return 'supabase';
  // Firebase is the only Google route in this build → use it.
  if (firebase?.configured && !supabase?.configured) return 'firebase';
  // Supabase is the only route that could work (Firebase absent).
  if (supabase?.configured && !firebase?.configured) return 'supabase';
  // Google has already rejected one route: use the other configured one.
  if (firebase?.verdict === 'mismatch' && supabase?.configured) return 'supabase';
  if (supabase?.verdict === 'mismatch' && firebase?.configured) return 'firebase';
  if (supabase?.verdict === 'provider_disabled' && firebase?.configured) return 'firebase';
  // Firebase present but unverified + Supabase absent/disabled: still default
  // to the owner's chosen primary (Firebase) rather than null.
  if (firebase?.configured) return 'firebase';
  return null;
}

/** Human-readable, ordered fix steps (Hinglish — this is who reads them). */
export function buildSteps(input: {
  routes: GoogleRouteCheck[];
  addRedirectUris: string[];
  addOrigins: string[];
  prefer: GoogleRouteName | null;
  appOrigin: string;
}): string[] {
  const { routes, addRedirectUris, addOrigins, prefer } = input;
  const broken = routes.filter((r) => r.verdict === 'mismatch' || r.verdict === 'provider_disabled');

  if (!broken.length && prefer && !addRedirectUris.length) {
    return [`Google login is ready — the button will use the ${prefer} route.`];
  }

  // Nothing is broken, but nothing is wired up either: sending somebody to
  // Google Cloud Console to whitelist a URI for a client this app never uses
  // is exactly the wild-goose chase this endpoint exists to prevent.
  if (!broken.length && !prefer) {
    const missing = routes.filter((r) => !r.configured);
    return [
      'Google login is not configured in this build — there is nothing to fix in Google Cloud Console yet.',
      missing.some((r) => r.route === 'supabase')
        ? 'Supabase route: set VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY (and SUPABASE_URL / SUPABASE_ANON_KEY on the server), then enable the Google provider in Supabase.'
        : '',
      missing.some((r) => r.route === 'firebase')
        ? 'Firebase route: set the six VITE_FIREBASE_* values, then enable Google under Firebase → Authentication → Sign-in method.'
        : '',
      'Email + Password and Mobile OTP work right now.',
    ].filter(Boolean);
  }

  // Nothing is CONFIRMED broken, but at least one route could not be verified
  // and its URI is not known-good — so hand over the checklist anyway, and say
  // why. "Ready" here would be a guess dressed up as a verdict.
  const unverified = routes.filter((r) => r.verdict === 'unknown');

  const steps: string[] = [];
  let n = 1;
  if (!broken.length && unverified.length) {
    steps.push(
      `Note: ${unverified.map((r) => r.route).join(' + ')} route(s) server se verify nahi ho paye, ` +
        `isliye neeche wale URLs Google Cloud Console me confirm karo:`
    );
  }
  steps.push(`${n++}) Open https://console.cloud.google.com/apis/credentials`);
  if (addRedirectUris.length) {
    steps.push(
      `${n++}) Apna OAuth 2.0 Client ID (Web application) kholo → "Authorized redirect URIs" → + ADD URI`
    );
    addRedirectUris.forEach((uri) => steps.push(`${n++}) Paste EXACTLY: ${uri}`));
    steps.push(`${n++}) SAVE dabao → 5 minute wait karo (Google ko propagate hone me time lagta hai)`);
  }
  if (addOrigins.length) {
    steps.push(
      `${n++}) Usi client me "Authorized JavaScript origins" me ye add karo: ${addOrigins.join(', ')}`
    );
  }
  if (routes.some((r) => r.verdict === 'provider_disabled')) {
    steps.push(
      `${n++}) Supabase Dashboard → Authentication → Providers → Google → Enable + Client ID/Secret save karo`
    );
  }
  steps.push(
    `${n++}) Phir "Continue with Google" dobara dabao (ya is page par Re-check). Tab tak Email/Password ya Mobile OTP se login kar sakte ho.`
  );
  return steps;
}

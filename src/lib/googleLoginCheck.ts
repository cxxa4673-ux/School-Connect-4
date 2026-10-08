/**
 * @dev-text-gated-downstream
 * ye module developer-only Google-route check ka client hai (endpoint naam zaroori hain) — ye sab DEPLOYER ke liye hai, visitor ke liye nahi.
 *
 * Contract: is file ki koi bhi dev-facing string UI tak SIRF sanitizer se
 * pahunchti hai — `displayError()` / `userFacingMessage()` / `forViewer()`
 * (src/lib/userFacingError.ts). Dev gate band hone par (normal visitor) wo
 * helper dev hissa hata kar saaf copy, ya diye gaye fallback, ko render karta
 * hai. Yahan detailed string add karna theek hai; use bina sanitizer ke render
 * karna nahi — src/lib/__tests__/devTextHidden.test.tsx pakad lega.
 */
/**
 * Browser side of the "Google login doctor" (see src/server/googleLoginCheck.ts).
 *
 * The point of this module is a decision, not a display: when Google is going to
 * reject one of our two routes with `Error 400: redirect_uri_mismatch`, the
 * button must not send the user there. Google raises that error on ITS page, so
 * the browser can never catch it — but our own server can ask Google first and
 * answer "use the other route".
 *
 * Everything here is optional and failure-tolerant. An older deployment without
 * the endpoint, a blocked request or a slow network all resolve to `null`; the
 * auth service then uses the configured Supabase redirect as its default, with
 * Firebase as backup.
 */

import type {
  GoogleLoginCheckReport,
  GoogleRouteCheck,
  GoogleRouteName,
} from './googleCheckTypes';
import { preferredGoogleRoute } from './googleCheckTypes';
import { devPanelKey } from './devPanel';

const CACHE_KEY = 'sc_google_login_check';
/** Ten minutes: long enough to survive a login attempt, short enough to notice a console fix. */
const TTL_MS = 10 * 60 * 1000;

let memoryCache: { at: number; report: GoogleLoginCheckReport } | null = null;
let inFlight: Promise<GoogleLoginCheckReport | null> | null = null;

function readStored(): { at: number; report: GoogleLoginCheckReport } | null {
  if (memoryCache && Date.now() - memoryCache.at < TTL_MS) return memoryCache;
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at: number; report: GoogleLoginCheckReport };
    if (!parsed?.report || !parsed.at || Date.now() - parsed.at > TTL_MS) return null;
    memoryCache = parsed;
    return parsed;
  } catch {
    return null;
  }
}

function store(report: GoogleLoginCheckReport): void {
  const entry = { at: Date.now(), report };
  memoryCache = entry;
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(entry));
  } catch {
    /* private mode — the in-memory copy is enough */
  }
}

/** The cached report, or null. Never performs I/O. */
export function getCachedGoogleLoginCheck(): GoogleLoginCheckReport | null {
  return readStored()?.report ?? null;
}

/**
 * Fetch (or reuse) the report.
 *
 * `refresh: true` bypasses the cache — that is what the "Check Google login"
 * button in the auth card does after somebody edits Google Cloud Console.
 */
export async function fetchGoogleLoginCheck(options?: {
  refresh?: boolean;
  timeoutMs?: number;
}): Promise<GoogleLoginCheckReport | null> {
  const timeoutMs = options?.timeoutMs ?? 9000;

  if (!options?.refresh) {
    const cached = readStored();
    if (cached) return cached.report;
    if (inFlight) return inFlight;
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  const request = (async (): Promise<GoogleLoginCheckReport | null> => {
    try {
      // The route is public because login routing needs its `prefer` verdict, so
      // in production it answers with the ROUTING half only — `detail`, `steps`,
      // `clientId`, `redirectUri` and the Console copy-paste lists are withheld
      // from anonymous callers (they map out which credentials the deployment is
      // missing). The dev panel is the only consumer of that half, so it presents
      // the key, as a header rather than a query param: query strings land in
      // proxy and server access logs.
      const headers: Record<string, string> = { Accept: 'application/json' };
      const key = devPanelKey();
      if (key) headers['x-dev-key'] = key;

      const res = await fetch(`/api/auth/google-check${options?.refresh ? '?refresh=1' : ''}`, {
        signal: controller?.signal,
        headers,
      });
      if (!res.ok) return null; // 404 on an older deployment, 429 when rate-limited
      const report = (await res.json()) as GoogleLoginCheckReport;
      if (!report || !Array.isArray(report.routes)) return null;
      store(report);
      return report;
    } catch {
      return null; // offline / timeout — the caller falls back to its default route
    } finally {
      if (timer) clearTimeout(timer);
      inFlight = null;
    }
  })();

  inFlight = request;
  return request;
}

/**
 * Warm the cache while the login screen renders, so the click is instant.
 *
 * Runs for EVERY visitor (it is what lets signInWithGoogle() pick a route Google
 * will accept), unlike the diagnostics panel which is developer-only. Resolves to
 * the report so a caller can react to it without a second request.
 */
export function prefetchGoogleLoginCheck(): Promise<GoogleLoginCheckReport | null> {
  const cached = readStored();
  if (cached) return Promise.resolve(cached.report);
  return fetchGoogleLoginCheck().catch(() => null);
}

/** Forget the cached verdict (after a console change, or in tests). */
export function clearGoogleLoginCheckCache(): void {
  memoryCache = null;
  inFlight = null;
  try {
    sessionStorage.removeItem(CACHE_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Seed this cache from another source that already carries the same report —
 * `/api/auth/diagnostics` nests the Google report inside its own payload, and
 * `signInWithGoogle()` reads its route advice from HERE. Seeding keeps the click
 * handler off the network (a popup opened after an async gap gets blocked).
 */
export function seedGoogleLoginCheckCache(report: GoogleLoginCheckReport | null): void {
  if (report && Array.isArray(report.routes)) store(report);
}

/**
 * Which route should "Continue with Google" take?
 *
 * The latest provider check is authoritative only when it confirms a route is
 * healthy. A route rejected by Google during an earlier attempt stays avoided
 * until a fresh check confirms it works; an unknown check cannot erase a known
 * failure. If there is no report, use the other route as the next attempt.
 * `null` means the current report has no usable route, or there is no advice.
 */
export function googleRouteAdvice(): GoogleRouteName | null {
  const report = getCachedGoogleLoginCheck();
  const remembered = rememberedBrokenRoute();

  if (remembered) {
    const currentFailureRoute = report?.routes?.find((route) => route.route === remembered);
    if (currentFailureRoute?.configured && currentFailureRoute.verdict === 'ok') {
      // The owner may have fixed the OAuth client since the last attempt.
      clearRememberedBrokenRoute();
    } else {
      const alternate: GoogleRouteName = remembered === 'supabase' ? 'firebase' : 'supabase';
      if (!report) return alternate;

      const alternateCheck = report.routes?.find((route) => route.route === alternate);
      if (isGoogleRouteViable(alternateCheck)) return alternate;
      // A present report with no viable alternative is safer than repeating a
      // route Google already rejected.
      return null;
    }
  }

  return preferredGoogleRoute(report);
}

function isGoogleRouteViable(route: GoogleRouteCheck | undefined): boolean {
  return Boolean(
    route?.configured &&
      route.verdict !== 'mismatch' &&
      route.verdict !== 'provider_disabled' &&
      route.verdict !== 'not_configured'
  );
}

const BROKEN_KEY = 'sc_google_broken_route';

/** Record that Google itself rejected a route (survives the redirect). */
export function rememberBrokenGoogleRoute(route: GoogleRouteName): void {
  try {
    localStorage.setItem(BROKEN_KEY, route);
  } catch {
    /* ignore */
  }
}

export function rememberedBrokenRoute(): GoogleRouteName | null {
  try {
    const value = localStorage.getItem(BROKEN_KEY);
    return value === 'supabase' || value === 'firebase' ? value : null;
  } catch {
    return null;
  }
}

export function clearRememberedBrokenRoute(): void {
  try {
    localStorage.removeItem(BROKEN_KEY);
  } catch {
    /* ignore */
  }
}

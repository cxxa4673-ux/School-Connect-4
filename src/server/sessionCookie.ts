import { ACCESS_TTL_SECONDS, REFRESH_TTL_SECONDS } from './appSession';

export const SESSION_COOKIE_NAME = 'sc_session';
export const REFRESH_COOKIE_NAME = 'sc_refresh';

export function readCookieValue(
  cookieHeader: string | string[] | undefined,
  cookieName: string,
): string | null {
  const rawCookieHeader = Array.isArray(cookieHeader) ? cookieHeader.join('; ') : cookieHeader;
  if (!rawCookieHeader) return null;

  for (const cookieSegment of rawCookieHeader.split(';')) {
    const equalsIndex = cookieSegment.indexOf('=');
    if (equalsIndex <= 0) continue;
    const key = cookieSegment.slice(0, equalsIndex).trim();
    if (key !== cookieName) continue;

    const encodedVal = cookieSegment.slice(equalsIndex + 1).trim();
    try {
      return encodedVal ? decodeURIComponent(encodedVal) : null;
    } catch {
      return encodedVal || null;
    }
  }
  return null;
}

// SameSite=Lax still permits top-level cross-site GETs, and older WebViews can
// behave inconsistently on form POSTs — check Sec-Fetch-Site + Origin before
// honoring ambient cookies on mutating verbs.
export function isSafeCookieRequest(
  method: string | undefined,
  headers: Record<string, string | string[] | undefined>,
): boolean {
  const httpVerb = (method || 'GET').toUpperCase();
  if (httpVerb === 'GET' || httpVerb === 'HEAD' || httpVerb === 'OPTIONS') return true;

  const secFetchSite = String(headers['sec-fetch-site'] || '').toLowerCase();
  if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'none') {
    return false;
  }

  const originHeader = String(headers.origin || '').trim();
  const refererHeader = String(headers.referer || '').trim();
  const forwardedOrHost = String(headers['x-forwarded-host'] || headers.host || '').trim();
  const expectedHost = forwardedOrHost ? forwardedOrHost.split(',')[0].trim().toLowerCase() : '';

  if (originHeader && expectedHost) {
    try {
      // HACK: Multi-hop proxies (Cloudflare -> Vercel) sometimes comma-join
      // X-Forwarded-Host; only compare against the outermost public host.
      return new URL(originHeader).host.toLowerCase() === expectedHost;
    } catch {
      return false;
    }
  }

  if (refererHeader && expectedHost) {
    try {
      return new URL(refererHeader).host.toLowerCase() === expectedHost;
    } catch {
      return false;
    }
  }

  // If neither Origin nor Referer is present on a cookie-authenticated mutation,
  // only allow when Sec-Fetch-Site explicitly certifies same-origin (or when no
  // Host header exists in minimal unit test stubs).
  if (expectedHost && secFetchSite !== 'same-origin') {
    return false;
  }

  return true;
}

function formatSessionCookieHeader(
  cookieName: string,
  encodedValue: string,
  cookiePath: string,
  maxAgeSeconds: number,
  isProduction: boolean,
): string {
  const attributes = [
    `${cookieName}=${encodedValue}`,
    `Path=${cookiePath}`,
    `Max-Age=${maxAgeSeconds}`,
    'HttpOnly',
    'SameSite=Lax',
  ];
  if (isProduction) attributes.push('Secure');
  return attributes.join('; ');
}

export function buildSessionSetCookies(
  accessToken: string,
  refreshToken: string,
  isProduction: boolean,
): string[] {
  if (!accessToken || !refreshToken) {
    throw new Error('buildSessionSetCookies requires non-empty access and refresh tokens');
  }
  return [
    formatSessionCookieHeader(
      SESSION_COOKIE_NAME,
      encodeURIComponent(accessToken),
      '/api',
      ACCESS_TTL_SECONDS,
      isProduction,
    ),
    formatSessionCookieHeader(
      REFRESH_COOKIE_NAME,
      encodeURIComponent(refreshToken),
      '/api/auth',
      REFRESH_TTL_SECONDS,
      isProduction,
    ),
  ];
}

export const buildSessionClearCookies = (isProduction: boolean): string[] => [
  formatSessionCookieHeader(SESSION_COOKIE_NAME, '', '/api', 0, isProduction),
  formatSessionCookieHeader(REFRESH_COOKIE_NAME, '', '/api/auth', 0, isProduction),
];

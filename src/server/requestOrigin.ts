/**
 * Resolve the public origin for the app currently making a same-origin API
 * request.
 *
 * Browser fetches to `/api/...` usually omit the `Origin` header. Falling back
 * to `ALLOWED_ORIGIN[0]` is unsafe for diagnostics/OAuth checks because local
 * development origins (often the first entry) can then be reported in
 * production. Prefer the request's public host (Express trusts the reverse
 * proxy), and use a configured public origin only as a last resort.
 */
export interface RequestOriginInput {
  headerOrigin?: unknown;
  protocol?: unknown;
  host?: unknown;
  configuredOrigins?: readonly unknown[];
  production?: boolean;
}

function httpOrigin(candidate: unknown): string {
  const raw = String(candidate ?? '').trim();
  if (!raw || raw.toLowerCase() === 'null') return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    if (parsed.username || parsed.password) return '';
    return parsed.origin;
  } catch {
    return '';
  }
}

function isLoopbackOrigin(origin: string): boolean {
  try {
    const hostname = new URL(origin).hostname.toLowerCase();
    return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1' || hostname === '[::1]';
  } catch {
    return false;
  }
}

/**
 * Order: browser Origin → public request host → configured origin.
 * In production, never return a loopback origin; if none is available, return
 * an empty string rather than telling Google to redirect to localhost.
 */
export function resolveRequestOrigin(input: RequestOriginInput): string {
  const protocol = String(input.protocol ?? '').trim().replace(/:$/, '');
  const host = String(input.host ?? '').trim();
  const requestOrigin = protocol && host ? httpOrigin(`${protocol}://${host}`) : '';
  const candidates = Array.from(
    new Set(
      [
        httpOrigin(input.headerOrigin),
        requestOrigin,
        ...(input.configuredOrigins ?? []).map(httpOrigin),
      ].filter(Boolean)
    )
  );

  if (input.production) return candidates.find((candidate) => !isLoopbackOrigin(candidate)) || '';
  return candidates[0] || '';
}

import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { isSafeCookieRequest, readCookieValue, SESSION_COOKIE_NAME } from './sessionCookie';

export const CSRF_COOKIE_NAME = 'sc_csrf';
export const CSRF_HEADER_NAME = 'x-csrf-token';
const CSRF_TOKEN_TTL_SECONDS = 12 * 60 * 60;

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function generateCsrfToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function timingSafeTokenEqual(a: string, b: string): boolean {
  if (!a || !b) return false;
  const digestA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export function buildCsrfCookie(token: string, isProduction: boolean): string {
  const attrs = [
    `${CSRF_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${CSRF_TOKEN_TTL_SECONDS}`,
  ];
  if (isProduction) attrs.push('Secure');
  return attrs.join('; ');
}

export interface CsrfMiddlewareOptions {
  isProduction: boolean;
  exemptPathPrefixes?: string[];
  requireOnAllCookieMutations?: boolean;
}

/**
 * Double-submit cookie + Origin/Referer CSRF defense for state-changing routes.
 *
 * - Safe HTTP verbs (`GET`, `HEAD`, `OPTIONS`) ensure a `sc_csrf` token cookie
 *   is issued when absent and pass through.
 * - External HMAC-verified webhook endpoints are exempted by path prefix.
 * - Requests carrying an explicit `Authorization: Bearer ...` header are not
 *   ambient-cookie requests, UNLESS the caller also sends a mismatched
 *   `X-CSRF-Token` header (which is rejected immediately).
 * - Ambient cookie-authenticated mutations (`Cookie: sc_session=...` with no
 *   Bearer header) must pass Origin/Referer verification AND, whenever a
 *   `sc_csrf` cookie is present (or `requireOnAllCookieMutations` is enabled),
 *   present a matching `X-CSRF-Token` header verified in constant time.
 */
export function createCsrfMiddleware(options: CsrfMiddlewareOptions) {
  const exempt = options.exemptPathPrefixes ?? [
    '/api/payments/webhook',
    '/api/v1/payments/webhook',
    '/api/csp-report',
    '/api/v1/csp-report',
    '/api/telemetry/',
    '/api/v1/telemetry/',
  ];

  return function csrfProtectionMiddleware(req: Request, res: Response, next: NextFunction): void {
    const method = String(req.method || 'GET').toUpperCase();
    const cookieHeader = req.headers?.cookie;
    const existingCsrf = readCookieValue(cookieHeader, CSRF_COOKIE_NAME);

    if (SAFE_METHODS.has(method)) {
      if (!existingCsrf) {
        const fresh = generateCsrfToken();
        res.append('Set-Cookie', buildCsrfCookie(fresh, options.isProduction));
      }
      next();
      return;
    }

    const reqPath = req.path || req.url || '';
    if (exempt.some((prefix) => reqPath.startsWith(prefix))) {
      next();
      return;
    }

    const rawHeader = req.headers?.[CSRF_HEADER_NAME];
    const headerToken = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
    const authHeader = String(req.headers?.authorization || '').trim();
    const hasBearer = /^Bearer\s+\S+/i.test(authHeader);

    // If caller explicitly sent X-CSRF-Token, always validate it against cookie
    if (typeof headerToken === 'string' && headerToken.trim() !== '') {
      if (!existingCsrf || !timingSafeTokenEqual(existingCsrf, headerToken.trim())) {
        res.status(403).json({
          error: 'Forbidden',
          code: 'CSRF_TOKEN_INVALID',
          message: 'Security token validation failed. Please refresh the page and try again.',
        });
        return;
      }
      next();
      return;
    }

    // Bearer-authenticated API calls cannot be forged by cross-site form/fetch
    if (hasBearer) {
      next();
      return;
    }

    const hasSessionCookie = Boolean(readCookieValue(cookieHeader, SESSION_COOKIE_NAME));
    if (!hasSessionCookie) {
      next();
      return;
    }

    // Ambient session-cookie write: enforce Same-Origin + double-submit token
    const safeOrigin = isSafeCookieRequest(method, {
      origin: typeof req.headers.origin === 'string' ? req.headers.origin : undefined,
      referer: typeof req.headers.referer === 'string' ? req.headers.referer : undefined,
      host: typeof req.headers.host === 'string' ? req.headers.host : undefined,
      'x-forwarded-host':
        typeof req.headers['x-forwarded-host'] === 'string' ? req.headers['x-forwarded-host'] : undefined,
      'sec-fetch-site':
        typeof req.headers['sec-fetch-site'] === 'string' ? req.headers['sec-fetch-site'] : undefined,
    });

    if (!safeOrigin || (existingCsrf && options.requireOnAllCookieMutations !== false)) {
      res.status(403).json({
        error: 'Forbidden',
        code: 'CSRF_TOKEN_REQUIRED',
        message: 'Security verification required for this request. Please refresh and try again.',
      });
      return;
    }

    next();
  };
}

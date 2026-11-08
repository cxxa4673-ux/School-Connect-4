import type { NextFunction, Request, Response } from 'express';

export const DEFAULT_JSON_LIMIT_BYTES = 100 * 1024; // 100 KB default API JSON limit
const MULTIPART_HEADROOM_BYTES = 64 * 1024;
export const LARGE_PAYLOAD_LIMIT_BYTES =
  Math.max(10, Number(process.env.UPLOAD_MAX_SIZE_MB) || 10) * 1024 * 1024 +
  MULTIPART_HEADROOM_BYTES;

const LARGE_BODY_ROUTE_PREFIXES = [
  '/api/ai/',
  '/api/freeai/',
  '/api/tests/',
  '/api/uploads',
  '/api/upload',
  '/api/platform-admin/',
  '/api/demo-school',
];

const MULTIPART_UPLOAD_PREFIXES = ['/api/uploads', '/api/upload'];
const BEACON_OR_REPORT_PREFIXES = ['/api/csp-report', '/api/telemetry/'];

const BODY_BEARING_METHODS = new Set(['POST', 'PUT', 'PATCH']);

const OPAQUE_CREDENTIAL_KEYS = new Set([
  'password',
  'currentPassword',
  'newPassword',
  'token',
  'accessToken',
  'refreshToken',
  'idToken',
  'turnstileToken',
  'cfTurnstileResponse',
  'signature',
  'apiKey',
  'key',
  'secret',
]);

/**
 * Strips ASCII control characters (except \t, \n, \r) and dangerous inline XSS
 * script/protocol vectors from untrusted string fields without corrupting
 * mathematical inequalities (`<`, `>`) or LaTeX expressions (`\frac{1}{2}`).
 */
export function sanitizeInputString(value: string): string {
  return value
    // Remove null bytes and non-printable C0 controls (keep \t \n \r)
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    // Neutralize inline <script ...> / </script> tags and javascript:/vbscript: URIs
    .replace(/<\s*\/?\s*script\b[^>]*>/gi, '')
    .replace(/\b(?:javascript|vbscript|data\s*:\s*text\/html)\s*:/gi, '');
}

export function sanitizePayloadDeep(input: unknown, depth = 0): unknown {
  if (depth > 20 || input === null || input === undefined) return input;
  if (typeof input === 'string') return sanitizeInputString(input);
  if (Array.isArray(input)) return input.map((item) => sanitizePayloadDeep(item, depth + 1));
  if (typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(input as Record<string, unknown>)) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
      const rawVal = (input as Record<string, unknown>)[key];
      if (OPAQUE_CREDENTIAL_KEYS.has(key) && typeof rawVal === 'string') {
        // Never rewrite user passwords, OAuth/JWT tokens, signatures, or API keys;
        // strip only literal NUL bytes that PostgreSQL text columns reject.
        out[key] = rawVal.replace(/\x00/g, '');
      } else {
        out[key] = sanitizePayloadDeep(rawVal, depth + 1);
      }
    }
    return out;
  }
  return input;
}

export interface RequestGuardOptions {
  defaultJsonLimitBytes?: number;
  largePayloadLimitBytes?: number;
  largeBodyPrefixes?: string[];
}

export function createApiRequestGuardMiddleware(options: RequestGuardOptions = {}) {
  const defaultCap = options.defaultJsonLimitBytes ?? DEFAULT_JSON_LIMIT_BYTES;
  const largeCap = options.largePayloadLimitBytes ?? LARGE_PAYLOAD_LIMIT_BYTES;
  const largePrefixes = options.largeBodyPrefixes ?? LARGE_BODY_ROUTE_PREFIXES;

  return function apiRequestGuardMiddleware(req: Request, res: Response, next: NextFunction): void {
    const reqPath = req.path || req.url || '';
    if (!reqPath.startsWith('/api/')) {
      next();
      return;
    }

    // Always sanitize string query parameters
    if (req.query && typeof req.query === 'object') {
      for (const k of Object.keys(req.query)) {
        const val = (req.query as Record<string, unknown>)[k];
        if (typeof val === 'string') {
          (req.query as Record<string, unknown>)[k] = sanitizeInputString(val);
        }
      }
    }

    // Multipart upload endpoints delegate size, MIME, and magic-byte enforcement to multer + uploadGuard
    if (MULTIPART_UPLOAD_PREFIXES.some((p) => reqPath.startsWith(p))) {
      next();
      return;
    }

    const method = String(req.method || 'GET').toUpperCase();
    const contentLengthHeader = req.headers?.['content-length'];
    const declaredBytes = contentLengthHeader ? Number(contentLengthHeader) : 0;
    const allowsLargeBody = largePrefixes.some((p) => reqPath.startsWith(p));
    const maxAllowedBytes = allowsLargeBody ? largeCap : defaultCap;

    if (Number.isFinite(declaredBytes) && declaredBytes > maxAllowedBytes) {
      res.status(413).json({
        error: 'Payload Too Large',
        code: 'PAYLOAD_TOO_LARGE',
        message: `Request payload exceeds the maximum allowed size (${Math.round(maxAllowedBytes / 1024)} KB).`,
      });
      return;
    }

    if (BODY_BEARING_METHODS.has(method) && Number.isFinite(declaredBytes) && declaredBytes > 0) {
      const contentType = String(req.headers?.['content-type'] || '').toLowerCase();
      const isBeaconOrReport = BEACON_OR_REPORT_PREFIXES.some((p) => reqPath.startsWith(p));
      const isAllowedContentType =
        contentType.includes('application/json') ||
        contentType.includes('+json') ||
        contentType.includes('application/csp-report') ||
        contentType.includes('application/x-www-form-urlencoded') ||
        contentType.includes('multipart/form-data') ||
        (isBeaconOrReport && contentType.includes('text/plain'));
      if (!isAllowedContentType) {
        res.status(415).json({
          error: 'Unsupported Media Type',
          code: 'UNSUPPORTED_MEDIA_TYPE',
          message: 'Content-Type must be application/json or multipart/form-data.',
        });
        return;
      }
    }

    if (!allowsLargeBody && req.body && typeof req.body === 'object') {
      const serializedEstimate = Buffer.byteLength(JSON.stringify(req.body), 'utf8');
      if (serializedEstimate > maxAllowedBytes) {
        res.status(413).json({
          error: 'Payload Too Large',
          code: 'PAYLOAD_TOO_LARGE',
          message: `Request payload exceeds the maximum allowed size (${Math.round(maxAllowedBytes / 1024)} KB).`,
        });
        return;
      }
      req.body = sanitizePayloadDeep(req.body);
    }

    next();
  };
}

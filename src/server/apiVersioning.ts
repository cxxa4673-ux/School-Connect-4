import type { NextFunction, Request, Response } from 'express';

export const CURRENT_API_VERSION = '1.0.0';
const V1_PREFIX = '/api/v1/';
const V1_EXACT = '/api/v1';

export interface VersionedRequest extends Request {
  apiVersion?: 'v1' | 'legacy';
  rawVersionedUrl?: string;
}

export interface ApiVersioningOptions {
  version?: string;
  emitLegacyDeprecationNotice?: boolean;
  sunsetDateHttp?: string;
}

/**
 * Supports `/api/v1/*` alongside `/api/*` with 100% backward compatibility:
 * - Requests to `/api/v1/...` rewrite `req.url` to `/api/...` before route
 *   matching while recording `req.apiVersion = 'v1'`.
 * - Every `/api/*` response carries `X-API-Version: 1.0.0`.
 * - When `emitLegacyDeprecationNotice` is enabled, unversioned `/api/*` calls
 *   also receive standard RFC 8594 `Deprecation` / `Sunset` headers without
 *   altering status codes or response bodies.
 */
export function createApiVersioningMiddleware(options: ApiVersioningOptions = {}) {
  const version = options.version ?? CURRENT_API_VERSION;

  return function apiVersioningMiddleware(req: Request, res: Response, next: NextFunction): void {
    const url = req.url || '';
    const vReq = req as VersionedRequest;

    if (url === V1_EXACT || url.startsWith(`${V1_EXACT}?`)) {
      vReq.apiVersion = 'v1';
      vReq.rawVersionedUrl = url;
      req.url = '/api' + url.slice(V1_EXACT.length);
      res.setHeader('X-API-Version', version);
      next();
      return;
    }

    if (url.startsWith(V1_PREFIX)) {
      vReq.apiVersion = 'v1';
      vReq.rawVersionedUrl = url;
      req.url = '/api/' + url.slice(V1_PREFIX.length);
      res.setHeader('X-API-Version', version);
      next();
      return;
    }

    if (url === '/api' || url.startsWith('/api/') || url.startsWith('/api?')) {
      vReq.apiVersion = 'legacy';
      res.setHeader('X-API-Version', version);
      if (options.emitLegacyDeprecationNotice) {
        res.setHeader('Deprecation', 'true');
        if (options.sunsetDateHttp) {
          res.setHeader('Sunset', options.sunsetDateHttp);
        }
      }
    }

    next();
  };
}

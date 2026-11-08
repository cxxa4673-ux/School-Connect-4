/**
 * Server core building blocks — consistent errors, RBAC middleware, pagination,
 * sorting and a cache layer.
 *
 * Same philosophy as `authCore.ts`: pure, dependency-injected logic that
 * `src/server/__tests__/core.test.ts` can exercise directly, while `server.ts`
 * only wires it to express + Supabase.
 */

// ---------------------------------------------------------------------------
// 1. ERRORS — one ApiError type + one handler = one JSON shape for every route.
// ---------------------------------------------------------------------------

export class ApiError extends Error {
  readonly status: number;
  readonly details?: unknown;
  /** Machine-readable error code, e.g. USER_NOT_FOUND (defaults per status). */
  readonly code: string;

  constructor(status: number, message: string, details?: unknown, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
    this.code = code || DEFAULT_CODES[status] || 'ERROR';
  }

  static badRequest(message = 'Bad request.', details?: unknown, code?: string): ApiError {
    return new ApiError(400, message, details, code);
  }
  static unauthorized(message = 'Authentication required.', code?: string): ApiError {
    return new ApiError(401, message, undefined, code);
  }
  static forbidden(message = 'You do not have permission to do that.', code?: string): ApiError {
    return new ApiError(403, message, undefined, code);
  }
  static notFound(message = 'Resource not found.', code?: string): ApiError {
    return new ApiError(404, message, undefined, code);
  }
  static payloadTooLarge(message = 'Payload too large.'): ApiError {
    return new ApiError(413, message);
  }
  static tooManyRequests(message = 'Rate limit exceeded.'): ApiError {
    return new ApiError(429, message);
  }
  static serviceUnavailable(message = 'Service temporarily unavailable.'): ApiError {
    return new ApiError(503, message);
  }
}

const DEFAULT_CODES: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  413: 'PAYLOAD_TOO_LARGE',
  429: 'TOO_MANY_REQUESTS',
  500: 'INTERNAL_ERROR',
  502: 'UPSTREAM_ERROR',
  503: 'SERVICE_UNAVAILABLE',
};

const STATUS_TEXT: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  413: 'Payload Too Large',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
  502: 'Bad Gateway',
  503: 'Service Unavailable',
};

export interface ErrorHandlerRequest {
  method: string;
  path: string;
  correlationId?: string;
}

export interface ErrorHandlerResponse {
  status(code: number): { json(body: unknown): void };
}

/**
 * Central error-handling middleware factory.
 *
 * - `ApiError` (or anything carrying a numeric 4xx/5xx `status`) is answered
 *   with its own status + message.
 * - Anything else becomes a generic 500 — internal details are never leaked to
 *   the client, only logged / reported.
 * - 5xx errors are forwarded to `report` (Sentry in server.ts).
 */
export function makeErrorHandler(options: {
  report?: (err: unknown, meta: { path: string; method: string }) => void;
} = {}) {
  return function errorHandler(
    err: unknown,
    req: ErrorHandlerRequest,
    res: ErrorHandlerResponse,
    _next?: unknown
  ): void {
    const e = err as { status?: number; message?: string; details?: unknown };
    const status =
      e instanceof ApiError
        ? e.status
        : Number.isInteger(e?.status) && (e.status as number) >= 400 && (e.status as number) <= 599
          ? (e.status as number)
          : 500;

    if (status >= 500) {
      console.error(`[request-error] ${req.correlationId || '-'} ${req.method} ${req.path}:`, e?.message || err);
      try {
        options.report?.(err, { path: req.path, method: req.method });
      } catch {
        // never let tracking break the response
      }
    }

    // ApiError messages are written for clients on purpose (even 503s like
    // "Uploads need SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY"), so they pass
    // through verbatim. Only NON-ApiError 5xx get masked — internal details
    // must never leak from an unexpected failure.
    const isApiError = e instanceof ApiError;
    const body: Record<string, unknown> = {
      success: false,
      error: STATUS_TEXT[status] || 'Error',
      code: isApiError ? e.code : DEFAULT_CODES[status] || 'ERROR',
      message:
        !isApiError && status >= 500
          ? 'An unexpected error occurred.'
          : e?.message || STATUS_TEXT[status] || 'Error',
      correlationId: req.correlationId,
    };
    if (e instanceof ApiError && e.details !== undefined) body.details = e.details;
    res.status(status).json(body);
  };
}

// ---------------------------------------------------------------------------
// 2. RBAC — bearer-token auth + role gate. The token resolver is injected:
//    server.ts resolves Supabase JWTs via GoTrue; tests use a fake.
// ---------------------------------------------------------------------------

export interface AuthedUser {
  id: string;
  email?: string;
  role?: string;
}

/**
 * Turns a bearer token into the caller's identity.
 *
 * Returning `null` means "this token is not one I can vouch for" and the
 * middleware answers the generic 401. Returning an `ApiError` lets the resolver
 * say WHY — which matters, because the single most confusing failure this app
 * ever shipped was blaming the visitor's session for a *server* misconfiguration
 * ("Invalid or expired session token." when the server had no Supabase env at
 * all and could not have verified anything).
 */
export type TokenResolver = (token: string) => Promise<AuthedUser | null | ApiError>;

import { isSafeCookieRequest, readCookieValue, SESSION_COOKIE_NAME } from './sessionCookie';

export interface RbacRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  user?: AuthedUser;
}

export type RbacNext = (err?: unknown) => void;

export function bearerToken(req: RbacRequest): string | null {
  const raw = req.headers?.authorization;
  const header = Array.isArray(raw) ? raw[0] : raw;
  if (!header) return null;
  const m = /^Bearer\s+(.+)$/i.exec(header.trim());
  return m ? m[1].trim() : null;
}

/** Reject the request unless a valid bearer token resolves to a user. */
export function requireAuth(resolve: TokenResolver) {
  return async function requireAuthMiddleware(
    req: RbacRequest,
    _res: ErrorHandlerResponse,
    next: RbacNext
  ): Promise<void> {
    const headerToken = bearerToken(req);
    const cookieToken = !headerToken && isSafeCookieRequest(req.method, req.headers || {})
      ? readCookieValue(req.headers?.cookie, SESSION_COOKIE_NAME)
      : null;
    const token = headerToken || cookieToken;
    if (!token) {
      // Both halves of this were worth keeping: main's wording (a raw
      // 'Missing "Authorization: Bearer <token>" header' was never something a
      // person could act on) and this branch's machine-readable code, which is
      // what lets the client's explainAuthFailure() name the exact cause.
      next(
        ApiError.unauthorized(
          'Sign in is required for this action. Please sign in and try again.',
          'SESSION_MISSING'
        )
      );
      return;
    }
    let user: AuthedUser | null | ApiError = null;
    try {
      user = await resolve(token);
    } catch {
      user = null;
    }
    // The resolver diagnosed the failure itself — pass its honest message on
    // instead of flattening it into "your session expired".
    if (user instanceof ApiError) {
      next(user);
      return;
    }
    if (!user) {
      // "Invalid or expired session token." is the exact string users reported
      // seeing, so main's plainer wording wins; the SESSION_INVALID code stays
      // for the client.
      next(ApiError.unauthorized('Your session has expired. Please sign in again.', 'SESSION_INVALID'));
      return;
    }
    // DEMO LENS. `src/server/demoSchool.ts` verifies the caller's real token,
    // checks demo access, and then stamps the persona this request should run
    // as. The token above is STILL the real account's — this only replaces the
    // identity the route sees, and only for a request the lens middleware
    // already vetted. Without that stamp nothing here changes.
    const lens = (req as RbacRequest & { demoLens?: { callerId: string; user: AuthedUser } }).demoLens;
    if (lens && lens.callerId === user.id) {
      req.user = lens.user;
      next();
      return;
    }
    req.user = user;
    next();
  };
}

/** Reject the request unless the authenticated user has one of `roles`. */
export function requireRole(...roles: string[]) {
  return function requireRoleMiddleware(
    req: RbacRequest,
    _res: ErrorHandlerResponse,
    next: RbacNext
  ): void {
    const role = req.user?.role;
    if (!role) {
      next(ApiError.unauthorized('Authentication required.'));
      return;
    }
    if (!roles.includes(role)) {
      next(ApiError.forbidden(`This endpoint requires one of these roles: ${roles.join(', ')}.`));
      return;
    }
    next();
  };
}

// ---------------------------------------------------------------------------
// 5. CACHING — a tiny KV interface with an in-memory LRU+TTL implementation.
//    `redisKVStore` adapts any ioredis-compatible client (no hard dependency),
//    so multi-instance deployments can flip REDIS_URL on without code changes.
// ---------------------------------------------------------------------------

export interface KVStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlMs: number): Promise<void>;
  del(key: string): Promise<void>;
  /** Atomically change a fixed-window counter; used for security rate limits. */
  changeRateCounter?(key: string, windowMs: number, delta: 1 | -1): Promise<{ totalHits: number; resetTime: number }>;
}

export class MemoryKVStore implements KVStore {
  private map = new Map<string, { value: string; expiresAt: number }>();

  constructor(private maxEntries = 500) {}

  async get(key: string): Promise<string | null> {
    const hit = this.map.get(key);
    if (!hit) return null;
    if (hit.expiresAt <= Date.now()) {
      this.map.delete(key);
      return null;
    }
    // refresh recency for LRU eviction
    this.map.delete(key);
    this.map.set(key, hit);
    return hit.value;
  }

  async set(key: string, value: string, ttlMs: number): Promise<void> {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, { value, expiresAt: Date.now() + Math.max(0, ttlMs) });
    while (this.map.size > this.maxEntries) {
      const oldest = this.map.keys().next();
      if (oldest.done) break;
      this.map.delete(oldest.value);
    }
  }

  async del(key: string): Promise<void> {
    this.map.delete(key);
  }

  async changeRateCounter(key: string, windowMs: number, delta: 1 | -1): Promise<{ totalHits: number; resetTime: number }> {
    const now = Date.now();
    const entry = this.map.get(key);
    let counter: { totalHits: number; resetTime: number } | undefined;
    if (entry && entry.expiresAt > now) {
      try { counter = JSON.parse(entry.value); } catch { /* discard corrupt counter */ }
    }
    if (!counter || typeof counter.totalHits !== 'number' || typeof counter.resetTime !== 'number' || counter.resetTime <= now) {
      counter = { totalHits: 0, resetTime: now + windowMs };
    }
    counter.totalHits = Math.max(0, counter.totalHits + delta);
    // set mutates the map synchronously before returning its promise.
    await this.set(key, JSON.stringify(counter), counter.resetTime - now);
    return counter;
  }

  get size(): number {
    return this.map.size;
  }
}

/** Minimal surface of an ioredis/redis client that `redisKVStore` needs. */
export interface RedisLike {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, mode: 'PX', ttlMs: number): Promise<unknown>;
  del(key: string): Promise<unknown>;
  eval?(script: string, numberOfKeys: number, ...args: (string | number)[]): Promise<unknown>;
}

export function redisKVStore(client: RedisLike, keyPrefix = 'sc:'): KVStore {
  return {
    get: (key) => client.get(keyPrefix + key),
    set: async (key, value, ttlMs) => {
      await client.set(keyPrefix + key, value, 'PX', Math.max(1, Math.round(ttlMs)));
    },
    del: async (key) => {
      await client.del(keyPrefix + key);
    },
    changeRateCounter: async (key, windowMs, delta) => {
      if (!client.eval) throw new Error('Redis atomic rate limiting requires EVAL');
      // Before switching to Lua EVAL, burst taps on "Ask AI" raced GET -> JSON.parse -> SET
      // across concurrent Vercel lambdas and let 12-14 requests slip past a 10/min cap.
      // TODO: Migrate counter format from cjson blobs to native INCR + PEXPIRE once
      // express-rate-limit read() no longer needs stored resetTime fields.
      const luaIncrementScript = `
        local now = tonumber(ARGV[1])
        local window = tonumber(ARGV[2])
        local delta = tonumber(ARGV[3])
        local raw = redis.call('GET', KEYS[1])
        local counter = nil
        if raw then
          local ok, value = pcall(cjson.decode, raw)
          if ok and type(value) == 'table' and type(value.totalHits) == 'number' and type(value.resetTime) == 'number' and value.resetTime > now then counter = value end
        end
        if not counter then counter = {totalHits = 0, resetTime = now + window} end
        counter.totalHits = math.max(0, counter.totalHits + delta)
        redis.call('SET', KEYS[1], cjson.encode(counter), 'PX', math.max(1, counter.resetTime - now))
        return {counter.totalHits, counter.resetTime}
      `;
      const evalReply = (await client.eval(
        luaIncrementScript,
        1,
        keyPrefix + key,
        Date.now(),
        windowMs,
        delta,
      )) as [number, number];
      return { totalHits: Number(evalReply[0]), resetTime: Number(evalReply[1]) };
    },
  };
}

/**
 * Read-through JSON cache. On HIT returns the parsed value without calling the
 * producer; on MISS calls it, stores the result and returns it. A failing cache
 * write never breaks the request — the fresh value is still returned.
 */
export async function cachedJson<T>(
  store: KVStore,
  key: string,
  ttlMs: number,
  producer: () => Promise<T>
): Promise<{ value: T; cached: boolean }> {
  const hit = await store.get(key);
  if (hit != null) {
    try {
      return { value: JSON.parse(hit) as T, cached: true };
    } catch {
      await store.del(key); // corrupt entry — drop and re-produce
    }
  }
  const value = await producer();
  try {
    await store.set(key, JSON.stringify(value), ttlMs);
  } catch {
    // cache is best-effort
  }
  return { value, cached: false };
}

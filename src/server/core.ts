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

export interface RbacRequest {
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
    const token = bearerToken(req);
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
// 3. PAGINATION — page/limit in, PostgREST range out. Clamped so a client can
//    never ask for 10,000 rows in one call.
// ---------------------------------------------------------------------------

export interface PaginationParams {
  page: number;
  limit: number;
  offset: number;
  /** Inclusive lower bound for Supabase `.range(from, to)`. */
  from: number;
  /** Inclusive upper bound for Supabase `.range(from, to)`. */
  to: number;
}

export function parsePagination(
  query: Record<string, unknown>,
  opts: { defaultLimit?: number; maxLimit?: number } = {}
): PaginationParams {
  const defaultLimit = opts.defaultLimit ?? 20;
  const maxLimit = opts.maxLimit ?? 100;

  const toInt = (v: unknown): number => {
    const n = typeof v === 'number' ? Math.floor(v) : parseInt(String(v ?? ''), 10);
    return Number.isFinite(n) ? n : NaN;
  };

  let page = toInt(query.page);
  if (!Number.isFinite(page) || page < 1) page = 1;

  let limit = toInt(query.limit);
  if (!Number.isFinite(limit) || limit < 1) limit = defaultLimit;
  if (limit > maxLimit) limit = maxLimit;

  const offset = (page - 1) * limit;
  return { page, limit, offset, from: offset, to: offset + limit - 1 };
}

export function paginatedResponse<T>(
  rows: T[],
  p: PaginationParams,
  total: number | null
): Record<string, unknown> {
  return {
    data: rows,
    page: p.page,
    limit: p.limit,
    total: total ?? undefined,
    totalPages: total != null ? Math.max(1, Math.ceil(total / p.limit)) : undefined,
    hasMore: total != null ? p.offset + rows.length < total : rows.length === p.limit,
  };
}

// ---------------------------------------------------------------------------
// 4. SORTING — whitelist only. Arbitrary client-chosen column names would let
//    callers probe for hidden columns and break on non-sortable types.
// ---------------------------------------------------------------------------

export interface SortParams {
  column: string;
  order: 'asc' | 'desc';
}

export function parseSort(
  query: Record<string, unknown>,
  allowed: readonly string[],
  fallback: string
): SortParams {
  const requested = typeof query.sort === 'string' ? query.sort : '';
  const column = allowed.includes(requested) ? requested : fallback;
  const order = String(query.order ?? '').toLowerCase() === 'desc' ? 'desc' : 'asc';
  return { column, order };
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

  get size(): number {
    return this.map.size;
  }
}

/** Minimal surface of an ioredis/redis client that `redisKVStore` needs. */
export interface RedisLike {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, mode: 'PX', ttlMs: number): Promise<unknown>;
  del(key: string): Promise<unknown>;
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

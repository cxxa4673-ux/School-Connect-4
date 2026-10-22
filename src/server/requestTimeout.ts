/**
 * Request timeout middleware.
 *
 * WHY this exists:
 *   A slow database query, a stalled upstream AI call, or a stuck third-party
 *   SDK could hold an Express request open indefinitely. The client's browser
 *   eventually gives up, but the server thread stays allocated — under load
 *   this exhausts the connection pool and makes the whole app unresponsive.
 *
 *   This middleware sets a per-request deadline. When it fires, the response
 *   is closed with 503 and a Retry-After header so clients know to try again
 *   rather than retry immediately and make things worse.
 *
 * HOW to use:
 *   Mount early in the middleware chain (before routes) in server.ts:
 *     app.use('/api/', requestTimeout());
 *
 *   Per-route overrides: set `req.timeoutMs` in a route-specific middleware
 *   before this one runs (e.g. AI routes may need 60s instead of 30s).
 */

import type { Request, Response, NextFunction } from 'express';

/** Default request deadline — 30 seconds covers most data queries. */
const DEFAULT_TIMEOUT_MS = 30_000;

/** Minimum sane timeout — anything shorter risks false positives on slow DBs. */
const MIN_TIMEOUT_MS = 5_000;

/**
 * Maximum timeout — prevents a misconfiguration from holding connections open
 * too long. It has to clear the longest legitimate request below (130 s for a
 * multi-tool study generation), which is why it is 150 s and not 120 s: a cap
 * below the client's own 120 s wait would silently re-create the bug that
 * `LONG_RUNNING_PATHS` exists to fix.
 */
const MAX_TIMEOUT_MS = 150_000;

/**
 * Routes that are legitimately slower than a data query, and the budget each
 * needs.
 *
 * WHY this lives here rather than as `extendTimeout(…)` on each route: `server.ts`
 * mounts this middleware on `/api/` at line ~441, long BEFORE the AI routes are
 * registered (~712 and ~6373), so a per-route `extendTimeout` would run after the
 * timer was already armed and change nothing. That is exactly how the 30 s
 * default ended up cutting every AI call short at 30 seconds while the client
 * waits 60 s (`DEFAULT_AI_TIMEOUT_MS`) or 120 s (`STUDY_TIMEOUT_MS`) — a student
 * generating flashcards / a formula sheet got "Request took too long" for a
 * request that was simply doing its job (found by the 2026-09-14 sweep).
 *
 * Each number sits just ABOVE the client's own deadline, so when an upstream
 * really is stuck the student sees the client's actionable sentence rather than
 * a bare 503 with a Retry-After.
 */
const LONG_RUNNING_PATHS: ReadonlyArray<{ prefix: string; timeoutMs: number; why: string }> = [
  // Demo school: one click writes a whole campus (~5,000 rows across 12 tables)
  // and the remove pass deletes them again. The seed now runs in parallel waves
  // (a few hundred ms each), but a cold serverless start plus a slow database
  // must not be cut at the 30 s default — that is exactly the 503 the owner saw
  // on the button: "Request took too long. Please try again."
  //
  // 55 s sits under the 60 s `maxDuration` in vercel.json, so the function
  // answers with a real message instead of being killed by the platform.
  { prefix: '/api/demo', timeoutMs: 55_000, why: 'seed/remove a whole demo school; the function itself is capped at 60 s' },
  { prefix: '/api/freeai/study', timeoutMs: 130_000, why: 'multi-tool study generation; the client waits 120 s' },
  { prefix: '/api/freeai/image', timeoutMs: 95_000, why: 'image generation is polled through a slow free tier' },
  { prefix: '/api/freeai/tts', timeoutMs: 105_000, why: 'long clips scale to ~90 s upstream; the client waits 100 s' },
  { prefix: '/api/ai/', timeoutMs: 75_000, why: 'chat / weakness-analysis / study-content; client waits 60 s' },
];

/** The budget for this request, or the default when nothing slower applies. */
export function requestTimeoutMsFor(url: string | undefined, fallback: number): number {
  const path = (url || '').split('?')[0];
  for (const entry of LONG_RUNNING_PATHS) {
    if (path.startsWith(entry.prefix)) return entry.timeoutMs;
  }
  return fallback;
}

interface TimeoutRequest extends Request {
  /** Override the default timeout for this request (set by upstream middleware). */
  timeoutMs?: number;
}

/**
 * Express middleware that enforces a per-request deadline.
 *
 * Reads `req.timeoutMs` if set (per-route override); otherwise uses the
 * `REQUEST_TIMEOUT_MS` env var; otherwise defaults to 30 seconds.
 *
 * When the deadline fires:
 *   1. If headers haven't been sent yet, answer 503 with a Retry-After header.
 *   2. If headers were already sent (streaming response), destroy the socket.
 *   3. Log the timeout with method, path, and elapsed time for diagnostics.
 */
export function requestTimeout() {
  const envTimeout = Number(process.env.REQUEST_TIMEOUT_MS) || DEFAULT_TIMEOUT_MS;
  const baseTimeout = Math.min(MAX_TIMEOUT_MS, Math.max(MIN_TIMEOUT_MS, envTimeout));

  return (req: TimeoutRequest, res: Response, next: NextFunction): void => {
    // An explicit per-request override still wins; otherwise the path decides
    // (see LONG_RUNNING_PATHS — the 30 s default is for data queries, not AI).
    const timeoutMs = req.timeoutMs ?? requestTimeoutMsFor(req.originalUrl || req.url, baseTimeout);
    let finished = false;

    const timer = setTimeout(() => {
      if (finished) return;
      finished = true;

      const elapsed = Date.now() - start;
      console.warn(
        JSON.stringify({
          ts: new Date().toISOString(),
          level: 'warn',
          msg: 'request-timeout',
          method: req.method,
          path: req.originalUrl || req.url,
          timeoutMs,
          elapsedMs: elapsed,
        })
      );

      if (!res.headersSent) {
        res.setHeader('Retry-After', String(Math.ceil(timeoutMs / 1000)));
        res.status(503).json({
          error: 'Service Unavailable',
          message: 'Request took too long. Please try again.',
          code: 'REQUEST_TIMEOUT',
        });
      } else {
        // Headers already sent — the only option is to kill the connection.
        // This prevents a stuck stream from holding the socket open forever.
        res.destroy();
      }
    }, timeoutMs);

    const start = Date.now();

    // Clear the timer when the response finishes normally.
    res.on('finish', () => {
      finished = true;
      clearTimeout(timer);
    });
    res.on('close', () => {
      finished = true;
      clearTimeout(timer);
    });

    next();
  };
}

/**
 * Extend the timeout for a specific request (e.g. AI endpoints, file uploads).
 *
 * Kept as the public way to widen one route IF the middleware is ever reordered
 * (`app.use('/api/', requestTimeout())` currently sits above ~6 000 lines of route
 * registration, so a route-level middleware here would arm the timer first and
 * this would change nothing — which is precisely how the 30 s default came to cut
 * every AI call short; see QA-STU-18). For the routes as they are today, add an
 * entry to `LONG_RUNNING_PATHS` above instead, or set `req.timeoutMs` before the
 * middleware runs.
 */
export function extendTimeout(ms: number) {
  const clamped = Math.min(MAX_TIMEOUT_MS, Math.max(MIN_TIMEOUT_MS, ms));
  return (req: TimeoutRequest, _res: Response, next: NextFunction): void => {
    req.timeoutMs = clamped;
    next();
  };
}

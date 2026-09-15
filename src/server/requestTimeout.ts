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

/** Maximum timeout — prevents a misconfiguration from holding connections open too long. */
const MAX_TIMEOUT_MS = 120_000;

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
    const timeoutMs = req.timeoutMs ?? baseTimeout;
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
 * Call this in a route-specific middleware BEFORE the timeout middleware runs,
 * or set `req.timeoutMs` directly.
 *
 * Example:
 *   app.post('/api/ai/chat', extendTimeout(60_000), aiChatHandler);
 */
export function extendTimeout(ms: number) {
  const clamped = Math.min(MAX_TIMEOUT_MS, Math.max(MIN_TIMEOUT_MS, ms));
  return (req: TimeoutRequest, _res: Response, next: NextFunction): void => {
    req.timeoutMs = clamped;
    next();
  };
}

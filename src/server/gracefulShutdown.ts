/**
 * Graceful shutdown handler for the Express server.
 *
 * WHY this exists:
 *   When a process receives SIGTERM (Vercel deploy, Docker stop, Ctrl+C), the
 *   default behaviour is to exit immediately. Any in-flight requests are cut
 *   mid-response — the client sees a connection reset, a database write might
 *   be half-committed, and a user's test submission could be lost.
 *
 *   A graceful shutdown:
 *     1. Stops accepting new connections (closes the HTTP server).
 *     2. Waits for in-flight requests to finish (up to a deadline).
 *     3. Flushes pending job queue items (receipt emails, audit rows).
 *     4. Closes database connections cleanly.
 *     5. Only THEN exits the process.
 *
 *   This prevents data loss and gives clients a clean error instead of a
 *   broken connection.
 *
 * HOW to use:
 *   After starting the HTTP server, call `setupGracefulShutdown(server, options)`.
 *   The handler listens for SIGTERM and SIGINT, runs the shutdown sequence,
 *   and exits with code 0.
 *
 *   If the shutdown takes longer than `forceExitAfterMs`, the process is
 *   force-killed (so a hung connection doesn't block a deploy forever).
 */

import type { Server } from 'http';

interface ShutdownOptions {
  /** How long to wait for in-flight requests before force-exiting. Default: 10s. */
  forceExitAfterMs?: number;
  /** Optional callback to close database connections. */
  closeDatabase?: () => Promise<void>;
  /** Optional callback to flush pending jobs. */
  flushJobs?: () => Promise<void>;
  /** Optional callback for custom cleanup (caches, external clients). */
  customCleanup?: () => Promise<void>;
}

const DEFAULT_FORCE_EXIT_MS = 10_000;

let isShuttingDown = false;

/**
 * Register SIGTERM/SIGINT handlers that shut down the server gracefully.
 *
 * Idempotent: calling it twice does nothing (the second call is a no-op).
 * This matters because some frameworks (PM2, Docker) send SIGTERM twice if
 * the first one doesn't exit fast enough.
 */
export function setupGracefulShutdown(
  server: Server,
  options: ShutdownOptions = {}
): void {
  const forceExitAfterMs = options.forceExitAfterMs ?? DEFAULT_FORCE_EXIT_MS;

  async function shutdown(signal: string): Promise<void> {
    if (isShuttingDown) {
      console.warn(`[shutdown] ${signal} received again — already shutting down`);
      return;
    }
    isShuttingDown = true;

    console.log(
      JSON.stringify({
        ts: new Date().toISOString(),
        level: 'info',
        msg: 'shutdown-start',
        signal,
        forceExitAfterMs,
      })
    );

    // Force-exit if shutdown takes too long (hung connections, stuck queries).
    const forceTimer = setTimeout(() => {
      console.error(
        JSON.stringify({
          ts: new Date().toISOString(),
          level: 'error',
          msg: 'shutdown-force-exit',
          reason: `Shutdown took longer than ${forceExitAfterMs}ms`,
        })
      );
      process.exit(1);
    }, forceExitAfterMs);
    // Don't let the timer keep the event loop alive.
    forceTimer.unref?.();

    try {
      // 1. Stop accepting new connections.
      await new Promise<void>((resolve, reject) => {
        server.close((err) => {
          if (err) {
            console.error('[shutdown] Error closing server:', err);
            reject(err);
          } else {
            resolve();
          }
        });
      });

      console.log('[shutdown] Server stopped accepting new connections');

      // 2. Flush pending jobs (receipt emails, audit rows).
      if (options.flushJobs) {
        await options.flushJobs();
        console.log('[shutdown] Job queue flushed');
      }

      // 3. Close database connections.
      if (options.closeDatabase) {
        await options.closeDatabase();
        console.log('[shutdown] Database connections closed');
      }

      // 4. Custom cleanup (caches, external API clients).
      if (options.customCleanup) {
        await options.customCleanup();
        console.log('[shutdown] Custom cleanup complete');
      }

      clearTimeout(forceTimer);
      console.log(
        JSON.stringify({
          ts: new Date().toISOString(),
          level: 'info',
          msg: 'shutdown-complete',
        })
      );
      process.exit(0);
    } catch (err) {
      console.error('[shutdown] Error during graceful shutdown:', err);
      clearTimeout(forceTimer);
      process.exit(1);
    }
  }

  // Register signal handlers.
  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });
}

/** Test hook: reset the shutdown state (for unit tests). */
export function __resetShutdownStateForTests(): void {
  isShuttingDown = false;
}

/**
 * Vercel serverless entry — mounts the same Express app that `npm run dev` and
 * `npm start` run, so there is exactly one implementation of every `/api/*`
 * route instead of a parallel set of functions that drift from it.
 *
 * Why this file is almost empty:
 *   - `server.ts` exports the app and only binds a port when it was started
 *     directly (see `invokedDirectly` at the bottom of that file). Vercel owns
 *     the socket here, so importing it must not call `listen()`.
 *   - Static assets and the SPA catch-all are NOT registered on this path —
 *     `vercel.json` serves `dist/` directly and rewrites only `/api/*` here.
 *
 * ⚠️ STATEFUL FLOWS NEED REDIS_URL.
 * The OTP stores, rate limiters and job queue are per-instance. A serverless
 * platform runs many instances, so without a shared store the code issued by
 * one instance is invisible to the instance that verifies it — the user types a
 * correct code and is told it is wrong. Set `REDIS_URL` (e.g. Upstash) in the
 * Vercel project settings. The server logs a warning at cold start when it is
 * running serverless without one.
 */
import app from '../server';

export default app;

/**
 * Vercel serverless entry (ESM, `.mjs` — Vercel's function detection only
 * matches .js/.mjs/.ts/.jsx/.tsx inside `api/`, so `.cjs` is rejected).
 *
 * The whole Express app is pre-bundled by `build:vercel`
 * (esbuild → server-build/server.cjs, packages external) and imported here
 * with an EXPLICIT, extension-bearing path, so there is nothing ambiguous for
 * the platform bundler to resolve.
 *
 * Why this file exists in this shape — the two previous attempts:
 *   1. `import app from '../server'` (api/index.ts): the builder left the
 *      extensionless import unresolved and every request crashed at cold
 *      start with ERR_MODULE_NOT_FOUND '/var/task/server'.
 *   2. `api/index.cjs` (CJS): rejected at build time —
 *      "pattern doesn't match any Serverless Functions inside the api
 *      directory".
 *
 * The bundle is CJS, so the default import is either the namespace object
 * ({ default: app }) or the app itself, depending on the bundler's interop —
 * handle both.
 *
 * ⚠️ STATEFUL FLOWS NEED REDIS_URL (e.g. Upstash). The OTP stores, rate
 * limiters and job queue are per-instance; serverless runs many instances, so
 * without a shared store a code issued by one instance is invisible to the
 * instance that verifies it. The server warns at cold start when REDIS_URL is
 * missing.
 */
import mod from '../server-build/server.cjs';

// CJS (esbuild --format=cjs) -> ESM interop is Node-version-sensitive:
//   Node 22 (real file): mod = { __esModule:true, default: ExpressApp, ... }  => mod.default is the app
//   Node 20 synthetic / some bundlers: mod = { default: { default: ExpressApp, ... } } => double-nested
//   Fallback: mod itself is the app (no wrapper)
// Unwrap robustly so Vercel never throws "handler is not a function" in production.
const app =
  (mod && typeof mod.default === 'function' && mod.default) ||
  (mod && mod.default && typeof mod.default.default === 'function' && mod.default.default) ||
  (mod && typeof mod === 'function' && mod) ||
  mod;

export default app;

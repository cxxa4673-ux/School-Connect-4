/**
 * Vercel serverless entry — CommonJS on purpose.
 *
 * The whole Express app is pre-bundled by `build:vercel`
 * (esbuild → server-build/server.cjs) and required here with a LITERAL path,
 * so the Vercel builder has nothing complex to trace inside the app source:
 * the bundle is one self-contained CJS file whose only external references
 * are bare `require()` calls for node_modules packages, which Vercel
 * includes automatically.
 *
 * Why not `import app from '../server'` (the old api/index.ts): with
 * "type": "module" Vercel emitted an ESM function that left that import
 * UNRESOLVED, and every request crashed at cold start with
 *   ERR_MODULE_NOT_FOUND: Cannot find module '/var/task/server'
 *
 * ⚠️ STATEFUL FLOWS NEED REDIS_URL (e.g. Upstash). The OTP stores, rate
 * limiters and job queue are per-instance; serverless runs many instances,
 * so without a shared store a code issued by one instance is invisible to
 * the instance that verifies it. The server warns at cold start when
 * REDIS_URL is missing.
 */
const { default: app } = require('../server-build/server.cjs');

module.exports = app;

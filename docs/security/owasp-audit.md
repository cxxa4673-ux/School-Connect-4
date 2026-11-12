# OWASP Top 10 Security Audit Matrix (`School-Connect-4`)

**Audit Date**: 2026-11-07  
**Target Branch**: `arena/bf41e3af-school-connect-4`  
**Live Supabase Reference**: `igntipwjfzrcyvzikjql` (`ap-south-1`, PostgreSQL `17.6.1.166`)  
**Automated Production Dependency Scan**: `npm audit --omit=dev` → **0 vulnerabilities**

---

## Executive Summary

Every OWASP Top 10 category is enforced across **three independent layers**:
1. **Browser & Edge Layer**: CSP (`src/server/securityHeaders.ts`), HSTS (`max-age=63072000; includeSubDomains`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and double-submit CSRF + `Origin` validation (`src/server/csrfProtection.ts`).
2. **Express API Layer**: Route-specific rate limiters (`src/server/__tests__/routeHardening.test.ts`), JWT claim & `alg !== 'none'` enforcement (`src/server/jwtValidation.ts`), granular RBAC (`src/server/rbac.ts`), 100 KB default JSON payload guard & control-char/XSS sanitization (`src/server/requestSanitizer.ts`), SSRF private-IP/DNS-rebinding guard (`src/server/ssrfGuard.ts`), and HMAC + replay-window + idempotent webhooks (`src/server/webhookSecurity.ts`).
3. **PostgreSQL 17 & Storage Layer**: `100%` RLS enabled across all `50` `public` tables (`123` policies), `8` `storage.objects` policies across `5` MIME/size-restricted buckets, `52` `search_path`-pinned SQL functions, optimistic locking (`version`), and append-only audit triggers (`supabase/migrations/20261107112626_faang_phase_a_db_hardening.sql`).

---

## Detailed Category Mapping (A01 – A10)

### A01: Broken Access Control
- **Database Enforcement**: All `50` tables in `public` have `ROW LEVEL SECURITY` enabled (`0` unprotected tables), verified by `supabase/tests/rls/rlsNegativeAndHardening.test.ts` across `anon`, User A, User B, and `service_role`.
- **Cross-Tenant & Embargo Isolation**: Exam answer keys and scheduled unreleased papers are hidden until `scheduled_at` or `submit_attempt` completion (`scripts/check-test-embargo.mjs`); parent accounts only access explicitly approved `parent_student_links` (`scripts/check-parent-link-guard.mjs`).
- **API Enforcement**: `src/server/__tests__/routeHardening.test.ts` statically verifies that every `app.(get|post|put|patch|delete)` route in `server.ts` carries explicit authentication (`requireAppAuth` / `requireAdminAuth` / `requireServiceAuth`) and/or a dedicated rate limiter. Role & permission matrix enforced via `src/server/rbac.ts`.
- **CSRF Prevention**: `HttpOnly; SameSite=Lax; Secure` session cookies (`src/server/sessionCookie.ts`) paired with `Origin`/`Referer` enforcement and double-submit `sc_csrf` + `X-CSRF-Token` constant-time verification (`src/server/csrfProtection.ts`).

### A02: Cryptographic Failures
- **Transport**: Strict `Strict-Transport-Security` in `vercel.json` and Helmet (`server.ts`); outbound webhooks/fetches reject `http://` in `src/server/ssrfGuard.ts`.
- **Token & Webhook Signing**: Session cookies (`scs1.`), delete permits, and payment webhooks (`src/server/webhookSecurity.ts`) use HMAC-SHA256 verified exclusively via `crypto.timingSafeEqual` on equal-length buffers.
- **Secret Hygiene**: Zero `SUPABASE_SERVICE_ROLE_KEY` or provider secrets in `VITE_*` client bundles; `src/server/logger.ts` automatically scrubs emails, phone numbers, JWTs, `scs1.` tokens, OTPs, and secret keys before serialization.

### A03: Injection (SQL, XSS, Command, Header)
- **SQL Injection**: Zero string-concatenated user SQL; all queries use `@supabase/supabase-js` parameterized PostgREST filters or typed PL/pgSQL RPC parameters with `SET search_path = public, pg_temp`.
- **Stored & Reflected XSS**: React auto-escapes JSX text; rich/math rendering uses KaTeX with strict sanitization (`src/lib/mathSanitize.ts`), CSP blocks unauthorized script origins (`src/server/securityHeaders.ts`), and `src/server/requestSanitizer.ts` strips null bytes, C0/C1 control characters, inline `<script>` tags, and `javascript:`/`vbscript:` URIs while preserving LaTeX `<`/`>` math inequalities.
- **Upload MIME/Magic-Byte Screening**: Client & server uploads pass magic-byte/SVG/executable screening (`src/lib/uploadGuard.ts`) plus database-level `allowed_mime_types` and `file_size_limit` caps on all 5 Supabase Storage buckets.

### A04: Insecure Design
- **Server-Authoritative Scoring & Money**: Exam grading (`submit_attempt` RPC), store order totals (`scripts/check-store-migrations.mjs`), and fee ledger writes (`student_fee_payments`) are computed server-side/DB-side with idempotency keys — client-supplied prices or scores are never trusted.
- **Fraud & Cost Ceilings**: Disposable email domain blocklist on signup, per-user payment checkout velocity (`5 / 10 min`), refund abuse review flag, per-user AI rate limit (`src/server/aiUserRateLimit.ts`), and global daily AI circuit breaker (`src/server/fraudPrevention.ts`).
- **Optimistic Concurrency**: `version` column + `trg_enforce_optimistic_version()` raises `SQLSTATE 40001` on stale concurrent updates to `profiles`, `tests`, `marketplace_items`, and `store_orders`.

### A05: Security Misconfiguration
- **Startup Environment Validation**: `src/server/envConfig.ts` validates origin protocols, port bounds, AI quota bounds, and secret lengths at boot without logging secret values.
- **Zero Public Dev Leak**: `src/lib/__tests__/devTextHidden.test.tsx` scans all `src/**` files and renders the public login flow to guarantee zero internal diagnostics, env var names, or vendor plumbing appear to end users.
- **Body Size & Content-Type Enforcement**: `100 KB` default JSON body cap on standard API endpoints (`413 PAYLOAD_TOO_LARGE`) and `415 UNSUPPORTED_MEDIA_TYPE` for non-JSON mutation payloads (`src/server/requestSanitizer.ts`).

### A06: Vulnerable and Outdated Components
- **Production Dependency Audit**: `npm audit --omit=dev` reports **0 known vulnerabilities** across all `555` installed packages.
- **CI Enforcement**: `.github/ci.workflow.yml` runs `npm ci` + `npm audit --omit=dev` on every push and pull request.

### A07: Identification and Authentication Failures
- **JWT Verification**: `src/server/jwtValidation.ts` + `verifySupabaseJwtOffline` reject `alg: "none"`, missing/expired `exp`, future `nbf`/`iat`, and mismatched `iss`/`aud`.
- **Session Hijack Anomaly Detection**: `assessSessionAnomaly` (`src/server/jwtValidation.ts`) tracks device fingerprint + `/24` IPv4 (`/48` IPv6) prefix + country header across session requests to flag mid-session country/device jumps without breaking normal mobile cell handoffs.
- **Brute-Force Throttling**: Dedicated IP + account-scoped rate limiters (`loginOtpSendLimiter`, `devLoginLimiter`, `signupLimiter`, `rpc_rate_limits` DB table) plus Cloudflare Turnstile verification (`src/server/turnstile.ts`).
- **Live GoTrue Follow-ups**: Documented in `MANUAL_ACTIONS.md` (raise `password_min_length` from `6` to `>= 8` and enable HIBP leaked-password protection in Supabase Auth settings).

### A08: Software and Data Integrity Failures
- **Webhook Integrity**: `src/server/webhookSecurity.ts` verifies raw-body HMAC-SHA256 (`req.rawBody`), enforces a 5-minute replay timestamp window, deduplicates `event_id` for 72 hours in KV, and routes transient processing failures into a bounded Dead-Letter Queue (`src/server/queue.ts`).
- **Migration Integrity**: `scripts/check-additive-sql.mjs` blocks destructive DDL (`DROP TABLE`, `TRUNCATE`, `DROP COLUMN`); `scripts/check-sql-applies.mjs` verifies dual-path convergence in real PostgreSQL (PGlite).

### A09: Security Logging and Monitoring Failures
- **Structured Correlation Logging**: Every HTTP request receives `X-Request-ID` / `X-Correlation-ID` (`server.ts` + `src/server/logger.ts`) with PII redaction, status code, user ID, and latency emitted as structured JSON.
- **APM & Alerting**: `src/server/observability.ts` tracks `p50`/`p95`/`p99` API latency, 5xx rates, slow (>1s) requests, and real-user Core Web Vitals (`LCP`, `INP`, `CLS`, `FCP`, `TTFB`), exposed on `/api/v1/health` alongside `@sentry/node` & `@sentry/react`.
- **Immutable Database Audit Trail**: Sensitive mutations on `profiles`, `user_roles`, `store_orders`, `store_payouts`, `student_fee_payments`, and `institution_members` write automatically to `public.audit_logs` with 90-day batch archival to `public.audit_logs_archive`.

### A10: Server-Side Request Forgery (SSRF)
- **Outbound URL & DNS Guard**: `src/server/ssrfGuard.ts` (`validateOutboundUrl`, `safeOutboundFetch`) enforces `https:`, blocks embedded URL credentials, blocks loopback (`127.0.0.0/8`, `::1`), RFC1918 (`10/8`, `172.16/12`, `192.168/16`), link-local & cloud metadata (`169.254.169.254`, `fe80::/10`), CGNAT (`100.64/10`), IPv4-mapped IPv6 (`::ffff:127.0.0.1`), and resolves DNS `A`/`AAAA` records prior to connection with `redirect: 'error'` to defeat DNS-rebinding and open-redirect SSRF chains.
- **Domain-Pinned Proxies**: NCERT textbook proxy (`src/server/ncertProxy.ts`) only fetches allowlisted NCERT hostnames and validates `%PDF-` response headers.

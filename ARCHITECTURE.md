# System Architecture (`School-Connect-4`)

School-Connect is a multi-role educational & competitive-exam platform (`student`, `parent`, `teacher`, `school_admin`, `platform_admin`) engineered for low-latency serverless execution on Vercel backed by Supabase PostgreSQL 17 and Upstash Redis.

---

## 1. High-Level Topology

```mermaid
flowchart LR
  Browser["React 19 + Vite SPA\n(KaTeX, Sentry, Web Vitals, Consent Analytics)"]
  Edge["Vercel Edge & Serverless\n(HSTS, CSP, /api/v1/* Express Bundle)"]
  Redis["Upstash Redis L2\n(Rate Limits, Sessions, Idempotency, Cache)"]
  Supavisor["Supabase Supavisor + PostgreSQL 17\n(50 RLS Tables, 52 Pinned RPCs, Storage)"]
  AI["Multi-Provider AI Chain\n(Groq -> NVIDIA -> Gemini -> Fallback)"]

  Browser -->|"HTTPS + HttpOnly Cookie + X-CSRF-Token"| Edge
  Browser -->|"Anon JWT (RLS-enforced PostgREST / Realtime)"| Supavisor
  Edge <-->|"Atomic Lua / TTL KV"| Redis
  Edge <-->|"Service-Role RPC & Auth"| Supavisor
  Edge -->|"Circuit-Broken + Rate-Limited"| AI
```

---

## 2. Layered Backend Modules (`src/server/`)

| Module | Responsibility |
|---|---|
| `apiVersioning.ts` | Rewrites `/api/v1/*` to canonical handlers, stamps `X-API-Version: 1.0.0`, and supports RFC 8594 `Deprecation`/`Sunset` headers. |
| `securityHeaders.ts` & `csrfProtection.ts` | Enforces CSP, framing policy, `Origin`/`Referer` checks, and constant-time double-submit `sc_csrf` / `X-CSRF-Token` verification. |
| `jwtValidation.ts` & `sessionCookie.ts` | Verifies GoTrue JWTs (`alg !== 'none'`, `exp`, `nbf`, `iat`, `iss`, `aud`), `HttpOnly` `scs1.` cookies, and device/country session-anomaly shifts. |
| `rbac.ts` | Explicit role & permission matrix (`student`, `parent`, `teacher`, `school_admin`, `platform_admin`). |
| `requestSanitizer.ts` | Enforces `100 KB` default JSON body limit (`10 MB` on `/api/ai/*` & upload routes), `415` `Content-Type` validation, and control-char/XSS sanitization preserving LaTeX `<`/`>`. |
| `ssrfGuard.ts` | Blocks loopback, RFC1918, link-local/cloud-metadata (`169.254.169.254`), IPv4-mapped IPv6, and DNS-rebinding targets on outbound HTTPS calls. |
| `webhookSecurity.ts` & `queue.ts` | Raw-body HMAC-SHA256 verification, 5-minute replay guard, 72-hour KV idempotency deduplication, exponential-backoff retries, and bounded Dead-Letter Queue (`DLQ`). |
| `cacheLayer.ts` & `pagination.ts` | Two-tier L1 LRU + L2 Redis cache (`invalidateNamespace`) and cursor pagination (`limit <= 100`). |
| `logger.ts` & `observability.ts` | Recursive PII/token log scrubbing, `X-Request-ID` correlation, `p50`/`p95`/`p99` APM percentiles, and Core Web Vitals ingestion (`/api/v1/telemetry/vitals`). |
| `operationalControls.ts` & `fraudPrevention.ts` | `MAINTENANCE_MODE` (`503` + `Retry-After`), deterministic percentage feature flags (`FF_*`), disposable email blocking, payment/refund velocity caps, and daily AI cost circuit breaker. |
| `gdprRoutes.ts` | GDPR Art. 15/17/20 & India DPDP self-service JSON data export (`/api/v1/account/data-export`) and 30-day soft-delete (`/api/v1/account/soft-delete-request`). |

---

## 3. Database & Dual-Path Schema Convergence (`supabase/`)

Every schema change maintains strict convergence between:
1. **Incremental migrations**: `supabase/migrations/*.sql` (`107` additive migrations, reversible via `supabase/rollbacks/*.rollback.sql`).
2. **Fresh-project SQL Editor scripts**: `supabase/dashboard_setup.sql` and `supabase/setup/setup_part1..4.sql` (synced via `npm run sync:setup-sql`).

`npm run check:schema` executes both paths twice from scratch inside an embedded PostgreSQL engine (`@electric-sql/pglite`) and verifies identical `50` tables, `848` columns, `123` policies, `66` triggers, `52` functions, and `0` Supabase linter warnings.

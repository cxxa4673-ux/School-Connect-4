# Production Operations & Incident Response Runbook (`School-Connect-4`)

This runbook defines triage severities, immediate mitigation levers, and step-by-step recovery procedures for on-call operators.

---

## 1. Severity Matrix & Response Targets

| Severity | Definition | Acknowledge SLA | Mitigation Target |
|---|---|---|---|
| **SEV-1 (Critical)** | Complete login/exam outage, payment webhook failure, or suspected credential/data exposure | <= 5 min | <= 30 min |
| **SEV-2 (High)** | Degraded API latency (`p95 > 1.5s`), AI tutor full-chain failure, or elevated 5xx (`> 2%`) | <= 15 min | <= 2 hours |
| **SEV-3 (Medium)** | Single non-critical subsystem degraded (e.g., NCERT mirror slow, analytics delay) | <= 2 hours | Next business day |
| **SEV-4 (Low)** | Cosmetic UI bug or single-account support issue | <= 24 hours | Scheduled sprint |

---

## 2. Fast Diagnostic Commands (First 120 Seconds)

```bash
# 1. Check liveness, build SHA, APM percentiles, queue DLQ size, and feature flags
curl -fsSL https://<YOUR_DOMAIN>/api/v1/health | jq .

# 2. Check deep readiness (Redis/KV + Supabase Auth reachability)
curl -fsSL https://<YOUR_DOMAIN>/api/v1/health/ready | jq .

# 3. Run automated latency & error-rate benchmark against staging or production
LOAD_TEST_BASE_URL=https://<YOUR_DOMAIN> LOAD_TEST_CONCURRENCY=5 LOAD_TEST_REQUESTS=30 npm run load:test
```

Key fields in `/api/v1/health`:
- `build.commit`: Confirms which Git SHA is serving traffic on Vercel.
- `apm.requests.latencyMs` (`p50`, `p95`, `p99`) & `apm.requests.serverError5xx`: Confirms whether errors are platform-wide or isolated.
- `queue.dlqSize`: Non-zero means background jobs or payment webhooks exhausted retries and are parked in the Dead-Letter Queue.
- `maintenance`: Confirms whether `MAINTENANCE_MODE` is active.

---

## 3. Emergency Kill Switches & Feature Flags (Zero Code Deploy Required)

Set any of the following in **Vercel → Settings → Environment Variables** and redeploy (or toggle via runtime config):

| Lever | Env Variable | Effect |
|---|---|---|
| **Global Maintenance Mode** | `MAINTENANCE_MODE=true` | Returns `503 Service Unavailable` + `Retry-After: 300` on `/api/*` while keeping `/api/health` and `/api/health/ready` live (`src/server/operationalControls.ts`). |
| **Pause New Signups** | `FF_NEW_SIGNUPS_ENABLED=false` | Blocks `/api/auth/local/signup` and `/api/auth/send-signup-otp` with `403 SIGNUPS_PAUSED` during bot/spam waves. |
| **Pause AI Tutor Spend** | `FF_AI_TUTOR_ENABLED=false` or `AI_GLOBAL_DAILY_REQUEST_LIMIT=1` | Trips AI circuit breaker immediately if provider billing spikes. |
| **Pause Payment Checkouts** | `FF_PAYMENTS_CHECKOUT_ENABLED=false` | Halts new checkout initiation while keeping `/api/payments/webhook` active for in-flight settlements. |
| **Pause Forum Writes** | `FF_FORUM_WRITES_ENABLED=false` | Freezes community posts during moderation incidents. |

---

## 4. Scenario Playbooks

### Playbook A: Database Saturation / Slow Queries (`igntipwjfzrcyvzikjql`)
1. Open **Supabase Dashboard → Reports → Database** and check CPU, active connections, and Supavisor pool saturation (`port 6543` transaction mode vs `port 5432` session mode).
2. Identify slow or blocking queries in **Supabase SQL Editor**:
   ```sql
   SELECT pid, now() - query_start AS duration, state, wait_event_type, left(query, 140) AS q
   FROM pg_stat_activity
   WHERE state <> 'idle'
   ORDER BY duration DESC;
   ```
3. Terminate runaway queries (> 30s) safely:
   ```sql
   SELECT pg_cancel_backend(<pid>);
   ```
4. If traffic is spiking on public catalog reads, verify `cache.l1Size` on `/api/v1/health` and confirm `REDIS_URL` is connected so L2 cache absorbs serverless cold starts.
5. For Point-in-Time Recovery or migration rollback, follow [`docs/ops/disaster-recovery.md`](./disaster-recovery.md).

### Playbook B: Compromised Credential or Suspected Session Hijack
1. **Rotate Secret**: Generate a fresh secret (`openssl rand -hex 48`), update `APP_SESSION_SECRET` (or `RAZORPAY_WEBHOOK_SECRET` / AI key) in Vercel Environment Variables, and redeploy — rotating `APP_SESSION_SECRET` immediately invalidates every `scs1.` cookie across the fleet.
2. **Revoke Individual User**:
   - In Supabase Dashboard → **Authentication → Users**, ban/sign out the user.
   - All server-side sessions for that `uid` are also cleared via `appSessions().revokeAllForUser(uid)`.
3. **Audit Trail Review**:
   ```sql
   SELECT created_at, actor_id, action, target_type, target_id, metadata
   FROM public.audit_logs
   WHERE actor_id = '<user-uuid>' OR target_id = '<user-uuid>'
   ORDER BY created_at DESC
   LIMIT 100;
   ```

### Playbook C: Payment Webhook Failures / Dead-Letter Queue (`queue.dlqSize > 0`)
1. Inspect Vercel logs filtered by `payment_webhook_accepted` or `[jobQueue] "payment.webhook.process" failed`.
2. Verify `RAZORPAY_WEBHOOK_SECRET` matches the active webhook secret in the Razorpay Dashboard.
3. Because `claimWebhookIdempotencyKey` (`src/server/webhookSecurity.ts`) stores `wh:idem:<eventId>` for 72 hours, you can safely trigger **Resend Webhook** from the Razorpay Dashboard once downstream DB connectivity is restored without risking double-crediting.

### Playbook D: Bad Frontend / API Deployment Rollback
1. Open **Vercel → Deployments**, locate the previous green production deployment (check `build.commit` from `/api/v1/health`), and click **Instant Rollback**.
2. Because all PostgreSQL migrations in `supabase/migrations/` obey `scripts/check-additive-sql.mjs` (strictly additive — zero dropped columns or tables), rolling back application code to the previous SHA is 100% compatible with the database schema!

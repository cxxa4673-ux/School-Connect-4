# Blameless Incident Postmortem Template

- **Incident ID**: `INC-YYYY-MM-DD-01`
- **Severity**: `SEV-1 | SEV-2 | SEV-3`
- **Date & Time (UTC / IST)**: `YYYY-MM-DD HH:MM UTC`
- **Duration**: `XX minutes` (Detection: `X min`, Mitigation: `Y min`)
- **Incident Commander**: `@handle`
- **Authors**: `@handle`
- **Status**: `Draft | In Review | Action Items Tracked | Complete`

---

## 1. Executive Summary
_2–4 sentences describing what happened, user/customer impact (affected roles, % of failed requests, exams/payments delayed), and how service was restored._

## 2. Customer & Business Impact
- **Affected Endpoints / Views**: e.g., `/api/v1/auth/local/login`, Test Attempt submission
- **Peak 5xx Rate / p95 Latency**: `X%` / `Y ms` (from `/api/v1/health` APM & Sentry)
- **Estimated Users Affected**: `N`
- **Data Integrity / Financial Impact**: None / Replayed cleanly via idempotency keys

## 3. Timeline (All Times UTC)
| Time (UTC) | Event |
|---|---|
| `HH:MM` | Triggering change deployed / traffic anomaly began (`commit SHA`) |
| `HH:MM` | Automated monitor / Sentry alert fired |
| `HH:MM` | On-call acknowledged and checked `/api/v1/health` & `/api/v1/health/ready` |
| `HH:MM` | Mitigation applied (e.g., Vercel Instant Rollback / `FF_*` flag toggled) |
| `HH:MM` | Metrics returned within SLO (`p95 < 250ms`, `5xx < 0.1%`); incident closed |

## 4. Root Cause Analysis (5 Whys)
1. **Why did users see errors?**
2. **Why did that component fail under that condition?**
3. **Why did automated CI / staging checks not catch it?**
4. **Why did blast radius reach X% of requests?**
5. **What systemic guardrail will prevent this entire class of failure?**

## 5. What Went Well
- _e.g., Additive-only SQL policy allowed instant Vercel rollback without DB downtime._
- _e.g., Webhook idempotency keys prevented duplicate order fulfillment during retry storm._

## 6. Where We Got Lucky / What Went Poorly
- _e.g., Alert threshold took 6 minutes instead of 2 minutes to page._

## 7. Action Items
| Priority | Type (`Prevent` / `Detect` / `Mitigate`) | Action Item | Owner | Due Date | Tracking Issue |
|---|---|---|---|---|---|
| P0 | Prevent | Add regression test in `src/server/__tests__/` | `@owner` | `YYYY-MM-DD` | `#...` |
| P1 | Detect | Tighten synthetic probe threshold on `/api/v1/health/ready` | `@owner` | `YYYY-MM-DD` | `#...` |

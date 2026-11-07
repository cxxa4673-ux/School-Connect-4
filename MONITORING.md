# Error & Uptime Monitoring Setup Guide (`MONITORING.md`)

This guide walks through configuring **Sentry** (error tracking) and **Better Stack / UptimeRobot** (uptime & health alerts) for School-Connect in production.

---

## 1. Error Tracking with Sentry (`@sentry/react` + `@sentry/node`)

Both browser and server Sentry SDKs are already integrated:

- **Frontend (`src/main.tsx` + `src/components/layout/ErrorBoundary.tsx` + `src/components/layout/ServerErrorView.tsx` + `src/lib/safeApiClient.ts`)**:
  - Deferred post-load initialization (`@sentry/react`) so first-paint performance is unaffected.
  - Captures uncaught React render errors, 500 error screens, and 5xx API failures.
- **Backend (`server.ts`)**:
  - `@sentry/node` initialized when server-only `SENTRY_DSN` is present.
  - Express unhandled error middleware sends internal 5xx exceptions + correlation IDs to Sentry without leaking stack traces to clients.

### How to configure your Sentry DSN

1. Open [https://sentry.io](https://sentry.io) → **Create Project** → choose **React** (or create separate React + Node.js projects).
2. Copy your project's **Client Keys (DSN)**.
3. In **Vercel Dashboard → Project → Settings → Environment Variables**, add:
   ```env
   VITE_SENTRY_DSN=https://<public_key>@o<org>.ingest.sentry.io/<project_id>
   SENTRY_DSN=https://<public_key>@o<org>.ingest.sentry.io/<project_id>
   ```
4. **Private Source Maps (Optional, Recommended for Readable Stack Traces)**:
   - Setting `SENTRY_UPLOAD_SOURCEMAPS=true` tells `vite.config.ts` to emit `sourcemap: 'hidden'` (source maps are generated for upload without appending public `//# sourceMappingURL=` comments to browser bundles).
   - Upload via Sentry CLI in CI/deploy step and remove `.map` files before publishing static assets:
     ```bash
     SENTRY_UPLOAD_SOURCEMAPS=true npm run build:vercel
     npx @sentry/cli sourcemaps inject ./dist && npx @sentry/cli sourcemaps upload ./dist
     find ./dist -name '*.map' -delete
     ```
5. In Sentry → **Alerts → Create Alert Rule**:
   - Trigger on **New Issue** or **Error count > 10 in 5 minutes** → notify Email / Slack.

---

## 2. Health Check Endpoint (`/api/health`)

School-Connect exposes `GET /api/health` returning HTTP `200` JSON:

```json
{
  "ok": true,
  "status": "healthy",
  "db": "connected",
  "environment": "production",
  "timestamp": "2026-11-05T12:00:00.000Z",
  "build": {
    "commit": "abc1234",
    "branch": "main",
    "vercelEnv": "production"
  }
}
```

- `db` reports `"connected"` when Supabase backend credentials are configured, or `"local"` when running in browser-only local mode.

---

## 3. Uptime Monitoring Setup (Better Stack OR UptimeRobot — Free Tier)

### Option A: Better Stack (Better Uptime)

1. Sign up at [https://betterstack.com/uptime](https://betterstack.com/uptime) (Free tier includes 10 monitors & 3-minute checks).
2. Click **Monitors → Create Monitor**:
   - **Monitor 1 — Marketing & Static Edge**:
     - **URL**: `https://school-connect-4-bvtv.vercel.app/landing.html`
     - **Alert when**: URL becomes unavailable (HTTP status != 2xx)
     - **Check frequency**: Every 3 minutes
   - **Monitor 2 — Serverless API & Database Configuration**:
     - **URL**: `https://school-connect-4-bvtv.vercel.app/api/health`
     - **Alert when**: Keyword `"healthy"` is missing from response body
     - **Request timeout**: 15 seconds
3. Configure **On-Call / Escalation Policy**:
   - Enable **Email** (free) and **SMS / Push** via the Better Stack mobile app.

### Option B: UptimeRobot (Free Tier — 50 Monitors, 5-Minute Interval)

1. Sign up at [https://uptimerobot.com](https://uptimerobot.com).
2. Click **+ Add New Monitor**:
   - **Monitor 1 (HTTPS)**:
     - **Friendly Name**: `School-Connect Landing`
     - **URL**: `https://school-connect-4-bvtv.vercel.app/landing.html`
     - **Monitoring Interval**: 5 minutes
   - **Monitor 2 (Keyword)**:
     - **Friendly Name**: `School-Connect API Health`
     - **URL**: `https://school-connect-4-bvtv.vercel.app/api/health`
     - **Keyword**: `"status":"healthy"`
     - **Alert When**: Keyword Not Exists
3. Under **Alert Contacts to Notify**, select your **Email** (and optional Telegram / Slack / SMS webhook) → click **Create Monitor**.

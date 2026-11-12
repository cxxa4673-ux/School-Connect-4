# Manual Actions Required After Code Changes (`MANUAL_ACTIONS.md`)

Code changes alone cannot rotate external vendor keys, configure Vercel dashboard variables, or toggle hosted database backups. Complete each checklist item below before promoting to production.

---

## 1. Rotate / Restrict Previously Exposed Keys (CRITICAL)

1. **Brevo Email Credentials (Historical Git Exposure)**:
   - As documented in `docs/DEPLOY_CHECKLIST.md`, a Brevo `EMAIL_API_KEY` (`xkeysib-…`) and `SMTP_PASS` (`xsmtpsib-…`) were committed in an earlier historical commit.
   - **Action**: If not rotated already, open **Brevo → SMTP & API → API Keys & SMTP**, revoke both, generate replacements, and store them **only** in Vercel Environment Variables and Supabase SMTP settings.
2. **Firebase Web API Key Restriction**:
   - A literal `VITE_FIREBASE_API_KEY` (`AIzaSy...`) appeared in `docs/DEPLOY_CHECKLIST.md` (now redacted in this branch, but still present in older Git history).
   - **Action**: Open **Google Cloud Console → APIs & Services → Credentials**, select your Browser API key, and set **Application restrictions → Websites (HTTP referrers)** to allow ONLY:
     - `https://school-connect-4-bvtv.vercel.app/*`
     - `https://*.firebaseapp.com/*`
     - `http://localhost:3000/*` (for local dev, or use a separate dev Firebase project).
3. **Verify Server-Only Keys Have Never Been `VITE_`-Prefixed**:
   - Ensure `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `NVIDIA_API_KEY`, `RAZORPAY_KEY_SECRET`, `APP_SESSION_SECRET`, `TURNSTILE_SECRET_KEY`, and `REDIS_URL` are set **without** `VITE_` in Vercel.

---

## 2. Supabase & Firebase Database Dashboard Settings

1. **Separate Development vs Production Databases**:
   - Create two distinct Supabase projects (`School-Connect-Dev` and `School-Connect-Prod`).
   - Copy `.env.development.example` → `.env.local` for local work; keep Production credentials exclusively in Vercel (**Production** environment).
2. **Apply New Additive Hardening Migrations on Live Supabase (`igntipwjfzrcyvzikjql`)**:
   - In **Supabase Dashboard → SQL Editor** (test on Dev/Staging first, then Prod), run in order:
     1. `supabase/migrations/20261107112459_production_hardening_soft_delete_indexes.sql`
     2. `supabase/migrations/20261107112626_faang_phase_a_db_hardening.sql`
     *(Alternatively, re-pasting `supabase/dashboard_setup.sql` is 100% idempotent and converges to the exact same 50-table / 848-column / 123-policy schema.)*
3. **Harden Live Supabase Auth (`GoTrue v2.197.0` on `igntipwjfzrcyvzikjql`)**:
   - Live audit confirmed email confirmation (`ON`), `jwt_exp: 3600`, and refresh token rotation (`reuse_interval: 10`) are already active, while `password_min_length` is currently `6`.
   - Open **Supabase Dashboard → Authentication → Providers → Email / Security** and:
     - Raise **Minimum password length** from `6` to **`8`** (or `10`).
     - Enable **Prevent use of leaked passwords (HaveIBeenPwned)**.
     - Enable **Multi-Factor Authentication (TOTP)** under **Authentication → Multi-Factor** for `platform_admin` and `school_admin` accounts.
     - Enable **Attack Protection (Cloudflare Turnstile)** if `TURNSTILE_SECRET_KEY` is configured.
4. **Verify Live Row Level Security (RLS)**:
   - Confirm `rls_enabled = true` on all `50` `public` tables (`123` policies) + `8` `storage.objects` policies across all `5` size/MIME-capped buckets (`docs/security/rls-policies.md`).
5. **Enable Daily Automated Backups & Verify PITR**:
   - **Supabase**: Dashboard → **Database → Backups** → verify **Daily Automated Backups** and **Point-in-Time Recovery (PITR)** (`docs/ops/disaster-recovery.md`).
   - **Firebase** (if Firestore/Storage is used): deploy `firestore.rules` and `storage.rules` via `firebase deploy --only firestore:rules,storage`.

---

## 2b. Activate GitHub Actions Workflows (30-Second Owner Step)

GitHub rejects `.github/workflows/*` edits pushed via tokens without `workflow` permission. Run once locally with your owner GitHub credentials:

```bash
git mv .github/ci.workflow.yml .github/workflows/ci.yml
git mv .github/deploy-smoke.workflow.yml .github/workflows/deploy-smoke.yml
git rm -f .github/workflows/npm-publish.yml
git commit -m "ci: activate full guard and post-deploy smoke workflows"
git push
```

---

## 3. Vercel Environment Variables to Add / Verify

Open **Vercel → Project → Settings → Environment Variables**:

| Variable | Scope | Purpose |
|---|---|---|
| `REDIS_URL` | Server-only (Prod + Preview) | Managed Redis TCP URL (`rediss://...`, e.g., Upstash Redis with `EVAL` support) for atomic cross-instance rate limiting & OTPs |
| `APP_SESSION_SECRET` | Server-only (Prod) | 48-byte hex secret (`openssl rand -hex 48`) for HMAC session signing & HttpOnly cookies |
| `VITE_SENTRY_DSN` | Public (Prod + Preview) | Browser Sentry project DSN (overrides default fallback) |
| `SENTRY_DSN` | Server-only (Prod + Preview) | Server `@sentry/node` DSN |
| `VITE_ANALYTICS_PROVIDER` | Public (Prod) | Set to `posthog` (or `plausible` / `ga4`) |
| `VITE_ANALYTICS_KEY` | Public (Prod) | PostHog Project API Key (`phc_...`) |
| `VITE_REQUIRE_ANALYTICS_CONSENT` | Public (Optional) | Set `true` to force GDPR opt-in banner in all regions (auto-enabled for `Europe/*` timezones) |
| `TURNSTILE_SECRET_KEY` | Server-only (Optional) | Cloudflare Turnstile secret key to enforce bot checks on `POST /api/support/contact` |
| `VITE_TURNSTILE_SITE_KEY` | Public (Optional) | Cloudflare Turnstile site key |
| `AI_USER_CALLS_PER_MIN` | Server-only (Optional) | Per-user AI limit per minute (defaults to `10`) |
| `AI_USER_CALLS_PER_DAY` | Server-only (Optional) | Per-user AI limit per day (defaults to `100`) |

After saving environment variables, trigger a **Redeploy** in Vercel so `VITE_*` variables are compiled into the client bundle.

---

## 4. Security Headers, CSP Rollout & HSTS Preload

1. **CSP Report-Only → Enforced**:
   - Monitor Vercel function logs for `[csp] would block ...` entries posted to `/api/csp-report` across real user flows (Google login, Razorpay checkout, PDF reader, WebRTC calls, PostHog, Sentry).
   - Once zero legitimate requests are flagged, promote the tested directives into the enforced `Content-Security-Policy` header.
2. **HSTS Preload (`hstspreload.org`)**:
   - Only add `; preload` at the edge and submit your custom domain to [https://hstspreload.org](https://hstspreload.org) after confirming **every** current and future subdomain serves valid HTTPS.
3. **Custom OG Banner (Optional Branding Customization)**:
   - `/public/og-banner.png` and `/public/og/og-default.png` (1200×630 px) are both included. Replace either file if you redesign marketing artwork.

---

## 5. Billing Caps & Uptime Monitors

- Follow [`COST-PROTECTION.md`](./COST-PROTECTION.md) to set $10–$20 monthly hard caps on AI providers, Vercel Spend Management, Supabase Spend Cap, and Razorpay/Stripe fraud rules.
- Follow [`MONITORING.md`](./MONITORING.md) to register `/landing.html` and `/api/health` in Better Stack or UptimeRobot.

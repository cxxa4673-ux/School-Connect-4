# Security Notes

This document explains the security posture of School-Connect and the actions
already taken (and still needed) to keep it safe. Read it before deploying.

## What is already protected

### Server (express) — `server.ts`
- `x-powered-by` disabled (no server fingerprinting).
- **TRACE / TRACK** methods blocked (Cross-Site Tracing).
- **Sensitive-file deny-list**: blocks `.git`, `.env`, `.key`, `.pem`, `.crt`,
  `.map` (source maps), `package-lock.json`, `server.*`, `Dockerfile`,
  `.terraform`, and (in prod) `.ts/.tsx/.tsbuildinfo`.
- **Prototype-pollution guard** on all JSON bodies.
- **Rate limiting**: a configurable high per-IP safety ceiling, a separate
  anonymous IP budget and verified per-user budget for school NATs; dedicated
  auth/OTP/AI limiters stay stricter. In-memory counters evict oldest entries
  instead of wiping every user's budget on overflow.
- **Security headers**: `nosniff`, `X-XSS-Protection`, `Referrer-Policy`,
  `Permissions-Policy`, `Cache-Control: no-store` on `/api/*`, and HSTS in prod.
- **Correlation IDs** on every response (traceability without leaking internals).
- **Generic error responses** in prod (no stack traces / internals leaked).
- **All AI keys are server-side only** — `GROQ_API_KEY`, `NVIDIA_API_KEY`, `GEMINI_API_KEY`, `FREEAI_API_KEY` never ship to the browser; every call goes through the server's provider chain.

### Client
- Env vars centralized in `src/lib/config.ts` (only `VITE_` vars reach the browser).
- **Passwords never stored in localStorage** (the local fallback mode keeps a safe flag only).
- A global **ErrorBoundary** prevents blank white screens.
- **School-Connect IDs are validated** (format + role + known directory) before
  linking/enrolling, so a random ID is rejected.

## Secrets / git hygiene
- `.env` and all `.env.*` variants are **git-ignored**; only `.env.example` is
  committed (with empty values).
- Never commit a Supabase **service_role** key or any AI provider key. The browser
  only ever sees the **anon** key.

## Database (Supabase) & Row Level Security
- Every table has **RLS enabled**.
- Migrations `003`–`096` tighten the original permissive demo policies: user-owned
  tables only expose a user's own rows (`auth.uid()`), staff are scoped to their
  institution, chat inserts require membership, and shared content (tests,
  questions, syllabus) stays readable but write-restricted.
- **The demo school writes nothing.** Its dataset lives in the browser
  (`src/lib/demoLocalStore.ts`); it never inserts into these tables, so a demo
  visitor cannot see or create real rows.
- **Database-linter status (2026-09-08):** migrations `015`/`016` close the
  security-advisor findings (search_path-pinned trigger function, always-true
  write policies on shared tables, public-bucket listing, SECURITY DEFINER
  grants, `questions_safe` view privileges). Migration `017` rewrites every RLS
  policy to read the caller via `(select auth.uid())` — an InitPlan evaluated
  once per query, satisfying advisor lint 0003 — drops the duplicate bookmarks
  index (0009) and indexes the `created_by`/`updated_by` FK columns (0001).
- `toggle_message_reaction` intentionally remains `SECURITY DEFINER` with
  `EXECUTE` for `authenticated`: RLS only lets the message **sender** update a
  row, but any channel participant may toggle reactions. The function pins
  `search_path`, revokes PUBLIC/anon, verifies channel membership and only
  mutates `reactions`. The 0029 advisor finding for it is the "intentional"
  case — dismiss it in the dashboard for a zero-finding run.
- Leaked-password protection is an Auth **dashboard** setting (Authentication →
  Security) and should be enabled — it is not enforceable from SQL.

## Still to do before production
1. **Apply migrations 003–017 on the production project** (RLS tightening plus
   the linter fixes above; fresh projects can run the full
   `dashboard_setup.sql` instead).
2. **Require authentication** for all AI endpoints (add a server-side session check
   so the Gemini quota can't be abused anonymously).
3. **Real-time chat** and **file uploads** must use Supabase *Realtime* / *Storage*
   with per-channel RLS — not anonymous localStorage writes.
4. **Payments/billing** must be implemented server-side (Razorpay/Stripe) — never
   in the browser.
5. **Password policy**: enforce stronger requirements server-side (length,
   complexity) and add email verification / OTP for real signups.
6. **`service_role` / admin** operations must only run on the server with
   appropriate authorization checks — never in client code.

## Report a vulnerability
Do not open a public issue with details of a live bug. Contact the repository
owner privately.

---

## 2026-09-08 notes (branch `arena/01a0815d-school-connect-4`)

Earlier posture notes still apply. Today hardened:

- **Password change** requires current-password proof (`verifyCurrentUserPassword`,
  same check as account deletion) — an unlocked session alone can't rotate it.
- **Parent linking:** the blind direct-link path (`linkChildById`, validated
  only against demo directories) is deleted; verified request→student-accept
  is the only flow, and unknown child codes 404 server-side.
- **Marking scheme** travels with test submits but is clamped 0–10 server-side;
  correctness still derives only from the server-held answer key.
- **No fake presence/activity** is shown to real users (replies, attendance,
  percentiles) — removes social-engineering surface where scripted content
  could impersonate staff/family.

---

## 2026-12-03 security-audit hardening (Run 1 + Run 2)

Embedded the `security-audit` skill at `.agents/skills/security-audit/SKILL.md`
(plus `AGENTS.md`, `CLAUDE.md`, `.github/copilot-instructions.md`, and
`npm run check:security`) and remediated 16 confirmed vulnerabilities:

- **Local auth & sessions:** `createAccount` never overwrites existing password
  hashes/salts/roles; `/api/auth/local/signup` rejects passwordless/duplicate
  emails; `/api/auth/local/session` enforces refresh token revocation,
  user-invalidation cutoffs, soft-delete checks, token rotation, and blocks
  admin/passworded device adoption.
- **Reset permits & Firebase bridge:** `/api/auth/verify-otp` →
  `/api/auth/reset-password` requires a SHA-256-hashed 32-byte `resetToken`
  (`crypto.timingSafeEqual`); `/api/auth/phone-session` enforces
  `sign_in_provider === 'phone'` + E.164 format; `/api/auth/google-session` &
  `verifyFirebaseIdToken` require `email_verified === true`.
- **Monetization & BYOK secrets:** `GET /api/monetization/config` redacts
  plaintext Gemini keys and scopes licenses/analytics by caller role/school;
  campus/community BYOK keys resolve strictly server-side; non-admin license,
  analytics, and community-key writes cannot self-escalate or tamper across
  donors.
- **Payments & replay protection:** Store & plan Razorpay verification requires
  `captured` status, `INR` currency, order-to-user/plan binding, and single-use
  redemption (`409 payment_already_used`), backed by migration
  `20261204000000_unique_gateway_payment_ids.sql`.
- **Exam & answer-key embargoes:** `POST /api/pyq/check` is scoped strictly to
  public non-embargoed PYQs; `loadScorablePaper()` enforces `scheduled_at`
  embargoes on both standard test submit (`409 PAPER_LOCKED`) and custom drills.
- **Storage, proxies, CSRF, headers & tenant guards:** Private uploads verify
  ownership or channel-message attachment (`15 min` private / `1 hr` upload &
  branding TTLs); NCERT proxy enforces port 443 and 25 MB cap; `vercel.json`
  enforces `X-Frame-Options: DENY` and `frame-ancestors 'none'`; cookie CSRF &
  GDPR soft-delete re-auth enforced by default; global exam/class catalogs
  locked to platform admins (`20261204000001_lock_global_catalog_to_platform_admin.sql`);
  designation changes fail closed and faculty links require teacher consent.


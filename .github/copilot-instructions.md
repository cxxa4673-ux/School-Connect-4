# GitHub Copilot Instructions — School-Connect

Follow `CLAUDE.md`, `AGENTS.md`, and the embedded security skill at
`.agents/skills/security-audit/SKILL.md` whenever generating or editing code.

## Non-Negotiable Security Rules
- **Auth & Sessions:** Never overwrite existing password hashes or roles in account
  creation/sync. Enforce token revocation, user invalidation cutoffs, soft-delete
  checks, and hashed high-entropy permits (`crypto.timingSafeEqual`) for OTP reset
  and account deletion. Verify Firebase `sign_in_provider` and `email_verified === true`.
- **Authorization & Tenancy:** Every `service_role` (`getSupabaseRest()`) read/write
  must verify caller ownership, role, or institution scope and fail closed on missing
  tenant IDs. Global catalogs (`exam_options`, `class_options`) are platform-admin only.
- **No Secrets to Browser:** Never expose server keys, `schoolByokGeminiKey`, or
  `communityByokKeys[*].key` in API responses or `VITE_*` variables.
- **Payments:** Require `captured` status + `INR` currency + server-side pricing +
  order-to-user binding + single-use replay rejection (`409 payment_already_used`).
- **Exam Security:** Block answer-key access for private, institutional, or future
  `scheduled_at` tests across `/api/pyq/check` and `/api/tests/:testId/submit`.
- **Uploads, CSRF, Headers & Proxies:** Verify channel-message attachment before
  signing private objects (short TTLs only). Keep CSRF enforcement on all cookie
  mutations, step-up re-auth on destructive account routes, `frame-ancestors 'none'`,
  `X-Frame-Options: DENY`, and HTTPS-443 + byte-cap limits on outbound proxies.
- **Additive SQL:** Migrations in `supabase/migrations/` must be additive and folded
  into `supabase/dashboard_setup.sql` (`npm run sync:setup-sql`).

Run `npm run check:security` and `npm run check:schema` before finalizing backend or
schema edits.

# AGENTS.md — AI Coding Agent Rules for School-Connect

Read `CLAUDE.md` for full architecture, schema compatibility, deployment identity,
and UI conventions. This file pins the **mandatory security-first coding discipline**
for every AI agent (Arena, Claude Code, Codex, Cursor, Copilot, Windsurf, etc.).

## Embedded Security Skill (`security-audit`)

The `security-audit` skill is installed in this repository at:
- `.agents/skills/security-audit/SKILL.md` (canonical)
- `.claude/skills/security-audit/SKILL.md`
- `agent/skills/security-audit/SKILL.md`

**Apply it proactively whenever writing or modifying code** — especially for any
touch to `server.ts`, `src/server/**`, `src/services/**`, `supabase/migrations/**`,
`vercel.json`, `firestore.rules`, or `storage.rules`.

## Mandatory Security Checklist While Coding

1. **Auth & Session Safety:** Never overwrite existing password hashes/salts/roles
   during signup or sync. Enforce revocation (`isRevoked`), user invalidation
   cutoffs (`issuedBeforeInvalidation`), soft-delete checks, and refresh rotation.
   Bind multi-step auth permits (OTP reset, account deletion) to high-entropy
   hashed tokens compared with `crypto.timingSafeEqual`. Verify Firebase
   `sign_in_provider`, E.164 phone numbers, and `email_verified === true`.
2. **Fail-Closed Authorization & Tenant Isolation:** Every `service_role`
   (`getSupabaseRest()`) query MUST have an explicit caller ownership, role, or
   institution-match check. Never let `institution_admin` write platform-global
   catalogs (`exam_options`, `class_options`), self-escalate licenses/analytics,
   or forcibly link unconsented independent teachers/students.
3. **Zero Secret Leakage:** Never ship `GEMINI_API_KEY`, `GROQ_API_KEY`,
   `SUPABASE_SERVICE_ROLE_KEY`, `schoolByokGeminiKey`, or `communityByokKeys`
   to browser clients. Resolve campus/community BYOK keys server-side only.
4. **Payment & Ledger Integrity:** Require Razorpay `status === 'captured'` and
   `currency === 'INR'`, verify server-computed price, bind orders to
   `{ userId, planId, kind }`, and block replay (`409 payment_already_used` +
   unique DB constraints).
5. **Exam & Answer-Key Embargo:** Never return answer keys or explanations for
   private, institutional, or future `scheduled_at` embargoed tests from
   `/api/pyq/check`, `/api/tests/:testId/start`, or `/api/tests/:testId/submit`.
6. **Uploads, Proxies, CSRF & Headers:** Verify object ownership or channel
   message attachment before signing private storage URLs (short TTLs only:
   15 min private / 60 min upload & branding). Enforce HTTPS port 443 and byte
   caps on outbound proxies. Keep CSRF enforcement on all cookie mutations,
   step-up re-auth on destructive account endpoints, `X-Frame-Options: DENY`,
   and `frame-ancestors 'none'`.
7. **Additive Migrations Only:** Never drop/rename/narrow columns or tables used
   by released tags; fold every new migration into `supabase/dashboard_setup.sql`
   and run `npm run sync:setup-sql`.

## Required Verification Gates Before Finishing

```bash
npm run check:security         # Security regression suite
npm run check:schema           # Additive migrations + dashboard_setup.sql sync
npm run typecheck              # TypeScript check
npm run check:commit-identity  # Vercel Hobby author check before pushing
```

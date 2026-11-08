# Contributing Guide (`School-Connect-4`)

Welcome! Every pull request in `School-Connect-4` is guarded by automated TypeScript, schema-convergence, RLS, security, and design checks so production stays rock-solid.

---

## 1. Local Setup

```bash
# 1. Requires Node.js >= 20 (see .nvmrc)
npm ci

# 2. Configure local environment (works out-of-the-box in local storage mode too)
cp .env.example .env.local

# 3. Start full-stack dev server (Express API + Vite HMR on port 3000)
npm run dev
```

---

## 2. Non-Negotiable Engineering Rules

1. **Additive-Only SQL (`npm run check:schema`)**:
   - Never drop tables, columns, or types (`scripts/check-additive-sql.mjs`).
   - Never emit `auth.*` DDL (`scripts/check-auth-schema-ddl.mjs`) or attach auto-profile triggers to `auth.users`.
   - Every new migration in `supabase/migrations/` MUST also be folded into `supabase/dashboard_setup.sql`, followed by `npm run sync:setup-sql`, and paired with a `supabase/rollbacks/<timestamp>_<name>.rollback.sql` file.
   - Wrap `auth.uid()` inside `(SELECT auth.uid())` in RLS policies so PostgreSQL evaluates it as an `InitPlan` once per statement (`0` `auth_rls_initplan` warnings).
2. **Backend Route Hardening**:
   - Every new Express route in `server.ts` must attach a dedicated rate limiter and/or `requireAppAuth` / `requireAdminAuth` (`src/server/__tests__/routeHardening.test.ts`).
   - Never leak stack traces, env var names, or vendor internals in user-visible error messages (`src/lib/__tests__/devTextHidden.test.tsx`).
3. **Browser Storage Privacy (`browserKeyPolicy.test.ts`)**:
   - Classify any new `sc_*` key in `src/lib/__tests__/browserKeyPolicy.test.ts` as either `DEVICE_WIDE` (zero personal data) or `PER_ACCOUNT` (user-scoped via `src/lib/accountScopedStorage.ts`).

---

## 3. Pre-PR Verification Checklist

Run these sequentially before opening a PR:

```bash
npm run typecheck
npm run check:schema
npm run check:design
npm run check:buttons
npm run check:demo-purge
npm run build:vercel
npm test
```

Use [Conventional Commits](https://www.conventionalcommits.org/) (`feat(auth): ...`, `fix(db): ...`, `docs(ops): ...`) and ensure `npm run check:commit-identity` passes before pushing.

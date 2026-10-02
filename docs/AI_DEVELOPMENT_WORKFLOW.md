# AI-assisted development workflow

This project uses a conservative, review-friendly workflow for AI-assisted changes. It is intentionally aligned with the existing project rules and the Ponytail principles: understand first, make the smallest safe change, and never trade security or correctness for speed.

## The 16 phases

1. **Understand the project** — read `CLAUDE.md`, architecture/security docs, inspect the affected feature, roles, services, routes, migrations, and tests before editing.
2. **Apply the working principles** — prefer existing abstractions, avoid speculative rewrites and new dependencies, and keep changes small and explainable. Project security and database rules always take priority.
3. **Define acceptance criteria** — record success, loading, empty, error, offline, Supabase, responsive, role, and backward-compatibility behavior before implementation.
4. **Implement minimally** — preserve public contracts and existing behavior; keep transport in services, shared state in context, and views/components in their established locations.
5. **Protect database compatibility** — keep migrations, `dashboard_setup.sql`, `TABLE_MAP`, writable columns, RLS, and setup checks synchronized. Never alter the hosted `auth` schema.
6. **Review security** — check authentication, authorization, tenant/role scoping, validation, uploads, rate limits, secret handling, error redaction, and browser exposure.
7. **Review UI/UX** — verify loading, empty, error, disabled, long-content, keyboard, screen-reader, touch, mobile, and desktop behavior.
8. **Test behavior** — add or update focused unit, component, integration, negative, boundary, and regression tests for the changed behavior.
9. **Keep code human-readable** — use meaningful names, small responsibilities, explicit types, limited nesting, no dead code, and comments explaining only important reasons.
10. **Check performance** — inspect imports, re-renders, duplicate requests, list rendering, file sizes, lazy loading, and build chunk warnings without starting unrelated refactors.
11. **Review dependencies** — reuse installed packages where possible; check compatibility, license, maintenance, bundle impact, and advisories before adding or updating one.
12. **Run verification commands** — run type-check, relevant tests, production build, design/button audits, schema/migration checks, and feature-specific checks.
13. **Run manual smoke checks** — exercise the relevant role flows, auth, refresh, error/retry, mobile layout, API health, and local/Supabase modes where credentials are available.
14. **Review the diff** — inspect status, stat, full diff, generated files, secrets, accidental edits, file truncation, signatures, and unrelated formatting changes.
15. **Document the change** — explain what changed, why, affected files, tests, security/database impact, manual steps, limitations, and reviewer checks.
16. **Deliver safely** — report actual pass/fail/blocked results and remaining risks. Never claim an environment-dependent check passed when it was not run.

## Required verification baseline

```bash
npm run lint
npm test
npm run build
npm run check:design
npm run check:buttons
npm run check:schema
npm run check:chat
npm audit --omit=dev
```

Feature-specific commands from `package.json` should be added when applicable. A skipped command must be reported as skipped with the reason.

## Non-negotiable safety rules

- Do not expose `GEMINI_API_KEY` or Supabase `service_role` to the browser.
- Do not call Supabase directly from components; use the existing service layer.
- Do not rewrite working files without a concrete requirement.
- Do not force-update dependencies or migrations blindly.
- Do not claim a test, deployment, chat delivery, or manual flow was verified without running it.
- Preserve existing role boundaries, API contracts, and local/Supabase operating modes.

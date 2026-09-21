# FIX — Supabase Preview check: `must be owner of table users` (auth.users)

**Date** 2026-09-20 · **Branch** `arena/01a0bdae-school-connect-4`
**Check** `Supabase Preview` run [106039782455](https://github.com/cxxa4673-ux/School-Connect-4/runs/106039782455)
**Commit** `2ecadb8` (merge of PR #88, *Show account role in the Supabase dashboard Users list*)
**Files** `supabase/migrations/20260920120000_dashboard_user_roles.sql` (rewritten, was
`20260920120000_auth_users_role_column.sql`), `supabase/dashboard_setup.sql` + the regenerated
`public/` setup copies, `scripts/check-auth-schema-ddl.mjs`,
`scripts/check-user-roles-migration.mjs`

## Symptom

PR #88's migration died in 7 s, at the very first statement, on the hosted platform:

```
ERROR: must be owner of table users (SQLSTATE 42501)
At statement: 0
ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'student';
```

Everything else in the check suite was green (Vercel deployed), and the same SQL had passed a
scratch-engine verification, because that engine ran as a **superuser**.

## Root cause — the platform's ownership model, not a bug in our SQL

| | owner of `auth.users` | runner role | runner is superuser | `ALTER TABLE auth.users` |
|---|---|---|---|---|
| **Hosted Supabase** (production + every preview branch fork) | `supabase_auth_admin` | `postgres` | **no** | ✖ 42501 |
| **Local `supabase start` / scratch PGlite** | `supabase_admin` / whoever created it | `postgres` | yes | ✔ |

`ALTER TABLE`, `ADD CONSTRAINT`, `COMMENT ON`, `CREATE INDEX`, `GRANT`/`REVOKE` and
`CREATE TRIGGER` all require **ownership** of the table. On hosted Supabase:

* `auth.users` belongs to `supabase_auth_admin`, and migrations and the SQL editor both connect
  as `postgres`;
* `GRANT supabase_auth_admin TO postgres` is refused — *"role memberships are reserved, only
  superusers can grant them"*;
* the auth schema is deliberately restricted, because GoTrue depends on its exact shape.

So there is **no supported way** to add a column to `auth.users` from a migration. A preview
branch is a fork of production, so it inherits the same ownership — the failure is not
environment-specific, it is every branch and every merge forever.

The second-order risk was worse than the CI failure: had the column and its `BEFORE INSERT`
trigger split across environments (present locally, absent on hosted), the trigger body's
`NEW.role` would have failed at **runtime on every sign-up**. The file rolled back at
statement 0 instead, so nothing anywhere is half-applied — the migration was never recorded in
`supabase_migrations.schema_migrations`, which is also why the fix is an in-place rewrite of
version `20260920120000` rather than a follow-up file: the platform will keep retrying the
original until that version succeeds.

## What replaced it

The goal was *"see each account's role in the Supabase dashboard"*. Two supported primitives
cover it:

1. **`public.user_roles`** — a `security_invoker` view over `public.profiles`
   (`id, name, email, role, account_type, school_connect_id, standard_class, target_exam,
   institution_id, institution_name, created_at`). The dashboard lists it under
   **Table Editor → public → Views → user_roles**, so it is sortable and filterable like a
   table, and the SQL editor can query it directly.
   * `security_invoker` (not definer): it runs with the querying role's own grants + RLS, so it
     can never widen what `profiles` allows, and advisor rule `0010_security_definer_view` stays
     quiet — same reasoning as `20260912100002_questions_safe_security_invoker.sql`.
   * The `REVOKE`s are load-bearing: Supabase's default privileges `GRANT ALL` on every new
     public relation to `anon` + `authenticated`, and this view carries **every account's
     email** — the column migration 018 keeps out of every cross-row client read. Only the
     owner and `service_role` keep `SELECT`.
   * Known limitation, stated in the migration header: an account that signed up but never
     wrote a `profiles` row has no role row yet, so it is not in the view. It appears on its
     next sign-in, and 027's diagnostics `NOTICE` counts them.
2. **`auth.users.raw_user_meta_data->>'role'`** — already written at sign-up by
   `src/services/authService.ts` (`options.data.role`), visible per account under
   **Authentication → Users → \<user\> → User metadata**. It is a GoTrue-managed column, so it
   needs no DDL from us.

`public.profiles.role` remains the single source of truth; 016 `lock_profile_role` and 018's
role gate are untouched, so `institution_admin` is still never self-servable.

**Changing a role** stays an operator action:

```sql
UPDATE public.profiles SET role = 'teacher' WHERE id = '<uid>';
```

The migration also **cleans up** after the previous version of itself (auth.users column,
`trg_user_role_from_metadata`, `trg_sync_user_role_from_profile`, and the two helper functions)
for any engine where a superuser runner did apply it. Every `auth.*` attempt there is inside a
`DO` block that catches `insufficient_privilege` and downgrades to a `WARNING`, so the cleanup
can never fail a run — which is the shape that made the original fatal.

## Guards added so this cannot repeat

| Command | What it does |
|---|---|
| `npm run check:auth-schema` | Scans all 44 `supabase/**/*.sql` files for owner-only auth-schema DDL (`ALTER TABLE auth.*`, `CREATE/DROP TRIGGER … ON auth.*`, `COMMENT ON auth.*`, `GRANT/REVOKE … ON auth.*`, `CREATE … auth.*`, views over `auth.*`) and exits 1. Comments and dollar-quoted bodies are stripped first, so a *guarded* `DO` block and `REFERENCES auth.users(id)` FKs (010) are not flagged. Wired into `npm run check:schema`. |
| `npm run test:user-roles-db` | Applies the migration on a real in-memory PostgreSQL (PGlite) built to the **hosted privilege shape** — `app_postgres` (non-superuser, owns `public.*`, read-only on `auth.users`), `auth_owner` (owns `auth.users`), `anon`, `authenticated`, `service_role`. 18 assertions. |

The harness first *reproduces* the platform error (`ALTER TABLE auth.users` as `app_postgres` →
42501), which is what makes the rest of it meaningful: a superuser engine cannot see this class
of bug at all. It then covers clean apply, idempotent re-apply, the leftover-cleanup path on a
non-owner engine (must warn, not fail), the cleanup path on an owner engine (must actually
drop), and the grant matrix (operator + `service_role` read it; `anon`/`authenticated` cannot).

## Verification

```
node scripts/check-user-roles-migration.mjs   → 18/18 PASS (real PostgreSQL engine, PGlite 18.3)
npm run check:schema                          → drift clean · auth-schema guard clean · setup copies in sync
npm run lint   (tsc --noEmit)                 → exit 0
npx vitest run                                → 1580 passed (144 files)
```

`public/dashboard_setup.sql` and `public/setup_part4.sql` were regenerated with
`node scripts/sync-setup-sql.mjs` — the in-app setup page must not hand out the version that
fails in the SQL editor either, since that runs as `postgres` too.

## Note for future agents

Never put DDL for the `auth` schema in a migration. Reading `auth.users` inside a `DO` block
that catches `insufficient_privilege` is fine (027 does it); altering it is not, and the
failure only shows up on the platform, never on a scratch engine.

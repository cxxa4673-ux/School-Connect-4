# Full-Stack Security Scan — 2026-09-09

Scope: independent scan of `arena/01a0856c-school-connect-4` (tip `7699c43`),
**not** a re-run of the prior fix list. Layers covered: DB/RLS migrations →
Express server → React client → env/secrets → deps.

Baseline re-confirmed: `tsc --noEmit` 0 errors · `vitest run` 490/490.

---

## 🔴 HIGH — New finding (the prior H3 fix only covered logged-out users)

### 1. Any signed-in user can dump the whole `profiles` table (email + phone + PII)

**Why it’s still open.** The 2026-09-08 H3 fix (migration `016`, lines 160–166)
only locked down the **anon** role:

```sql
REVOKE ALL ON profiles FROM anon;
GRANT SELECT (id, school_connect_id, name, role, avatar, standard_class, institution_name)
  ON profiles TO anon;
```

But the base migration still owns the **only SELECT policy** on `profiles`, and it
targets **both** anon and authenticated with `USING (true)`, and it is **never
dropped** by any later migration:

- `20260826112805_create_school_connect_tables.sql:59`
  `CREATE POLICY "anon_select_profiles" ON profiles FOR SELECT TO anon, authenticated USING (true);`
- `grep DROP POLICY … anon_select_profiles` → dropped only inside the base file
  itself (two redundant lines before the re-create). No migration after it drops it.

Column access: 016 revoked nothing from `authenticated`. Supabase default
privileges leave `authenticated` with SELECT on **every** column, so an
authenticated client reads the full row — `email`, `phone`, `city`, `bio`,
`qualifications`, `blood_group`, `linked_child_ids`, `enrolled_batches`, the
`*_child_requests` JSON arrays, etc.

**Result:** with the (public) anon key + any user’s own bearer token, a direct
PostgREST call `profiles?select=email,phone,linked_child_ids` returns every
account’s contact + personal fields. The 016 comment (“authenticated users keep
full-row SELECT — link/mirror flows need it”) is a misjudgment — the client only
needs the directory columns of other users, not their email/phone:

- `src/services/dataService.ts:~285` — looks up a peer by school_connect_id and
  selects only `id, name, role, avatar, standard_class, institution_name`.
- `src/services/authService.ts:1219` — reads **own** row only (`eq('id', userId)`).

**Severity:** High — PII disclosure of the entire user base to any authenticated
student. This is the authenticated half of the exact “H3 — profiles dump” issue
that was declared fixed.

**Fix (recommended migration, replaces the all-rows policy with three scoped ones):**
```sql
-- 018_profiles_scoped_select.sql (draft — NOT applied by this scan)
DROP POLICY IF EXISTS "anon_select_profiles" ON profiles;
DROP POLICY IF EXISTS "profile_select_own"      ON profiles;
DROP POLICY IF EXISTS "profile_select_dir"      ON profiles;
DROP POLICY IF EXISTS "profile_select_staff"    ON profiles;

-- Owner: full row (profile modal, edit prefill)
CREATE POLICY "profile_select_own" ON profiles FOR SELECT TO authenticated
  USING (id = (select auth.uid())::text);

-- Directory: everyone (anon + authenticated) sees directory columns only.
-- Row visibility stays wide; column GRANTs are the actual gate (mirror the 016 anon pattern).
CREATE POLICY "profile_select_dir" ON profiles FOR SELECT TO anon, authenticated
  USING (true);

REVOKE SELECT ON profiles FROM authenticated;            -- clear full-col read
GRANT SELECT (id, school_connect_id, name, role, avatar, standard_class,
              institution_name, institution_id, linked_child_ids)
  ON profiles TO anon, authenticated;

-- Staff/parent cross-row reads the app truly needs (batch rosters, mirror):
-- optionally a scoped policy granting fuller columns only to teacher/institution_admin
-- whose institution_id matches, and to parents via linked_child_ids.
GRANT SELECT ON profiles TO service_role;                 -- backend admin paths unaffected
```
(Concretely: anon keeps directory cols; authenticated keeps directory cols +
`linked_child_ids`; full rows are owner-only or staff-institution-scoped.)

---

## 🟠 MEDIUM

### 2. `/api/data/:collection` — institution-admin full, cross-tenant, unscoped dump
`server.ts:4389` requires `institution_admin`, then `data.service.ts` selects
`*` through the **service-role** client on whitelisted tables (incl. `profiles`,
`questions` [answer keys], `test_attempts`, `audit_logs`). There is **no
per-institution scoping** and no column projection:
- any institution admin (a per-coaching-centre login, not a platform super-admin)
  can read **every** institution’s students’ PII, all answer keys, everyone’s
  attempts, and the full audit log.
- Role gating is the *only* control; a compromised/low-trust admin role == full DB.

The 2026-09-08 C1 fix narrowed the door from “any user” to “any institution_admin”
but left it unscoped. Acceptable only if `institution_admin` is intended as a
trusted platform operator; otherwise scope by `institution_id` and project
columns (directory cols for profiles, drop answer columns unless explicitly
admin). Flagged for a decision, not auto-changed.

### 3. Shared cache key on `/api/data/:collection` omits caller identity
`data.service.ts`: `cacheKey = data:${collection}:${page}:${limit}:${sort}` — no
caller/user. Rows fetched for one admin are served to the next admin from the
10 s cache. Low impact today (admin-only, same data), but it is cross-user
caching of sensitive data; fold `user.id` into the key.

---

## 🟡 LOW

### 4. Marketplace `item.url` has no scheme allow-list at write time
`StudentMarketplaceView.tsx:151` renders a seller-authored `item.url` in an
`<a href target="_blank" rel="noreferrer">`. `target="_blank"` + `noreferrer`
means a `javascript:`/`data:` value does not execute in modern browsers, so this
is low — but the write path never validates the scheme. Recommend allowing only
`http:`/`https:` (and Supabase/Firebase signed URLs) when an item is created.

### 5. `send-login-otp` / `verify-login-otp` have no dedicated Express limiter
Only the generic 60/min/IP `/api/` limiter applies. Mitigations exist
(per-identifier 30 s cooldown in-handler; OTP attempt budget in `consumeOtp`;
shared store), so brute-force is bounded — noting it as hardening: add a strict
per-IP/per-identifier limiter on the two OTP routes to make enumeration/sending
costlier and consistent with the shared-limit pattern used elsewhere.

### 6. Client-side session in localStorage (acknowledged design trade-off)
The Supabase JWT lives in localStorage (supabase-js default), so any XSS reads a
live session. Mitigations in place: CSP (prod), helmet, no raw HTML sinks,
KaTeX rendering HTML-safe, avatar URL scheme-checked, markdown rendered as React
text (auto-escaped), no `eval`/`new Function`, sole `execFile` uses an argv array
(no shell interpolation). Recommend an httpOnly SameSite cookie via a
token-relay endpoint as a longer-term hardening item; not a blocker.

---

## ✅ Verified solid (no action)

- **AuthN**: `requireAuth` enforces Bearer; `resolveSupabaseUser` verifies the
  JWT against GoTrue and rejects when unconfigured. Firebase ID tokens verified
  (signature/iss/aud). No dummy/derivable passwords; service-role never ships to
  the client (`src/supabaseClient.ts`/`config.ts` guards).
- **C2/C3** role-immutability trigger + scoped test/question/syllabus writes (016) — confirmed.
- **H1/H2** submit/PYQ: auth + limiter, key read server-side only, DB marking scheme, overtime flag.
- **H4** parent-link: caller-bound request/respond + crypto request ids.
- **H5/H7** attempt-scoped RLS; message INSERT membership-gated + sender stamped.
- **Server** CORS allow-list, helmet/CSP, correlation IDs, error handler without
  internals leak, no eval, sanitised upload filename/path, signed-URL renewal
  owner/member-checked, `.env*` excluded from `/download`, download gated by two
  flags, `/api/dev-login` prod-gated.
- **Rate limiting** mostly on the shared Redis-backed store (works serverless).
- **Secrets**: no committed service-role keys; `.env.example` holds placeholders;
  `VITE_*` are public by design.

---

## ⚠️ Environment / deploy (operator, not code)
Same three as before — apply migrations `016`+`017` (all four files), set
`REDIS_URL` (+ `ioredis`) on serverless, make the `uploads` bucket PRIVATE.

---

## Summary
| # | Sev | Layer | Finding | Status |
|---|-----|-------|---------|--------|
| 1 | **High** | DB/RLS | authenticated full `profiles` read (H3 anon-only fix) | **fixed — 018 migration + client RPC hydration** |
| 2 | Medium | Server | `/api/data/:collection` cross-tenant admin dump | **fixed — endpoint removed (no in-app caller)** |
| 3 | Low | Server | data cache key not caller-scoped | **fixed — moot (endpoint removed in #2)** |
| 4 | Low | Client | marketplace URL scheme not validated at write | **fixed — http(s) allow-list at write + render** |
| 5 | Low | Server | OTP routes: no dedicated limiter | **fixed — dedicated send/verify limiters** |
| 6 | Low | Client | localStorage session (accepted trade-off) | longer-term (unchanged) |

## Resolution notes (2026-09-09)
- **#1** — apply migration `018` (untracked here): replaces the over-broad
  `anon_select_profiles USING (true)` SELECT policy with a directory policy +
  column GRANTs (directory columns only for anon/authenticated), adds the
  SECURITY DEFINER `get_my_profile()` own-row RPC, and hardens the role gate on
  INSERT. `authService.ensureProfile` now hydrates the own full row through
  `get_my_profile()` (with a pre-018 `select('*')` fallback) so signed-in users
  keep their own private fields while losing cross-row PII reads. Verified 9/9
  in PGlite (Postgres 18.3).
- **#2/#3** — `/api/data/:collection` and its service/controller layer were
  **removed**: it read every whitelisted table through the service-role client
  (bypassing RLS + column grants) with no per-institution scoping, the frontend
  never calls it, and the schema does not cleanly carry `institution_id` on the
  tables it exposes. `GET /api/admin/overview` (bounded counts) remains for
  admins; real admin reads flow through the RLS-scoped client dataService. A
  future admin console needing paged reads should add scoped, column-safe
  per-collection endpoints instead.
- **#4** — `lib/validate` gained `isSafeExternalUrl`/`safeExternalUrl`
  (http/https only, optional empty); `validateMarketplaceItem` now validates
  `url`; `TeacherDashboard.handleAddResource` passes the URL through it; the
  library render guard in `StudentMarketplaceView` drops non-web links.
- **#5** — dedicated `loginOtpSendLimiter`/`loginOtpVerifyLimiter` (shared
  store, keyed IP + normalised identifier) added to `/api/auth/send-login-otp`
  and `/api/auth/verify-login-otp`.

**Gates re-run after the above: `tsc --noEmit` 0 errors · `vitest run`
494/494 (490 baseline + 4 new #4 tests).**

Recommendation: apply migration **018** (finding #1) first — it is the item that
reopens a PII dump equivalent to the H3/C1 class the project already committed
to closing. Operator deploy steps unchanged: apply `016`+`017`+`018` (all seven
files), set `REDIS_URL` on serverless, make the `uploads` bucket PRIVATE.

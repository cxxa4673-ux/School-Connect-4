# Deep Audit — Full Problem List (2026-09-08)

Line-by-line audit: database (migrations/RLS) → backend (server.ts, src/server)
→ frontend (src/*) → client↔server contracts. **Report only — nothing fixed.**
Standing pipeline (#1–#34) re-verified intact; this is the NEW list.

Counts: **3 Critical + 7 High + 16 Medium + 10 Low = 36 problems.**

---

## CRITICAL

**C1 — `/api/data/:collection` is an unauthenticated-IDOR data dump (service-role, unscoped).**
Any logged-in user (even a student) can paginate `questions` **with answer
columns**, `profiles` (all PII), `test_attempts` (everyone's scores),
`audit_logs`. Service-role client bypasses all RLS + 004 column GRANTs; no role
check, no user scoping. The frontend never calls it — pure liability.
Evidence: `src/server/features/data/data.service.ts` (ALLOWED_TABLES +
`select('*')`), route `server.ts:~2066` (auth-only, no role check).

**C2 — Privilege escalation: any user can make themselves teacher/admin.**
`profile_update_own` lets owners UPDATE every column incl. `role`, and trigger
`set_default_profile_role()` only forces the value into the valid *set* — so
`role='teacher'`/`'institution_admin'` sticks. Unlocks question-bank write
(C3/H7 policies), all-audit-log reads, admin UI + admin API paths keyed off
`profiles.role`. Evidence: `supabase/migrations/005_close_remaining_anon_holes.sql:60-90`.

**C3 — Tests / syllabus / question-deletes are writable by ANY authenticated user.**
005 closed only questions INSERT/UPDATE + anon holes. Still `USING/WITH CHECK
(true)` for authenticated: `test_write_auth`, `test_delete_auth`,
`question_delete_auth`, syllabus write+delete. Any student can edit/delete every
test, delete any question, wipe the syllabus. Evidence: `003_tighten_rls.sql`
(test/syllabus/question-delete policies); 005 replaces questions insert/update
only.

## HIGH

**H1 — `/api/submit` accepts the answer key (`correctAnswer`) from the client.**
Key travels to the browser and back; tampered keys forge scores.
Evidence: `server.ts` submit handler.

**H2 — Practice/PYQ check path exposes answer-key material without gating.**
(Recorded from this audit's contract pass; verify call-site before fixing.)

**H3 — Anonymous users can dump the entire `profiles` table (email + phone + IDs).**
`anon_select_profiles … USING (true)` was never dropped; 005:200 calls it
deliberate ("needed to link/mirror") — but it is a world-readable PII dump.

**H4 — Parent-link consent bypass.** `profiles.incoming_child_requests` holds
`Math.random`-based requestIds readable via H3; `/request` + `/respond` are
unauthenticated with self-asserted uids — an attacker can dump profiles and
accept a pending request *as the child*, forcing a link without consent.
Evidence: migration 015, parent-link routes in `server.ts`.

**H5 — Supabase mode: parent mirror + teacher analytics + institution stats are EMPTY.**
`filterScopedAttempts` assumes the client receives cross-user rows, but RLS
`attempt_own_select` (`user_id = auth.uid()`) returns only the caller's own
attempts. Parents see no child tests; teachers/admins see no student attempts.
Works in local/demo mode (on-device data) — which is why nobody noticed.
Evidence: `src/lib/userScope.ts:226`, `src/context/AppContext.tsx:1195-1230`,
`003_tighten_rls.sql` attempt policies.

**H6 — OTP on serverless is broken: `REDIS_URL` is not wired to the OTP store.**
OTP/permit stores are per-instance memory; serverless instances don't share them,
so codes verify only when the same instance serves both requests (flaky/unusable
in production).

**H7 — Any authenticated user can inject chat messages into ANY channel.**
`message_insert_own` checks only `sender_id`, not channel membership; `sender_name`
is free text → impersonation of teachers/admins in any channel incl.
institution channels. Evidence: 005 chat policies.

## MEDIUM

**M1 — Client-sent marking scheme:** `+marks`/`negativeMarks` accepted by `/submit`
(scheme comes from the browser).
**M2 — `require` crash:** dev + `REDIS_URL` set hits a bare `require` with no
`createRequire` shim (`server.ts:4028`).
**M3 — Unauthenticated AI quota burn:** `/api/ai/*` has no auth; anyone can drain
the Gemini quota / run up cost.
**M4 — Uploads are world-readable forever:** `/api/uploads` returns public
Supabase URLs (`/object/public/<userId>/…`, enumerable path); Firebase URL is
bare `?alt=media` with no download token (bucket must be fully public or 403s).
**M5 — Purchase endpoint = spam relay + HTML injection:** unauthenticated,
arbitrary email + unescaped `itemTitle`/price interpolated into an HTML receipt
from the legit sender. Evidence: `server.ts:3651`.
**M6 — Chat channel UPDATE has USING but no WITH CHECK:** members can rewrite
`participant_ids` (add/remove anyone).
**M7 — In-memory JobQueue:** queued emails vanish on serverless shutdown (receipts,
notifications silently lost).
**M8 — All tests readable by everyone, incl. drafts:** `anon_select_tests` +
no `isPublic`/visibility enforcement → any user (even logged-out) reads every
institution's tests; cross-institution metadata leak; unpublished drafts exposed.
**M9 — `check-verified` is an unthrottled enumeration oracle:** unauthenticated +
no rate limiter; reveals account-existence + verification status per email.
Evidence: `server.ts:2266`.
**M10 — Role-switch vs RLS identity mismatch:** admin "switch role" swaps to demo
preset ids while the Supabase JWT stays the admin's → writes fail RLS or
misattribute in Supabase mode. Evidence: `AppContext.tsx:1504`.
**M11 — `limit(1000)` + `select('*')`:** collections silently truncate past 1000
rows (bank/tests/attempts); heavy boot payloads. Evidence: `dataService.ts:275`.
**M12 — Whole question bank downloads to every client at boot** (bandwidth +
scraping; answers protected only by 004 column GRANTs). Evidence: `AppContext`
hydration + `fetchQuestionsSafe`.
**M13 — Exam countdown: hardcoded guessed 2027 dates** (go stale; show 0 forever
after the date) **+ UTC-parse off-by-one in IST** (`new Date('YYYY-MM-DD')` is
UTC midnight). Evidence: `src/components/layout/Navbar.tsx:71-75`.
**M14 — Audit log `actor_role` self-asserted:** insert policy checks only
`actor_id`; forged/privileged-looking audit entries possible.
**M15 — No server-side CBT timing enforcement:** `startedAt`/duration are
client-side; submit accepted at any time — time limits trivially bypassed.
**M16 — Silent fetch failures → fake-empty UI:** every `fetchCollection` error
becomes `[]`; users see "no data" when the backend actually failed
(diagnosability). Evidence: `dataService.ts`.

## LOW

**L1** — `.env.*` files included in the `/download` zip (secret-exfil footgun).
**L2** — `exam_options`/`class_options` open write to any authenticated user (vandalism).
**L3** — Realtime presence/broadcast world-readable to any authed client (global
online roster); presence keys self-asserted (cosmetic spoofing).
**L4** — Supabase-delivery reset path only checks non-empty password (provider path
uses `validatePassword`) — inconsistent policy. Evidence: `server.ts:2333-2335`.
**L5** — Stale `startsWith('Only PNG')` error check → wrong-filetype upload errors
fall through to 500.
**L6** — User emails written to server logs (PII in logs; `server.ts` reset/auth paths).
**L7** — Demo-login rate limit keyed by IP only + in-memory (shared WiFi blocked
together; ineffective on serverless).
**L8** — Local demo password hash = single-round salted SHA-256 (FNV1a-1000
fallback on plain http; `Math.random` salt fallback on ancient browsers) —
local-device-only, low. Evidence: `src/services/authService.ts:260-300`.
**L9** — `/api/auth/diagnostics` exposes an infra fingerprint (which providers are
configured) to anyone; rate-limited, values are booleans — low.
**L10** — All rate limiters + OTP/permit stores are in-memory per-instance → limits
and codes don't hold on serverless (brute-force window + flaky UX).

---

## Verified CLEAN (do not re-audit)

trust-proxy · `/download` prod gating · test_attempts/bookmarks/marketplace owner
RLS · delete-account token (Bearer + owned-contact + crypto-random single-use,
burn-before-wipe `server.ts:3395-3412`) · devOtp prod gating · postgres_changes
RLS filtering · Firebase ID-token verify (RS256 + iss + aud,
`src/server/firebaseAuth.ts`) · `/api/public-config` (public keys only) ·
`question_insert/update_staff` role-gating (bypassed only via C2) · audit
append-only (no update/delete) · App unauth gate → LoginPage · no committed
secrets/keys · `questionIds[]` (stale comment only) · `switchRole` gating
(demo/admin only).

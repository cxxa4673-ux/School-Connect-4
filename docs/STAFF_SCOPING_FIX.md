# Staff Institution Scoping — Fix (2026-09-10)

## What was wrong

The client-side record filters in `src/lib/userScope.ts` were **strictly looser than the
database** for staff roles. Four sites let a teacher or institution admin keep records that
belonged to a different school:

| Site | Old behaviour | Problem |
|---|---|---|
| `filterScopedAttempts` (teacher/admin) | `return !DEMO_USER_IDS.has(a.userId)` | "Any real student, from any school" |
| `filterScopedChannels` (teacher) | `ch.type === 'class_group' && user.institutionId` | Checked the teacher **has** a school, never **which** one |
| `filterScopedChannels` (admin) | Every non-demo channel | No school comparison at all |
| `getScopedQueryFilter('testAttempts', staff)` | `undefined` | Fetched **every** attempt row and leaned entirely on RLS |
| `filterScopedSyllabusRecords` (teacher/admin) | `!DEMO_USER_IDS.has(r.studentId)` | "Any real student, from any school" |

The database rule the client should have matched is `attempt_select_staff`
(`supabase/migrations/016_deep_audit_fixes.sql:189-202`): a staff member reads an attempt only
when the **author's school equals their own**.

## Real severity — not assumed, verified

In **Supabase mode** RLS already kept cross-school rows off the wire, so this was
**defense-in-depth**, not an active production leak. It became real under:

- local / demo storage mode (no RLS),
- a relaxed or rewritten policy,
- a future Realtime subscription (RLS applies, but payload shaping in the client did not),
- a cached offline bundle restored on next boot.

`src/lib/__tests__/staffScoping.test.ts` states this in its own header. The 7 tests covering it
were failing before this fix.

## The fix

### 1. Migration `supabase/migrations/021_staff_institution_scoping.sql`

Denormalises the owner's school onto the rows that need client-side comparison:

- Adds `institution_id text` to `test_attempts`, `chat_channels` and
  `student_syllabus_records`.
- Backfills: attempts and syllabus records from `profiles.institution_id` of the owning student;
  channels from `teacher_id` first, else `moderator_id`.
- Adds `stamp_attempt_institution()` / `stamp_channel_institution()` / `stamp_syllabus_institution()`
  with `BEFORE INSERT OR UPDATE` triggers so the column can never drift from the owner's school.
- Adds partial indexes `idx_test_attempts_institution` / `idx_chat_channels_institution` /
  `idx_student_syllabus_records_institution`.

Deliberately **not** `SECURITY DEFINER`, and it changes **no RLS policy** — the database rules
were already correct.

Syntax validated with the real Postgres grammar (`pgsql-parser` / libpg-query WASM), with a
deliberately malformed statement as a control to confirm the check discriminates.

> ⚠️ **CORRECTED 2026-09-17 — `stamp_channel_institution()` was broken.**
>
> That grammar check validated *syntax*, and the bug was not a syntax error. The channel
> stamper resolved the school with `profiles t FULL JOIN profiles m ON m.id =
> NEW.moderator_id` — inside plpgsql `NEW.moderator_id` is a parameter, so the `ON` clause
> named only one relation and the full outer join had **no joinable condition at all**.
> The first five channel writes on a project succeeded and stamped a moderator's channel
> with a random teacher's school (cartesian product — which defeats the scoping this very
> document describes); from the sixth, when plpgsql switches to a generic plan, every
> `chat_channels` write failed with
> `FULL JOIN is only supported with merge-joinable or hash-joinable join conditions` and
> pinned the `⚠️ Sync issue: chats` banner permanently.
>
> Fixed by **`supabase/migrations/030_fix_channel_institution_stamp.sql`** (two primary-key
> scalar sub-queries, plus a repair pass over rows already stamped wrong); 021 and 024 are
> corrected in place so a replay cannot reintroduce it. Full analysis, measurements and
> verification: **`docs/CHAT_SYNC_FULL_JOIN_FIX_2026-09-17.md`**. `stamp_attempt_institution()`
> and `stamp_syllabus_institution()` use a plain single-table `WHERE` and were never affected.

### 2. Client

- `src/types.ts` — `institutionId?: string` added to `TestAttempt`, `ChatChannel` and
  `StudentSyllabusProgress`.
- `src/services/dataService.ts` — `'institutionId'` added to the WRITEABLE lists for
  `testAttempts`, `channels` and `studentSyllabusRecords`.
- Write sites stamp the column: `CBTTestEngine.tsx` (both `fullAttempt` and `partialAttempt`),
  `StudyContext.tsx` (`class_group` channel creation).
- `src/lib/userScope.ts` — all five sites above now compare `institutionId` against the staff
  member's own, and **fail closed**:
  - staff member with no `institutionId` → sees nobody else's records;
  - a row with `undefined` `institutionId` → treated as not-mine, never as a wildcard.

Peer DMs (`AppContext.tsx`) intentionally stay **without** `institutionId` — a DM between two
students belongs to no school, so `NULL` is the correct value and both participants are already
matched by `participantIds`.

## ⚠️ Deployment ordering — read before you deploy

**Migration 021 and this client build must go out together.**

If the client runs against a project where 021 has **not** been applied:

- `institutionId` is `undefined` on every row → the fail-closed filters hide **all** staff data;
- `getScopedQueryFilter('testAttempts', staff)` returns `{ institution_id: … }` → PostgREST
  answers `PGRST204` (unknown column), and `fetchCollection` swallows that into `[]`.

So: **run `supabase/migrations/021_staff_institution_scoping.sql` on the live project first or in
the same deploy.** The migration is additive and idempotent (`IF NOT EXISTS`), safe to re-run.

## Verification

- `npm run lint` (`tsc --noEmit`) → exit 0
- `npx vitest run` → **56/56 files, 639/639 tests**
- `npm run build` → exit 0
- `supabase/migrations/021_staff_institution_scoping.sql` → parses under the real Postgres
  grammar (libpg-query), control case confirms the check discriminates

`src/lib/__tests__/staffScoping.test.ts` — 20 tests (was 14; 7 of the original 14 failed before
the first fix). `src/lib/__tests__/passwordProbe.test.ts` — 9 tests.

## Also fixed in this change: `verifyCurrentUserPassword()`

`src/services/authService.ts` answered "is this the current user's password?" by calling
`signInWithPassword` on the **app's** Supabase client — the one built with
`persistSession: true`. So every password check, from a modal that only wanted a yes/no:

1. overwrote the stored session (a second login for the same user),
2. rotated the refresh token, invalidating tokens held by other devices/tabs of the same account,
3. fired a `SIGNED_IN` event that every `onAuthStateChange` subscriber reacted to, triggering
   profile refetches.

It now checks the password on a throwaway client from the new
`createEphemeralAuthClient()` (`src/lib/supabase.ts`), built with `persistSession: false`,
`autoRefreshToken: false`, `detectSessionInUrl: false`. The one-shot session is revoked on the
way out so the account does not accumulate orphan refresh tokens, and a failed clean-up never
flips the verdict.

## Remaining known gap (deliberately not changed)

**`student_syllabus_records` RLS is owner-only.** `ssr_select_own` is
`USING (student_id = (select auth.uid())::text)` with **no staff policy**, so in Supabase mode a
teacher or admin receives **zero** rows for anyone else. The client filter's teacher branch is
therefore unreachable in production today, and the fix above is defense-in-depth for local/demo
storage, a relaxed policy and cached offline bundles.

The client filter clearly *intends* staff to see their own school's students, but enabling that
means **adding** an RLS policy — i.e. widening data access, which is a product decision and is
not made silently here. `getScopedQueryFilter('studentSyllabusRecords', staff)` is left
returning `undefined` for staff for the same reason: a server-side filter would gain nothing
while RLS returns no rows, and it would risk a `PGRST204` against a project without migration 021.

If staff *should* see their own school's syllabus progress, the missing piece is a policy
mirroring `attempt_select_staff` (migration 016) — the `institution_id` column this migration
adds is exactly what it would key on.

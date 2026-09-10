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

- Adds `institution_id text` to `test_attempts` and `chat_channels`.
- Backfills: attempts from `profiles.institution_id` of `user_id` (the author is the student);
  channels from `teacher_id` first, else `moderator_id`.
- Adds `stamp_attempt_institution()` / `stamp_channel_institution()` with
  `BEFORE INSERT OR UPDATE` triggers so the column can never drift from the owner's school.
- Adds partial indexes `idx_test_attempts_institution` / `idx_chat_channels_institution`.

Deliberately **not** `SECURITY DEFINER`, and it changes **no RLS policy** — the database rules
were already correct.

### 2. Client

- `src/types.ts` — `institutionId?: string` added to `TestAttempt` and `ChatChannel`.
- `src/services/dataService.ts` — `'institutionId'` added to the WRITEABLE lists for
  `testAttempts` and `channels`.
- Write sites stamp the column: `CBTTestEngine.tsx` (both `fullAttempt` and `partialAttempt`),
  `StudyContext.tsx` (`class_group` channel creation).
- `src/lib/userScope.ts` — all four sites above now compare `institutionId` against the staff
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

Executed against commit `37932b6`:

- `npm run lint` (`tsc --noEmit`) → exit 0
- `npx vitest run` → **55/55 files, 624/624 tests** (was 7 failed / 617 passed)
- `npm run build` → exit 0

## Known follow-ups (deliberately not done here)

1. **`filterScopedSyllabusRecords`** still carries the same tautological
   `!DEMO_USER_IDS.has(r.studentId)` pattern. Fixing it properly needs the same
   `institution_id` treatment on `StudentSyllabusProgress`, which has no such field today.
   No test covers it.
2. **`verifyCurrentUserPassword()`** (`src/services/authService.ts:1420`) calls
   `signInWithPassword` to check a password, which mints a session and rotates the refresh
   token as a side effect of a password check. One caller: `ProfileModal.tsx:321`.

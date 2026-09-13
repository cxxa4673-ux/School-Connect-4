# Fix — `Sync issue: profiles — permission denied for table profiles`

**Reported:** 2026-09-12 · the app's sync banner plus these console lines, on
every boot and on every profile save:

```
[dataService] Upsert to profiles rejected: permission denied for table profiles
[prefs] Failed to sync from server: Object
[dataService] Upsert to profiles rejected: permission denied for table profiles
```

**TL;DR (Hinglish):** `profiles` par `.upsert()` chal hi nahi sakta tha.
Migration 018 ne security ke liye `profiles` ka SELECT sirf 9 public columns tak
restrict kar diya tha, aur `INSERT … ON CONFLICT DO UPDATE` ka har
`SET col = excluded.col` us column par ek SELECT hota hai — profile payload mein
`email`/`phone`/`preferences` hamesha hote hain, jo granted nahi the. INSERT aur
UPDATE dono granted the, phir bhi har save reject ho raha tha. Ab client `profiles`
(aur `questions`) ko **UPDATE → INSERT** se likhta hai, jisme kisi column ko padhna
nahi padta. Security waisi hi tight hai — koi grant widen nahi hui, real PostgreSQL
18 par 28/28 checks se verify kiya gaya hai.

## Root cause

Two halves of the same lockdown, both from migration
`018_profiles_scoped_select_and_role_gate.sql`:

```sql
REVOKE SELECT ON profiles FROM authenticated;
GRANT SELECT (id, name, role, school_connect_id, avatar,
              standard_class, institution_id, institution_name, linked_child_ids)
  ON profiles TO anon, authenticated;
```

That is correct and must stay: it is what stops any signed-in user from dumping
everybody's `email` / `phone` / `city` / `bio` / child-link requests with a
one-line PostgREST call (the HIGH finding the 2026-09-09 scan reported).

**1. The write half.** An upsert *reads* every column it writes:
`ON CONFLICT (id) DO UPDATE SET email = excluded.email` is a SELECT on `email`, so
Postgres needs SELECT privilege on each of them and refuses the whole statement at
the first one the role may not read. Measured against a real **PostgreSQL 18** with
exactly migration 018's grants in place:

```
INSERT … ON CONFLICT (id) DO UPDATE SET name = excluded.name                 → OK
INSERT … ON CONFLICT (id) DO UPDATE SET name = …, email = excluded.email     → 42501 permission denied for table profiles
INSERT … ON CONFLICT (id) DO UPDATE SET … WHERE profiles.email IS DISTINCT … → 42501
INSERT INTO profiles (id, name, email, phone, preferences) VALUES (…)        → OK
UPDATE profiles SET email = …, preferences = … WHERE id = auth.uid()         → OK
SELECT email FROM profiles                                                   → 42501
```

`supabase-js`'s `.upsert(payload, { onConflict: 'id' })` sends
`POST …?on_conflict=id` → `INSERT … ON CONFLICT (id) DO UPDATE SET …`, and a
profile payload always carries `email` (plus phone / city / bio / preferences /
purchased_items / child-link requests), none of them in the granted set. So every
profile write died with `42501 permission denied for table profiles` — while
`INSERT` and `UPDATE` were both granted and every RLS policy was satisfied. The
write was rolled back, so:

- profile edits never left the device (the banner's "your work is safe on this
  device" was literally the only true part),
- cross-device sync silently degraded to localStorage,
- and the **first** write of a brand-new account was an upsert too, so a signed-up
  user could end up with no `profiles` row at all while the UI looked fine.

Migration `004_restrict_question_answers.sql` left `questions` in the same shape
for the same reason (the answer key), so a teacher's question-bank edits failed
identically — verified the same way:

```
teacher: INSERT … ON CONFLICT (id) DO UPDATE SET explanation = excluded.explanation → 42501 permission denied for table questions
teacher: UPDATE questions SET correct_option_index = …, explanation = …             → OK
teacher: INSERT INTO questions (…, correct_option_index, explanation)               → OK
```

The banner just shows one table at a time, which is why only `profiles` was
reported.

**2. The read half.** `[prefs] Failed to sync from server` is
`src/lib/preferences.ts` doing `select('preferences')` on `profiles`. That column
is not in the granted set, so the same 42501 came back and theme / font size /
language set on one device never reached another.

Note what did *not* fail: `update({ preferences })` and `update({ name })` — a
plain PATCH needs no SELECT and sends no `RETURNING`. That asymmetry is the
fingerprint of the bug.

## Fix

**`src/services/dataService.ts`**

- `UPSERT_BLOCKED_TABLES` (`profiles`, `questions`) are written by
  `writeRowWithoutUpsert()`: `UPDATE … WHERE id = …` with `count: 'exact'`, then
  `INSERT` when nothing matched. Neither statement needs SELECT, so migration
  018/004's lockdown stays exactly as it is. A `23505 duplicate key` from the
  insert is read as "the update already wrote it" (older PostgREST answers no
  count), so the outcome is correct either way.
- Failures on that path are already per-row, so the batch is **not** sent through
  the bisect-and-retry loop any more; the caller gets an exact `failed[]`.
- `isGrantRejection()` separates `permission denied for table …` from
  `row-level security` — both are SQLSTATE 42501, but only the second one is about
  a single row. Previously a missing grant made `isRowLevelRejection()` true, so
  one doomed request became 2·log₂(n) of them.
- Self-healing: any *other* table that starts refusing `ON CONFLICT` is
  remembered (`sc_no_upsert_tables_v1`, 24 h re-probe window) and switched to the
  same path, so an operator tightening a third table does not re-break sync.
- `ROW_BY_ROW_MAX_ROWS = 50`: one statement per row is right for a single own
  profile row but not for a whole question bank — AppContext re-pushes the entire
  collection on every change, so past 50 rows the write is refused with an
  explanation instead of firing 800 PATCHes per edit. (Known follow-up: push only
  the changed rows.)
- `isFunctionMissingError()` — "this RPC is not deployed" vs "this RPC refused
  me", so a fallback is only taken when it can actually help.

**`src/lib/preferences.ts`**

- Own-row reads go through the SECURITY DEFINER `get_my_profile()` RPC that
  migration 018 already added (full own row, nobody else's), with the direct
  `select('preferences')` kept as the fallback for a database that predates 018.
- A grant-protected or missing column now degrades quietly to "device-local
  settings" instead of logging an error on every boot.

**`supabase/migrations/027_profiles_write_grants.sql`** — re-asserts the
INSERT/UPDATE/DELETE grants the new path needs, re-asserts `get_my_profile()`, and
prints the effective privilege state as NOTICEs so the next person to see a sync
banner can tell "missing grant" from "missing migration" in one look. Mirrored
into both `dashboard_setup.sql` bundles.

**Tests** — `src/lib/__tests__/profileWriteGrants.test.ts` (12 cases: the
UPDATE→INSERT path, insert-on-no-match, duplicate-key-as-success, per-row
isolation, the missing-column retry, the batch cap, the runtime probe, and that
ordinary tables keep the efficient bulk upsert) and
`src/lib/__tests__/prefsOwnRowRead.test.ts` (6 cases: RPC read, fallback, quiet
degradation, no double read, newer-local-wins, no session).

## Operator action

**None required** — the client fix works against the database as it already is.
Deploy the new build and the banner goes away on its own.

Optionally run `supabase/migrations/027_profiles_write_grants.sql` in the SQL
editor: it repairs the write grants if they were ever revoked and reports the
current state.

### ⚠️ Do not "fix" it this way

```sql
GRANT SELECT ON profiles TO authenticated;   -- NO
```

It makes an old cached bundle work again, and it also hands every signed-in user
everybody's email, phone, city, bio and child-link requests. Narrowing the SELECT
*policy* to `id = auth.uid()` instead is not a workaround either:
`attempt_select_parent`, `attempt_select_staff` and the friends/directory lookups
all read **other** people's `profiles` rows from inside their own `USING` clauses,
so an own-row-only policy would silently break parent linking and every teacher's
view of their own school's attempts.

## Verified against a real PostgreSQL 18

Because the failure is a privilege interaction and not an app bug, the diagnosis
and the fix were both reproduced on an actual PostgreSQL 18.4 instance with the
Supabase privilege shape rebuilt around it (roles `anon` / `authenticated` /
`service_role`, `auth.uid()`, default privileges, migrations 004 + 005 + 016 + 018
+ 020 applied verbatim, RLS on). 28/28 checks passed:

| Group | Result |
| --- | --- |
| `.upsert()` on `profiles` → `42501 permission denied for table profiles` (the exact console message) | reproduced |
| `select('preferences')` / `select('*')` → 42501 (the exact `[prefs]` line) | reproduced |
| `UPDATE` on a missing row → 0 rows, then `INSERT` → 1 row, then `UPDATE` → 1 row | works |
| redundant `INSERT` → `23505 duplicate key … "profiles_pkey"` (read as "the UPDATE wrote it") | works |
| values (incl. `preferences`) really stored | verified |
| teacher `.upsert()` on `questions` → 42501; `UPDATE`/`INSERT` with the answer key → OK | reproduced + fixed |
| `questions_safe` view read still works, answer key still unreadable on the base table | unchanged |
| student still cannot write questions (RLS) | unchanged |
| 018's `trg_enforce_profile_role_gate`: a client cannot mint `institution_admin` | unchanged |
| 016's `lock_profile_role`: a client cannot change its own role | unchanged |
| another user's `email` still unreadable (018's HIGH finding stays closed) | unchanged |
| `has_table_privilege('authenticated','profiles','SELECT')` reports `false` with column grants in place | confirmed |
| migration 027 applies cleanly, twice, restores revoked `INSERT`/`UPDATE` **without** widening SELECT, and its NOTICEs report the true state | verified |
| `UPDATE` + `get_my_profile()` still work after 027 | verified |

## How to verify

1. Sign in on the deployed build.
2. Console: no `[dataService] Upsert to profiles rejected`, no
   `[prefs] Failed to sync from server`.
3. Network tab: saving a profile sends `PATCH /rest/v1/profiles?id=eq.<uid>`
   (plus one `POST /rest/v1/profiles` the very first time), never
   `POST …?on_conflict=id`. The banner does not appear.
4. Change the theme on device A, reload device B — the setting follows
   (`[prefs] Synced from server (newer)`).
5. `npm test` → `src/lib/__tests__/profileWriteGrants.test.ts` (12 cases),
   `src/lib/__tests__/prefsOwnRowRead.test.ts` (6 cases).
6. In the Supabase SQL editor, `supabase/migrations/027_profiles_write_grants.sql`
   prints one NOTICE per table saying whether the lockdown is in place and whether
   the write grants are — plus a count of auth users left without a profile row.

## Noted while in here (not changed)

- `public/dashboard_setup.sql` is stale against `supabase/dashboard_setup.sql` —
  it stops at migration 019, so a fresh project set up from
  `/dashboard_setup.sql` is missing everything since: 020–023 and main's newer
  `024_backfill_missing_columns.sql` (which re-adds `profiles.preferences` and the
  denormalised `institution_id` columns), `025_voice_calls.sql` and the storage
  bucket. 027 was appended to **both** copies; the 020–025 gap in `public/` is a
  separate cleanup.
- This fix is numbered **027** because main took 024–026 while it was in review
  (`024_backfill_missing_columns`, `025_voice_calls`,
  `026_institution_faculty_roster`). Nothing in it depends on those.
- Accounts created while this bug was live have **no `profiles` row on the
  server** (their first write was the upsert). They self-heal on their next
  sign-in now that the client inserts. An `institution_admin` among them does not:
  migration 018's role gate refuses to let a client mint that role, so the row has
  to be created or promoted from the dashboard / service role. Migration 027 counts
  them and prints the query that lists them.
- `upsertCollection('questions', …)` re-pushes the ENTIRE bank on every change.
  With one statement per row that is a request storm, so it is capped at
  `ROW_BY_ROW_MAX_ROWS = 50` and refuses (honestly, with the reason) above that.
  The durable fix is to push only the rows that changed since the last successful
  write — a separate change in `AppContext`.

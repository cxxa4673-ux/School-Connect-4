# Fix — `Sync issue: chats — FULL JOIN is only supported with merge-joinable or hash-joinable join conditions`

**Reported:** 2026-09-17 · the app's sync banner, pinned over the whole app.

```
⚠️ Sync issue: chats — FULL JOIN is only supported with merge-joinable or
hash-joinable join conditions. Shown data may be cached. Your work is safe on
this device.
```

`chats` is `SyncErrorBanner`'s area label for **`chat_channels`**
(`src/components/layout/SyncErrorBanner.tsx:38`). Two things were true at once:
no conversation could be written to the server any more, and the ones written
earlier had been stamped with the **wrong school**.

## Root cause

`stamp_channel_institution()` — the `BEFORE INSERT OR UPDATE OF teacher_id,
moderator_id` trigger on `chat_channels`, added by migration 021 and repeated by
024 and `dashboard_setup.sql` — resolved the channel's owning school with:

```sql
SELECT COALESCE(t.institution_id, m.institution_id) INTO v_inst
  FROM profiles t
  FULL JOIN profiles m ON m.id = NEW.moderator_id          -- ← the bug
 WHERE (NEW.teacher_id IS NOT NULL AND t.id = NEW.teacher_id)
    OR (NEW.teacher_id IS NULL AND m.id = NEW.moderator_id);
```

Inside a plpgsql function `NEW.moderator_id` is a **parameter**, not a column of
`profiles t`. The `ON` clause therefore names only ONE relation — it is a filter
on `m`, not a join condition between `t` and `m`. The two relations are joined
on nothing at all, and a `FULL JOIN` with no joinable condition is something
Postgres supports only in a nested loop.

That produces **two** defects, and the second one is worse than the banner:

### 1. The crash (progressive, which is why it survived review)

plpgsql runs a parameterised statement with a **custom plan** — built from the
real parameter values — for the first five executions, and only then considers a
**generic plan**. Measured against a real Postgres engine, inserting into
`chat_channels` one row at a time:

```
insert #1: OK  → institution_id=INST_A   (correct answer is INST_M)
insert #2: OK  → institution_id=INST_A
insert #3: OK  → institution_id=INST_A
insert #4: OK  → institution_id=INST_A
insert #5: OK  → institution_id=INST_A
insert #6: ❌ FULL JOIN is only supported with merge-joinable or hash-joinable join conditions
insert #7: ❌ …every write after this, permanently
```

So a project works for its first few conversations and then chat persistence
switches off. `WRITABLE_COLUMNS.channels` (`src/services/dataService.ts:210`)
sends `teacherId` and `moderatorId` on **every** channel upsert, so the trigger
fires on every chat write — it is not intermittent once it starts. The failed
write is recorded in `collectionErrors` and `SyncErrorBanner` prints it forever;
`Retry` re-fetches and fails again.

`SET enable_seqscan = off` reproduces it at any table size, so a plan change from
unrelated data growth can start it on a project that looked healthy. The plan
that *did* run was also a nested loop over a sequential scan of all 30 000
`profiles` rows per insert (`EXPLAIN` cost ≈ 846) — with no usable join
condition the primary key could not be used either.

### 2. The silent mis-stamp (cross-school scoping)

When the nested loop *is* chosen, the join is a cartesian product of
`profiles × profiles`; the `WHERE` keeps one row per teacher and `SELECT … INTO`
takes whichever row arrives first. A **moderator-owned** channel is stamped with
a **random teacher's school**:

| channel | teacher | moderator | stamped | correct |
|---|---|---|---|---|
| class group | — | `m1` (INST_M) | **INST_A** | INST_M |

`chat_channels.institution_id` is exactly what `filterScopedChannels()`
(`src/lib/userScope.ts:315-319`) compares against a teacher's own school. A wrong
value either hides a channel from the staff who own it or shows it to the **wrong
school's** staff — the leak migration 021 was written to close, reintroduced by
its own trigger.

## Fix

**`supabase/migrations/030_fix_channel_institution_stamp.sql`** — the durable
fix. No join at all: the documented rule ("the assigned teacher's school, else
the moderator's") is two primary-key scalar sub-queries.

```sql
SELECT COALESCE(
         (SELECT p.institution_id FROM profiles p WHERE p.id = NEW.teacher_id),
         (SELECT p.institution_id FROM profiles p WHERE p.id = NEW.moderator_id)
       )
  INTO v_inst;
NEW.institution_id := v_inst;
```

There is no join plan to get wrong, nothing for the optimiser to reject, and each
lookup is a primary-key probe, so the trigger's cost no longer scales with
`profiles`. Semantics are unchanged from 021/024, including `NULL` for a peer DM
or doubt thread that has neither a teacher nor a moderator. The trigger's firing
condition is untouched — the stamp stays authoritative and a client still cannot
park a channel outside its own school's scope.

The migration also:

- `ADD COLUMN IF NOT EXISTS institution_id` first, so it works on a project that
  never applied 021/024 (otherwise the `CREATE TRIGGER` would abort the file and
  leave the crash in place);
- **repairs rows already stamped wrong**, with the same set-based `LEFT JOIN`
  backfill 021/024 used (those `ON` clauses name both relations and were always
  valid), guarded by `IS DISTINCT FROM`;
- ends in a `DO` block that re-checks every row against `profiles` and raises
  `NOTICE` on success, `WARNING` naming the row count on failure.

**`021`, `024`, `dashboard_setup.sql`** — corrected **in place**. They are
re-runnable scripts in this repo (024 already re-declares 021's functions), so
leaving the broken body there would let any replay put it back. Each now carries
a comment explaining the failure mode.

**`supabase/APPLY_CHAT_SYNC_FIX_NOW.sql`** — the one-file operator fix, in the
house style of `APPLY_CALLS_NOW.sql`: guard, fix, repair, `PROOF`, `VERIFY` grid.
Its proof block attaches the real trigger function to a **TEMP** table and writes
8 rows through it (crossing the custom→generic plan boundary) instead of writing
a dummy row into `chat_channels` — that table is in the `supabase_realtime`
publication and `anon_select_chat_channels` is `USING (true)`, so a test row would
briefly appear in every user's chat list.

**`src/lib/userFacingError.ts`** — the banner printed a planner diagnostic into
every student's screen. `DEV_MARKER` gains a narrow *database internals* group
(`FULL JOIN` / `merge-joinable` / `schema cache` / `column x.y does not exist` /
`permission denied for table` / `violates not-null constraint` / `syntax error at
or near` …) so such text becomes the honest fallback ("it could not be reached
just now") for visitors and stays verbatim in the dev panel. Wordings are matched
narrowly on purpose: bare `does not exist` is legitimate visitor copy
(`src/lib/validate.ts:104` — "This ID does not exist. Please verify and try
again."), so only the Postgres shapes are hidden.

## Operator action

Run **`supabase/APPLY_CHAT_SYNC_FIX_NOW.sql`** in the Supabase SQL editor (or
migration 030 if you deploy migrations). Then in the app press **Retry** on the
banner — it clears, and channel writes go through again.

Channels created while the trigger was crashing never reached the server; they
still exist in the browser's localStorage and are pushed again on the next chat
sync. Their `institution_id` is stamped server-side by the trigger, so nothing
client-side needs correcting.

## Verification

| Check | Result |
|---|---|
| `npm run lint` (`tsc --noEmit`) | 0 errors |
| `npx vitest run` | **1229 passed** (108 files, 0 failed), incl. the new `channelInstitutionStamp.test.ts` (76) |
| `npm run build` | vite build + esbuild server bundle OK |
| `npm run check:schema` | byte-identical to the base commit — the single pre-existing drift it reports (`institution_profile.enrolled_teachers`, added by 026 via `ALTER TABLE`) is there before and after this change, so nothing here moved it |
| Real Postgres engine (PGlite, WASM build of PG 16) | **55/55** across all five definitions of the function |
| Same engine, `APPLY_CHAT_SYNC_FIX_NOW.sql` end-to-end | **18/18**, incl. the operator's `VERIFY` grid |
| Negative control (migration 024's original body, unmodified) | crash from insert #6 and `INST_A` on a moderator channel — the reproduction pins the bug |

The Postgres runs rebuild the pre-030 state (migration 024's function body
extracted verbatim from the repo file, 2 staff + 30 000 student profiles,
`ANALYZE`d), reproduce both defects, then apply the **unmodified repo file** and
assert: 8 consecutive channel writes succeed; teacher / moderator / teacher+
moderator / peer-DM stamp to `INST_A` / `INST_M` / `INST_A` / `NULL`;
previously mis-stamped rows are repaired; the proof block leaves no test rows in
`chat_channels`; the definition no longer contains `FULL JOIN`; and the file is
idempotent on a second run. Each definition is also re-tested under
`enable_seqscan=off`, `enable_nestloop=off`, `enable_hashjoin=off` and
`enable_mergejoin=off` — the settings that made the old body explode.

### Why the existing tooling could not catch this

`npm run check:chat` (`scripts/check-chat-schema.mjs`) is built to touch a live
project with **public information only** — anon-key PostgREST reads with
`limit=0`, so not one row is read and nothing is ever written. That is the right
design for a CLI probe, and it is why this bug was invisible to it: a function
body lives in `pg_proc`, which anon-key REST cannot see, and the only way to
*exercise* the trigger is to write a row into `chat_channels` — which is in the
`supabase_realtime` publication and world-readable through
`anon_select_chat_channels`, so a probe row would flash into every user's chat
list. `npm run check:schema` compares app fields against migration columns, so it
never looks inside a function either.

The guard therefore lives in the two places that can actually see the defect:
the test suite (static, catches any SQL file in the repo) and the `VERIFY` grid /
`PROOF` block at the end of `APPLY_CHAT_SYNC_FIX_NOW.sql` (live, run by the
operator on the real project, driving the real trigger on a TEMP table).

`src/lib/__tests__/channelInstitutionStamp.test.ts` keeps it fixed:

- **A** strips comments and string literals (keeping dollar-quoted bodies, which
  is where the bug lived) and asserts no executable `FULL JOIN` remains in any
  SQL file in the repo, with two **controls** — a planted copy of the bug is
  caught, a quoted `'%FULL JOIN%'` string is not — so a scanner that stops
  working cannot pass silently;
- **B** asserts all five definitions resolve teacher-then-moderator by primary
  key and contain no `JOIN` of any kind;
- **C** asserts 030 keeps the trigger bound with its original firing condition
  and still repairs existing rows (the crash must not be "fixed" by dropping the
  stamp);
- **D** asserts the planner diagnostic is flagged as dev detail and replaced by
  the fallback, that `displayError` still shows it with the dev gate open, and
  that legitimate copy mentioning non-existence is **not** hidden.

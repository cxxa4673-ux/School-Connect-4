# Fix — `Sync issue: questions — column questions_safe.deleted_at does not exist`

**Reported:** 2026-09-09 · the app's sync banner, over an empty question bank.

## Root cause

Two migrations collided:

1. **`004_restrict_question_answers.sql`** revoked table-level SELECT on
   `questions` and gave the client a narrow view, `questions_safe`, listing only
   the 13 safe columns (no answer key). `dataService` therefore reads questions
   from that view (`READ_VIEW_MAP.questions = 'questions_safe'`) while writing to
   the base table.
2. **`009_soft_delete.sql`** added `deleted_at` to `questions`, and
   `SOFT_DELETE_TABLES` made `fetchCollection()` append `deleted_at IS NULL` to
   every read of that collection.

The filter was applied to the **view**, which has no `deleted_at` column. Asking
a relation for a column it does not have fails the *whole* statement, not just
the predicate:

```
column questions_safe.deleted_at does not exist
```

`fetchCollection` treats any error as "offline" → returned `[]`, recorded the
message in `collectionErrors`, and `SyncErrorBanner` displayed it permanently.
Result: zero questions on every screen, on every device.

## Fix

**`src/services/dataService.ts`** — the soft-delete filter is now conditional on
the read source actually exposing `deleted_at`:

- If a read fails with a missing-`deleted_at` error, the page is refetched once
  without the filter, the source is remembered (`readSourcesWithoutDeletedAt`) so
  later requests skip it, and a `console.warn` names the migration to apply.
- Any other error is still reported exactly as before — nothing is masked
  (`getCollectionError('tests')` still carries `permission denied …`).

**`supabase/migrations/019_questions_safe_deleted_at.sql`** — the durable fix.
Recreates `questions_safe` with `deleted_at` at the end of the column list and
grants `SELECT (deleted_at)` on the base table (required because migration 016
made the view `security_invoker = true`, so the querying role needs a column
grant for every exposed column). The answer-key columns stay out of the view.
Also appended to the `dashboard_setup.sql` bundles (both copies, identical).

### Operator action

Run `019_questions_safe_deleted_at.sql` in the Supabase SQL editor. Until then
the client still loads questions (it drops the filter), but soft-deleted
questions are **not** hidden — so apply it.

## Verification

| Check | Result |
|---|---|
| `npm run lint` (`tsc --noEmit`) | 0 errors (both changed files in `--listFiles`) |
| `npx vitest run` | **503 passed** (41 files), incl. the new `questionsSafeView.test.ts` (9) |
| `npm run build` | vite + esbuild server bundle OK |
| Live Postgres 18 (`/tmp/pgcheck`, embedded cluster) | **8/8 checks** |
| Negative control (retry logic reverted, hook kept) | 4 of the 9 cases fail — the test pins the bug |

The Postgres run rebuilds the pre-019 schema (`004` grants + `016` view + `009`
column), runs the client's exact query as the `anon` role and reproduces the
failure, then applies the migration and confirms:

- the same query returns all 3 live questions as `anon`;
- after `UPDATE … SET deleted_at = now()` only `q1,q2` come back;
- the view exposes 14 columns and still **none** of
  `correct_option_index / numerical_answer / numerical_tolerance / explanation /
  formula_used / key_concept`;
- `security_invoker = true` survives (migration 016's linter fix intact);
- the migration is re-runnable.

Note on wording: raw Postgres says `column "deleted_at" does not exist`, while
PostgREST qualifies it — `column questions_safe.deleted_at does not exist` (what
the banner showed). `isMissingColumnError()` matches both; the raw text was
captured from the live cluster and is asserted in the unit test.

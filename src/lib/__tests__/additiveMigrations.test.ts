/**
 * The additive-migration rule — pinned so no future change can quietly break it.
 *
 * The rule exists because this repo ships frozen release tags: rolling the CODE
 * back (`git checkout v1.0.0`) is instant, but the database is shared. A `v2`
 * migration that drops a table, drops/renames a column, narrows a type or adds
 * `NOT NULL` to an existing column would leave the old build talking to a
 * schema it cannot read.
 *
 * `scripts/check-additive-sql.mjs` is the gate; this file is what keeps the
 * gate honest. It pins the four pieces that matter:
 *
 *   1. prose in comments never fails the build,
 *   2. a destructive statement in real SQL always does,
 *   3. the idempotent re-declare pattern (`DROP POLICY IF EXISTS` + `CREATE`)
 *      is recognised as additive — otherwise every migration in this repo
 *      would have to be exempted and the gate would be meaningless,
 *   4. the repository as it stands is CLEAN: every hard hit is grandfathered in
 *      the baseline, with a written reason.
 *
 * It imports the script itself rather than re-implementing the regexes, so a
 * rule change cannot make the test and the gate disagree.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  collect,
  scanNotNullColumns,
  scanText,
  stripComments,
} from '../../../scripts/check-additive-sql.mjs';

const REPO = path.resolve(__dirname, '../../..');
const baseline = JSON.parse(
  readFileSync(path.join(REPO, 'scripts/additive-sql-baseline.json'), 'utf8')
) as { hard: Array<{ file: string; rule: string; snippet: string; why: string }> };

const keyOf = (v: { file: string; rule: string; snippet: string }) =>
  `${v.file}\u0000${v.rule}\u0000${v.snippet}`;

describe('additive migrations — comment handling', () => {
  it('does not report SQL that only appears in a comment', () => {
    const sql = `
      -- In a future release we might DROP TABLE public.old_thing;
      /* DROP COLUMN subject was considered and rejected */
      CREATE TABLE IF NOT EXISTS public.brand_new (id text PRIMARY KEY);
    `;
    expect(scanText(stripComments(sql))).toEqual([]);
  });

  it('keeps line numbers aligned with the original file', () => {
    const sql = `-- header\n-- more header\n\nDROP TABLE IF EXISTS public.gone;`;
    const [hit] = scanText(stripComments(sql));
    expect(hit.line).toBe(4);
  });

  it('still sees a statement inside a DO block (it really executes)', () => {
    const sql = `DO $$ BEGIN\n  EXECUTE 'DROP COLUMN x';\nEND $$;`;
    expect(scanText(stripComments(sql)).map((h: { rule: string }) => h.rule)).toContain('DROP COLUMN');
  });
});

describe('additive migrations — hard rules', () => {
  const flagged = (sql: string) => scanText(stripComments(sql)).map((h: { rule: string }) => h.rule);

  it('flags every shape that breaks a rollback', () => {
    expect(flagged('DROP TABLE IF EXISTS public.profiles;')).toContain('DROP TABLE');
    expect(flagged('ALTER TABLE public.profiles DROP COLUMN IF EXISTS bio;')).toContain('DROP COLUMN');
    expect(flagged('TRUNCATE public.test_attempts;')).toContain('TRUNCATE');
    expect(flagged('DELETE FROM public.profiles;')).toContain('DELETE without WHERE');
    expect(flagged('ALTER TABLE public.profiles ALTER COLUMN role TYPE text;')).toContain('ALTER COLUMN TYPE');
    expect(flagged('ALTER TABLE public.profiles ALTER COLUMN role SET NOT NULL;')).toContain('SET NOT NULL');
    expect(flagged('ALTER TABLE public.profiles RENAME COLUMN bio TO about;')).toContain('RENAME');
    expect(flagged('DROP TYPE public.legacy_enum;')).toContain('DROP SCHEMA/TYPE/DOMAIN/EXTENSION');
  });

  it('does NOT flag the additive / idempotent patterns this repo relies on', () => {
    const sql = `
      CREATE TABLE IF NOT EXISTS public.demo_datasets (id text PRIMARY KEY);
      ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS demo_owner text;
      CREATE INDEX IF NOT EXISTS idx_demo_owner ON public.profiles (demo_owner);
      DROP POLICY IF EXISTS "p" ON public.profiles;
      CREATE POLICY "p" ON public.profiles FOR SELECT TO authenticated USING (true);
      DROP VIEW IF EXISTS public.questions_safe;
      CREATE VIEW public.questions_safe AS SELECT 1;
      DROP FUNCTION IF EXISTS public.get_database_json();
      DELETE FROM public.preparation_records WHERE kind = 'stages';
      GRANT SELECT ON public.demo_datasets TO authenticated;
    `;
    expect(scanText(stripComments(sql))).toEqual([]);
  });
});

describe('additive migrations — NOT NULL needs a DEFAULT', () => {
  it('flags a new NOT NULL column without a default', () => {
    const hits = scanNotNullColumns('ALTER TABLE public.t ADD COLUMN IF NOT EXISTS k text NOT NULL;');
    expect(hits).toHaveLength(1);
    expect(hits[0].rule).toContain('NOT NULL');
  });

  it('accepts a defaulted column, a nullable column, and one with no rows to backfill', () => {
    expect(scanNotNullColumns("ALTER TABLE public.t ADD COLUMN k text NOT NULL DEFAULT '';")).toEqual([]);
    expect(scanNotNullColumns('ALTER TABLE public.t ADD COLUMN k text;')).toEqual([]);
    expect(
      scanNotNullColumns("ALTER TABLE public.t ADD COLUMN a text NOT NULL DEFAULT '', ADD COLUMN b int NOT NULL DEFAULT 0;")
    ).toEqual([]);
  });

  it('reads the clause whole — a DEFAULT after NOT NULL still counts', () => {
    expect(scanNotNullColumns("ALTER TABLE public.t ADD COLUMN k text NOT NULL DEFAULT 'x';")).toEqual([]);
  });
});

describe('additive migrations — the repository is clean today', () => {
  const { hard } = collect();
  const baseKeys = new Set(baseline.hard.map(keyOf));

  it('has no un-grandfathered destructive statement', () => {
    const violations = hard.filter((hit: { file: string; rule: string; snippet: string }) => !baseKeys.has(keyOf(hit)));
    expect(
      violations.map((v: { file: string; rule: string }) => `${v.file} — ${v.rule}`),
      'Additive rule: keep the new migration additive, or (only with a written reason) add it to scripts/additive-sql-baseline.json.'
    ).toEqual([]);
  });

  it('gives every grandfathered exception a real, written reason', () => {
    for (const entry of baseline.hard) {
      expect(entry.why, `${entry.file} — ${entry.rule}`).toBeTruthy();
      expect(entry.why, `${entry.file} — ${entry.rule}`).not.toMatch(/TODO/i);
      expect(entry.why.length, `${entry.file} — ${entry.rule}`).toBeGreaterThan(20);
    }
  });

  it('keeps the baseline from growing silently', () => {
    // A ratchet, like button-budget.json: this number may go DOWN, never up.
    // Adding an exception is a review decision, so it must be visible in a diff.
    //
    // History: 4 original grandfathered statements → 11 after the 2026-10-27
    // round-3 retirement (7 reviewed DROP COLUMN/TABLE exceptions, each with a
    // written "why" in the baseline) → 12 after the 2026-10-28 round-4 removal
    // of the empty_paper_rejections trace table (1 reviewed DROP TABLE).
    // Any NEW exception must be reviewed AND bump this number explicitly.
    expect(baseline.hard.length).toBeLessThanOrEqual(12);
  });
});

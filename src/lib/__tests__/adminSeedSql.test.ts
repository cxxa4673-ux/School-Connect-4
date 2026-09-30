/**
 * `supabase/seed_pyq_admin.sql` — the one file the operator pastes into the
 * Supabase SQL editor.
 *
 * `npm run check:admin-seed` executes it on a real Postgres engine (PGlite) and
 * is the deep guard. These tests are the fast ones that run in CI on every
 * change, and they pin the two things a Postgres run cannot tell you:
 *
 *  1. the file is IN SYNC with the code — the question ids in it must be the
 *     hash `stableQuestionId` in `src/server/platformContent.ts` computes, or
 *     the bank silently forks from the console (a re-import would duplicate
 *     every question instead of updating it);
 *  2. no answer key is sitting in the world-readable `tests.questions` jsonb.
 */
import { createHash } from 'node:crypto';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SEED = path.join(process.cwd(), 'supabase/seed_pyq_admin.sql');
const PARTS_DIR = path.join(process.cwd(), 'supabase/seed_pyq_admin');
const BANK = path.join(process.cwd(), 'data/question-banks/jee-main-pyq.json');

const sql = existsSync(SEED) ? readFileSync(SEED, 'utf8') : '';

/** Same formula as `stableQuestionId` in src/server/platformContent.ts. */
const stableQuestionId = (parts: {
  examType: string; year: number | null; shift: string; text: string; options: string[];
}) => {
  const seed = [
    parts.examType.toLowerCase().trim(),
    parts.year ?? '',
    parts.shift.toLowerCase().trim(),
    parts.text.replace(/\s+/g, ' ').trim().toLowerCase(),
    parts.options.map((o) => o.replace(/\s+/g, ' ').trim().toLowerCase()).join('|'),
  ].join('~');
  return `q_pf_${createHash('sha1').update(seed).digest('hex').slice(0, 24)}`;
};

describe('admin seed SQL', () => {
  it('exists — regenerate with `npm run build:admin-seed`', () => {
    expect(sql.length).toBeGreaterThan(1000);
  });

  it('carries the id the server itself would compute for every banked question', () => {
    const bank = JSON.parse(readFileSync(BANK, 'utf8')) as Array<{
      examType: string; year: number; shiftOrSet: string; questionText: string; options: string[];
    }>;
    expect(bank.length).toBeGreaterThan(100);

    const missing = bank
      .map((q) => stableQuestionId({
        examType: q.examType, year: q.year ?? null, shift: q.shiftOrSet ?? '',
        text: q.questionText, options: (q.options || []).filter((o) => String(o).trim() !== ''),
      }))
      .filter((id) => !sql.includes(`'${id}'`));

    // A mismatch means the seed was generated from a different bank, or the
    // hash changed on one side only.
    expect(missing.slice(0, 3)).toEqual([]);
  });

  it('is one transaction, so a failure cannot leave the bank half-loaded', () => {
    expect(sql).toMatch(/^\s*(--[^\n]*\n|\n)*BEGIN;/m);
    expect(sql).toContain('COMMIT;');
  });

  it('upserts instead of inserting, so a second paste corrects rather than duplicates', () => {
    const inserts = sql.match(/INSERT INTO public\.(questions|tests)/g) || [];
    const upserts = sql.match(/ON CONFLICT \(id\) DO UPDATE SET/g) || [];
    expect(inserts.length).toBeGreaterThan(0);
    expect(upserts.length).toBe(inserts.length);
  });

  it('refuses to run without a real admin account', () => {
    expect(sql).toMatch(/Admin user nahi mila/i);
  });

  it('keeps the answer key out of the world-readable embedded copy', () => {
    // Every `tests` row's jsonb payload, as written in the file.
    const embedded = [...sql.matchAll(/'(\[\{"id":"q_pf_[\s\S]*?\}\])'::jsonb/g)];
    expect(embedded.length).toBeGreaterThan(0);

    for (const [, payload] of embedded) {
      const questions = JSON.parse(payload.replace(/''/g, "'")) as Array<Record<string, unknown>>;
      expect(questions.length).toBeGreaterThan(0);
      for (const q of questions) {
        expect(q.id).toBeTruthy();
        for (const leak of [
          'correctOptionIndex', 'correct_option_index', 'numericalAnswer', 'numerical_answer',
          'numericalTolerance', 'numerical_tolerance', 'explanation',
          'formulaUsed', 'formula_used', 'keyConcept', 'key_concept',
        ]) {
          expect(q).not.toHaveProperty(leak);
        }
      }
    }
  });

  it('writes the answer key into the questions table', () => {
    // The `questions` INSERT column list must carry every answer column, or
    // the CBT engine has nothing to score against.
    for (const col of [
      'correct_option_index', 'numerical_answer', 'numerical_tolerance',
      'explanation', 'formula_used', 'key_concept',
    ]) {
      expect(sql).toContain(col);
    }
  });

  it('creates the indexes the year / chapter / topic filters need', () => {
    for (const idx of [
      'idx_questions_exam_year', 'idx_questions_subject_chapter',
      'idx_questions_topic', 'idx_questions_shift',
    ]) {
      expect(sql).toContain(idx);
    }
  });

  it('ships the write-scoping policy from migration 046', () => {
    expect(sql).toContain('question_insert_scoped');
  });

  it('builds the PYQ paper ids the auto-build route would compute', () => {
    // If these drift, pressing "Papers build karein" in Test Composer would
    // create a SECOND copy of every paper instead of refreshing the seeded one.
    const bank = JSON.parse(readFileSync(BANK, 'utf8')) as Array<{
      examType: string; year: number; shiftOrSet: string;
    }>;
    const shifts = new Set(bank.map((b) => `${b.examType}|${b.year ?? ''}|${b.shiftOrSet}`));
    expect(shifts.size).toBeGreaterThan(1);

    for (const key of shifts) {
      const id = `test_pyq_${createHash('sha1').update(key.toLowerCase()).digest('hex').slice(0, 20)}`;
      expect(sql).toContain(`'${id}'`);
    }
  });
});

/**
 * The same content is also shipped as numbered parts, because a 1.3 MB paste
 * is more than the Supabase SQL editor comfortably takes. The split is only
 * safe if a part cannot be run out of order.
 */
describe('admin seed SQL — split parts', () => {
  const parts = existsSync(PARTS_DIR)
    ? readdirSync(PARTS_DIR).filter((f) => f.endsWith('.sql')).sort()
    : [];

  it('exists, numbered so the run order is obvious', () => {
    expect(parts.length).toBeGreaterThan(2);
    expect(parts[0]).toMatch(/^01_/);
    expect(parts[parts.length - 1]).toMatch(/^\d+_finish/);
    expect(existsSync(path.join(PARTS_DIR, 'README.md'))).toBe(true);
  });

  /**
   * The bug this pins, found in production by the operator: the admin email
   * lived in a `CREATE TEMP TABLE`, and the Supabase SQL editor COMMITS
   * between statements — so by the next statement the temp table was gone and
   * part 1 died with `relation "_seed_cfg" does not exist`.
   *
   * Nothing generated here may depend on session state surviving a commit.
   */
  it('never depends on a TEMP table', () => {
    for (const f of parts) {
      const body = readFileSync(path.join(PARTS_DIR, f), 'utf8');
      expect(body, f).not.toMatch(/CREATE\s+(GLOBAL\s+|LOCAL\s+)?TEMP(ORARY)?\s+TABLE/i);
    }
    expect(sql).not.toMatch(/CREATE\s+(GLOBAL\s+|LOCAL\s+)?TEMP(ORARY)?\s+TABLE/i);
  });

  it('resolves the admin inside one statement, so no state has to survive', () => {
    const part1 = readFileSync(path.join(PARTS_DIR, parts[0]), 'utf8');
    // The email, the lookup, the failure check and the write all live in the
    // same DO block.
    const block = part1.slice(part1.indexOf('DO $seed_admin$'), part1.indexOf('$seed_admin$;') + 13);
    expect(block).toContain('v_email text := lower(');
    expect(block).toContain('FROM auth.users');
    expect(block).toMatch(/Admin user nahi mila/);
    expect(block).toContain('INSERT INTO public._sc_seed_admin');
  });

  it('asks for the admin email in part 1 only', () => {
    const withEmailLine = parts.filter((f) =>
      readFileSync(path.join(PARTS_DIR, f), 'utf8').includes('EDIT THIS ONE LINE')
    );
    expect(withEmailLine).toEqual([parts[0]]);
  });

  it('makes every later part refuse until part 1 has run', () => {
    for (const f of parts.slice(1)) {
      const body = readFileSync(path.join(PARTS_DIR, f), 'utf8');
      expect(body).toContain('Pehle part 1');
      // Two separate IFs: one combined condition would be planned as a whole
      // and fail with Postgres's own "relation does not exist" instead.
      expect(body).toContain("IF to_regclass('public._sc_seed_admin') IS NULL THEN");
    }
  });

  it('wraps every part in its own transaction', () => {
    for (const f of parts) {
      const body = readFileSync(path.join(PARTS_DIR, f), 'utf8');
      expect(body).toContain('BEGIN;');
      expect(body).toContain('COMMIT;');
    }
  });

  it('keeps each part small enough to paste', () => {
    for (const f of parts) {
      const kb = readFileSync(path.join(PARTS_DIR, f), 'utf8').length / 1024;
      expect(kb, `${f} is ${Math.round(kb)} KB`).toBeLessThan(200);
    }
  });

  it('together they carry every question exactly once', () => {
    const joined = parts.map((f) => readFileSync(path.join(PARTS_DIR, f), 'utf8')).join('\n');
    const ids = [...joined.matchAll(/'(q_pf_[0-9a-f]{24})',\s*'test_/g)].map((m) => m[1]);
    const bank = JSON.parse(readFileSync(BANK, 'utf8')) as unknown[];
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThanOrEqual(bank.length);
  });

  it('cleans up its helper table at the end', () => {
    const last = readFileSync(path.join(PARTS_DIR, parts[parts.length - 1]), 'utf8');
    expect(last).toContain('DROP TABLE IF EXISTS public._sc_seed_admin;');
  });
});

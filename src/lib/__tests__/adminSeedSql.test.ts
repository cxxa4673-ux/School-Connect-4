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
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SEED = path.join(process.cwd(), 'supabase/seed_pyq_admin.sql');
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
    expect(sql).toContain('Admin user not found');
    // The temp tables must be dropped first: the SQL editor reuses one session,
    // so a second paste would otherwise die on "already exists".
    expect(sql).toContain('DROP TABLE IF EXISTS _seed_cfg;');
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
});

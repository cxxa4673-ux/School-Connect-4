/**
 * Cascading filter maths for the Admin Console question bank.
 *
 * What broke: 📚 Question Bank and 🧪 Test Composer filtered with FREE-TEXT
 * boxes for subject / chapter / topic / year. The admin had to know the exact
 * spelling a row was tagged with; "Phy", "physics" or a stray space returned
 * an empty bank with no hint that the value simply does not exist. Uploading a
 * question offers fixed choices, so filtering has to offer the same ones.
 *
 * These cases pin the rules the dropdowns rely on:
 *   - the fields form one top-down cascade (exam → difficulty → subject →
 *     chapter → topic → year) and each list is derived from the fields above
 *     it, so every option on screen returns at least one row;
 *   - Exam, at the top, always lists the whole bank — you can switch exam
 *     without clearing anything first;
 *   - counts are real row counts, not combo counts;
 *   - a selection the bank can no longer satisfy is pruned, not left behind
 *     silently filtering everything away;
 *   - with no taxonomy loaded, nothing is pruned (an unloaded list must never
 *     look like "this value does not exist").
 */
import { describe, expect, it } from 'vitest';
import {
  EMPTY_FILTERS,
  FILTER_ORDER,
  buildFacetOptions,
  combosFromQuestions,
  optionsFor,
  pruneFilters,
} from '../questionFilters';
import type { QuestionFacetCombo } from '../../../services/platformContentService';

const combo = (
  exam: string,
  subject: string,
  chapter: string,
  topic: string,
  year: number,
  difficulty: string,
  n = 1
): QuestionFacetCombo => ({ exam, subject, chapter, topic, year, difficulty, n });

const BANK: QuestionFacetCombo[] = [
  combo('NEET UG', 'Biology', 'Cell: The Unit of Life', 'Cell Wall', 2026, 'Medium', 7),
  combo('NEET UG', 'Biology', 'Photosynthesis in Higher Plants', 'Pigments', 2026, 'Medium', 5),
  combo('NEET UG', 'Chemistry', 'Classification of Elements', 'Valency', 2025, 'Easy', 3),
  combo('JEE Main', 'Physics', 'Units and Measurements', 'Screw Gauge', 2026, 'Easy', 11),
  combo('JEE Main', 'Chemistry', 'Thermodynamics', 'Heat Capacity', 2024, 'Medium', 2),
];

describe('question bank filter facets', () => {
  it('reads in upload order: exam → difficulty → subject → chapter → topic → year', () => {
    expect(FILTER_ORDER).toEqual(['exam', 'difficulty', 'subject', 'chapter', 'topic', 'year']);
  });

  it('offers only values the bank actually holds, with real row counts', () => {
    const options = buildFacetOptions(BANK, EMPTY_FILTERS);

    expect(options.exam.map((o) => o.value)).toEqual(['JEE Main', 'NEET UG']);
    // Chemistry spans both exams: 3 NEET rows + 2 JEE rows.
    expect(options.subject).toContainEqual({ value: 'Chemistry', count: 5 });
    expect(options.subject.map((o) => o.value)).toEqual(['Biology', 'Chemistry', 'Physics']);
    // Years read newest-first, the way a PYQ admin scans them.
    expect(options.year.map((o) => o.value)).toEqual(['2026', '2025', '2024']);
  });

  it('narrows the next field once an upstream one is chosen', () => {
    const neet = { ...EMPTY_FILTERS, exam: 'NEET UG' };
    expect(optionsFor(BANK, neet, 'subject').map((o) => o.value)).toEqual(['Biology', 'Chemistry']);

    const neetBio = { ...neet, subject: 'Biology' };
    expect(optionsFor(BANK, neetBio, 'chapter').map((o) => o.value)).toEqual([
      'Cell: The Unit of Life',
      'Photosynthesis in Higher Plants',
    ]);
    expect(optionsFor(BANK, neetBio, 'topic').map((o) => o.value)).toEqual(['Cell Wall', 'Pigments']);
    expect(optionsFor(BANK, neetBio, 'year').map((o) => o.value)).toEqual(['2026']);
  });

  it('never lets a lower field hide a higher one', () => {
    // Biology picked — the Subject dropdown must still list Chemistry/Physics,
    // and Exam must still list both exams, or you could never switch without
    // clearing first.
    const picked = { ...EMPTY_FILTERS, subject: 'Biology', chapter: 'Cell: The Unit of Life' };
    expect(optionsFor(BANK, picked, 'subject').map((o) => o.value)).toEqual(['Biology', 'Chemistry', 'Physics']);
    expect(optionsFor(BANK, picked, 'exam').map((o) => o.value)).toEqual(['JEE Main', 'NEET UG']);
  });

  it('never offers a combination that returns nothing', () => {
    const easy = { ...EMPTY_FILTERS, difficulty: 'Easy' };
    // Easy rows exist only for NEET Chemistry and JEE Physics.
    expect(optionsFor(BANK, easy, 'subject').map((o) => o.value)).toEqual(['Chemistry', 'Physics']);
    expect(optionsFor(BANK, { ...easy, subject: 'Physics' }, 'chapter').map((o) => o.value)).toEqual(['Units and Measurements']);
  });

  it('prunes a selection the new exam cannot satisfy, keeping the exam', () => {
    const stale = { ...EMPTY_FILTERS, exam: 'JEE Main', subject: 'Biology', chapter: 'Cell: The Unit of Life' };
    expect(pruneFilters(BANK, stale)).toEqual({ ...EMPTY_FILTERS, exam: 'JEE Main' });
  });

  it('keeps a selection that is still reachable', () => {
    const live = { ...EMPTY_FILTERS, exam: 'NEET UG', subject: 'Biology', year: '2026' };
    expect(pruneFilters(BANK, live)).toEqual(live);
  });

  it('prunes nothing while the taxonomy is still loading', () => {
    const chosen = { ...EMPTY_FILTERS, exam: 'NEET UG', subject: 'Biology' };
    expect(pruneFilters([], chosen)).toEqual(chosen);
  });

  /**
   * "Question manager me 3 exam dikh rahe hain, filter me sirf 2 kyun?" — the
   * shipped-but-not-installed exam must appear at the TOP of the cascade (with
   * a 0 count) without breaking the "every option below returns rows" rule.
   */
  it('adds exams the platform ships but has not installed yet, with a 0 count', () => {
    const catalogue = ['JEE Main', 'NEET UG', 'WBJEE'];
    const options = optionsFor(BANK, EMPTY_FILTERS, 'exam', catalogue);

    expect(options.map((o) => o.value)).toEqual(['JEE Main', 'NEET UG', 'WBJEE']);
    expect(options).toContainEqual({ value: 'WBJEE', count: 0 });
    // The exams that DO have rows keep their real counts.
    expect(options).toContainEqual({ value: 'NEET UG', count: 15 });
    expect(options).toContainEqual({ value: 'JEE Main', count: 13 });
  });

  it('never invents 0-count options below the exam level', () => {
    const options = buildFacetOptions(BANK, EMPTY_FILTERS, ['JEE Main', 'NEET UG', 'WBJEE']);

    expect(options.subject.map((o) => o.value)).toEqual(['Biology', 'Chemistry', 'Physics']);
    expect(options.subject.every((o) => o.count > 0)).toBe(true);
  });

  it('does not prune a shipped exam the bank has no rows for yet', () => {
    const picked = { ...EMPTY_FILTERS, exam: 'WBJEE' };
    expect(pruneFilters(BANK, picked, ['JEE Main', 'NEET UG', 'WBJEE'])).toEqual(picked);
    // …but an exam nobody ships and nobody banked is still dropped.
    expect(pruneFilters(BANK, { ...EMPTY_FILTERS, exam: 'SSC CGL' }, ['JEE Main', 'NEET UG', 'WBJEE']))
      .toEqual(EMPTY_FILTERS);
  });

  it('falls back to the rows on screen when the facets endpoint is unavailable', () => {
    const fallback = combosFromQuestions([
      { examType: 'NEET UG', subject: 'Biology', chapter: 'Cell: The Unit of Life', topic: 'Cell Wall', year: 2026, difficulty: 'Medium' },
      { examType: 'NEET UG', subject: 'Biology', chapter: 'Cell: The Unit of Life', topic: 'Cell Wall', year: 2026, difficulty: 'Medium' },
      { examType: 'NEET UG', subject: 'Chemistry', chapter: 'Classification of Elements', year: 2025 },
    ]);

    expect(fallback).toHaveLength(2);
    expect(fallback[0].n).toBe(2);
    expect(optionsFor(fallback, { ...EMPTY_FILTERS, exam: 'NEET UG' }, 'subject').map((o) => o.value)).toEqual([
      'Biology',
      'Chemistry',
    ]);
    // An untagged topic is not an option — it is absence, not a value.
    expect(optionsFor(fallback, { ...EMPTY_FILTERS, subject: 'Chemistry' }, 'topic')).toEqual([]);
  });
});

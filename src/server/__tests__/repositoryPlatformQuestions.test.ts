/**
 * Admin Console ↔ repository-backed banks: the leg that stops the composer
 * and the filter dropdowns from answering ZERO for installed content.
 */
import { describe, it, expect } from 'vitest';
import {
  repoQuestionMatches,
  repositoryPlatformRows,
  repositoryPlatformRowsByIds,
  mergedRepositorySlice,
} from '../repositoryPlatformQuestions';
import {
  activateRepositoryBank,
  clearContentHashCache,
  clearRepositoryIndexCache,
  type ActivationClient,
} from '../repositoryBanks';
import { loadQuestionBank } from '../questionBanks';

const BITSAT = 'bitsat-pyq-2009-2025';

const EMPTY_FILTERS = { exam: '', subject: '', chapter: '', topic: '', difficulty: '', year: 0, paper: '', search: '' };

/** In-memory activation store, same shape as repositoryBanks.test.ts uses. */
function fakeStore() {
  const rows = new Map<string, Record<string, unknown>>();
  const from = (table: string) => {
    if (table !== 'bank_activations') throw new Error(`unexpected table ${table}`);
    return {
      select: () => Promise.resolve({ data: [...rows.values()], error: null }),
      upsert: (row: Record<string, unknown>) => {
        rows.set(String(row.bank_id), { ...row });
        return Promise.resolve({ error: null });
      },
    };
  };
  return { db: { from } as unknown as ActivationClient };
}

describe('mergedRepositorySlice — page arithmetic', () => {
  const repo = Array.from({ length: 100 }, (_, i) => `repo-${i}`);

  it('serves DB rows until the DB bank is exhausted, then repository rows', () => {
    // DB has 40 rows; the whole repository leg follows them
    expect(mergedRepositorySlice(repo, { dbRowsOnPage: 25, dbCount: 40, offset: 0, limit: 25 })).toEqual([]);
    // straddles the boundary: 20 DB rows + 5 repository rows
    expect(mergedRepositorySlice(repo, { dbRowsOnPage: 20, dbCount: 40, offset: 20, limit: 25 })).toEqual(repo.slice(0, 5));
    // fully inside the repository leg
    expect(mergedRepositorySlice(repo, { dbRowsOnPage: 0, dbCount: 40, offset: 50, limit: 25 })).toEqual(repo.slice(10, 35));
  });

  it('serves nothing from the repository when the boundary count failed', () => {
    expect(mergedRepositorySlice(repo, { dbRowsOnPage: 0, dbCount: null, offset: 25, limit: 25 })).toEqual([]);
  });

  it('serves nothing when the page is still inside the DB bank', () => {
    expect(mergedRepositorySlice(repo, { dbRowsOnPage: 25, dbCount: 10_000, offset: 500, limit: 25 })).toEqual([]);
  });
});

describe('repositoryPlatformRows — the Admin Console leg', () => {
  const store = fakeStore();

  it('returns ZERO for a bank that was never activated (fail closed)', async () => {
    const rows = await repositoryPlatformRows(store.db, { ...EMPTY_FILTERS, exam: 'BITSAT' });
    expect(rows).toEqual([]);
  });

  it('returns the activated bank’s questions as snake_case rows', async () => {
    clearContentHashCache();
    clearRepositoryIndexCache();
    await activateRepositoryBank(store.db, BITSAT, 'admin-1');
    const rows = await repositoryPlatformRows(store.db, { ...EMPTY_FILTERS, exam: 'BITSAT' });
    expect(rows.length).toBeGreaterThan(2000);
    const row = rows[0];
    expect(row.exam_type).toBe('BITSAT');
    expect(row.question_text).toBeTruthy();
    expect(Array.isArray(row.options)).toBe(true);
    expect(row.source).toBe('repository');
    expect(row.author_id).toBe('');
    // subject filter narrows
    const physics = await repositoryPlatformRows(store.db, { ...EMPTY_FILTERS, exam: 'BITSAT', subject: 'Physics' });
    expect(physics.length).toBeGreaterThan(0);
    expect(physics.length).toBeLessThan(rows.length);
    expect(physics.every((r) => String(r.subject).toLowerCase() === 'physics')).toBe(true);
    // tolerant exam label: case/spacing differences still match
    const lower = await repositoryPlatformRows(store.db, { ...EMPTY_FILTERS, exam: 'bitsat' });
    expect(lower.length).toBe(rows.length);
  });

  it('resolves repository rows for ids the questions table does not hold', async () => {
    const bank = await loadQuestionBank(BITSAT);
    const sample = (bank?.questions ?? []).slice(0, 2).map((q) => q.id);
    const found = await repositoryPlatformRowsByIds(store.db, sample);
    expect(found.size).toBe(2);
    for (const row of found.values()) {
      expect(row.exam_type).toBe('BITSAT');
      expect(row.question_text).toBeTruthy();
    }
    const missing = await repositoryPlatformRowsByIds(store.db, ['jee-main-2026-04-02-s1-q1']);
    expect(missing.size).toBe(0);
  });
});

describe('repoQuestionMatches — filter semantics mirror the DB leg', () => {
  const q = {
    id: 'x-1',
    subject: 'Physics',
    chapter: 'Electrostatics',
    topic: 'Coulomb Law',
    examType: 'BITSAT',
    year: 2019,
    shiftOrSet: 'Shift 1',
    questionText: 'A point charge is placed in a uniform electric field',
    questionType: 'single_correct',
    options: ['a', 'b', 'c', 'd'],
    correctOptionIndex: 0,
    explanation: '',
    difficulty: 'Medium',
    tags: [],
  } as const;
  const bankExam = 'BITSAT';

  it('matches with every filter unset', () => {
    expect(repoQuestionMatches(q as never, bankExam, EMPTY_FILTERS)).toBe(true);
  });

  it('chapter and topic match as case-insensitive substrings, like the ilike ladder', () => {
    expect(repoQuestionMatches(q as never, bankExam, { ...EMPTY_FILTERS, chapter: 'electro' })).toBe(true);
    expect(repoQuestionMatches(q as never, bankExam, { ...EMPTY_FILTERS, chapter: 'MAGNET' })).toBe(false);
    expect(repoQuestionMatches(q as never, bankExam, { ...EMPTY_FILTERS, topic: 'coulomb' })).toBe(true);
  });

  it('year, paper, difficulty and search are all enforced', () => {
    expect(repoQuestionMatches(q as never, bankExam, { ...EMPTY_FILTERS, year: 2019 })).toBe(true);
    expect(repoQuestionMatches(q as never, bankExam, { ...EMPTY_FILTERS, year: 2020 })).toBe(false);
    expect(repoQuestionMatches(q as never, bankExam, { ...EMPTY_FILTERS, paper: 'Shift 1' })).toBe(true);
    expect(repoQuestionMatches(q as never, bankExam, { ...EMPTY_FILTERS, paper: 'Shift 2' })).toBe(false);
    expect(repoQuestionMatches(q as never, bankExam, { ...EMPTY_FILTERS, difficulty: 'Medium' })).toBe(true);
    expect(repoQuestionMatches(q as never, bankExam, { ...EMPTY_FILTERS, difficulty: 'Hard' })).toBe(false);
    expect(repoQuestionMatches(q as never, bankExam, { ...EMPTY_FILTERS, search: 'uniform electric' })).toBe(true);
    expect(repoQuestionMatches(q as never, bankExam, { ...EMPTY_FILTERS, search: 'entropy' })).toBe(false);
  });
});

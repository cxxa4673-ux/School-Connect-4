/**
 * pyqBank — the stub + hydrate loader that replaced the 25 MB boot download.
 *
 * Guards the three promises the rest of the app now relies on:
 *   1. a stub bank round-trips through the IndexedDB cache using the server
 *      version (second load with "unchanged" → zero rows downloaded);
 *   2. hydration fetches only stubs, once, even when two screens ask at the
 *      same time; and
 *   3. `applyHydration` never touches already-hydrated rows or reorders.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../dataService', () => ({
  fetchPyqBankStubs: vi.fn(),
  fetchQuestionsByIds: vi.fn(),
}));

import { fetchPyqBankStubs, fetchQuestionsByIds, type PyqStubTuple } from '../dataService';
import {
  applyHydration,
  forgetPyqBankCache,
  hydrateStubs,
  isQuestionStub,
  loadPyqBankStubs,
  mergeBankDirectory,
  stubToQuestion,
} from '../pyqBank';
import type { Question } from '../../types';

const tuple = (id: string, year = 2024): PyqStubTuple =>
  [id, 'Physics', 'Kinematics', 'Projectile', year, '2024-01-27 Shift 1', 'single_correct', 'Medium', 'JEE Main'] as PyqStubTuple;

const full = (id: string): Question => ({
  ...stubToQuestion(tuple(id)),
  questionText: `Q ${id}`,
  options: ['a', 'b', 'c', 'd'],
});

beforeEach(async () => {
  vi.mocked(fetchPyqBankStubs).mockReset();
  vi.mocked(fetchQuestionsByIds).mockReset();
  await forgetPyqBankCache('JEE Main');
});

describe('stubToQuestion / isQuestionStub', () => {
  it('expands the positional tuple into a tagged question with no text or key', () => {
    const q = stubToQuestion(tuple('q1'));
    expect(q).toMatchObject({ id: 'q1', subject: 'Physics', chapter: 'Kinematics', year: 2024, shiftOrSet: '2024-01-27 Shift 1' });
    expect(q.questionText).toBe('');
    expect(q.options).toEqual([]);
    expect(q.correctOptionIndex).toBe(-1);
    expect(isQuestionStub(q)).toBe(true);
    expect(isQuestionStub(full('q1'))).toBe(false);
  });
});

describe('loadPyqBankStubs', () => {
  it('downloads once, then re-uses the cache when the server says unchanged', async () => {
    vi.mocked(fetchPyqBankStubs).mockResolvedValueOnce({ version: 'v1', rows: [tuple('a'), tuple('b')], unchanged: false });
    const first = await loadPyqBankStubs('JEE Main');
    expect(first?.source).toBe('network');
    expect(first?.questions.map((q) => q.id)).toEqual(['a', 'b']);

    vi.mocked(fetchPyqBankStubs).mockResolvedValueOnce({ version: 'v1', rows: null, unchanged: true });
    const second = await loadPyqBankStubs('JEE Main');
    expect(vi.mocked(fetchPyqBankStubs).mock.calls[1][1]).toBe('v1'); // sent the known version
    expect(second?.source).toBe('cache');
    expect(second?.questions.map((q) => q.id)).toEqual(['a', 'b']);
  });

  it('serves the cached bank when the network is down, and null when there is nothing at all', async () => {
    vi.mocked(fetchPyqBankStubs).mockResolvedValueOnce(null);
    expect(await loadPyqBankStubs('JEE Main')).toBeNull();

    vi.mocked(fetchPyqBankStubs).mockResolvedValueOnce({ version: 'v2', rows: [tuple('x')], unchanged: false });
    await loadPyqBankStubs('JEE Main');
    vi.mocked(fetchPyqBankStubs).mockResolvedValueOnce(null);
    const offline = await loadPyqBankStubs('JEE Main');
    expect(offline?.source).toBe('cache-offline');
    expect(offline?.questions[0].id).toBe('x');
  });
});

describe('hydrateStubs / applyHydration', () => {
  it('fetches only the stubs and de-duplicates concurrent requests', async () => {
    vi.mocked(fetchQuestionsByIds).mockImplementation(async (ids) => ids.map(full));
    const rows = [stubToQuestion(tuple('s1')), full('h1'), stubToQuestion(tuple('s2'))];
    const [m1, m2] = await Promise.all([hydrateStubs(rows), hydrateStubs(rows)]);
    expect(fetchQuestionsByIds).toHaveBeenCalledTimes(1);
    expect([...vi.mocked(fetchQuestionsByIds).mock.calls[0][0]].sort()).toEqual(['s1', 's2']);
    expect([...m1.keys()].sort()).toEqual(['s1', 's2']);
    expect([...m2.keys()].sort()).toEqual(['s1', 's2']);

    const merged = applyHydration(rows, m1);
    expect(merged.map((q) => q.id)).toEqual(['s1', 'h1', 's2']);
    expect(merged.every((q) => !isQuestionStub(q))).toBe(true);
    expect(merged[1]).toBe(rows[1]); // untouched reference for already-full rows
  });

  it('returns the same array when nothing changed', async () => {
    const rows = [full('a')];
    expect(applyHydration(rows, new Map())).toBe(rows);
    await expect(hydrateStubs(rows)).resolves.toEqual(new Map());
  });
});

describe('mergeBankDirectory', () => {
  it('keeps hydrated rows only for an unchanged directory, and preserves own unsynced uploads', () => {
    const old = full('old');
    const own = { ...full('own'), authorId: 'user-1' };
    const foreign = { ...full('foreign'), authorId: 'other' };
    const incoming = [stubToQuestion(tuple('old')), stubToQuestion(tuple('new'))];
    const previous = [old, own, foreign];
    const same = mergeBankDirectory(previous, incoming, 'user-1', true);
    expect(same.map((q) => q.id)).toEqual(['own', 'old', 'new']);
    expect(same[1].questionText).toBe('Q old');
    const changed = mergeBankDirectory(previous, incoming, 'user-1', false);
    expect(changed.map((q) => q.id)).toEqual(['own', 'old', 'new']);
    expect(isQuestionStub(changed[1])).toBe(true);
  });
});

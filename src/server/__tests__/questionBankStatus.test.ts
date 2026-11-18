import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { QuestionBankSummary } from '../questionBanks';
import { BANK_STATUS_BATCH_SIZE, questionBankStatuses } from '../questionBankStatus';

const bank = (n: number): QuestionBankSummary => ({
  id: 'bitsat', title: 'BITSAT', exam: 'BITSAT', description: '', licence: '', questionCount: n * 3,
  tests: Array.from({ length: n }, (_, i) => ({ id: `paper-${i}`, title: 'Paper', questionCount: 3 })),
});

function fakeDb(options: { failTests?: boolean; failCounts?: boolean } = {}) {
  const queries: Array<{ table: string; ids: string[] }> = [];
  const client = {
    from(table: string) {
      return { select: () => ({ in: (_column: string, ids: string[]) => {
        queries.push({ table, ids });
        const data = table === 'tests'
          ? ids.map((id) => ({ id, deleted_at: id === 'paper-3' ? 'deleted' : null }))
          : null;
        const response = table === 'tests'
          ? { data, error: options.failTests ? { message: 'tests unavailable' } : null }
          : { data: null, count: ids.length * 3, error: options.failCounts ? { message: 'count unavailable' } : null };
        // Tests use .in as a promise; question counts add .is before awaiting.
        return Object.assign(Promise.resolve(response), { is: () => Promise.resolve(response) });
      } }) };
    },
  };
  return { db: client as unknown as SupabaseClient, queries };
}

describe('question bank install status', () => {
  it('batches large paper lists, excludes deleted papers and counts only their active questions', async () => {
    const { db, queries } = fakeDb();
    const [result] = await questionBankStatuses(db, [bank(95)]);
    expect(result.installed).toEqual({ tests: 94, questions: 282 });
    expect(queries.every((q) => q.ids.length <= BANK_STATUS_BATCH_SIZE)).toBe(true);
    expect(queries.filter((q) => q.table === 'tests')).toHaveLength(3);
    expect(queries.filter((q) => q.table === 'questions')).toHaveLength(3);
    expect(queries.filter((q) => q.table === 'questions').flatMap((q) => q.ids)).not.toContain('paper-3');
  });

  it('does not claim papers are uninstalled if the lookup fails', async () => {
    await expect(questionBankStatuses(fakeDb({ failTests: true }).db, [bank(2)])).rejects.toThrow('tests unavailable');
  });

  it('marks counts unknown rather than zero when a count fails', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const [result] = await questionBankStatuses(fakeDb({ failCounts: true }).db, [bank(2)]);
      expect(result.installed).toBeNull();
    } finally { spy.mockRestore(); }
  });
});

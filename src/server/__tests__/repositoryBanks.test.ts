/**
 * Repository-backed banks — activation → visibility → paper → hydration → scoring.
 *
 * The contract under test:
 *
 *   1. activation writes ONE metadata row and NOTHING else;
 *   2. only ACTIVE banks are visible/serveable (stubs, papers, hydration, keys);
 *   3. deactivation hides the bank again, but the row is kept for the audit;
 *   4. a missing activation store fails closed (503) and never serves content;
 *   5. the official JEE Advanced 2025 flow (48-question papers, paper-specific
 *      schemes) works on repository rows exactly as it does on DB rows;
 *   6. no answer key ever leaves through the student-facing payloads.
 *
 * The Supabase slice is faked in-memory; the bank content is the real thing.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  activateRepositoryBank,
  deactivateRepositoryBank,
  readActivationRows,
  repositoryPaperList,
  repositoryStubs,
  repositoryOpenPaper,
  hydrateRepositoryQuestions,
  repositoryKeyRow,
  repositoryBankStatuses,
  loadScorablePaperWithRepository,
  clearContentHashCache,
  clearRepositoryIndexCache,
  type ActivationClient,
} from '../repositoryBanks';
import { loadQuestionBank, listQuestionBanks } from '../questionBanks';
import { questionHasScorableAnswerKey } from '../preparationPaper';
import { advanced2025Schemes } from '../../lib/advanced2025Marking';
import { containsDisputedPyq } from '../../lib/disputedPyq';
import { PaperError } from '../preparationPaper';

const BITSAT = 'bitsat-pyq-2009-2025';
const ADVANCED = 'jee-advanced-pyq-1978-2025';
const NON_REPO = 'jee-main-pyq-2025';

interface FakeStoreOptions {
  missingTable?: boolean;
  failRead?: boolean;
}

function fakeActivationStore(options: FakeStoreOptions = {}) {
  const rows = new Map<string, Record<string, unknown>>();
  const calls: { op: string; row?: Record<string, unknown> }[] = [];
  const from = (table: string) => {
    if (table !== 'bank_activations') throw new Error(`unexpected table ${table}`);
    return {
      select: () => {
        if (options.missingTable) {
          return Promise.resolve({
            data: null,
            error: { code: '42P01', message: 'relation "public.bank_activations" does not exist' },
          });
        }
        if (options.failRead) {
          return Promise.resolve({ data: null, error: { code: 'XX000', message: 'connection reset' } });
        }
        return Promise.resolve({ data: [...rows.values()], error: null });
      },
      upsert: (row: Record<string, unknown>) => {
        calls.push({ op: 'upsert', row });
        if (options.missingTable) {
          return Promise.resolve({
            error: { code: '42P01', message: 'relation "public.bank_activations" does not exist' },
          });
        }
        rows.set(String(row.bank_id), { ...row });
        return Promise.resolve({ error: null });
      },
    };
  };
  return {
    db: { from } as unknown as ActivationClient,
    rows,
    calls,
    /** Convenience: the same object typed as the full Supabase client the routes pass. */
    asSupabase: () => ({ from }) as unknown as SupabaseClient,
  };
}

const practiceId = (suffix: string) => `practice_123e4567-e89b-12d3-a456-${suffix.padStart(12, '0')}`;

beforeEach(() => {
  clearContentHashCache();
  clearRepositoryIndexCache();
});

describe('activation lifecycle', () => {
  it('activates a repository bank: one metadata row, no content copied', async () => {
    const { db, rows, calls } = fakeActivationStore();
    const activation = await activateRepositoryBank(db, BITSAT, 'admin-1');
    expect(activation.active).toBe(true);
    expect(activation.questionCount).toBe(2495);
    expect(activation.testCount).toBe(20);
    expect(activation.contentVersion).toMatch(/^[0-9a-f]{64}$/);
    expect(calls).toHaveLength(1);
    const row = rows.get(BITSAT)!;
    expect(row.active).toBe(true);
    expect(row.bank_id).toBe(BITSAT);
    // The metadata row must never carry question content.
    expect(JSON.stringify(row)).not.toContain('question_text');
  });

  it('refuses banks that are not repository-backed', async () => {
    const { db } = fakeActivationStore();
    await expect(activateRepositoryBank(db, NON_REPO, null)).rejects.toMatchObject({ status: 404, code: 'BANK_NOT_FOUND' });
  });

  it('reports a missing activation store as 503 ACTIVATION_STORE_MISSING', async () => {
    const missing = fakeActivationStore({ missingTable: true });
    await expect(activateRepositoryBank(missing.db, BITSAT, null)).rejects.toMatchObject({
      status: 503,
      code: 'ACTIVATION_STORE_MISSING',
    });
    await expect(readActivationRows(missing.db)).rejects.toMatchObject({
      status: 503,
      code: 'ACTIVATION_STORE_MISSING',
    });
    // …and student-facing reads fail closed the same way.
    await expect(repositoryPaperList(missing.db)).rejects.toMatchObject({ status: 503 });
  });

  it('reports an unreadable store as 503 ACTIVATION_STORE_UNREADABLE', async () => {
    const broken = fakeActivationStore({ failRead: true });
    await expect(readActivationRows(broken.db)).rejects.toMatchObject({
      status: 503,
      code: 'ACTIVATION_STORE_UNREADABLE',
    });
  });

  it('deactivation flips the flag but keeps the row for the audit trail', async () => {
    const { db, rows } = fakeActivationStore();
    await activateRepositoryBank(db, BITSAT, 'admin-1');
    const off = await deactivateRepositoryBank(db, BITSAT, 'admin-2');
    expect(off.active).toBe(false);
    const row = rows.get(BITSAT)!;
    expect(row.active).toBe(false);
    expect(row.question_count).toBe(2495);
    // Re-activation works afterwards.
    const on = await activateRepositoryBank(db, BITSAT, 'admin-3');
    expect(on.active).toBe(true);
  });
});

describe('student visibility — only ACTIVE banks serve', () => {
  it('papers are hidden before activation, listed after, hidden again after deactivation', async () => {
    const { db } = fakeActivationStore();
    expect((await repositoryPaperList(db)).papers).toHaveLength(0);

    await activateRepositoryBank(db, BITSAT, 'admin-1');
    const listed = await repositoryPaperList(db);
    expect(listed.papers).toHaveLength(20);
    expect(listed.papers.every((p) => (p as { repositoryBacked?: boolean }).repositoryBacked === true)).toBe(true);
    expect(listed.papers.every((p) => (p as { isPublic?: boolean }).isPublic === true)).toBe(true);
    expect(listed.papers.every((p) => (p as { institutionId?: unknown }).institutionId == null)).toBe(true);
    expect(typeof listed.version).toBe('string');

    await deactivateRepositoryBank(db, BITSAT, 'admin-1');
    expect((await repositoryPaperList(db)).papers).toHaveLength(0);
  });

  it('openPaper refuses unknown/inactive papers and answers answer-free for active ones', async () => {
    const { db } = fakeActivationStore();
    expect(await repositoryOpenPaper(db, 'bitsat-2009')).toBeNull();

    await activateRepositoryBank(db, BITSAT, 'admin-1');
    const paper = await repositoryOpenPaper(db, 'bitsat-2009');
    expect(paper).not.toBeNull();
    expect(paper!.questions.length).toBeGreaterThan(0);
    for (const q of paper!.questions) {
      expect(q).not.toHaveProperty('correctOptionIndex');
      expect(q).not.toHaveProperty('correct_option_index');
      expect(q).not.toHaveProperty('correctOptionIndices');
      expect(q).not.toHaveProperty('numericalAnswer');
      expect(q).not.toHaveProperty('explanation');
      expect(q).toHaveProperty('questionText');
      expect(q).toHaveProperty('options');
    }
    const meta = paper!.meta as Record<string, unknown>;
    expect(meta.repository_backed).toBe(true);
    expect(meta.bank_id).toBe(BITSAT);
    expect(meta.status).toBe('published');
    // Never an institution paper: everyone (role permits) may sit it.
    expect(meta.institution_id).toBeNull();
    expect(meta.is_public).toBe(true);
  });

  it('stubs are scoped by exam, versioned, and `unchanged` short-circuits', async () => {
    const { db } = fakeActivationStore();
    await activateRepositoryBank(db, BITSAT, 'admin-1');
    const bitsat = await repositoryStubs(db, 'BITSAT');
    expect(bitsat.rows).not.toBeNull();
    expect(bitsat.rows!).toHaveLength(2495);
    expect((await repositoryStubs(db, 'JEE Main')).rows).toHaveLength(0);
    expect((await repositoryStubs(db, null)).rows).toHaveLength(2495);

    const same = await repositoryStubs(db, 'BITSAT', bitsat.version);
    expect(same.unchanged).toBe(true);
    expect(same.rows).toBeNull();

    // Activating another bank changes the feed version.
    await activateRepositoryBank(db, ADVANCED, 'admin-1');
    const after = await repositoryStubs(db, 'BITSAT', bitsat.version);
    expect(after.unchanged).toBe(false);
    expect(after.rows!.length).toBe(2495);
  });

  it('hydration returns answer-free rows only for ACTIVE banks', async () => {
    const { db } = fakeActivationStore();
    const bank = (await loadQuestionBank(BITSAT))!;
    const sample = bank.questions[0];
    expect(await hydrateRepositoryQuestions(db, [sample.id])).toEqual([]);

    await activateRepositoryBank(db, BITSAT, 'admin-1');
    const rows = await hydrateRepositoryQuestions(db, [sample.id, 'no-such-question']);
    expect(rows).toHaveLength(1);
    expect(rows[0].id).toBe(sample.id);
    expect(rows[0]).not.toHaveProperty('correctOptionIndex');
    expect(rows[0]).not.toHaveProperty('explanation');
  });
});

describe('scoring — the /submit path resolves repository content', () => {
  it('loads a repository paper with keys, fully scorable', async () => {
    const { db, asSupabase } = fakeActivationStore();
    await activateRepositoryBank(db, BITSAT, 'admin-1');
    const result = await loadScorablePaperWithRepository(asSupabase(), null, {
      testId: 'bitsat-2009',
      userId: 'student-1',
    });
    expect(result).not.toBeNull();
    expect(result!.custom).toBe(false);
    expect(result!.repository.bankIds).toEqual([BITSAT]);
    const bank = (await loadQuestionBank(BITSAT))!;
    expect(result!.questions).toHaveLength(bank.tests.find((t) => t.id === 'bitsat-2009')!.questionIds.length);
    for (const q of result!.questions) {
      expect(questionHasScorableAnswerKey(q)).toBe(true);
    }
    // The keys must be the bank's own keys.
    const bankById = new Map(bank.questions.map((q) => [q.id, q]));
    for (const q of result!.questions) {
      expect(q.correct_option_index).toBe(bankById.get(String(q.id))!.correctOptionIndex);
    }
  });

  it('returns null for a deactivated bank (caller falls back to the Supabase 404)', async () => {
    const { db, asSupabase } = fakeActivationStore();
    await activateRepositoryBank(db, BITSAT, 'admin-1');
    await deactivateRepositoryBank(db, BITSAT, 'admin-1');
    const result = await loadScorablePaperWithRepository(asSupabase(), null, {
      testId: 'bitsat-2009',
      userId: 'student-1',
    });
    expect(result).toBeNull();
  });

  it('the official JEE Advanced 2025 marking scheme applies to repository rows', async () => {
    const { db, asSupabase } = fakeActivationStore();
    await activateRepositoryBank(db, ADVANCED, 'admin-1');
    for (const testId of ['jee-adv-jee-advanced-2025-paper-1-online', 'jee-adv-jee-advanced-2025-paper-2-online']) {
      const result = await loadScorablePaperWithRepository(asSupabase(), null, { testId, userId: 'student-1' });
      expect(result).not.toBeNull();
      expect(result!.questions).toHaveLength(48);
      const schemes = advanced2025Schemes(testId, result!.questions as never);
      expect(schemes).not.toBeNull();
      expect(schemes!.size).toBe(48);
    }
  });

  it('disputed PYQs ride along flagged — the submit gate blocks them, not the loader', async () => {
    const { db, asSupabase } = fakeActivationStore();
    await activateRepositoryBank(db, BITSAT, 'admin-1');
    const result = await loadScorablePaperWithRepository(asSupabase(), null, {
      testId: 'bitsat-2017',
      userId: 'student-1',
    });
    expect(result).not.toBeNull();
    expect(containsDisputedPyq(result!.questions as { id: string }[])).toBe(true);
  });

  it('custom drills: repository questions resolve; unknown ids fail closed', async () => {
    const { db, asSupabase } = fakeActivationStore();
    await activateRepositoryBank(db, BITSAT, 'admin-1');
    const bank = (await loadQuestionBank(BITSAT))!;
    const sample = bank.questions[0].id;

    const ok = await loadScorablePaperWithRepository(asSupabase(), null, {
      testId: practiceId('000000000001'),
      userId: 'student-1',
      questionIds: [sample],
    });
    expect(ok).not.toBeNull();
    expect(ok!.custom).toBe(true);
    expect(ok!.questions.map((q) => q.id)).toEqual([sample]);
    expect(ok!.repository.bankIds).toEqual([BITSAT]);

    // Without a public reader the unknown id cannot be verified — refuse.
    await expect(
      loadScorablePaperWithRepository(asSupabase(), null, {
        testId: practiceId('000000000002'),
        userId: 'student-1',
        questionIds: [sample, 'no-such-question-id'],
      }),
    ).rejects.toMatchObject({ status: 503, code: 'PRACTICE_UNAVAILABLE' });

    // With a reader, an id that is not publicly visible fails closed as 403.
    const emptyReader = {
      from: () => ({
        select: () => ({
          in: () => ({
            is: () => Promise.resolve({ data: [], error: null }),
          }),
        }),
      }),
    } as unknown as SupabaseClient;
    await expect(
      loadScorablePaperWithRepository(asSupabase(), emptyReader, {
        testId: practiceId('000000000003'),
        userId: 'student-1',
        questionIds: [sample, 'no-such-question-id'],
      }),
    ).rejects.toMatchObject({ status: 403, code: 'PRACTICE_NOT_AVAILABLE' });
  });
});

describe('key lookup for /api/pyq/check', () => {
  it('returns the key only while the bank is activated', async () => {
    const { db } = fakeActivationStore();
    const bank = (await loadQuestionBank(BITSAT))!;
    const sample = bank.questions[0];
    expect(await repositoryKeyRow(db, sample.id)).toBeNull();

    await activateRepositoryBank(db, BITSAT, 'admin-1');
    const row = await repositoryKeyRow(db, sample.id);
    expect(row).not.toBeNull();
    expect(row!.correct_option_index).toBe(sample.correctOptionIndex);

    await deactivateRepositoryBank(db, BITSAT, 'admin-1');
    expect(await repositoryKeyRow(db, sample.id)).toBeNull();
  });
});

describe('admin status reporting', () => {
  it('reports 0/0 for never-activated repo banks, real counts after activation, null on store outage', async () => {
    const { db } = fakeActivationStore();
    const banks = listQuestionBanks();
    const before = await repositoryBankStatuses(db, banks);
    expect(before.get(BITSAT)).toEqual({ tests: 0, questions: 0 });

    await activateRepositoryBank(db, BITSAT, 'admin-1');
    const after = await repositoryBankStatuses(db, banks);
    expect(after.get(BITSAT)).toEqual({ tests: 20, questions: 2495 });

    const down = await repositoryBankStatuses(fakeActivationStore({ missingTable: true }).db, banks);
    expect(down.get(BITSAT)).toBeNull();
  });
});

describe('deployment integrity of every shipped bank (fast smoke)', () => {
  it('each repository bank activates cleanly against the fake store', async () => {
    const { db } = fakeActivationStore();
    const bankIds = [
      ADVANCED,
      BITSAT,
      'mht-cet-pyq-2019-2025',
      'kcet-community-pyq',
      'kcet-biology-community-pyq',
      'ap-eapcet-community-pyq',
      'tg-eapcet-community-pyq',
      'gujcet-community-pyq',
      'comedk-community-pyq',
      'viteee-community-pyq',
    ];
    for (const bankId of bankIds) {
      const activation = await activateRepositoryBank(db, bankId, null);
      expect(activation.questionCount, bankId).toBeGreaterThan(0);
      expect(activation.testCount, bankId).toBeGreaterThan(0);
    }
  }, 180_000);
});

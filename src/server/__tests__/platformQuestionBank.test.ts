/**
 * Platform-admin question bank listing (GET /api/platform-content/questions).
 *
 * What broke: the route ordered by `questions.created_at`, a column no
 * migration ever created (the base table stops at `tags`; migration 010 only
 * added `updated_at`/`created_by`). `.order()` sat OUTSIDE the fallback ladder,
 * so it was applied to every attempt — including `select('*')` — and Postgres
 * failed the whole query with `42703: column questions.created_at does not
 * exist`. The owner could ADD questions but the bank list answered
 * `500 Bank load nahi hua` on every properly-migrated project.
 *
 * Migration 037 adds the column; these cases pin the two halves of the fix:
 * the happy path really orders by `created_at`, and a deploy that has not run
 * 037 yet still gets its bank instead of a 500.
 */
import { describe, expect, it, vi } from 'vitest';
import { registerPlatformContent } from '../platformContent';

type Handler = (req: any, res: any) => unknown;

/** Minimal Express double: remembers the handler registered per "VERB path". */
function fakeApp() {
  const routes = new Map<string, Handler>();
  const register = (verb: string) => (p: string, ..._mw: unknown[]) => {
    routes.set(`${verb} ${p}`, _mw[_mw.length - 1] as Handler);
  };
  return {
    app: { get: register('GET'), post: register('POST'), put: register('PUT'), delete: register('DELETE') } as any,
    routes,
  };
}

/** Collects `{ ok, status, body }` the way the route writes it. */
function fakeRes() {
  const out: { status: number; body: any } = { status: 200, body: null };
  const res: any = {
    status: (s: number) => { out.status = s; return res; },
    json: (b: any) => { out.body = b; return res; },
  };
  return { res, out };
}

/**
 * PostgREST double that only knows `columns`: any select/order naming something
 * else rejects exactly like Postgres does. Records every attempt so the test
 * can assert on the ladder.
 */
function fakeDb(columns: string[], rows: Record<string, unknown>[]) {
  const attempts: { select: string; order: string; filters: Array<[string, unknown]> }[] = [];
  const has = (c: string) => c === '*' || columns.includes(c);
  // The listing route also reads the repository-bank ACTIVATION table (its
  // content leg) — the double answers that one with an empty store instead of
  // recording it as a bank attempt, which would drown the ladder assertions.
  const from = (table?: string) => {
    if (table === 'bank_activations') {
      const quiet: any = {
        select: () => quiet,
        then: (resolve: (v: unknown) => void) => resolve({ data: [], error: null }),
      };
      return quiet;
    }
    const state: { select: string; order: string; filters: Array<[string, unknown]> } = { select: '', order: '', filters: [] };
    const builder: any = {
      select: (s: string) => { state.select = s; return builder; },
      order: (c: string) => { state.order = c; return builder; },
      range: () => builder,
      is: (c: string) => { if (!has(c)) state.select += `,${c}`; return builder; },
      eq: (col: string, val: unknown) => { state.filters.push([col, val]); return builder; },
      then: (resolve: (v: unknown) => void) => {
        attempts.push({ ...state });
        const named = [...state.select.split(','), state.order].map((c) => c.trim()).filter(Boolean);
        const missing = named.find((c) => !has(c));
        // A real deploy can only return columns it has.
        const projected = rows.map((r) =>
          Object.fromEntries(Object.entries(r).filter(([k]) => columns.includes(k)))
        );
        resolve(
          missing
            ? { data: null, count: null, error: { message: `column questions.${missing} does not exist` } }
            : { data: projected, count: projected.length, error: null }
        );
      },
    };
    return builder;
  };
  return { db: { from } as any, attempts };
}

const BASE_COLUMNS = [
  'id', 'exam_type', 'subject', 'chapter', 'topic', 'year', 'shift_or_set', 'difficulty',
  'question_text', 'question_type', 'options', 'correct_option_index', 'correct_option_indices',
  'explanation', 'author_id', 'deleted_at', 'updated_at',
];

const ROW = {
  id: 'q1', exam_type: 'NEET UG', subject: 'Physics', chapter: 'Optics',
  shift_or_set: '2022-09-04 | NEET-UG | Re-test', question_text: 'Q?', options: ['a', 'b'], correct_option_index: 1,
  created_at: '2026-09-20T10:00:00.000Z', updated_at: '2026-09-19T10:00:00.000Z',
};

async function loadBank(columns: string[], rows: Record<string, unknown>[] = [ROW], query: Record<string, string> = {}) {
  const { app, routes } = fakeApp();
  const { db, attempts } = fakeDb(columns, rows);
  registerPlatformContent(app, vi.fn(), vi.fn(), () => db, () => true);
  const handler = routes.get('GET /api/platform-content/questions')!;
  const { res, out } = fakeRes();
  await handler({ user: { email: 'owner@example.com', id: 'u1' }, query }, res);
  return { out, attempts };
}

describe('platform question bank listing', () => {
  it('orders by created_at once the column exists (migration 037)', async () => {
    const { out, attempts } = await loadBank([...BASE_COLUMNS, 'created_at']);

    expect(out.status).toBe(200);
    expect(out.body.ok).toBe(true);
    expect(out.body.total).toBe(1);
    expect(attempts).toHaveLength(1);
    expect(attempts[0].order).toBe('created_at');
    expect(out.body.questions[0].createdAt).toBe('2026-09-20T10:00:00.000Z');
    expect(out.body.questions[0].shiftOrSet).toBe('2022-09-04 | NEET-UG | Re-test');
  });

  it('still lists the bank on a deploy that has not run 037 yet', async () => {
    const { out, attempts } = await loadBank(BASE_COLUMNS);

    expect(out.status).toBe(200);
    expect(out.body.ok).toBe(true);
    expect(out.body.questions).toHaveLength(1);
    // Fell through the created_at attempts and landed on an existing column.
    expect(attempts.map((a) => a.order)).toEqual(['created_at', 'created_at', 'updated_at']);
    // `updated_at` stands in for the missing creation time instead of ''.
    expect(out.body.questions[0].createdAt).toBe('2026-09-19T10:00:00.000Z');
  });

  it('filters bank rows by exact NEET paper label on the server, not only the current page', async () => {
    const { attempts } = await loadBank([...BASE_COLUMNS, 'created_at'], [ROW], {
      exam: 'NEET UG', paper: '2022-09-04 | NEET-UG | Re-test',
    });
    expect(attempts[0].filters).toContainEqual(['exam_type', 'NEET UG']);
    expect(attempts[0].filters).toContainEqual(['shift_or_set', '2022-09-04 | NEET-UG | Re-test']);
  });

  it('never presents a missing answer key as option A in the admin bank', async () => {
    const { out } = await loadBank([...BASE_COLUMNS, 'created_at'], [{ ...ROW, correct_option_index: null }]);
    expect(out.body.questions[0].correctOptionIndex).toBe(-1);
  });

  it('still lists the bank on a deploy that has not run the multi-correct migration', async () => {
    // Pre-migration schema: the CORE select asks for correct_option_indices,
    // PostgREST answers "column … does not exist", and the ladder below must
    // fall through to an attempt that only selects columns that DO exist.
    const { out, attempts } = await loadBank(BASE_COLUMNS.filter((c) => c !== 'correct_option_indices'));

    expect(out.status).toBe(200);
    expect(out.body.ok).toBe(true);
    expect(out.body.questions).toHaveLength(1);
    expect(out.body.questions[0].correctOptionIndices).toEqual([]);
    expect(attempts.length).toBeGreaterThan(1);
  });

  it('never orders by a column it did not also select', async () => {
    const { attempts } = await loadBank(BASE_COLUMNS);
    for (const a of attempts) {
      if (a.select === '*') continue;
      expect(a.select.split(',')).toContain(a.order);
    }
  });

  it('updates all question fields via PUT /api/platform-content/questions/:id', async () => {
    const { app, routes } = fakeApp();
    let updatedPatch: Record<string, unknown> | null = null;
    let targetId = '';
    const db = {
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: () => Promise.resolve({ data: { author_id: 'u1' }, error: null }),
          }),
        }),
        update: (patch: Record<string, unknown>) => {
          updatedPatch = patch;
          return {
            eq: (_col: string, id: string) => {
              targetId = id;
              return Promise.resolve({ error: null });
            },
          };
        },
      }),
    };
    registerPlatformContent(app, vi.fn(), vi.fn(), () => db as any, () => true);
    const putHandler = routes.get('PUT /api/platform-content/questions/:id')!;
    const { res, out } = fakeRes();
    await putHandler(
      {
        user: { email: 'owner@example.com', id: 'u1' },
        params: { id: 'q123' },
        body: {
          questionText: 'Updated question?',
          options: ['Opt 1', 'Opt 2', 'Opt 3', 'Opt 4'],
          correctOptionIndex: 2,
          examType: 'NEET UG',
          subject: 'Chemistry',
          chapter: 'Periodic Classification',
          topic: 'Valency',
          year: 2026,
          difficulty: 'Moderate',
          explanation: 'Because sodium has 1 valence electron.',
        },
      },
      res
    );

    expect(out.status).toBe(200);
    expect(out.body.ok).toBe(true);
    expect(targetId).toBe('q123');
    expect(updatedPatch).toEqual({
      question_text: 'Updated question?',
      options: ['Opt 1', 'Opt 2', 'Opt 3', 'Opt 4'],
      correct_option_index: 2,
      exam_type: 'NEET UG',
      subject: 'Chemistry',
      chapter: 'Periodic Classification',
      topic: 'Valency',
      year: 2026,
      // "Moderate" is a question-bank alias that normalizes onto the
      // canonical Easy/Medium/Hard scale the student PYQ UI reads.
      difficulty: 'Medium',
      explanation: 'Because sodium has 1 valence electron.',
    });
  });
});

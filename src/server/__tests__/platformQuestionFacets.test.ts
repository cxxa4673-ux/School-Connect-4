/**
 * Question-bank taxonomy route (GET /api/platform-content/question-facets).
 *
 * Why it exists: the Admin Console used to filter the bank with free-text
 * boxes — the admin had to guess the exact subject / chapter / topic spelling,
 * and a near-miss answered with an empty bank and no explanation. This route
 * returns the DISTINCT (exam, subject, chapter, topic, year, difficulty)
 * tuples the bank actually holds, with a row count each, so the console can
 * render dropdowns whose every option is guaranteed to return rows.
 *
 * Pinned here:
 *   - tuples are deduped and counted, not echoed row by row;
 *   - the column-fallback ladder keeps working on a deploy that has not run
 *     migration 037 (no `deleted_at`), exactly like the listing route;
 *   - the capability is re-verified server-side (403 for a non-admin).
 */
import { describe, expect, it, vi } from 'vitest';
import { registerPlatformContent } from '../platformContent';

type Handler = (req: any, res: any) => unknown;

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

function fakeRes() {
  const out: { status: number; body: any } = { status: 200, body: null };
  const res: any = {
    status: (s: number) => { out.status = s; return res; },
    json: (b: any) => { out.body = b; return res; },
  };
  return { res, out };
}

/** PostgREST double that only knows `columns` — anything else fails like Postgres. */
function fakeDb(columns: string[], rows: Record<string, unknown>[]) {
  const attempts: { select: string; filters: string[] }[] = [];
  const has = (c: string) => c === '*' || columns.includes(c);
  const from = () => {
    const state = { select: '', filters: [] as string[] };
    const builder: any = {
      select: (s: string) => { state.select = s; return builder; },
      order: () => builder,
      range: () => builder,
      is: (c: string) => { if (!has(c)) state.select += `,${c}`; return builder; },
      eq: (c: string, v: unknown) => { state.filters.push(`${c}=${String(v)}`); return builder; },
      then: (resolve: (v: unknown) => void) => {
        attempts.push({ select: state.select, filters: [...state.filters] });
        const named = state.select.split(',').map((c) => c.trim()).filter(Boolean);
        const missing = named.find((c) => !has(c));
        const kept = rows.filter((r) =>
          state.filters.every((f) => {
            const [col, val] = f.split('=');
            return String(r[col] ?? '') === val;
          })
        );
        const projected = kept.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => columns.includes(k))));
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
  'id', 'exam_type', 'subject', 'chapter', 'topic', 'year', 'difficulty',
  'question_text', 'options', 'correct_option_index', 'author_id', 'updated_at',
];

const ROWS = [
  { id: 'q1', exam_type: 'NEET UG', subject: 'Biology', chapter: 'Cell: The Unit of Life', topic: 'Cell Wall', year: 2026, difficulty: 'Medium', author_id: 'owner' },
  { id: 'q2', exam_type: 'NEET UG', subject: 'Biology', chapter: 'Cell: The Unit of Life', topic: 'Cell Wall', year: 2026, difficulty: 'Medium', author_id: 'someone-else' },
  { id: 'q3', exam_type: 'NEET UG', subject: 'Chemistry', chapter: 'Periodicity', topic: 'Valency', year: 2026, difficulty: 'Medium', author_id: 'owner' },
  { id: 'q4', exam_type: 'JEE Main', subject: 'Physics', chapter: 'Units and Measurements', topic: 'Screw Gauge', year: 2025, difficulty: 'Easy', author_id: 'owner' },
];

async function loadFacets(
  columns: string[],
  query: Record<string, unknown> = {},
  isAdmin = true,
  platformExams?: () => string[],
) {
  const { app, routes } = fakeApp();
  const { db, attempts } = fakeDb(columns, ROWS);
  registerPlatformContent(app, vi.fn(), vi.fn(), () => db, () => isAdmin, platformExams);
  const handler = routes.get('GET /api/platform-content/question-facets')!;
  const { res, out } = fakeRes();
  await handler({ user: { email: 'owner@example.com', id: 'owner' }, query }, res);
  return { out, attempts };
}

describe('platform question-bank facets', () => {
  it('returns deduped tag tuples with a row count each', async () => {
    const { out } = await loadFacets([...BASE_COLUMNS, 'deleted_at']);

    expect(out.status).toBe(200);
    expect(out.body.ok).toBe(true);
    // Four rows, three distinct tuples — the two identical Biology rows merge.
    expect(out.body.combos).toHaveLength(3);
    expect(out.body.combos).toContainEqual({
      exam: 'NEET UG', subject: 'Biology', chapter: 'Cell: The Unit of Life',
      topic: 'Cell Wall', year: 2026, difficulty: 'Medium', n: 2,
    });
    expect(out.body.truncated).toBe(false);
  });

  it('scopes the taxonomy to one author for the "My uploads" view', async () => {
    const { out, attempts } = await loadFacets([...BASE_COLUMNS, 'deleted_at'], { authorId: 'owner' });

    expect(attempts[0].filters).toContain('author_id=owner');
    // Only this admin's three rows, so only their three tuples (count 1 each).
    expect(out.body.combos.map((c: any) => c.n)).toEqual([1, 1, 1]);
    expect(out.body.combos.every((c: any) => c.n === 1)).toBe(true);
  });

  it('still answers on a deploy that has not run migration 037 yet', async () => {
    const { out, attempts } = await loadFacets(BASE_COLUMNS);

    expect(out.status).toBe(200);
    expect(out.body.ok).toBe(true);
    expect(out.body.combos.length).toBeGreaterThan(0);
    // First attempt asked for deleted_at and was rejected; the ladder retried.
    expect(attempts.length).toBeGreaterThan(1);
    expect(attempts[0].select).toContain('deleted_at');
  });

  it('refuses an account without the platform-admin capability', async () => {
    const { out } = await loadFacets([...BASE_COLUMNS, 'deleted_at'], {}, false);

    expect(out.status).toBe(403);
    expect(out.body.code).toBe('NOT_PLATFORM_ADMIN');
  });

  /**
   * "Question manager me 3 exam dikh rahe hain, Question Bank ke filter me 2
   * kyun?" — the banked rows only know about exams somebody already installed,
   * so a fresh deploy's Exam dropdown disagreed with the "Question banks"
   * installer panel right above it. Both now read the shipped catalogue.
   */
  it('carries the exams the platform ships banks for, deduped and sorted', async () => {
    const { out } = await loadFacets(
      [...BASE_COLUMNS, 'deleted_at'],
      {},
      true,
      () => ['WBJEE', 'JEE Main', 'JEE Main', '', '  NEET UG  '],
    );

    expect(out.body.ok).toBe(true);
    expect(out.body.platformExams).toEqual(['JEE Main', 'NEET UG', 'WBJEE']);
  });

  it('degrades to an empty catalogue when nothing is bundled/injected', async () => {
    const { out } = await loadFacets([...BASE_COLUMNS, 'deleted_at']);

    expect(out.body.platformExams).toEqual([]);
  });

  it('never fails the facet read because the catalogue provider blew up', async () => {
    const { out } = await loadFacets([...BASE_COLUMNS, 'deleted_at'], {}, true, () => {
      throw new Error('bundle missing');
    });

    expect(out.body.ok).toBe(true);
    expect(out.body.platformExams).toEqual([]);
    expect(out.body.combos.length).toBeGreaterThan(0);
  });
});

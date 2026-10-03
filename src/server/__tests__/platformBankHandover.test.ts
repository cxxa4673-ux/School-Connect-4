/**
 * The bank outlives the Gmail that uploaded it.
 *
 * LIVE BUG (2026-10): the owner deleted the Google account that held
 * platform-admin access and signed up again with the same address. Admin
 * access came back, but 📚 Question Bank and 🧪 Test Composer were EMPTY —
 * `DELETE /api/auth/account` had hard-deleted every row whose `author_id` was
 * that uid, and the platform's own question bank is authored BY the admin
 * account.
 *
 * Two halves of the fix are pinned here (the delete-account handler itself is
 * pinned in deleteAccountPlatformHandover.test.ts):
 *   1. a row owned by the PLATFORM sentinel is manageable by whichever admin
 *      is signed in now — no "kisi aur admin ka hai" confirmation, because
 *      there is no other admin, only the deployment;
 *   2. `GET /api/platform-content/bank-health` + `POST …/questions/restore`,
 *      so an empty console can say WHY it is empty (0 rows vs everything
 *      withdrawn) and withdrawn rows can actually come back.
 */
import { describe, expect, it, vi } from 'vitest';
import { registerPlatformContent } from '../platformContent';
import { PLATFORM_CONTENT_OWNER_ID } from '../../lib/platformContentOwnership';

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

interface Call {
  table: string;
  op: 'select' | 'update';
  filters: Array<[string, string, unknown]>;
  payload?: Record<string, unknown>;
}

/**
 * In-memory table double. Rows are filtered with the handful of PostgREST
 * operators these routes use, so counts and updates are real rather than
 * asserted-on-intent.
 */
function fakeDb(tables: Record<string, Record<string, unknown>[]>) {
  const calls: Call[] = [];
  const from = (table: string) => {
    const call: Call = { table, op: 'select', filters: [] };
    const matches = (row: Record<string, unknown>) =>
      call.filters.every(([col, op, val]) => {
        const cell = row[col] ?? null;
        if (op === 'eq') return cell === val;
        if (op === 'isNull') return cell === null;
        if (op === 'notNull') return cell !== null;
        if (op === 'like') return String(cell ?? '').startsWith(String(val).replace(/%$/, ''));
        if (op === 'in') return Array.isArray(val) && val.includes(cell as never);
        return true;
      });
    const builder: any = {
      select: (_s: string, _o?: unknown) => { call.op = 'select'; return builder; },
      update: (payload: Record<string, unknown>, _o?: unknown) => {
        call.op = 'update';
        call.payload = payload;
        return builder;
      },
      eq: (col: string, val: unknown) => { call.filters.push([col, 'eq', val]); return builder; },
      is: (col: string, _v: unknown) => { call.filters.push([col, 'isNull', null]); return builder; },
      not: (col: string, _op: string, _v: unknown) => { call.filters.push([col, 'notNull', null]); return builder; },
      like: (col: string, val: unknown) => { call.filters.push([col, 'like', val]); return builder; },
      in: (col: string, vals: unknown[]) => { call.filters.push([col, 'in', vals]); return builder; },
      order: () => builder,
      range: () => builder,
      maybeSingle: () => {
        calls.push({ ...call });
        const hit = (tables[table] || []).find(matches) || null;
        return Promise.resolve({ data: hit, error: null });
      },
      then: (resolve: (v: unknown) => void) => {
        calls.push({ ...call });
        const rows = (tables[table] || []).filter(matches);
        if (call.op === 'update') {
          for (const row of rows) Object.assign(row, call.payload);
        }
        resolve({ data: rows, count: rows.length, error: null });
      },
    };
    return builder;
  };
  return { db: { from } as any, calls };
}

const ADMIN = { user: { id: 'admin-2', email: 'owner@example.com' } };

function routesFor(tables: Record<string, Record<string, unknown>[]>) {
  const { app, routes } = fakeApp();
  const { db, calls } = fakeDb(tables);
  registerPlatformContent(app, vi.fn(), vi.fn(), () => db, () => true);
  return { routes, calls, tables };
}

const question = (over: Record<string, unknown> = {}) => ({
  id: 'q_pf_1',
  exam_type: 'NEET UG',
  subject: 'Biology',
  chapter: 'Cell',
  topic: 'Cytology',
  year: 2015,
  shift_or_set: null,
  difficulty: 'Medium',
  question_text: 'Verified question',
  question_type: 'single_correct',
  options: ['a', 'b', 'c', 'd'],
  correct_option_index: 1,
  explanation: 'Step 1. Step 2. Baaki options galat hain.',
  // Inherited: the admin account that uploaded it was deleted.
  author_id: PLATFORM_CONTENT_OWNER_ID,
  deleted_at: null,
  ...over,
});

describe('inherited platform content is the current admin\'s to manage', () => {
  it('edits a platform-owned question without demanding a confirmation', async () => {
    const { routes } = routesFor({ questions: [question()] });
    const { res, out } = fakeRes();
    await routes.get('PUT /api/platform-content/questions/:id')!(
      { ...ADMIN, params: { id: 'q_pf_1' }, body: { explanation: 'Updated multi-step solution.' } },
      res
    );
    expect(out.status).toBe(200);
    expect(out.body.ok).toBe(true);
  });

  it('still protects another LIVE admin\'s upload', async () => {
    const { routes } = routesFor({ questions: [question({ author_id: 'other-admin' })] });
    const { res, out } = fakeRes();
    await routes.get('PUT /api/platform-content/questions/:id')!(
      { ...ADMIN, params: { id: 'q_pf_1' }, body: { explanation: 'Rewritten.' } },
      res
    );
    expect(out.status).toBe(400);
    expect(out.body.code).toBe('NOT_YOUR_QUESTION');
  });

  it('withdraws a platform-owned question without confirmOther', async () => {
    const rows = [question()];
    const { routes } = routesFor({ questions: rows });
    const { res, out } = fakeRes();
    await routes.get('DELETE /api/platform-content/questions/:id')!(
      { ...ADMIN, params: { id: 'q_pf_1' }, query: {}, body: {} },
      res
    );
    expect(out.body.ok).toBe(true);
    expect(rows[0].deleted_at).toBeTruthy();
  });
});

describe('bank health explains an empty console', () => {
  it('reports 0 rows as a genuinely empty table, not a filter problem', async () => {
    const { routes } = routesFor({ questions: [], tests: [] });
    const { res, out } = fakeRes();
    await routes.get('GET /api/platform-content/bank-health')!({ ...ADMIN, query: {} }, res);
    expect(out.body).toMatchObject({ ok: true, total: 0, live: 0, withdrawn: 0, mine: 0, platformOwned: 0 });
  });

  it('separates withdrawn rows, inherited rows and this admin\'s own uploads', async () => {
    const { routes } = routesFor({
      questions: [
        question({ id: 'q1', author_id: 'admin-2' }),
        question({ id: 'q2', author_id: PLATFORM_CONTENT_OWNER_ID }),
        question({ id: 'q3', author_id: 'other-admin' }),
        question({ id: 'q4', author_id: PLATFORM_CONTENT_OWNER_ID, deleted_at: '2026-10-01T00:00:00.000Z' }),
      ],
      tests: [{ id: 'test_pf_1', author_name: 'School-Connect Official' }],
    });
    const { res, out } = fakeRes();
    await routes.get('GET /api/platform-content/bank-health')!({ ...ADMIN, query: {} }, res);
    expect(out.body).toMatchObject({
      ok: true,
      total: 4,
      live: 3,
      withdrawn: 1,
      mine: 1,
      platformOwned: 1,
      others: 1,
      officialTests: 1,
      ownerId: PLATFORM_CONTENT_OWNER_ID,
    });
  });
});

describe('withdraw is recoverable', () => {
  it('restores every withdrawn question', async () => {
    const rows = [
      question({ id: 'q1', deleted_at: '2026-10-01T00:00:00.000Z' }),
      question({ id: 'q2', deleted_at: '2026-10-02T00:00:00.000Z' }),
      question({ id: 'q3' }),
    ];
    const { routes } = routesFor({ questions: rows });
    const { res, out } = fakeRes();
    await routes.get('POST /api/platform-content/questions/restore')!({ ...ADMIN, body: { scope: 'all' } }, res);
    expect(out.body.ok).toBe(true);
    expect(out.body.restored).toBe(2);
    expect(rows.every((r) => r.deleted_at === null)).toBe(true);
  });

  it('can restrict the restore to this admin\'s own uploads', async () => {
    const rows = [
      question({ id: 'q1', author_id: 'admin-2', deleted_at: '2026-10-01T00:00:00.000Z' }),
      question({ id: 'q2', author_id: 'other-admin', deleted_at: '2026-10-01T00:00:00.000Z' }),
    ];
    const { routes } = routesFor({ questions: rows });
    const { res, out } = fakeRes();
    await routes.get('POST /api/platform-content/questions/restore')!({ ...ADMIN, body: { scope: 'mine' } }, res);
    expect(out.body.restored).toBe(1);
    expect(rows[0].deleted_at).toBeNull();
    expect(rows[1].deleted_at).toBe('2026-10-01T00:00:00.000Z');
  });

  it('refuses a scope it does not understand', async () => {
    const { routes } = routesFor({ questions: [] });
    const { res, out } = fakeRes();
    await routes.get('POST /api/platform-content/questions/restore')!({ ...ADMIN, body: { scope: 'everything' } }, res);
    expect(out.status).toBe(400);
    expect(out.body.code).toBe('BAD_REQUEST');
  });
});

describe('content left behind by a deleted admin account', () => {
  const tablesWithOrphans = () => ({
    questions: [
      question({ id: 'q1', author_id: 'dead-admin' }),
      question({ id: 'q2', author_id: 'dead-admin' }),
      question({ id: 'q3', author_id: 'admin-2' }),
      // Withdrawn rows are not counted as live orphans.
      question({ id: 'q4', author_id: 'dead-admin', deleted_at: '2026-10-01T00:00:00.000Z' }),
    ],
    tests: [
      { id: 'test_pf_1', author_id: 'dead-admin', author_name: 'School-Connect Official' },
      { id: 'test_t_9', author_id: 'dead-admin', author_name: 'Priya Ma\'am' },
    ],
    marketplace_items: [
      { id: 'res_pf_1', author_id: 'dead-admin', is_official: true },
      { id: 'res_x_2', author_id: 'dead-admin', is_official: false },
    ],
    // 'dead-admin' has no profile row — that is what makes its rows orphans.
    profiles: [{ id: 'admin-2' }, { id: 'other-admin' }],
  });

  it('counts orphaned rows in bank health', async () => {
    const { routes } = routesFor(tablesWithOrphans());
    const { res, out } = fakeRes();
    await routes.get('GET /api/platform-content/bank-health')!({ ...ADMIN, query: {} }, res);
    expect(out.body.orphaned).toBe(2);
    expect(out.body.orphanAuthors).toBe(1);
  });

  it('adopts them for the platform without touching a living admin\'s rows', async () => {
    const tables = tablesWithOrphans();
    const { routes } = routesFor(tables);
    const { res, out } = fakeRes();
    await routes.get('POST /api/platform-content/reclaim-orphans')!({ ...ADMIN, body: {} }, res);

    expect(out.body.ok).toBe(true);
    // Both live orphan questions + the withdrawn one (the bank is platform
    // content whatever its state), the official test, the official material.
    expect(tables.questions.filter((q) => q.author_id === PLATFORM_CONTENT_OWNER_ID)).toHaveLength(3);
    expect(tables.questions.find((q) => q.id === 'q3')!.author_id).toBe('admin-2');
    expect(tables.tests[0].author_id).toBe(PLATFORM_CONTENT_OWNER_ID);
    // A teacher's own paper is NOT platform content, even when orphaned.
    expect(tables.tests[1].author_id).toBe('dead-admin');
    expect(tables.marketplace_items[0].author_id).toBe(PLATFORM_CONTENT_OWNER_ID);
    expect(tables.marketplace_items[1].author_id).toBe('dead-admin');
  });

  it('says so plainly when there is nothing to adopt', async () => {
    const { routes } = routesFor({
      questions: [question({ id: 'q1', author_id: 'admin-2' })],
      tests: [],
      marketplace_items: [],
      profiles: [{ id: 'admin-2' }],
    });
    const { res, out } = fakeRes();
    await routes.get('POST /api/platform-content/reclaim-orphans')!({ ...ADMIN, body: {} }, res);
    expect(out.body.total).toBe(0);
    expect(out.body.message).toContain('Koi orphan content nahi mila');
  });
});

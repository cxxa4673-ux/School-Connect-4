/**
 * Platform-content routes — the destructive and the lossy paths.
 *
 * Four separate ways this API could damage data without saying so:
 *   - publishing a test reordered the paper (`.in()` returns rows in whatever
 *     order Postgres likes) and silently shrank it when picked questions had
 *     been withdrawn in the meantime;
 *   - edit and withdraw accepted any admin's id for any row, while the UI
 *     stamped rows "MY UPLOAD";
 *   - /api/platform-admin/purge defaulted to deleting four tables when the
 *     caller named none, and one confirmation string unlocked `profiles` and
 *     `test_attempts` — every account and every student's exam history.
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

/**
 * Table double. `select().in()` deliberately returns rows in REVERSE of the
 * requested order — a real database makes no ordering promise, and the bug
 * being pinned is the route trusting whatever order it got.
 */
function fakeDb(tables: Record<string, Record<string, unknown>[]>) {
  const log: { table: string; op: string; filters: string[]; payload?: unknown }[] = [];

  const from = (table: string) => {
    const rows = tables[table] || [];
    const state = { op: 'select', filters: [] as string[], payload: undefined as unknown, inIds: null as string[] | null };
    const apply = () => {
      let kept = [...rows];
      for (const f of state.filters) {
        // Markers the double records but does not simulate: `IS NULL` (rows here
        // are all "visible") and PostgREST `or(...)` search expressions.
        if (f.endsWith(' IS NULL') || f.startsWith('OR(')) continue;
        if (f.includes('~')) {
          // ilike — the filter routes use it for chapter/topic.
          const [col, val] = f.split('~');
          const needle = String(val).replace(/%/g, '').toLowerCase();
          kept = kept.filter((r) => String(r[col] ?? '').toLowerCase().includes(needle));
          continue;
        }
        const [col, val] = f.split('=');
        kept = kept.filter((r) => String(r[col] ?? '') === val);
      }
      if (state.inIds) {
        const want = new Set(state.inIds);
        kept = kept.filter((r) => want.has(String(r.id)));
        kept.reverse(); // the database is free to hand them back in any order
      }
      return kept;
    };
    const finish = (resolve: (v: unknown) => void) => {
      const kept = apply();
      log.push({ table, op: state.op, filters: [...state.filters], payload: state.payload });
      if (state.op === 'delete') {
        const keptIds = new Set(kept.map((r) => String(r.id)));
        tables[table] = rows.filter((r) => !keptIds.has(String(r.id)));
      }
      resolve({ data: kept, count: kept.length, error: null });
    };
    const builder: any = {
      select: (_s?: string) => builder,
      order: () => builder,
      range: () => builder,
      limit: () => builder,
      is: (c: string) => { state.filters.push(`${c} IS NULL`); return builder; },
      eq: (c: string, v: unknown) => { state.filters.push(`${c}=${String(v)}`); return builder; },
      neq: () => builder,
      ilike: (c: string, v: unknown) => { state.filters.push(`${c}~${String(v)}`); return builder; },
      or: (expr: string) => { state.filters.push(`OR(${expr})`); return builder; },
      in: (_c: string, ids: string[]) => { state.inIds = ids; return builder; },
      update: (p: unknown) => { state.op = 'update'; state.payload = p; return builder; },
      insert: (p: unknown) => { state.op = 'insert'; state.payload = p; log.push({ table, op: 'insert', filters: [], payload: p }); return Promise.resolve({ data: null, error: null }); },
      delete: () => { state.op = 'delete'; return builder; },
      maybeSingle: () => new Promise((resolve) => {
        const kept = apply();
        resolve({ data: kept[0] || null, error: null });
      }),
      then: (resolve: (v: unknown) => void) => finish(resolve),
    };
    return builder;
  };
  return { db: { from } as any, log, tables };
}

const Q = (id: string, author = 'owner') => ({
  id,
  platform_owned: false, // the column's DB default; ordinary rows are never platform-owned
  exam_type: 'JEE Main',
  subject: 'Physics',
  chapter: 'Kinematics',
  topic: 'Projectile',
  year: 2023,
  difficulty: 'Medium',
  question_text: `Question ${id}`,
  question_type: 'mcq',
  options: ['a', 'b', 'c', 'd'],
  correct_option_index: 0,
  explanation: '',
  author_id: author,
});

async function call(
  route: string,
  req: Record<string, unknown>,
  tables: Record<string, Record<string, unknown>[]>,
  isAdmin = true,
) {
  const { app, routes } = fakeApp();
  const { db, log } = fakeDb(tables);
  registerPlatformContent(app, vi.fn(), vi.fn(), () => db, () => isAdmin);
  const handler = routes.get(route)!;
  const { res, out } = fakeRes();
  await handler({ user: { email: 'owner@example.com', id: 'owner' }, query: {}, params: {}, body: {}, ...req }, res);
  return { out, log };
}

describe('POST /tests — the paper the admin actually composed', () => {
  const base = { title: 'Mock 1', targetExam: 'JEE Main', marksPerQuestion: 4, negativeMarks: 1 };

  it('keeps the questions in the order they were picked', async () => {
    const { log } = await call(
      'POST /api/platform-content/tests',
      { body: { ...base, questionIds: ['q1', 'q2', 'q3'] } },
      { questions: [Q('q1'), Q('q2'), Q('q3')] },
    );
    const insert = log.find((l) => l.table === 'tests' && l.op === 'insert')!;
    const ids = ((insert.payload as any).questions as any[]).map((q) => q.id);
    // The double hands them back reversed; the route must undo that.
    expect(ids).toEqual(['q1', 'q2', 'q3']);
  });

  it('refuses to quietly publish a smaller paper', async () => {
    const { out, log } = await call(
      'POST /api/platform-content/tests',
      { body: { ...base, questionIds: ['q1', 'gone-1', 'gone-2'] } },
      { questions: [Q('q1')] },
    );
    expect(out.body.ok).toBe(false);
    expect(out.body.code).toBe('QUESTIONS_MISSING');
    expect(out.body.message).toContain('2');
    expect(log.find((l) => l.table === 'tests' && l.op === 'insert')).toBeUndefined();
  });

  it('publishes the survivors only when explicitly allowed', async () => {
    const { out, log } = await call(
      'POST /api/platform-content/tests',
      { body: { ...base, questionIds: ['q1', 'gone-1'], allowPartial: true } },
      { questions: [Q('q1')] },
    );
    expect(out.body.ok).toBe(true);
    const insert = log.find((l) => l.table === 'tests' && l.op === 'insert')!;
    expect((insert.payload as any).questions).toHaveLength(1);
    // …and the paper is worth what it really contains.
    expect((insert.payload as any).total_marks).toBe(4);
  });

  it('derives total marks and the instructions line from the real scheme', async () => {
    const { log } = await call(
      'POST /api/platform-content/tests',
      { body: { ...base, marksPerQuestion: 2, negativeMarks: 0.5, questionIds: ['q1', 'q2'] } },
      { questions: [Q('q1'), Q('q2')] },
    );
    const test = (log.find((l) => l.table === 'tests' && l.op === 'insert')!.payload as any);
    expect(test.total_marks).toBe(4);
    expect(test.marks_per_question).toBe(2);
    expect(test.instructions.join(' ')).toContain('+2 for Correct, -0.5 for Incorrect');
  });
});

describe('editing and withdrawing someone else\'s question', () => {
  it('blocks an edit of another admin\'s row until it is confirmed', async () => {
    const { out, log } = await call(
      'PUT /api/platform-content/questions/:id',
      { params: { id: 'q1' }, body: { questionText: 'rewritten' } },
      { questions: [Q('q1', 'another-admin')] },
    );
    expect(out.body.code).toBe('NOT_YOUR_QUESTION');
    expect(log.find((l) => l.op === 'update')).toBeUndefined();
  });

  it('allows it once confirmed', async () => {
    const { out } = await call(
      'PUT /api/platform-content/questions/:id',
      { params: { id: 'q1' }, body: { questionText: 'rewritten', confirmOther: true } },
      { questions: [Q('q1', 'another-admin')] },
    );
    expect(out.body.ok).toBe(true);
  });

  it('never gets in the way of editing your own', async () => {
    const { out } = await call(
      'PUT /api/platform-content/questions/:id',
      { params: { id: 'q1' }, body: { questionText: 'fixed a typo' } },
      { questions: [Q('q1', 'owner')] },
    );
    expect(out.body.ok).toBe(true);
  });

  it('applies the same rule to withdraw', async () => {
    const blocked = await call(
      'DELETE /api/platform-content/questions/:id',
      { params: { id: 'q1' } },
      { questions: [Q('q1', 'another-admin')] },
    );
    expect(blocked.out.body.code).toBe('NOT_YOUR_QUESTION');

    const allowed = await call(
      'DELETE /api/platform-content/questions/:id',
      { params: { id: 'q1' }, query: { confirmOther: '1' } },
      { questions: [Q('q1', 'another-admin')] },
    );
    expect(allowed.out.body.ok).toBe(true);
  });

  it('404s instead of pretending to edit a question that is gone', async () => {
    const { out } = await call(
      'PUT /api/platform-content/questions/:id',
      { params: { id: 'nope' }, body: { questionText: 'x' } },
      { questions: [Q('q1')] },
    );
    expect(out.status).toBe(404);
  });
});

describe('POST /platform-admin/purge', () => {
  const tablesFixture = () => ({
    questions: [Q('q1')],
    tests: [{ id: 't1' }],
    test_attempts: [{ id: 'a1' }],
    profiles: [{ id: 'owner' }, { id: 'student-1' }],
  });

  it('has no default table list', async () => {
    const { out, log } = await call(
      'POST /api/platform-admin/purge',
      { body: { confirm: 'PURGE_ALL_FAKE' } },
      tablesFixture(),
    );
    // It used to fall back to questions+tests+marketplace_items+test_attempts.
    expect(out.body.ok).toBe(false);
    expect(log.find((l) => l.op === 'delete')).toBeUndefined();
  });

  it('purges content tables with the content confirmation', async () => {
    const { out } = await call(
      'POST /api/platform-admin/purge',
      { body: { confirm: 'PURGE_ALL_FAKE', tables: ['questions', 'tests'] } },
      tablesFixture(),
    );
    expect(out.body.ok).toBe(true);
    expect(out.body.tables).toEqual(['questions', 'tests']);
  });

  it('will not touch user data on the content confirmation alone', async () => {
    const { out, log } = await call(
      'POST /api/platform-admin/purge',
      { body: { confirm: 'PURGE_ALL_FAKE', tables: ['questions', 'test_attempts'] } },
      tablesFixture(),
    );
    expect(out.body.code).toBe('USER_DATA_CONFIRM_REQUIRED');
    expect(out.body.message).toContain('test_attempts');
    // Nothing is deleted — not even the content table that was allowed.
    expect(log.find((l) => l.op === 'delete')).toBeUndefined();
  });

  it('accepts user data only with its own confirmation', async () => {
    const { out } = await call(
      'POST /api/platform-admin/purge',
      { body: { confirm: 'PURGE_ALL_FAKE', tables: ['test_attempts'], confirmUserData: 'DELETE USER DATA' } },
      tablesFixture(),
    );
    expect(out.body.ok).toBe(true);
  });

  it('rejects a table nobody allowed instead of ignoring it', async () => {
    const { out } = await call(
      'POST /api/platform-admin/purge',
      { body: { confirm: 'PURGE_ALL_FAKE', tables: ['questions', 'auth_users'] } },
      tablesFixture(),
    );
    expect(out.body.ok).toBe(false);
    expect(out.body.message).toContain('auth_users');
  });

  it('still needs the base confirmation', async () => {
    const { out } = await call(
      'POST /api/platform-admin/purge',
      { body: { tables: ['questions'] } },
      tablesFixture(),
    );
    expect(out.body.code).toBe('CONFIRM_REQUIRED');
  });
});

describe('DELETE /questions — bulk purge scope', () => {
  it('defaults to the caller\'s own uploads', async () => {
    const { out, log } = await call(
      'DELETE /api/platform-content/questions',
      { query: { confirm: 'PURGE' } },
      { questions: [Q('q1', 'owner'), Q('q2', 'another-admin')] },
    );
    expect(out.body.ok).toBe(true);
    expect(out.body.scope).toBe('mine');
    expect(log.find((l) => l.op === 'delete')!.filters).toContain('author_id=owner');
  });

  it('needs the longer phrase to wipe the whole bank', async () => {
    const weak = await call(
      'DELETE /api/platform-content/questions',
      { query: { confirm: 'PURGE', scope: 'all' } },
      { questions: [Q('q1')] },
    );
    expect(weak.out.body.code).toBe('CONFIRM_REQUIRED');

    const strong = await call(
      'DELETE /api/platform-content/questions',
      { query: { confirm: 'PURGE ALL', scope: 'all' } },
      { questions: [Q('q1')] },
    );
    expect(strong.out.body.ok).toBe(true);
    expect(strong.out.body.scope).toBe('all');
  });
});

/**
 * "Ek chapter ka saara data delete karna hai to ek-ek question ka withdraw
 * dabana padega?" — the purge route now takes the SAME filters as the listing,
 * so it deletes exactly the rows the filtered list was showing.
 */
describe('DELETE /questions — purge honours the bank filters', () => {
  const MIXED = [
    { ...Q('q1', 'another-admin'), exam_type: 'NEET UG', subject: 'Biology' },
    { ...Q('q2', 'another-admin'), exam_type: 'NEET UG', subject: 'Chemistry' },
    { ...Q('q3', 'another-admin'), exam_type: 'JEE Main', subject: 'Biology' },
  ];

  it('deletes only the matching rows, and never more than the list showed', async () => {
    const { out, log } = await call(
      'DELETE /api/platform-content/questions',
      { query: { confirm: 'PURGE ALL', scope: 'all', exam: 'NEET UG', subject: 'Biology' } },
      { questions: MIXED.map((r) => ({ ...r })) },
    );

    expect(out.body.ok).toBe(true);
    expect(out.body.deleted).toBe(1);
    const del = log.find((l) => l.op === 'delete')!;
    expect(del.filters).toContain('exam_type=NEET UG');
    expect(del.filters).toContain('subject=Biology');
    // Soft-deleted rows are invisible in the filtered list, so a filtered purge
    // must not sweep them and then report a bigger number than the admin saw.
    expect(del.filters).toContain('deleted_at IS NULL');
    expect(out.body.filters).toContain('exam=NEET UG');
    expect(out.body.message).toContain('exam=NEET UG');
  });

  it('scopes an ilike filter the same way the listing does', async () => {
    const { out, log } = await call(
      'DELETE /api/platform-content/questions',
      { query: { confirm: 'PURGE ALL', scope: 'all', chapter: 'Kinematics' } },
      { questions: [{ ...Q('q1'), chapter: 'Kinematics' }, { ...Q('q2'), chapter: 'Optics' }] },
    );

    expect(out.body.deleted).toBe(1);
    expect(log.find((l) => l.op === 'delete')!.filters).toContain('chapter~%Kinematics%');
  });

  it('still keeps scope=mine to the caller, filters or not', async () => {
    const { out, log } = await call(
      'DELETE /api/platform-content/questions',
      { query: { confirm: 'PURGE', scope: 'mine', chapter: 'Kinematics' } },
      { questions: [Q('q1', 'owner'), Q('q2', 'another-admin')] },
    );

    expect(out.body.ok).toBe(true);
    expect(out.body.deleted).toBe(1);
    const del = log.find((l) => l.op === 'delete')!;
    expect(del.filters).toContain('author_id=owner');
    expect(del.filters).toContain('chapter~%Kinematics%');
  });

  it('is still the whole-table reset when no filter is given', async () => {
    const { out, log } = await call(
      'DELETE /api/platform-content/questions',
      { query: { confirm: 'PURGE ALL', scope: 'all' } },
      { questions: [Q('q1'), Q('q2')] },
    );

    expect(out.body.deleted).toBe(2);
    expect(out.body.filters).toBeNull();
    expect(log.find((l) => l.op === 'delete')!.filters).not.toContain('deleted_at IS NULL');
  });

  it('accepts the filters from the body too (older clients)', async () => {
    const { out, log } = await call(
      'DELETE /api/platform-content/questions',
      { body: { confirm: 'PURGE ALL', scope: 'all', exam: 'NEET UG' } },
      { questions: MIXED.map((r) => ({ ...r })) },
    );

    expect(out.body.deleted).toBe(2);
    expect(log.find((l) => l.op === 'delete')!.filters).toContain('exam_type=NEET UG');
  });
});

describe('POST /notes — the link must survive intact', () => {
  // Storage ke signed links lambe hote hain (object path + token). Purana
  // route URL ko 600 chars par CHUPCHAP truncate karta tha — natija: publish
  // "success" dikhta, par listing ka link aadha kata hua dead link hota.
  const longUrl = `https://project.supabase.co/storage/v1/object/sign/bucket/owner/material/${'x'.repeat(120)}-${'y'.repeat(60)}.mp4?token=${'a1b2c3d4e5'.repeat(45)}`;

  it('keeps a long signed storage link exactly as published (no silent truncation)', async () => {
    expect(longUrl.length).toBeGreaterThan(600);
    const { log } = await call(
      'POST /api/platform-content/notes',
      { body: { title: 'Motion Lecture', contentType: 'Video Lecture', url: longUrl } },
      {},
    );
    const insert = log.find((l) => l.table === 'marketplace_items' && l.op === 'insert');
    expect(insert).toBeTruthy();
    expect((insert!.payload as any).url).toBe(longUrl);
  });

  it('rejects an absurd link loudly instead of publishing a dead one', async () => {
    const huge = `https://example.com/${'z'.repeat(2100)}`;
    const { out, log } = await call(
      'POST /api/platform-content/notes',
      { body: { title: 'Too long', url: huge } },
      {},
    );
    expect(out.body.ok).toBe(false);
    expect(out.body.code).toBe('URL_TOO_LONG');
    expect(log.find((l) => l.table === 'marketplace_items' && l.op === 'insert')).toBeUndefined();
  });
});

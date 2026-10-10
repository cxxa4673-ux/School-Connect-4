import { describe, expect, it, vi } from 'vitest';
import { registerPlatformSafety } from '../platformSafety';

type Handler = (req: any, res: any) => unknown;

function fakeApp() {
  const routes = new Map<string, Handler>();
  const register = (verb: string) => (path: string, ...middleware: unknown[]) => {
    routes.set(`${verb} ${path}`, middleware[middleware.length - 1] as Handler);
  };
  return { app: { get: register('GET'), post: register('POST') } as any, routes };
}

function fakeRes() {
  const out: { status: number; body: any } = { status: 200, body: null };
  const res: any = {
    status: (status: number) => { out.status = status; return res; },
    json: (body: any) => { out.body = body; return res; },
  };
  return { res, out };
}

function fakeDb(options: {
  rows?: Record<string, unknown>[];
  institutions?: Record<string, unknown>[];
  audit?: Record<string, unknown>[];
  current?: Record<string, unknown> | null;
  failure?: string;
  failTables?: Record<string, string>;
  noChange?: boolean;
} = {}) {
  const calls: { table: string; operation: string; args: unknown[] }[] = [];
  const tableError = (table: string) => options.failTables?.[table] || options.failure;
  const from = (table: string) => {
    const operations: string[] = [];
    const builder: any = {};
    for (const operation of ['select', 'order', 'range', 'in', 'eq', 'insert', 'update']) {
      builder[operation] = (...args: unknown[]) => {
        calls.push({ table, operation, args });
        operations.push(operation);
        return builder;
      };
    }
    builder.maybeSingle = async () => {
      calls.push({ table, operation: 'maybeSingle', args: [] });
      if (tableError(table)) return { data: null, error: { message: tableError(table) } };
      if (operations.includes('update')) return { data: options.noChange ? null : { id: 'review-1' }, error: null };
      return { data: options.current === undefined ? { id: 'review-1', moderation_status: 'visible' } : options.current, error: null };
    };
    builder.then = (resolve: (value: unknown) => unknown) => {
      calls.push({ table, operation: 'await', args: [] });
      if (tableError(table)) return resolve({ data: null, error: { message: tableError(table) } });
      let data: Record<string, unknown>[] = [];
      if (table === 'institution_reviews') data = options.rows || [];
      if (table === 'institution_profile') data = options.institutions || [];
      if (table === 'platform_safety_audit') data = options.audit || [];
      return resolve({ data, error: null });
    };
    return builder;
  };
  return { db: { from } as any, calls };
}

async function invoke(
  method: 'GET' | 'POST',
  path: string,
  options: {
    user?: Record<string, unknown>;
    query?: Record<string, unknown>;
    body?: Record<string, unknown>;
    db?: ReturnType<typeof fakeDb> | null;
    admin?: boolean;
  } = {},
) {
  const { app, routes } = fakeApp();
  const database = options.db === undefined ? fakeDb() : options.db;
  registerPlatformSafety(
    app,
    vi.fn(),
    vi.fn(),
    () => database?.db || null,
    (email) => options.admin !== false && email === 'owner@example.test',
  );
  const { res, out } = fakeRes();
  await routes.get(`${method} ${path}`)!({
    user: options.user || { id: 'owner-1', email: 'owner@example.test', role: 'student' },
    query: options.query || {},
    body: options.body || {},
  }, res);
  return { out, database };
}

const reviewsPath = '/api/platform-admin/safety/reviews';
const moderatePath = '/api/platform-admin/safety/reviews/moderate';

describe('Platform Admin public review moderation read route', () => {
  it('blocks non-admins before querying review data', async () => {
    const database = fakeDb();
    const result = await invoke('GET', reviewsPath, {
      user: { id: 'student-1', email: 'student@example.test' },
      db: database,
    });
    expect(result.out.status).toBe(403);
    expect(result.out.body.code).toBe('NOT_PLATFORM_ADMIN');
    expect(database.calls).toHaveLength(0);
  });

  it('returns persisted reviews, institution labels, a bounded page, and recent audit', async () => {
    const database = fakeDb({
      rows: [{
        id: 'review-1', institution_id: 'inst-1', author_id: 'student-2', author_name: 'Riya',
        author_role: 'student', rating: 2, review_text: 'Timing was wrong', created_at: '2026-10-10T09:00:00Z',
        moderation_status: 'visible',
      }],
      institutions: [{ id: 'inst-1', name: 'North Star Academy', school_connect_id: 'SC-INS-42' }],
      audit: [{ id: 'saf-1', action: 'hide_review', entity_id: 'review-0', outcome: 'succeeded' }],
    });
    const result = await invoke('GET', reviewsPath, { query: { status: 'visible', offset: '0' }, db: database });
    expect(result.out.status).toBe(200);
    expect(result.out.body.rows).toEqual([expect.objectContaining({
      id: 'review-1',
      institutionName: 'North Star Academy',
      institutionSchoolConnectId: 'SC-INS-42',
      authorName: 'Riya',
      text: 'Timing was wrong',
      moderationStatus: 'visible',
    })]);
    expect(result.out.body.audit).toEqual([expect.objectContaining({ action: 'hide_review', entityId: 'review-0' })]);
    expect(result.out.body).toMatchObject({ offset: 0, limit: 50, hasMore: false, truncated: false });
    expect(database.calls).toContainEqual({ table: 'institution_reviews', operation: 'eq', args: ['moderation_status', 'visible'] });
    expect(database.calls).toContainEqual({ table: 'institution_reviews', operation: 'range', args: [0, 50] });
    expect(database.calls).toContainEqual({ table: 'institution_profile', operation: 'in', args: ['id', ['inst-1']] });
  });

  it('bounds moderation pagination at 5,000 rows and flags an incomplete final page', async () => {
    const database = fakeDb({ rows: Array.from({ length: 51 }, (_, index) => ({ id: `review-${index}` })) });
    const result = await invoke('GET', reviewsPath, { query: { status: 'all', offset: '99999' }, db: database });

    expect(result.out.body).toMatchObject({ offset: 4950, limit: 50, hasMore: false, truncated: true });
    expect(result.out.body.rows).toHaveLength(50);
    expect(database.calls).toContainEqual({ table: 'institution_reviews', operation: 'range', args: [4950, 5000] });
  });

  it('reports missing migrations instead of returning an empty queue', async () => {
    const database = fakeDb({ failTables: { institution_reviews: 'column moderation_status does not exist' } });
    const result = await invoke('GET', reviewsPath, { db: database });
    expect(result.out.status).toBe(503);
    expect(result.out.body.code).toBe('MIGRATION_MISSING');
    expect(result.out.body.rows).toBeUndefined();
  });

  it('does not expose records without the protected database backend', async () => {
    const result = await invoke('GET', reviewsPath, { db: null });
    expect(result.out.status).toBe(503);
    expect(result.out.body.code).toBe('BACKEND_NOT_CONFIGURED');
  });
});

describe('Platform Admin public review moderation actions', () => {
  it('validates action and reason before a database write', async () => {
    const database = fakeDb();
    const result = await invoke('POST', moderatePath, { body: { reviewId: 'review-1', action: 'hide', reason: 'x' }, db: database });
    expect(result.out.status).toBe(400);
    expect(database.calls).toHaveLength(0);
  });

  it('records the actor and reason before compare-and-swap hiding a review', async () => {
    const database = fakeDb();
    const result = await invoke('POST', moderatePath, {
      body: { reviewId: 'review-1', action: 'hide', reason: 'Contains a personal phone number.' },
      db: database,
    });
    expect(result.out.status).toBe(200);
    expect(result.out.body).toEqual(expect.objectContaining({ moderationStatus: 'hidden', auditRecorded: true }));

    const auditInsert = database.calls.findIndex((call) => call.table === 'platform_safety_audit' && call.operation === 'insert');
    const reviewUpdate = database.calls.findIndex((call) => call.table === 'institution_reviews' && call.operation === 'update');
    expect(auditInsert).toBeGreaterThanOrEqual(0);
    expect(reviewUpdate).toBeGreaterThan(auditInsert);
    const inserted = database.calls[auditInsert].args[0] as Record<string, unknown>;
    expect(inserted).toEqual(expect.objectContaining({
      actor_id: 'owner-1',
      actor_email: 'owner@example.test',
      action: 'hide_review',
      entity_id: 'review-1',
      reason: 'Contains a personal phone number.',
      previous_status: 'visible',
      new_status: 'hidden',
      outcome: 'started',
    }));
    expect(database.calls).toContainEqual({ table: 'institution_reviews', operation: 'eq', args: ['moderation_status', 'visible'] });
  });

  it('rejects a stale action rather than applying it twice', async () => {
    const database = fakeDb({ current: { id: 'review-1', moderation_status: 'hidden' } });
    const result = await invoke('POST', moderatePath, {
      body: { reviewId: 'review-1', action: 'hide', reason: 'Second hide attempt.' },
      db: database,
    });
    expect(result.out.status).toBe(409);
    expect(result.out.body.code).toBe('REVIEW_STATE_CHANGED');
    expect(database.calls.some((call) => call.operation === 'insert')).toBe(false);
  });

  it('records a compare-and-swap conflict if the review changes after the initial read', async () => {
    const database = fakeDb({ noChange: true });
    const result = await invoke('POST', moderatePath, {
      body: { reviewId: 'review-1', action: 'hide', reason: 'Moderation conflict check.' },
      db: database,
    });
    expect(result.out.status).toBe(409);
    expect(result.out.body.auditRecorded).toBe(true);
    expect(database.calls.some((call) => call.table === 'platform_safety_audit' && call.operation === 'insert')).toBe(true);
  });
});

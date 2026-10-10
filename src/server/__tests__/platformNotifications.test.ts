import { describe, expect, it, vi } from 'vitest';
import { registerPlatformNotifications } from '../platformNotifications';

type Handler = (req: any, res: any) => unknown;

function fakeApp() {
  const routes = new Map<string, Handler>();
  const register = (verb: string) => (path: string, ...middleware: unknown[]) => {
    routes.set(`${verb} ${path}`, middleware[middleware.length - 1] as Handler);
  };
  return {
    app: { get: register('GET'), post: register('POST') } as any,
    routes,
  };
}

function fakeRes() {
  const out: { status: number; body: any } = { status: 200, body: null };
  const res: any = {
    status: (status: number) => { out.status = status; return res; },
    json: (body: any) => { out.body = body; return res; },
  };
  return { res, out };
}

function fakeDb(seed: Record<string, unknown>[] = [], failure: string | null = null, noChange = false) {
  const inserted: Record<string, unknown>[] = [];
  const calls: { table: string; operation: string; args: unknown[] }[] = [];
  const from = (table: string) => {
    let payload: Record<string, unknown> | null = null;
    let updatePayload: Record<string, unknown> | null = null;
    let queryRange: [number, number] | null = null;
    const builder: any = {
      select: (...args: unknown[]) => { calls.push({ table, operation: 'select', args }); return builder; },
      insert: (row: Record<string, unknown>) => { payload = row; calls.push({ table, operation: 'insert', args: [row] }); return builder; },
      update: (row: Record<string, unknown>) => { updatePayload = row; calls.push({ table, operation: 'update', args: [row] }); return builder; },
      eq: (...args: unknown[]) => { calls.push({ table, operation: 'eq', args }); return builder; },
      is: (...args: unknown[]) => { calls.push({ table, operation: 'is', args }); return builder; },
      order: (...args: unknown[]) => { calls.push({ table, operation: 'order', args }); return builder; },
      range: (...args: unknown[]) => { queryRange = [Number(args[0]), Number(args[1])]; calls.push({ table, operation: 'range', args }); return builder; },
      limit: (...args: unknown[]) => { calls.push({ table, operation: 'limit', args }); return builder; },
      in: (...args: unknown[]) => { calls.push({ table, operation: 'in', args }); return builder; },
      gt: (...args: unknown[]) => { calls.push({ table, operation: 'gt', args }); return builder; },
      single: async () => {
        if (failure) return { data: null, error: { message: failure } };
        const row = { id: 'notice-1', retracted_at: null, retracted_by: null, retracted_by_email: null, retraction_reason: null, ...payload };
        inserted.push(row);
        return { data: row, error: null };
      },
      maybeSingle: async () => {
        if (failure) return { data: null, error: { message: failure } };
        if (noChange) return { data: null, error: null };
        const current = seed[0] || { id: 'notice-1', expires_at: '2099-01-01T00:00:00.000Z', retracted_at: null };
        return { data: { ...current, ...updatePayload }, error: null };
      },
      then: (resolve: (value: unknown) => unknown) => {
        if (failure) return resolve({ data: null, error: { message: failure } });
        const rows = [...seed, ...inserted];
        const data = queryRange ? rows.slice(queryRange[0], queryRange[1] + 1) : rows;
        return resolve({ data, error: null });
      },
    };
    return builder;
  };
  return { db: { from } as any, inserted, calls };
}

async function invoke(
  verb: 'GET' | 'POST',
  path: string,
  options: { user?: Record<string, unknown>; body?: Record<string, unknown>; query?: Record<string, unknown>; db?: ReturnType<typeof fakeDb> | null } = {},
) {
  const { app, routes } = fakeApp();
  const fakeDatabase = options.db === undefined ? fakeDb() : options.db;
  registerPlatformNotifications(
    app,
    vi.fn(),
    vi.fn(),
    () => fakeDatabase?.db || null,
    (email) => email === 'owner@example.test',
  );
  const handler = routes.get(`${verb} ${path}`)!;
  const { res, out } = fakeRes();
  await handler({
    user: options.user || { id: 'owner-1', email: 'owner@example.test', role: 'student' },
    body: options.body || {},
    query: options.query || {},
  }, res);
  return { out, database: fakeDatabase };
}

const draft = {
  title: 'New test is live',
  body: 'Open the test series page to try it.',
  targetRole: 'student',
  clickUrl: '/?view=test-series',
  expiresInDays: 7,
};

describe('platform notification routes', () => {
  it('only lets the configured platform admin publish a role-targeted notice', async () => {
    const denied = await invoke('POST', '/api/platform-admin/notifications', {
      user: { id: 'u1', email: 'teacher@example.test', role: 'teacher' }, body: draft,
    });
    expect(denied.out.status).toBe(403);
    expect(denied.database?.inserted).toHaveLength(0);

    const allowed = await invoke('POST', '/api/platform-admin/notifications', { body: draft });
    expect(allowed.out.status).toBe(201);
    expect(allowed.out.body.notification.target_role).toBe('student');
    expect(allowed.database?.inserted[0].created_by).toBe('owner-1');
    expect(allowed.database?.inserted[0].created_by_email).toBe('owner@example.test');
  });

  it('rejects unsupported roles and external notification links', async () => {
    const badRole = await invoke('POST', '/api/platform-admin/notifications', { body: { ...draft, targetRole: 'guest' } });
    expect(badRole.out.status).toBe(400);
    expect(badRole.out.body.code).toBe('BAD_AUDIENCE');

    const externalLink = await invoke('POST', '/api/platform-admin/notifications', { body: { ...draft, clickUrl: 'https://phishing.invalid' } });
    expect(externalLink.out.status).toBe(400);
    expect(externalLink.out.body.code).toBe('BAD_LINK');
  });

  it('retracts an active notice atomically and records the Platform Admin actor and reason', async () => {
    const database = fakeDb([{ id: 'notice-1', expires_at: '2099-01-01T00:00:00.000Z', retracted_at: null }]);
    const result = await invoke('POST', '/api/platform-admin/notifications/retract', {
      body: { notificationId: 'notice-1', reason: 'Schedule correction published.' },
      db: database,
    });
    expect(result.out.status).toBe(200);
    expect(result.out.body.notification).toEqual(expect.objectContaining({
      retracted_by: 'owner-1',
      retracted_by_email: 'owner@example.test',
      retraction_reason: 'Schedule correction published.',
    }));
    expect(database.calls).toContainEqual({ table: 'platform_notifications', operation: 'is', args: ['retracted_at', null] });
    expect(database.calls.some((call) => call.operation === 'gt' && call.args[0] === 'expires_at')).toBe(true);
    expect(database.calls.some((call) => call.operation === 'update')).toBe(true);
  });

  it('rejects non-admins, missing reasons, stale notices, and reports missing retraction columns', async () => {
    const deniedDb = fakeDb();
    const denied = await invoke('POST', '/api/platform-admin/notifications/retract', {
      user: { id: 'teacher-1', email: 'teacher@example.test' },
      body: { notificationId: 'notice-1', reason: 'Valid reason.' },
      db: deniedDb,
    });
    expect(denied.out.status).toBe(403);
    expect(deniedDb.calls).toHaveLength(0);

    const invalid = await invoke('POST', '/api/platform-admin/notifications/retract', { body: { notificationId: 'notice-1', reason: 'x' } });
    expect(invalid.out.status).toBe(400);

    const stale = await invoke('POST', '/api/platform-admin/notifications/retract', {
      body: { notificationId: 'notice-1', reason: 'Too late to retract.' },
      db: fakeDb([], null, true),
    });
    expect(stale.out.status).toBe(409);
    expect(stale.out.body.code).toBe('NOTICE_NOT_ACTIVE');

    const missing = await invoke('POST', '/api/platform-admin/notifications/retract', {
      body: { notificationId: 'notice-1', reason: 'Schema is not installed.' },
      db: fakeDb([], 'column platform_notifications.retracted_at does not exist'),
    });
    expect(missing.out.status).toBe(503);
    expect(missing.out.body.code).toBe('MIGRATION_MISSING');
  });

  it('limits the recipient inbox query to all-users plus the authenticated role and excludes retracted notices', async () => {
    const result = await invoke('GET', '/api/notifications/inbox', {
      user: { id: 'teacher-1', role: 'teacher' },
      query: { since: '2026-10-10T00:00:00.000Z' },
    });
    expect(result.out.status).toBe(200);
    expect(result.database?.calls).toContainEqual({ table: 'platform_notifications', operation: 'in', args: ['target_role', ['all', 'teacher']] });
    expect(result.database?.calls).toContainEqual({ table: 'platform_notifications', operation: 'is', args: ['retracted_at', null] });
    expect(result.database?.calls).toContainEqual(expect.objectContaining({ operation: 'gt', args: expect.arrayContaining(['created_at']) }));
  });

  it('paginates notification history so active notices beyond the first page remain reachable', async () => {
    const rows = Array.from({ length: 18 }, (_, index) => ({
      id: `notice-${index + 1}`,
      title: `Notice ${index + 1}`,
      created_at: new Date(Date.now() - index * 60_000).toISOString(),
      expires_at: new Date(Date.now() + 86_400_000).toISOString(),
      target_role: 'all',
    }));
    const first = await invoke('GET', '/api/platform-admin/notifications', { query: { offset: '0' }, db: fakeDb(rows) });
    expect(first.out.status).toBe(200);
    expect(first.out.body.notifications).toHaveLength(12);
    expect(first.out.body.hasMore).toBe(true);
    expect(first.out.body.offset).toBe(0);
    expect(first.database?.calls).toContainEqual({ table: 'platform_notifications', operation: 'range', args: [0, 12] });

    const second = await invoke('GET', '/api/platform-admin/notifications', { query: { offset: '12' }, db: fakeDb(rows) });
    expect(second.out.status).toBe(200);
    expect(second.out.body.notifications).toHaveLength(6);
    expect(second.out.body.hasMore).toBe(false);
    expect(second.out.body.notifications[0].id).toBe('notice-13');
  });

  it('stops notification history at 5,000 rows and distinguishes a truncated feed from an exact cap', async () => {
    const rowsFor = (count: number) => Array.from({ length: count }, (_, index) => ({ id: `notice-${index}` }));
    const exactDb = fakeDb(rowsFor(5000));
    const exact = await invoke('GET', '/api/platform-admin/notifications', {
      query: { offset: '99999' },
      db: exactDb,
    });
    expect(exact.out.body).toMatchObject({ offset: 4988, limit: 12, hasMore: false, truncated: false });
    expect(exact.out.body.notifications).toHaveLength(12);
    expect(exactDb.calls).toContainEqual({ table: 'platform_notifications', operation: 'range', args: [4988, 5000] });

    const overflowDb = fakeDb(rowsFor(5001));
    const overflow = await invoke('GET', '/api/platform-admin/notifications', {
      query: { offset: '99999' },
      db: overflowDb,
    });
    expect(overflow.out.body).toMatchObject({ offset: 4988, limit: 12, hasMore: false, truncated: true });
    expect(overflow.out.body.notifications).toHaveLength(12);
  });

  it('reports a missing database table instead of presenting a false empty history', async () => {
    const missing = fakeDb([], 'relation platform_notifications does not exist');
    const result = await invoke('GET', '/api/platform-admin/notifications', { db: missing });
    expect(result.out.status).toBe(503);
    expect(result.out.body.code).toBe('MIGRATION_MISSING');
  });
});

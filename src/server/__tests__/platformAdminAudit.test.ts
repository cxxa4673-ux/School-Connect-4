import { describe, expect, it, vi } from 'vitest';
import { registerPlatformAdminAudit } from '../platformAdminAudit';

type Handler = (req: any, res: any) => unknown;

function fakeApp() {
  const routes = new Map<string, Handler>();
  const register = (verb: string) => (path: string, ...middleware: unknown[]) => {
    routes.set(`${verb} ${path}`, middleware[middleware.length - 1] as Handler);
  };
  return { app: { get: register('GET') } as any, routes };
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
  rows?: Record<string, Record<string, unknown>[]>;
  retractedRows?: Record<string, unknown>[];
  failTables?: Record<string, string>;
} = {}) {
  const calls: { table: string; operation: string; args: unknown[] }[] = [];
  const from = (table: string) => {
    const builder: any = {};
    let retractedOnly = false;
    let range: [number, number] | null = null;
    for (const operation of ['select', 'limit']) {
      builder[operation] = (...args: unknown[]) => {
        calls.push({ table, operation, args });
        return builder;
      };
    }
    builder.range = (from: number, to: number) => {
      calls.push({ table, operation: 'range', args: [from, to] });
      range = [from, to];
      return builder;
    };
    builder.order = (...args: unknown[]) => {
      calls.push({ table, operation: 'order', args });
      return builder;
    };
    builder.not = (...args: unknown[]) => {
      retractedOnly = args[0] === 'retracted_at';
      calls.push({ table, operation: 'not', args });
      return builder;
    };
    builder.then = (resolve: (value: unknown) => unknown) => {
      calls.push({ table, operation: 'await', args: [] });
      const failure = options.failTables?.[table];
      const data = table === 'platform_notifications' && retractedOnly
        ? options.retractedRows ?? options.rows?.[table] ?? []
        : options.rows?.[table] || [];
      const pageData = range ? data.slice(range[0], range[1] + 1) : data;
      return resolve(failure
        ? { data: null, error: { message: failure } }
        : { data: pageData, error: null });
    };
    return builder;
  };
  return { db: { from } as any, calls };
}

async function invoke(options: {
  user?: Record<string, unknown>;
  query?: Record<string, unknown>;
  db?: ReturnType<typeof fakeDb> | null;
  admin?: boolean;
} = {}) {
  const { app, routes } = fakeApp();
  const database = options.db === undefined ? fakeDb() : options.db;
  registerPlatformAdminAudit(
    app,
    vi.fn(),
    vi.fn(),
    () => database?.db || null,
    (email) => options.admin !== false && email === 'owner@example.test',
  );
  const { res, out } = fakeRes();
  await routes.get('GET /api/platform-admin/audit')!({
    user: options.user || { id: 'owner-1', email: 'owner@example.test', role: 'student' },
    query: options.query || {},
  }, res);
  return { out, database };
}

describe('Platform Admin scoped action audit', () => {
  it('denies non-admins before querying any audit source', async () => {
    const database = fakeDb();
    const result = await invoke({ user: { id: 'teacher-1', email: 'teacher@example.test' }, db: database });
    expect(result.out.status).toBe(403);
    expect(result.out.body.code).toBe('NOT_PLATFORM_ADMIN');
    expect(database.calls).toHaveLength(0);
  });

  it('merges real commerce, review, and notice events in newest-first order without querying generic audit_logs', async () => {
    const database = fakeDb({ rows: {
      platform_commerce_audit: [{
        id: 'commerce-1', actor_id: 'owner-1', actor_email: 'owner@example.test', action: 'refund', entity_id: 'order-1',
        reason: 'Customer was charged twice.', payment_gateway: 'razorpay', external_reference: 'rfnd_456', outcome: 'succeeded',
        created_at: '2026-10-10T10:30:00.000Z',
      }],
      platform_safety_audit: [{
        id: 'safety-1', actor_id: 'owner-1', actor_email: 'owner@example.test', action: 'hide_review', entity_id: 'review-1',
        reason: 'Contains personal contact details.', previous_status: 'visible', new_status: 'hidden', outcome: 'succeeded',
        created_at: '2026-10-10T12:00:00.000Z',
      }],
      platform_notifications: [{
        id: 'notice-1', title: 'Schedule update', target_role: 'teacher', created_by: 'owner-1',
        created_by_email: 'owner@example.test', created_at: '2026-10-10T09:00:00.000Z',
        retracted_at: '2026-10-10T11:00:00.000Z', retracted_by: 'owner-1', retracted_by_email: 'owner@example.test',
        retraction_reason: 'Replaced by the corrected schedule notice.',
      }],
    } });
    const result = await invoke({ db: database });

    expect(result.out.status).toBe(200);
    expect(result.out.body.rows.map((row: any) => row.id)).toEqual([
      'safety:safety-1',
      'notice:notice-1:retracted',
      'commerce:commerce-1',
      'notice:notice-1:published',
    ]);
    expect(result.out.body.rows[0]).toEqual(expect.objectContaining({
      source: 'safety', action: 'hide_review', entityType: 'public institute review',
      previousStatus: 'visible', newStatus: 'hidden', reason: 'Contains personal contact details.',
    }));
    expect(result.out.body.rows[1]).toEqual(expect.objectContaining({
      source: 'notifications', action: 'retract_notice', actorEmail: 'owner@example.test',
      targetRole: 'teacher', reason: 'Replaced by the corrected schedule notice.',
    }));
    expect(result.out.body.rows[2]).toEqual(expect.objectContaining({
      source: 'commerce', action: 'refund', paymentGateway: 'razorpay', externalReference: 'rfnd_456',
    }));
    expect(result.out.body.rows[3]).toEqual(expect.objectContaining({
      action: 'publish_notice', actorEmail: 'owner@example.test', summary: 'Schedule update',
    }));
    expect(result.out.body.sources).toEqual({
      commerce: { status: 'ready' }, safety: { status: 'ready' }, notifications: { status: 'ready' },
    });
    expect([...new Set(database.calls.filter((call) => call.operation === 'select').map((call) => call.table))].sort()).toEqual([
      'platform_commerce_audit', 'platform_notifications', 'platform_safety_audit',
    ]);
    expect(database.calls).toContainEqual({ table: 'platform_notifications', operation: 'not', args: ['retracted_at', 'is', null] });
  });

  it('paginates all dedicated audit streams with a lookahead row and stable ordering', async () => {
    const commerceRows = Array.from({ length: 21 }, (_, index) => ({
      id: `commerce-${index}`,
      actor_id: 'owner-1',
      action: 'refund',
      entity_id: `order-${index}`,
      reason: 'Recorded finance action',
      outcome: 'succeeded',
      created_at: new Date(Date.UTC(2026, 9, 10, 12, 0, index)).toISOString(),
    }));
    const database = fakeDb({ rows: {
      platform_commerce_audit: commerceRows,
      platform_safety_audit: [],
      platform_notifications: [],
    } });
    const result = await invoke({ db: database, query: { offset: '0' } });

    expect(result.out.status).toBe(200);
    expect(result.out.body.rows).toHaveLength(20);
    expect(result.out.body).toMatchObject({ offset: 0, limit: 20, hasMore: true });
    expect(database.calls).toContainEqual({ table: 'platform_commerce_audit', operation: 'range', args: [0, 20] });
    expect(database.calls).toContainEqual({ table: 'platform_safety_audit', operation: 'order', args: ['id', { ascending: false }] });

    const exactPage = await invoke({ db: fakeDb({ rows: {
      platform_commerce_audit: commerceRows.slice(0, 20),
      platform_safety_audit: [],
      platform_notifications: [],
    } }) });
    expect(exactPage.out.body.hasMore).toBe(false);
  });

  it('finds a recent retraction even when its older notice falls outside the recent-publish page', async () => {
    const database = fakeDb({
      rows: {
        platform_commerce_audit: [],
        platform_safety_audit: [],
        platform_notifications: [{ id: 'new-notice', title: 'Recent', target_role: 'all', created_by: 'owner-1', created_at: '2026-10-10T09:00:00.000Z' }],
      },
      retractedRows: [{
        id: 'old-notice', title: 'Older notice', target_role: 'parent', created_by: 'owner-1', created_by_email: 'owner@example.test',
        created_at: '2026-09-12T09:00:00.000Z', retracted_at: '2026-10-10T12:00:00.000Z',
        retracted_by: 'owner-1', retracted_by_email: 'owner@example.test', retraction_reason: 'The information is now outdated.',
      }],
    });
    const result = await invoke({ db: database });
    expect(result.out.status).toBe(200);
    expect(result.out.body.rows[0]).toEqual(expect.objectContaining({
      id: 'notice:old-notice:retracted', action: 'retract_notice', reason: 'The information is now outdated.',
    }));
  });

  it('keeps available audit sources visible and marks a missing migration instead of hiding the partial feed', async () => {
    const database = fakeDb({
      rows: { platform_commerce_audit: [{ id: 'com-1', action: 'settle_payout', created_at: '2026-10-10T10:00:00.000Z' }] },
      failTables: { platform_safety_audit: 'relation platform_safety_audit does not exist' },
    });
    const result = await invoke({ db: database });
    expect(result.out.status).toBe(200);
    expect(result.out.body.rows).toHaveLength(1);
    expect(result.out.body.sources.safety).toEqual(expect.objectContaining({
      status: 'unavailable', code: 'MIGRATION_MISSING', message: expect.stringContaining('review moderation migration'),
    }));
  });

  it('reports a full outage and does not return a false empty success', async () => {
    const database = fakeDb({ failTables: {
      platform_commerce_audit: 'database timeout',
      platform_safety_audit: 'database timeout',
      platform_notifications: 'database timeout',
    } });
    const result = await invoke({ db: database });
    expect(result.out.status).toBe(503);
    expect(result.out.body.code).toBe('AUDIT_FEEDS_UNAVAILABLE');
  });
});

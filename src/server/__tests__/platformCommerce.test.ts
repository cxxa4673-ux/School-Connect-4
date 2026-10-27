import { describe, expect, it, vi } from 'vitest';
import { registerPlatformCommerce } from '../platformCommerce';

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
  failure?: string;
  failTables?: Record<string, string>;
  noChange?: boolean;
} = {}) {
  const calls: { table: string; operation: string; args: unknown[] }[] = [];
  const tableError = (table: string) => options.failTables?.[table] || options.failure;
  const from = (table: string) => {
    const builder: any = {};
    for (const operation of ['select', 'order', 'range', 'in', 'eq', 'or', 'limit', 'insert', 'update']) {
      builder[operation] = (...args: unknown[]) => {
        calls.push({ table, operation, args });
        return builder;
      };
    }
    builder.maybeSingle = async () => tableError(table)
      ? { data: null, error: { message: tableError(table) } }
      : { data: options.noChange ? null : { id: 'changed-row' }, error: null };
    builder.then = (resolve: (value: unknown) => unknown) => resolve(
      tableError(table)
        ? { data: null, error: { message: tableError(table) } }
        : { data: options.rows || [], error: null },
    );
    return builder;
  };
  return { db: { from } as any, calls };
}

async function invoke(
  path: string,
  options: {
    user?: Record<string, unknown>;
    query?: Record<string, unknown>;
    body?: Record<string, unknown>;
    verb?: 'GET' | 'POST';
    db?: ReturnType<typeof fakeDb> | null;
    admin?: boolean;
  } = {},
) {
  const { app, routes } = fakeApp();
  const database = options.db === undefined ? fakeDb() : options.db;
  registerPlatformCommerce(
    app,
    vi.fn(),
    vi.fn(),
    () => database?.db || null,
    (email) => options.admin !== false && email === 'owner@example.test',
  );
  const { res, out } = fakeRes();
  const verb = options.verb || 'GET';
  await routes.get(`${verb} ${path}`)!({
    user: options.user || { id: 'owner-1', email: 'owner@example.test', role: 'student' },
    query: options.query || {},
    body: options.body || {},
  }, res);
  return { out, database };
}

const ordersPath = '/api/platform-admin/commerce/orders';

describe('Platform Admin commerce read routes', () => {
  it('blocks non-platform accounts before any finance query', async () => {
    const database = fakeDb();
    const result = await invoke(ordersPath, {
      user: { id: 'teacher-1', email: 'teacher@example.test' },
      db: database,
    });
    expect(result.out.status).toBe(403);
    expect(result.out.body.code).toBe('NOT_PLATFORM_ADMIN');
    expect(database.calls).toHaveLength(0);
  });

  it('returns persisted failed orders with a bounded page and status filter', async () => {
    const row = {
      id: 'ord-live-1',
      status: 'failed',
      payment_failure_reason: 'Payment was declined by the provider',
    };
    const database = fakeDb({ rows: [row] });
    const result = await invoke(ordersPath, {
      query: { status: 'failed', offset: '0' },
      db: database,
    });
    expect(result.out.status).toBe(200);
    expect(result.out.body.rows).toEqual([row]);
    expect(database.calls).toContainEqual({ table: 'store_orders', operation: 'eq', args: ['status', 'failed'] });
    expect(database.calls).toContainEqual({ table: 'store_orders', operation: 'range', args: [0, 50] });
    expect(database.calls).toContainEqual({ table: 'store_orders', operation: 'order', args: ['id', { ascending: false }] });
  });

  it('uses a lookahead row for stable order pagination without advertising a phantom page', async () => {
    const database = fakeDb({ rows: Array.from({ length: 51 }, (_, index) => ({ id: `order-${index}` })) });
    const result = await invoke(ordersPath, { db: database });

    expect(result.out.status).toBe(200);
    expect(result.out.body.rows).toHaveLength(50);
    expect(result.out.body).toMatchObject({ offset: 0, limit: 50, hasMore: true, truncated: false });
    expect(database.calls).toContainEqual({ table: 'store_orders', operation: 'range', args: [0, 50] });

    const exactPage = await invoke(ordersPath, { db: fakeDb({ rows: Array.from({ length: 50 }, (_, index) => ({ id: `order-${index}` })) }) });
    expect(exactPage.out.body.rows).toHaveLength(50);
    expect(exactPage.out.body.hasMore).toBe(false);
  });

  it('enforces the 5,000-row cap for orders and payouts and reports when older records may exist', async () => {
    const rows = Array.from({ length: 51 }, (_, index) => ({ id: `row-${index}` }));
    const ordersDb = fakeDb({ rows });
    const orders = await invoke(ordersPath, { query: { offset: '99999' }, db: ordersDb });
    expect(orders.out.body).toMatchObject({ offset: 4950, limit: 50, hasMore: false, truncated: true });
    expect(ordersDb.calls).toContainEqual({ table: 'store_orders', operation: 'range', args: [4950, 5000] });

    const payoutsDb = fakeDb({ rows });
    const payouts = await invoke('/api/platform-admin/commerce/payouts', { query: { offset: '99999' }, db: payoutsDb });
    expect(payouts.out.body).toMatchObject({ offset: 4950, limit: 50, hasMore: false, truncated: true });
    expect(payoutsDb.calls).toContainEqual({ table: 'store_payouts', operation: 'range', args: [4950, 5000] });
  });

  it('sanitizes search before constructing the PostgREST OR expression', async () => {
    const database = fakeDb();
    const result = await invoke(ordersPath, {
      query: { status: 'all', q: 'pay_1),status.eq.paid' },
      db: database,
    });
    expect(result.out.status).toBe(200);
    const search = database.calls.find((call) => call.operation === 'or')?.args[0] as string;
    expect(search).toContain('pay_1 status.eq.paid');
    expect(search).not.toContain('),');
    expect(search.split(',')).toHaveLength(5);
  });

  it('distinguishes a missing commerce migration from a genuine empty feed', async () => {
    const database = fakeDb({ failure: 'column store_orders.payment_failure_reason does not exist' });
    const result = await invoke(ordersPath, { db: database });
    expect(result.out.status).toBe(503);
    expect(result.out.body.code).toBe('MIGRATION_MISSING');
    expect(result.out.body.rows).toBeUndefined();
  });

  it('payout and refund audit feeds read their real tables without allowing writes', async () => {
    const database = fakeDb({ rows: [{ id: 'po-live', status: 'pending' }] });
    const payout = await invoke('/api/platform-admin/commerce/payouts', { db: database });
    expect(payout.out.body.rows).toEqual([{ id: 'po-live', status: 'pending' }]);
    expect(payout.out.body).toMatchObject({ offset: 0, limit: 50, hasMore: false });
    expect(database.calls.some((call) => call.table === 'store_payouts')).toBe(true);

    const auditDb = fakeDb({ rows: [{ id: 'com-live', outcome: 'succeeded' }] });
    const audit = await invoke('/api/platform-admin/commerce/audit', { db: auditDb });
    expect(audit.out.body.rows).toEqual([{ id: 'com-live', outcome: 'succeeded' }]);
    expect(auditDb.calls.some((call) => call.table === 'platform_commerce_audit')).toBe(true);
  });

  it('paginates seller payouts with a stable sort and one extra row for hasMore', async () => {
    const database = fakeDb({ rows: Array.from({ length: 51 }, (_, index) => ({ id: `payout-${index}` })) });
    const result = await invoke('/api/platform-admin/commerce/payouts', {
      query: { offset: '50' },
      db: database,
    });

    expect(result.out.status).toBe(200);
    expect(result.out.body.rows).toHaveLength(50);
    expect(result.out.body).toMatchObject({ offset: 50, limit: 50, hasMore: true });
    expect(database.calls).toContainEqual({ table: 'store_payouts', operation: 'range', args: [50, 100] });
    expect(database.calls).toContainEqual({ table: 'store_payouts', operation: 'order', args: ['id', { ascending: false }] });
  });

  it('requires an external-transfer attestation before recording a payout as paid', async () => {
    const database = fakeDb();
    const result = await invoke('/api/platform-admin/commerce/payouts/settle', {
      verb: 'POST',
      body: { payoutId: 'payout-1', settlementReference: 'UTR-123', confirmExternalTransfer: false },
      db: database,
    });
    expect(result.out.status).toBe(400);
    expect(result.out.body.code).toBe('EXTERNAL_TRANSFER_CONFIRMATION_REQUIRED');
    expect(database.calls.some((call) => call.operation === 'update')).toBe(false);
    expect(database.calls.some((call) => call.operation === 'insert')).toBe(false);
  });

  it('settles only a pending payout and audits the external reference', async () => {
    const database = fakeDb();
    const result = await invoke('/api/platform-admin/commerce/payouts/settle', {
      verb: 'POST',
      body: { payoutId: 'payout-1', settlementReference: 'UTR-123', confirmExternalTransfer: true },
      db: database,
    });
    expect(result.out.status).toBe(200);
    expect(result.out.body).toMatchObject({ ok: true, payoutId: 'payout-1', status: 'paid', auditRecorded: true });
    expect(database.calls).toContainEqual(expect.objectContaining({
      table: 'store_payouts',
      operation: 'update',
      args: [expect.objectContaining({ status: 'paid', settlement_reference: 'UTR-123' })],
    }));
    expect(database.calls).toContainEqual({ table: 'store_payouts', operation: 'eq', args: ['status', 'pending'] });
    expect(database.calls).toContainEqual(expect.objectContaining({
      table: 'platform_commerce_audit',
      operation: 'insert',
      args: [expect.objectContaining({ action: 'settle_payout', external_reference: 'UTR-123', outcome: 'started' })],
    }));
  });

  it('audits Platform Admin complaint resolutions and updates only open complaints', async () => {
    const database = fakeDb();
    const result = await invoke('/api/platform-admin/commerce/support/resolve', {
      verb: 'POST',
      body: { orderId: 'ord-123', resolution: 'Access restored for the buyer.' },
      db: database,
    });
    expect(result.out.status).toBe(200);
    expect(result.out.body).toMatchObject({ ok: true, orderId: 'ord-123', supportStatus: 'resolved', auditRecorded: true });
    expect(database.calls).toContainEqual(expect.objectContaining({
      table: 'store_orders',
      operation: 'update',
      args: [expect.objectContaining({ support_status: 'resolved', support_resolution: 'Access restored for the buyer.' })],
    }));
    expect(database.calls).toContainEqual({ table: 'store_orders', operation: 'eq', args: ['support_status', 'open'] });
    expect(database.calls).toContainEqual(expect.objectContaining({
      table: 'platform_commerce_audit',
      operation: 'insert',
      args: [expect.objectContaining({ action: 'resolve_support', entity_id: 'ord-123' })],
    }));
  });

  it('does not write finance or support records when the commerce audit migration is missing', async () => {
    const database = fakeDb({ failTables: { platform_commerce_audit: 'relation "platform_commerce_audit" does not exist' } });
    const payout = await invoke('/api/platform-admin/commerce/payouts/settle', {
      verb: 'POST',
      body: { payoutId: 'payout-1', settlementReference: 'UTR-123', confirmExternalTransfer: true },
      db: database,
    });
    expect(payout.out.status).toBe(503);
    expect(payout.out.body.code).toBe('MIGRATION_MISSING');
    expect(database.calls.some((call) => call.table === 'store_payouts' && call.operation === 'update')).toBe(false);

    const supportDb = fakeDb({ failTables: { platform_commerce_audit: 'relation "platform_commerce_audit" does not exist' } });
    const support = await invoke('/api/platform-admin/commerce/support/resolve', {
      verb: 'POST',
      body: { orderId: 'ord-123', resolution: 'Access restored for the buyer.' },
      db: supportDb,
    });
    expect(support.out.status).toBe(503);
    expect(supportDb.calls.some((call) => call.table === 'store_orders' && call.operation === 'update')).toBe(false);
  });

  it('blocks non-Platform Admin settlement requests before writes', async () => {
    const database = fakeDb();
    const result = await invoke('/api/platform-admin/commerce/payouts/settle', {
      verb: 'POST',
      user: { id: 'teacher-1', email: 'teacher@example.test' },
      body: { payoutId: 'payout-1', settlementReference: 'UTR-123', confirmExternalTransfer: true },
      db: database,
    });
    expect(result.out.status).toBe(403);
    expect(database.calls).toHaveLength(0);
  });
});

/**
 * The Earnings tab used to net book-store money from a browser's local order
 * log. `/commerce/summary` is the authoritative answer, aggregated from
 * `store_orders`, and it must never blur "collected", "refunded" and "held".
 */
describe('Platform Admin commerce summary (store ledger totals)', () => {
  const summaryPath = '/api/platform-admin/commerce/summary';

  it('totals only collected and refunded orders from store_orders', async () => {
    const result = await invoke(summaryPath, {
      db: fakeDb({
        rows: [
          { id: 'o1', status: 'paid', amount_paise: 49900 },
          { id: 'o2', status: 'succeeded', amount_paise: 10000 },
          { id: 'o3', status: 'refunded', amount_paise: 49900 },
          { id: 'o4', status: 'pending', amount_paise: 99900 },
          { id: 'o5', status: 'refund_review', amount_paise: 25000 },
          { id: 'o6', status: 'failed', amount_paise: 30000 },
        ],
      }),
    });

    expect(result.out.status).toBe(200);
    expect(result.out.body.ok).toBe(true);
    expect(result.out.body.grossPaise).toBe(59900);
    expect(result.out.body.refundedPaise).toBe(49900);
    expect(result.out.body.paidOrders).toBe(2);
    expect(result.out.body.refundedOrders).toBe(1);
    expect(result.out.body.refundReviewOrders).toBe(1);
    expect(result.out.body.pendingOrders).toBe(1);
    expect(result.out.body.truncated).toBe(false);
  });

  it('never counts an abandoned checkout as revenue', async () => {
    const result = await invoke(summaryPath, {
      db: fakeDb({ rows: [{ id: 'p1', status: 'pending', amount_paise: 100000 }] }),
    });
    expect(result.out.body.grossPaise).toBe(0);
    expect(result.out.body.paidOrders).toBe(0);
  });

  it('refuses a non-platform account before querying the ledger', async () => {
    const database = fakeDb();
    const result = await invoke(summaryPath, {
      user: { id: 'teacher-1', email: 'teacher@example.test' },
      db: database,
    });
    expect(result.out.status).toBe(403);
    expect(database.calls.filter((c) => c.table === 'store_orders')).toHaveLength(0);
  });

  it('says the backend is missing instead of reporting zero sales', async () => {
    const result = await invoke(summaryPath, { db: null });
    expect(result.out.status).toBe(503);
    expect(result.out.body.code).toBe('BACKEND_NOT_CONFIGURED');
  });

  it('reports a missing migration rather than an empty ledger', async () => {
    const result = await invoke(summaryPath, {
      db: fakeDb({ failTables: { store_orders: 'relation "public.store_orders" does not exist' } }),
    });
    expect(result.out.status).toBe(503);
    expect(result.out.body.code).toBe('MIGRATION_MISSING');
  });
});

import { describe, expect, it, vi } from 'vitest';

/**
 * `src/server/planLedger.ts` is the only writer of the two money tables. The
 * properties that matter are all about what a REPEAT does, so every case here
 * is about retries, conflicts and the "no database" mode:
 *
 *   • the same order written twice must be ONE sale (upsert), not two;
 *   • the same captured payment under a second order must be reported as a
 *     duplicate rather than silently recorded again;
 *   • a retried analytics event (same id) must not double-count;
 *   • with no service key the ledger must answer `unavailable` instead of
 *     throwing — the KV path still works, and a payment must never fail
 *     because the ledger could not be written.
 */
import { createPlanLedger } from '../planLedger';

type Call = { url: string; method: string; body: unknown; prefer: string };

const makeFetch = (
  responder: (call: Call) => { status: number; body?: unknown },
  calls: Call[] = [],
) =>
  (async (input: RequestInfo | URL, init?: RequestInit) => {
    const call: Call = {
      url: String(input),
      method: String(init?.method || 'GET'),
      body: init?.body ? JSON.parse(String(init.body)) : null,
      prefer: String((init?.headers as Record<string, string>)?.['Prefer'] || ''),
    };
    calls.push(call);
    const { status, body } = responder(call);
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => body ?? null,
    } as unknown as Response;
  }) as unknown as typeof fetch;

const env = (values: Record<string, string>) => (name: string) => values[name] || '';

const configured = {
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'service-key',
};

const payment = {
  id: 'scpay_1',
  userId: 'user-1',
  planId: 'plan-b',
  kind: 'plan',
  amountPaise: 39900,
  gateway: 'razorpay',
  providerOrderId: 'order_abc',
  providerPaymentId: 'pay_xyz',
  status: 'paid',
};

describe('planLedger — payment rows', () => {
  it('upserts on the order id so an abandoned order and its capture are one row', async () => {
    const calls: Call[] = [];
    const ledger = createPlanLedger({
      env: env(configured),
      fetchImpl: makeFetch(() => ({ status: 201 }), calls),
    });

    expect(await ledger.recordPayment(payment)).toBe('written');
    expect(await ledger.recordPayment({ ...payment, status: 'created', providerPaymentId: null })).toBe('written');

    expect(calls).toHaveLength(2);
    expect(calls[0].method).toBe('POST');
    // The conflict target has to name the unique index, or PostgREST inserts
    // a second sale row for the same purchase.
    expect(calls[0].url).toContain('plan_payments?on_conflict=gateway%2Cprovider_order_id');
    expect(calls[0].prefer).toContain('resolution=merge-duplicates');
    expect((calls[0].body as Record<string, unknown>).amount_paise).toBe(39900);
    expect((calls[0].body as Record<string, unknown>).provider_payment_id).toBe('pay_xyz');
  });

  it('reports a 409 as a duplicate instead of pretending it was recorded', async () => {
    const ledger = createPlanLedger({
      env: env(configured),
      fetchImpl: makeFetch(() => ({ status: 409, body: { message: 'duplicate key' } })),
    });

    expect(await ledger.recordPayment(payment)).toBe('duplicate');
  });

  it('never records a row without a buyer or a plan', async () => {
    const calls: Call[] = [];
    const ledger = createPlanLedger({
      env: env(configured),
      fetchImpl: makeFetch(() => ({ status: 201 }), calls),
    });

    expect(await ledger.recordPayment({ ...payment, userId: '' })).toBe('error');
    expect(await ledger.recordPayment({ ...payment, planId: '  ' })).toBe('error');
    expect(calls).toHaveLength(0);
  });

  it('answers "unavailable" when the deployment has no service key', async () => {
    const calls: Call[] = [];
    const ledger = createPlanLedger({
      env: env({}),
      fetchImpl: makeFetch(() => ({ status: 201 }), calls),
    });

    expect(ledger.available()).toBe(false);
    expect(await ledger.recordPayment(payment)).toBe('unavailable');
    expect(calls).toHaveLength(0);
  });

  it('swallows a network failure — a captured payment must not depend on the ledger', async () => {
    const ledger = createPlanLedger({
      env: env(configured),
      fetchImpl: (async () => {
        throw new Error('fetch failed');
      }) as unknown as typeof fetch,
    });

    await expect(ledger.recordPayment(payment)).resolves.toBe('error');
  });
});

describe('planLedger — analytics events', () => {
  it('treats an already-known event id as a duplicate (retries cannot inflate revenue)', async () => {
    const calls: Call[] = [];
    const ledger = createPlanLedger({
      env: env(configured),
      fetchImpl: makeFetch((call) =>
        call.url.includes('plan_analytics_events&')
          ? { status: 200 }
          : { status: 201, body: [] },
        calls,
      ),
    });

    expect(
      await ledger.recordEvent({ id: 'evt_1', eventType: 'purchase', planId: 'plan-b', amountPaise: 39900 }),
    ).toBe('duplicate');
    expect(calls[0].prefer).toContain('resolution=ignore-duplicates');
    expect(calls[0].prefer).toContain('return=representation');
  });

  it('reports a fresh insert as written and stores money in paise', async () => {
    const calls: Call[] = [];
    const ledger = createPlanLedger({
      env: env(configured),
      fetchImpl: makeFetch(() => ({ status: 201, body: [{ id: 'evt_2' }] }), calls),
    });

    expect(await ledger.recordEvent({ id: 'evt_2', eventType: 'purchase', planId: 'plan-b', amountPaise: 39900 })).toBe(
      'written',
    );
    expect((calls[0].body as Record<string, unknown>).amount_paise).toBe(39900);
    expect((calls[0].body as Record<string, unknown>).source).toBe('client');
  });
});

describe('planLedger — reads', () => {
  it('aggregates rows into the per-plan/day shape the admin panel already renders', async () => {
    const rows = [
      { event_type: 'purchase', plan_id: 'plan-b', event_date: '2026-10-24', amount_paise: 39900 },
      { event_type: 'purchase', plan_id: 'plan-b', event_date: '2026-10-24', amount_paise: 24900 },
      { event_type: 'refund', plan_id: 'plan-b', event_date: '2026-10-24', amount_paise: 24900 },
      { event_type: 'upgrade_from_free', plan_id: 'plan-b', event_date: '2026-10-24', amount_paise: 0 },
      { event_type: 'free_user_started', plan_id: 'plan-b', event_date: '2026-10-24', amount_paise: 0 },
      { event_type: 'purchase', plan_id: 'plan-a', event_date: '2026-10-23', amount_paise: 9900 },
    ];
    const ledger = createPlanLedger({
      env: env(configured),
      fetchImpl: makeFetch(() => ({ status: 200, body: rows })),
    });

    const daily = await ledger.analyticsDaily(30);

    expect(daily).toEqual([
      {
        planId: 'plan-b',
        date: '2026-10-24',
        purchases: 2,
        revenueInr: 648,
        refundsInr: 249,
        upgradesFromFree: 1,
        freeUsersStarted: 1,
        freeUsersSeen: 0,
      },
      {
        planId: 'plan-a',
        date: '2026-10-23',
        purchases: 1,
        revenueInr: 99,
        refundsInr: 0,
        upgradesFromFree: 0,
        freeUsersStarted: 0,
        freeUsersSeen: 0,
      },
    ]);
  });

  it('returns null (not an empty list) when the read fails, so callers fall back visibly', async () => {
    const ledger = createPlanLedger({
      env: env(configured),
      fetchImpl: makeFetch(() => ({ status: 500 })),
    });

    expect(await ledger.analyticsDaily()).toBeNull();
    expect(await ledger.recentPayments()).toBeNull();
  });
});

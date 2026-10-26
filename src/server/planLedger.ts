/**
 * Server-side ledger for plan money and plan events.
 *
 * WHY THIS MODULE EXISTS
 * ----------------------
 * Two things used to live only in the browser:
 *
 *   • a plan payment — `/plan/verify` proved the payment to Razorpay and then
 *     handed the client a receipt; nothing durable recorded that the sale had
 *     happened, so a device with a cleared cache took the record with it;
 *   • plan analytics — `/api/plan-analytics` folded counters into the
 *     monetization KV blob with a 500-id window for idempotency, i.e. an event
 *     was stored as a mutable total that could overflow, forget itself, or be
 *     invisible to a second instance.
 *
 * Both now have tables (`plan_payments`, `plan_analytics_events` — migration
 * 20261025120000). This module is the only writer: it uses the service_role
 * key over PostgREST, exactly the way the store-order routes already talk to
 * Supabase, so no new dependency is introduced.
 *
 * EVERY function is best-effort by design. A ledger write must never fail a
 * payment the gateway has already captured: the caller gets an outcome and
 * carries on. When Supabase is not configured (`local` / demo mode) the answer
 * is `unavailable` and the KV/blob path keeps working as before.
 */

export type LedgerOutcome = 'written' | 'duplicate' | 'unavailable' | 'error';

export interface PlanPaymentEntry {
  id: string;
  userId: string;
  planId: string;
  /** 'plan' | 'booster' */
  kind: string;
  amountPaise: number;
  currency?: string;
  /** 'razorpay' | 'upi' */
  gateway: string;
  /** Razorpay order id, or the SCP reference a UPI transfer carries. */
  providerOrderId?: string | null;
  /** Razorpay payment id / UPI UTR — null until the money is captured. */
  providerPaymentId?: string | null;
  /** 'created' | 'paid' | 'failed' | 'refunded' */
  status: string;
  failureCode?: string | null;
}

export interface PlanAnalyticsEventEntry {
  /** Event id — the primary key, so a retried write is a no-op. */
  id: string;
  eventType:
    | 'purchase'
    | 'refund'
    | 'upgrade_from_free'
    | 'free_user_started'
    | 'free_user_seen';
  planId: string;
  userId?: string | null;
  amountPaise?: number;
  /** 'client' | 'payment_route' — who wrote this row. */
  source?: string;
}

/** One aggregated day of plan events, in the shape the admin panel already reads. */
export interface PlanAnalyticsDay {
  planId: string;
  date: string;
  purchases: number;
  revenueInr: number;
  refundsInr: number;
  upgradesFromFree: number;
  freeUsersStarted: number;
  freeUsersSeen: number;
}

export interface PlanLedger {
  /** True when a Supabase service-role connection is configured. */
  available(): boolean;
  recordPayment(entry: PlanPaymentEntry): Promise<LedgerOutcome>;
  recordEvent(entry: PlanAnalyticsEventEntry): Promise<LedgerOutcome>;
  /** Aggregated per plan+day, newest window first. `null` = could not read. */
  analyticsDaily(days?: number): Promise<PlanAnalyticsDay[] | null>;
  /** Recent ledger rows. `null` = could not read. */
  recentPayments(limit?: number): Promise<Record<string, unknown>[] | null>;
}

export interface PlanLedgerDeps {
  env: (name: string) => string;
  fetchImpl?: typeof fetch;
}

const DAY_MS = 24 * 60 * 60 * 1000;

const trimBase = (value: string): string => String(value || '').replace(/\/+$/, '');

/** PostgREST wants `host/rest/v1`; a `/rest/v1` suffix from an operator is harmless. */
const restRoot = (url: string): string => {
  const base = trimBase(url);
  return base.endsWith('/rest/v1') ? base : `${base}/rest/v1`;
};

const numberOrZero = (value: unknown): number => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

export function createPlanLedger(deps: PlanLedgerDeps): PlanLedger {
  const httpFetch: typeof fetch = deps.fetchImpl || fetch;

  const credentials = (): { root: string; key: string } | null => {
    const url = trimBase(deps.env('SUPABASE_URL') || deps.env('VITE_SUPABASE_URL') || '');
    const key = String(deps.env('SUPABASE_SERVICE_ROLE_KEY') || '').trim();
    if (!url || !key) return null;
    return { root: restRoot(url), key };
  };

  const headers = (key: string, prefer?: string): Record<string, string> => ({
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    ...(prefer ? { Prefer: prefer } : {}),
  });

  /**
   * Upsert on a unique index.
   *
   * `resolution=merge-duplicates` turns the SECOND write of the same order into
   * an update (created → paid) instead of a duplicate sale. A 409 means a
   * DIFFERENT unique index already holds these values — e.g. the same captured
   * payment pointed at by another order — which is a duplicate we must not
   * paper over.
   */
  const upsert = async (
    table: string,
    onConflict: string,
    row: Record<string, unknown>,
  ): Promise<LedgerOutcome> => {
    const creds = credentials();
    if (!creds) return 'unavailable';
    try {
      const res = await httpFetch(
        `${creds.root}/${table}?on_conflict=${encodeURIComponent(onConflict)}`,
        {
          method: 'POST',
          headers: headers(creds.key, 'resolution=merge-duplicates,return=minimal'),
          body: JSON.stringify(row),
          signal: AbortSignal.timeout(10_000),
        },
      );
      if (res.ok) return 'written';
      if (res.status === 409) return 'duplicate';
      console.warn(`[plan-ledger] ${table} write failed: HTTP ${res.status}`);
      return 'error';
    } catch (err) {
      console.warn('[plan-ledger] write failed:', (err as Error)?.message);
      return 'error';
    }
  };

  /**
   * Insert-if-absent, reporting whether the row was new.
   *
   * `ignore-duplicates` + `return=representation`: an empty array means the id
   * was already there — that is a retry, not a second purchase.
   */
  const insertOnce = async (
    table: string,
    row: Record<string, unknown>,
  ): Promise<LedgerOutcome> => {
    const creds = credentials();
    if (!creds) return 'unavailable';
    try {
      const res = await httpFetch(`${creds.root}/${table}`, {
        method: 'POST',
        headers: headers(creds.key, 'resolution=ignore-duplicates,return=representation'),
        body: JSON.stringify(row),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        console.warn(`[plan-ledger] ${table} insert failed: HTTP ${res.status}`);
        return res.status === 409 ? 'duplicate' : 'error';
      }
      const rows = (await res.json().catch(() => null)) as unknown;
      if (Array.isArray(rows)) return rows.length ? 'written' : 'duplicate';
      return 'written';
    } catch (err) {
      console.warn('[plan-ledger] insert failed:', (err as Error)?.message);
      return 'error';
    }
  };

  const select = async (path: string): Promise<Record<string, unknown>[] | null> => {
    const creds = credentials();
    if (!creds) return null;
    try {
      const res = await httpFetch(`${creds.root}/${path}`, {
        headers: headers(creds.key),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        console.warn(`[plan-ledger] read failed: HTTP ${res.status}`);
        return null;
      }
      const rows = (await res.json().catch(() => null)) as unknown;
      return Array.isArray(rows) ? (rows as Record<string, unknown>[]) : null;
    } catch (err) {
      console.warn('[plan-ledger] read failed:', (err as Error)?.message);
      return null;
    }
  };

  return {
    available() {
      return credentials() !== null;
    },

    async recordPayment(entry) {
      const id = String(entry.id || '').trim();
      const userId = String(entry.userId || '').trim();
      const planId = String(entry.planId || '').trim();
      if (!id || !userId || !planId) return 'error';
      return upsert('plan_payments', 'gateway,provider_order_id', {
        id,
        user_id: userId,
        plan_id: planId,
        kind: entry.kind === 'booster' ? 'booster' : 'plan',
        amount_paise: Math.max(0, Math.round(numberOrZero(entry.amountPaise))),
        currency: entry.currency || 'INR',
        gateway: entry.gateway || 'razorpay',
        provider_order_id: entry.providerOrderId || null,
        provider_payment_id: entry.providerPaymentId || null,
        status: entry.status || 'created',
        failure_code: entry.failureCode || null,
        updated_at: new Date().toISOString(),
      });
    },

    async recordEvent(entry) {
      const id = String(entry.id || '').trim();
      if (!id || !entry.eventType) return 'error';
      return insertOnce('plan_analytics_events', {
        id,
        event_type: entry.eventType,
        plan_id: String(entry.planId || ''),
        user_id: entry.userId ? String(entry.userId) : null,
        amount_paise: Math.max(0, Math.round(numberOrZero(entry.amountPaise))),
        source: entry.source || 'client',
      });
    },

    async analyticsDaily(days = 180) {
      const since = new Date(Date.now() - Math.max(1, days) * DAY_MS).toISOString().slice(0, 10);
      const rows = await select(
        'plan_analytics_events?select=event_type,plan_id,event_date,amount_paise' +
          `&event_date=gte.${since}&order=event_date.desc&limit=50000`,
      );
      if (!rows) return null;
      const byDay = new Map<string, PlanAnalyticsDay & { revenuePaise: number; refundPaise: number }>();
      for (const row of rows) {
        const planId = String(row.plan_id || '');
        const date = String(row.event_date || '').slice(0, 10);
        if (!date) continue;
        const key = `${planId}|${date}`;
        const bucket =
          byDay.get(key) ||
          ({
            planId,
            date,
            purchases: 0,
            revenueInr: 0,
            refundsInr: 0,
            upgradesFromFree: 0,
            freeUsersStarted: 0,
            freeUsersSeen: 0,
            revenuePaise: 0,
            refundPaise: 0,
          } as PlanAnalyticsDay & { revenuePaise: number; refundPaise: number });
        const paise = Math.max(0, Math.round(numberOrZero(row.amount_paise)));
        switch (String(row.event_type || '')) {
          case 'purchase':
            bucket.purchases += 1;
            bucket.revenuePaise += paise;
            break;
          case 'refund':
            bucket.refundPaise += paise;
            break;
          case 'upgrade_from_free':
            bucket.upgradesFromFree += 1;
            break;
          case 'free_user_started':
            bucket.freeUsersStarted += 1;
            break;
          case 'free_user_seen':
            bucket.freeUsersSeen += 1;
            break;
          default:
            break;
        }
        byDay.set(key, bucket);
      }
      return [...byDay.values()]
        .map(({ revenuePaise, refundPaise, ...rest }) => ({
          ...rest,
          revenueInr: Math.round(revenuePaise) / 100,
          refundsInr: Math.round(refundPaise) / 100,
        }))
        .sort((a, b) => (a.date === b.date ? a.planId.localeCompare(b.planId) : b.date.localeCompare(a.date)));
    },

    async recentPayments(limit = 200) {
      const capped = Math.max(1, Math.min(500, Math.round(limit)));
      return select(
        'plan_payments?select=id,user_id,plan_id,kind,amount_paise,currency,gateway,' +
          'provider_order_id,provider_payment_id,status,created_at,updated_at' +
          `&order=created_at.desc&limit=${capped}`,
      );
    },
  };
}

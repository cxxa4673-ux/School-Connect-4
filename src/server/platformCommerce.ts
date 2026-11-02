import type { Express, Request, RequestHandler, Response } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';

const ORDER_COLUMNS = [
  'id', 'item_id', 'item_title', 'buyer_id', 'buyer_name', 'seller_id',
  'amount_paise', 'currency', 'status', 'gateway', 'gateway_order_id', 'gateway_payment_id', 'refund_reference',
  'created_at', 'updated_at', 'payment_failure_reason', 'refunded_at',
  'support_status', 'support_note', 'support_resolution',
].join(',');
const PAYOUT_COLUMNS = 'id,seller_id,amount_paise,status,period_from,period_to,created_at,settled_at,settlement_reference';
const AUDIT_COLUMNS = 'id,actor_id,actor_email,action,entity_id,reason,payment_gateway,external_reference,outcome,created_at';
const PAGE_SIZE = 50;
const MAX_ROWS_PER_SOURCE = 5000;
const MAX_OFFSET = MAX_ROWS_PER_SOURCE - PAGE_SIZE;
const VALID_FILTERS = new Set(['all', 'pending', 'paid', 'failed', 'refund_review', 'refunded', 'support']);

function messageOf(error: unknown): string {
  return String((error as { message?: unknown } | null)?.message || error || '');
}

function migrationMissing(error: unknown): boolean {
  return /does not exist|schema cache|could not find.*column|relation .* not found|PGRST20[045]/i.test(messageOf(error));
}

function cleanText(value: unknown, maxLength: number): string {
  return String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, maxLength);
}

function safeId(value: unknown): string {
  return String(value ?? '').trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 100);
}

function unavailable(res: Response) {
  return res.status(503).json({
    ok: false,
    code: 'BACKEND_NOT_CONFIGURED',
    message: 'Store & payments needs the protected database backend; no local/demo finance data is shown here.',
  });
}

function migrationRequired(res: Response) {
  return res.status(503).json({
    ok: false,
    code: 'MIGRATION_MISSING',
    message: 'Apply the Book Store and platform commerce audit migrations before using this finance feed.',
  });
}

function dbError(res: Response) {
  return res.status(500).json({
    ok: false,
    code: 'DB_ERROR',
    message: 'The finance request could not be completed. Refresh before retrying and check Admin audit for any recorded attempt.',
  });
}

/**
 * Platform Admin Store & Payments routes read real store records and expose
 * only audited, compare-and-swap support and settlement actions. Razorpay
 * refunds stay in the payment router, which rechecks the admin identity.
 */
export function registerPlatformCommerce(
  app: Express,
  auth: RequestHandler,
  limiter: RequestHandler,
  getDb: () => SupabaseClient | null,
  isPlatformAdminEmail: (email: unknown) => boolean,
) {
  const platformAdmin = (req: Request): { id: string; email: string } | null => {
    const user = (req as Request & { user?: { id?: string; email?: string } }).user;
    const id = String(user?.id || '').trim();
    const email = String(user?.email || '').trim();
    return id && isPlatformAdminEmail(email) ? { id, email } : null;
  };
  const denied = (res: Response) => res.status(403).json({
    ok: false,
    code: 'NOT_PLATFORM_ADMIN',
    message: 'Only an explicitly configured Platform Admin can open finance records.',
  });
  const beginAudit = async (
    db: SupabaseClient,
    admin: { id: string; email: string },
    entry: {
      action: 'resolve_support' | 'settle_payout';
      entityId: string;
      reason: string;
      paymentGateway: string;
      externalReference?: string;
      details?: Record<string, unknown>;
    },
  ): Promise<{ id: string; error: unknown }> => {
    const id = `com_${crypto.randomUUID().replace(/-/g, '')}`;
    const { error } = await db.from('platform_commerce_audit').insert({
      id,
      actor_id: admin.id,
      actor_email: admin.email.toLowerCase(),
      action: entry.action,
      entity_id: entry.entityId,
      reason: entry.reason,
      payment_gateway: entry.paymentGateway,
      external_reference: entry.externalReference || null,
      outcome: 'started',
      details: entry.details || {},
    });
    return { id, error };
  };
  const finishAudit = async (
    db: SupabaseClient,
    id: string,
    outcome: 'succeeded' | 'failed' | 'conflict',
    details: Record<string, unknown> = {},
  ): Promise<boolean> => {
    try {
      const { error } = await db
        .from('platform_commerce_audit')
        .update({ outcome, details, updated_at: new Date().toISOString() })
        .eq('id', id);
      return !error;
    } catch {
      return false;
    }
  };

  app.get('/api/platform-admin/commerce/orders', auth, limiter, async (req: Request, res: Response) => {
    if (!platformAdmin(req)) return denied(res);
    const db = getDb();
    if (!db) return unavailable(res);

    const filter = String(req.query?.status || 'all');
    if (!VALID_FILTERS.has(filter)) {
      return res.status(400).json({ ok: false, code: 'BAD_FILTER', message: 'Choose a valid order view.' });
    }
    const rawOffset = Number(req.query?.offset || 0);
    const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.min(MAX_OFFSET, Math.floor(rawOffset))) : 0;
    const rawSearch = String(req.query?.q || '').trim();
    // Supabase .or() accepts a PostgREST expression. Do not let search text
    // add commas, parentheses, wildcards, or operators to that expression.
    const search = rawSearch.replace(/[^A-Za-z0-9@_. -]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);

    try {
      let query = db
        .from('store_orders')
        .select(ORDER_COLUMNS)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(offset, offset + PAGE_SIZE);
      if (filter === 'pending') query = query.in('status', ['pending', 'created']);
      else if (filter === 'support') query = query.eq('support_status', 'open');
      else if (filter !== 'all') query = query.eq('status', filter);
      if (search) {
        const term = `%${search}%`;
        query = query.or([
          `id.ilike.${term}`,
          `item_title.ilike.${term}`,
          `buyer_name.ilike.${term}`,
          `buyer_id.ilike.${term}`,
          `gateway_order_id.ilike.${term}`,
        ].join(','));
      }
      const { data, error } = await query;
      if (error) return migrationMissing(error) ? migrationRequired(res) : dbError(res);
      const fetched = Array.isArray(data) ? data : [];
      return res.json({
        ok: true,
        rows: fetched.slice(0, PAGE_SIZE),
        offset,
        limit: PAGE_SIZE,
        hasMore: offset < MAX_OFFSET && fetched.length > PAGE_SIZE,
        truncated: offset >= MAX_OFFSET && fetched.length > PAGE_SIZE,
      });
    } catch (error) {
      return migrationMissing(error) ? migrationRequired(res) : dbError(res);
    }
  });

  /**
   * Authoritative book-store totals.
   *
   * The Earnings tab used to net store revenue and refunds out of a browser's
   * `localStorage` order log — so a sale made on someone else's device was
   * invisible, and a refund settled here (status `refunded` + its
   * `refund_reference`) only came off the total on the machine that still had
   * the local copy. This walks `store_orders` and returns the real totals.
   *
   * Only `paid`/`succeeded` and `refunded` rows carry money; a `pending`
   * checkout is an intent and `refund_review` is an unresolved outcome, so both
   * are reported separately instead of being guessed into revenue.
   */
  app.get('/api/platform-admin/commerce/summary', auth, limiter, async (req: Request, res: Response) => {
    if (!platformAdmin(req)) return denied(res);
    const db = getDb();
    if (!db) return unavailable(res);
    const PAGE = 1000;
    const MAX_PAGES = 20; // 20k orders — well past what a single deployment sells in a month
    let offset = 0;
    let paidPaise = 0;
    let refundedPaise = 0;
    let paidOrders = 0;
    let refundedOrders = 0;
    let refundReviewOrders = 0;
    let pendingOrders = 0;
    let truncated = false;
    try {
      for (let page = 0; page < MAX_PAGES; page += 1) {
        const { data, error } = await db
          .from('store_orders')
          .select('id,status,amount_paise')
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(offset, offset + PAGE - 1);
        if (error) return migrationMissing(error) ? migrationRequired(res) : dbError(res);
        const rows = Array.isArray(data) ? data : [];
        for (const row of rows) {
          const status = String((row as { status?: unknown }).status || '').toLowerCase();
          const paise = Number((row as { amount_paise?: unknown }).amount_paise);
          const amount = Number.isFinite(paise) && paise > 0 ? paise : 0;
          if (status === 'paid' || status === 'succeeded') {
            paidPaise += amount;
            paidOrders += 1;
          } else if (status === 'refunded') {
            refundedPaise += amount;
            refundedOrders += 1;
          } else if (status === 'refund_review') {
            refundReviewOrders += 1;
          } else if (status === 'pending' || status === 'created') {
            pendingOrders += 1;
          }
        }
        if (rows.length < PAGE) return res.json(summaryBody());
        offset += PAGE;
      }
      truncated = true;
      return res.json(summaryBody());
    } catch (error) {
      return migrationMissing(error) ? migrationRequired(res) : dbError(res);
    }

    function summaryBody() {
      return {
        ok: true,
        source: 'store_orders' as const,
        grossPaise: paidPaise,
        refundedPaise,
        paidOrders,
        refundedOrders,
        refundReviewOrders,
        pendingOrders,
        truncated,
        generatedAt: new Date().toISOString(),
      };
    }
  });

  app.get('/api/platform-admin/commerce/payouts', auth, limiter, async (req: Request, res: Response) => {
    if (!platformAdmin(req)) return denied(res);
    const db = getDb();
    if (!db) return unavailable(res);
    const rawOffset = Number(req.query?.offset || 0);
    const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.min(MAX_OFFSET, Math.floor(rawOffset))) : 0;
    try {
      const { data, error } = await db
        .from('store_payouts')
        .select(PAYOUT_COLUMNS)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(offset, offset + PAGE_SIZE);
      if (error) return migrationMissing(error) ? migrationRequired(res) : dbError(res);
      const fetched = Array.isArray(data) ? data : [];
      return res.json({
        ok: true,
        rows: fetched.slice(0, PAGE_SIZE),
        offset,
        limit: PAGE_SIZE,
        hasMore: offset < MAX_OFFSET && fetched.length > PAGE_SIZE,
        truncated: offset >= MAX_OFFSET && fetched.length > PAGE_SIZE,
      });
    } catch (error) {
      return migrationMissing(error) ? migrationRequired(res) : dbError(res);
    }
  });

  app.post('/api/platform-admin/commerce/payouts/settle', auth, limiter, async (req: Request, res: Response) => {
    const admin = platformAdmin(req);
    if (!admin) return denied(res);
    const db = getDb();
    if (!db) return unavailable(res);

    const payoutId = safeId(req.body?.payoutId);
    const settlementReference = cleanText(req.body?.settlementReference, 120);
    if (!payoutId || settlementReference.length < 3) {
      return res.status(400).json({ ok: false, code: 'SETTLEMENT_DETAILS_REQUIRED', message: 'Payout ID and an external bank/UPI reference are required.' });
    }
    if (req.body?.confirmExternalTransfer !== true) {
      return res.status(400).json({ ok: false, code: 'EXTERNAL_TRANSFER_CONFIRMATION_REQUIRED', message: 'Confirm that the transfer was already sent outside School-Connect.' });
    }

    try {
      const audit = await beginAudit(db, admin, {
        action: 'settle_payout',
        entityId: payoutId,
        reason: `External payout confirmed; reference ${settlementReference}`,
        paymentGateway: 'offline',
        externalReference: settlementReference,
        details: { confirmExternalTransfer: true },
      });
      if (audit.error) return migrationMissing(audit.error) ? migrationRequired(res) : dbError(res);

      const now = new Date().toISOString();
      const { data, error } = await db
        .from('store_payouts')
        .update({ status: 'paid', settled_at: now, settlement_reference: settlementReference })
        .eq('id', payoutId)
        .eq('status', 'pending')
        .select('id')
        .maybeSingle();
      if (error) {
        await finishAudit(db, audit.id, 'failed', { failure: 'payout_update_failed' });
        return migrationMissing(error) ? migrationRequired(res) : dbError(res);
      }
      if (!data) {
        const auditRecorded = await finishAudit(db, audit.id, 'conflict', { result: 'not_pending_or_not_found' });
        return res.status(409).json({ ok: false, code: 'PAYOUT_NOT_PENDING', message: 'This payout is not pending or no longer exists. Refresh the payout list.', auditRecorded });
      }
      const auditRecorded = await finishAudit(db, audit.id, 'succeeded', {
        settlementReference,
        externalTransferConfirmed: true,
      });
      return res.json({ ok: true, payoutId, status: 'paid', auditRecorded });
    } catch (error) {
      return migrationMissing(error) ? migrationRequired(res) : dbError(res);
    }
  });

  app.post('/api/platform-admin/commerce/support/resolve', auth, limiter, async (req: Request, res: Response) => {
    const admin = platformAdmin(req);
    if (!admin) return denied(res);
    const db = getDb();
    if (!db) return unavailable(res);

    const orderId = safeId(req.body?.orderId);
    const resolution = cleanText(req.body?.resolution, 500);
    if (!orderId || resolution.length < 3) {
      return res.status(400).json({ ok: false, code: 'RESOLUTION_REQUIRED', message: 'Order ID and a buyer-facing resolution (at least 3 characters) are required.' });
    }

    try {
      const audit = await beginAudit(db, admin, {
        action: 'resolve_support',
        entityId: orderId,
        reason: resolution,
        paymentGateway: 'not_applicable',
        details: { supportStatus: 'resolved' },
      });
      if (audit.error) return migrationMissing(audit.error) ? migrationRequired(res) : dbError(res);

      const { data, error } = await db
        .from('store_orders')
        .update({ support_status: 'resolved', support_resolution: resolution, updated_at: new Date().toISOString() })
        .eq('id', orderId)
        .eq('support_status', 'open')
        .select('id')
        .maybeSingle();
      if (error) {
        await finishAudit(db, audit.id, 'failed', { failure: 'support_update_failed' });
        return migrationMissing(error) ? migrationRequired(res) : dbError(res);
      }
      if (!data) {
        const auditRecorded = await finishAudit(db, audit.id, 'conflict', { result: 'not_open_or_not_found' });
        return res.status(409).json({ ok: false, code: 'SUPPORT_NOT_OPEN', message: 'This order has no open complaint or it was resolved in another session.', auditRecorded });
      }
      const auditRecorded = await finishAudit(db, audit.id, 'succeeded', { supportStatus: 'resolved' });
      return res.json({ ok: true, orderId, supportStatus: 'resolved', auditRecorded });
    } catch (error) {
      return migrationMissing(error) ? migrationRequired(res) : dbError(res);
    }
  });

  app.get('/api/platform-admin/commerce/audit', auth, limiter, async (req: Request, res: Response) => {
    if (!platformAdmin(req)) return denied(res);
    const db = getDb();
    if (!db) return unavailable(res);
    try {
      const { data, error } = await db
        .from('platform_commerce_audit')
        .select(AUDIT_COLUMNS)
        .order('created_at', { ascending: false })
        .limit(30);
      if (error) return migrationMissing(error) ? migrationRequired(res) : dbError(res);
      return res.json({ ok: true, rows: Array.isArray(data) ? data : [] });
    } catch (error) {
      return migrationMissing(error) ? migrationRequired(res) : dbError(res);
    }
  });
}

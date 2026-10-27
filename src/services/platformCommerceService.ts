import { authorizedFetch, explainAuthFailure } from './serverAuth';

export type CommerceView = 'all' | 'pending' | 'paid' | 'failed' | 'refund_review' | 'refunded' | 'support';

export interface PlatformCommerceOrder {
  id: string;
  itemId: string;
  itemTitle: string;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  amountPaise: number;
  currency: string;
  status: string;
  gateway: string;
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  refundReference?: string;
  createdAt?: string;
  updatedAt?: string;
  paymentFailureReason?: string;
  refundedAt?: string;
  supportStatus?: string;
  supportNote?: string;
  supportResolution?: string;
}

export interface PlatformCommercePayout {
  id: string;
  sellerId: string;
  amountPaise: number;
  status: string;
  periodFrom?: string;
  periodTo?: string;
  createdAt?: string;
  settledAt?: string;
  settlementReference?: string;
}

export interface PlatformCommerceAuditEntry {
  id: string;
  actorId: string;
  actorEmail: string;
  action: string;
  entityId: string;
  reason: string;
  paymentGateway: string;
  externalReference?: string;
  outcome: string;
  createdAt?: string;
}

export interface CommerceResult<T> {
  ok: boolean;
  data?: T;
  code?: string;
  message?: string;
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : value == null ? '' : String(value);
}

function number(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function orderFromRow(row: Record<string, unknown>): PlatformCommerceOrder {
  return {
    id: text(row.id),
    itemId: text(row.item_id),
    itemTitle: text(row.item_title),
    buyerId: text(row.buyer_id),
    buyerName: text(row.buyer_name),
    sellerId: text(row.seller_id),
    amountPaise: number(row.amount_paise),
    currency: text(row.currency || 'INR'),
    status: text(row.status),
    gateway: text(row.gateway || 'manual'),
    gatewayOrderId: text(row.gateway_order_id) || undefined,
    gatewayPaymentId: text(row.gateway_payment_id) || undefined,
    refundReference: text(row.refund_reference) || undefined,
    createdAt: text(row.created_at) || undefined,
    updatedAt: text(row.updated_at) || undefined,
    paymentFailureReason: text(row.payment_failure_reason) || undefined,
    refundedAt: text(row.refunded_at) || undefined,
    supportStatus: text(row.support_status) || undefined,
    supportNote: text(row.support_note) || undefined,
    supportResolution: text(row.support_resolution) || undefined,
  };
}

function payoutFromRow(row: Record<string, unknown>): PlatformCommercePayout {
  return {
    id: text(row.id),
    sellerId: text(row.seller_id),
    amountPaise: number(row.amount_paise),
    status: text(row.status),
    periodFrom: text(row.period_from) || undefined,
    periodTo: text(row.period_to) || undefined,
    createdAt: text(row.created_at) || undefined,
    settledAt: text(row.settled_at) || undefined,
    settlementReference: text(row.settlement_reference) || undefined,
  };
}

function auditFromRow(row: Record<string, unknown>): PlatformCommerceAuditEntry {
  return {
    id: text(row.id),
    actorId: text(row.actor_id),
    actorEmail: text(row.actor_email),
    action: text(row.action),
    entityId: text(row.entity_id),
    reason: text(row.reason),
    paymentGateway: text(row.payment_gateway),
    externalReference: text(row.external_reference) || undefined,
    outcome: text(row.outcome),
    createdAt: text(row.created_at) || undefined,
  };
}

async function request<T>(
  path: string,
  options: { method?: string; body?: unknown; profile?: Record<string, unknown> | null } = {},
): Promise<CommerceResult<T>> {
  let response: Response;
  try {
    response = await authorizedFetch(
      path,
      {
        method: options.method || 'GET',
        headers: { 'Content-Type': 'application/json', accept: 'application/json' },
        ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
      },
      { profile: options.profile },
    );
  } catch {
    return { ok: false, code: 'NETWORK_ERROR', message: 'Finance service tak nahi pahunch paye. Connection check karke retry karein.' };
  }
  const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  if (response.ok && body?.ok === true) return { ok: true, data: body as T };
  return {
    ok: false,
    code: text(body?.code) || (response.status === 401 ? 'SESSION_EXPIRED' : response.status === 403 ? 'NOT_PLATFORM_ADMIN' : text(body?.error) || 'FAILED'),
    message: response.status === 401 || response.status === 403
      ? explainAuthFailure(response.status, body)
      : text(body?.message) || text(body?.error) || 'Finance records could not be loaded. Retry karein.',
  };
}

export async function fetchPlatformCommerceOrders(
  view: CommerceView,
  search: string,
  offset: number,
  profile?: Record<string, unknown> | null,
): Promise<CommerceResult<{ rows: PlatformCommerceOrder[]; offset: number; limit: number; hasMore: boolean; truncated: boolean }>> {
  const params = new URLSearchParams({ status: view, offset: String(offset) });
  if (search.trim()) params.set('q', search.trim());
  const result = await request<{ rows: Record<string, unknown>[]; offset: number; limit: number; hasMore: boolean; truncated: boolean }>(
    `/api/platform-admin/commerce/orders?${params.toString()}`,
    { profile },
  );
  if (!result.ok || !result.data) return { ok: false, code: result.code, message: result.message };
  return {
    ...result,
    data: {
      ...result.data,
      rows: Array.isArray(result.data.rows) ? result.data.rows.map(orderFromRow) : [],
      truncated: result.data.truncated === true,
    },
  };
}

/**
 * Authoritative book-store totals for the Earnings tab.
 *
 * Returns the same shape the server aggregates from `store_orders`, so the tab
 * can stop treating a browser's local order log as the record. `unavailable`
 * responses (no backend on a local install) are surfaced as `ok: false` and the
 * caller keeps showing the local view with its own label.
 */
export async function fetchPlatformCommerceSummary(
  profile?: Record<string, unknown> | null,
): Promise<
  CommerceResult<{
    grossPaise: number;
    refundedPaise: number;
    paidOrders: number;
    refundedOrders: number;
    refundReviewOrders: number;
    pendingOrders: number;
    truncated: boolean;
    generatedAt: string;
  }>
> {
  const result = await request<{
    grossPaise?: unknown;
    refundedPaise?: unknown;
    paidOrders?: unknown;
    refundedOrders?: unknown;
    refundReviewOrders?: unknown;
    pendingOrders?: unknown;
    truncated?: unknown;
    generatedAt?: unknown;
  }>('/api/platform-admin/commerce/summary', { profile });
  if (!result.ok || !result.data) return { ok: false, code: result.code, message: result.message };
  const count = (value: unknown) => {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  };
  return {
    ok: true,
    data: {
      grossPaise: count(result.data.grossPaise),
      refundedPaise: count(result.data.refundedPaise),
      paidOrders: count(result.data.paidOrders),
      refundedOrders: count(result.data.refundedOrders),
      refundReviewOrders: count(result.data.refundReviewOrders),
      pendingOrders: count(result.data.pendingOrders),
      truncated: result.data.truncated === true,
      generatedAt: text(result.data.generatedAt),
    },
  };
}

export async function fetchPlatformCommercePayouts(
  offset: number,
  profile?: Record<string, unknown> | null,
): Promise<CommerceResult<{ rows: PlatformCommercePayout[]; offset: number; limit: number; hasMore: boolean; truncated: boolean }>> {
  const params = new URLSearchParams({ offset: String(offset) });
  const result = await request<{
    rows: Record<string, unknown>[];
    offset: number;
    limit: number;
    hasMore: boolean;
    truncated: boolean;
  }>(`/api/platform-admin/commerce/payouts?${params.toString()}`, { profile });
  if (!result.ok || !result.data) return { ok: false, code: result.code, message: result.message };
  return {
    ...result,
    data: {
      ...result.data,
      rows: Array.isArray(result.data.rows) ? result.data.rows.map(payoutFromRow) : [],
      truncated: result.data.truncated === true,
    },
  };
}

export async function fetchPlatformCommerceAudit(
  profile?: Record<string, unknown> | null,
): Promise<CommerceResult<{ rows: PlatformCommerceAuditEntry[] }>> {
  const result = await request<{ rows: Record<string, unknown>[] }>('/api/platform-admin/commerce/audit', { profile });
  if (!result.ok || !result.data) return { ok: false, code: result.code, message: result.message };
  return { ...result, data: { rows: Array.isArray(result.data.rows) ? result.data.rows.map(auditFromRow) : [] } };
}

export async function requestPlatformRefund(
  input: { orderId: string; reason: string; offlineRefundConfirmed: boolean },
  profile?: Record<string, unknown> | null,
): Promise<CommerceResult<{ status: string; auditRecorded?: boolean; alreadyProcessed?: boolean }>> {
  return request<{ status: string; auditRecorded?: boolean; alreadyProcessed?: boolean }>('/api/payments/store/orders/refund', {
    method: 'POST',
    body: { ...input, platformAdminAction: true },
    profile,
  });
}

export async function reconcilePlatformRefund(
  input: {
    orderId: string;
    providerOutcome: 'refunded' | 'not_refunded';
    externalReference: string;
    reason: string;
    confirmProviderChecked: boolean;
  },
  profile?: Record<string, unknown> | null,
): Promise<CommerceResult<{ status: string; auditRecorded?: boolean }>> {
  return request<{ status: string; auditRecorded?: boolean }>('/api/payments/store/orders/refund/reconcile', {
    method: 'POST',
    body: { ...input, platformAdminAction: true },
    profile,
  });
}

export async function settlePlatformPayout(
  input: { payoutId: string; settlementReference: string; confirmExternalTransfer: boolean },
  profile?: Record<string, unknown> | null,
): Promise<CommerceResult<{ status: string; auditRecorded?: boolean }>> {
  return request<{ status: string; auditRecorded?: boolean }>('/api/platform-admin/commerce/payouts/settle', { method: 'POST', body: input, profile });
}

export async function resolvePlatformSupport(
  input: { orderId: string; resolution: string },
  profile?: Record<string, unknown> | null,
): Promise<CommerceResult<{ supportStatus: string; auditRecorded?: boolean }>> {
  return request<{ supportStatus: string; auditRecorded?: boolean }>('/api/platform-admin/commerce/support/resolve', { method: 'POST', body: input, profile });
}

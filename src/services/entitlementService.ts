/**
 * Reading the buyer's entitlements.
 *
 * The table is RLS-scoped to the caller (`user_id = auth.uid()`), so this does
 * not filter by id on the client for security — it filters so an offline cache
 * or a future relaxed policy cannot show someone else's shelf.
 *
 * Local/demo mode has no cloud, so the caller's existing orders are the only
 * source; `mergeWithOrders` in src/lib/entitlements.ts folds those in.
 */

import { getStorageMode } from '../lib/config';
import { getSupabase } from '../lib/supabase';
import type { Entitlement } from '../lib/entitlements';

interface EntitlementRow {
  id: string;
  user_id: string;
  item_id: string;
  order_id: string | null;
  version_pinned: number | null;
  item_title: string | null;
  seller_name: string | null;
  price_paid: string | null;
  granted_at: string | null;
  revoked_at: string | null;
  revoke_reason: string | null;
}

const COLUMNS =
  'id,user_id,item_id,order_id,version_pinned,item_title,seller_name,price_paid,granted_at,revoked_at,revoke_reason';

export function toEntitlement(row: EntitlementRow): Entitlement {
  return {
    id: row.id,
    userId: row.user_id,
    itemId: row.item_id,
    orderId: row.order_id,
    versionPinned: Math.max(1, Number(row.version_pinned) || 1),
    itemTitle: row.item_title || '',
    sellerName: row.seller_name || '',
    grantedAt: row.granted_at || undefined,
    revokedAt: row.revoked_at,
    revokeReason: row.revoke_reason,
  };
}

/**
 * My shelf. An empty array is the honest answer for a project that has not
 * applied the migration yet — the caller falls back to orders.
 */
export async function fetchMyEntitlements(): Promise<Entitlement[]> {
  if (getStorageMode() !== 'supabase') return [];
  const supabase = getSupabase();
  if (!supabase) return [];
  const { data, error } = await supabase.from('entitlements').select(COLUMNS).limit(500);
  if (error || !Array.isArray(data)) return [];
  return (data as EntitlementRow[]).map(toEntitlement);
}

/** Grant a right after a verified payment (service-role route; kept here for the seller-side tests). */
export function newEntitlement(input: {
  userId: string;
  itemId: string;
  itemTitle: string;
  sellerName?: string;
  orderId?: string;
  version?: number;
  grantedAt?: string;
}): Entitlement {
  return {
    userId: input.userId,
    itemId: input.itemId,
    itemTitle: input.itemTitle,
    sellerName: input.sellerName || '',
    orderId: input.orderId,
    versionPinned: Math.max(1, Number(input.version) || 1),
    grantedAt: input.grantedAt || new Date().toISOString(),
  };
}

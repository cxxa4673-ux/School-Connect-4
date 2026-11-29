import { useEffect, useMemo, useState } from 'react';
import type { ResourceItem, UserProfile } from '../../types';
import type { StoreOrder } from '../../types.store';
import { STUDY_REPOSITORY_ITEMS } from '../../data/studyRepository';
import { visibleLibraryItems } from '../../lib/libraryScope';
import { mergeWithOrders } from '../../lib/entitlements';
import { getStorageMode } from '../../lib/config';
import { fetchMyEntitlements } from '../../services/entitlementService';
import { fetchOrders, loadOrders, ownedItemIds } from '../../services/storeService';

/** Same buyer-scoped ownership sources as the store; never treat catalog visibility as ownership. */
export function useOwnedReferenceBooks(user: UserProfile, marketplaceItems: ResourceItem[]) {
  const cloud = getStorageMode() === 'supabase';
  const [remote, setRemote] = useState<{uid:string; orders:StoreOrder[]; entitlementIds:string[]; revokedIds:string[]; loading:boolean}>({uid:user.id,orders:[],entitlementIds:[],revokedIds:[],loading:cloud});
  useEffect(() => {
    if (!cloud) return;
    let cancelled = false;
    const uid = user.id;
    setRemote({uid,orders:[],entitlementIds:[],revokedIds:[],loading:true});
    void Promise.allSettled([fetchOrders(), fetchMyEntitlements()]).then(([ordersResult, rightsResult]) => {
      if (cancelled) return;
      const orders = ordersResult.status === 'fulfilled' ? ordersResult.value.filter(o => o.buyerId === uid) : [];
      const rights = rightsResult.status === 'fulfilled' ? rightsResult.value.filter(r => !r.userId || r.userId === uid) : [];
      const local = loadOrders(uid);
      const ids = new Set(orders.map(o=>o.id));
      const allOrders = [...orders, ...local.filter(o=>!ids.has(o.id))];
      const active = mergeWithOrders(rights, allOrders);
      const activeIds = active.map(r=>r.itemId);
      setRemote({uid,orders,entitlementIds:activeIds,revokedIds:rights.filter(r=>r.revokedAt && !activeIds.includes(r.itemId)).map(r=>r.itemId),loading:false});
    });
    return () => { cancelled = true; };
  }, [user.id, cloud]);
  const books = useMemo(() => {
    const local = loadOrders(user.id);
    const fresh = remote.uid === user.id ? remote.orders : [];
    const freshIds = new Set(fresh.map(o=>o.id));
    const orders = [...fresh,...local.filter(o=>!freshIds.has(o.id))];
    const owned = new Set(ownedItemIds(user.purchasedItems, orders));
    if (remote.uid === user.id) {
      remote.entitlementIds.forEach(id=>owned.add(id));
      remote.revokedIds.forEach(id=>owned.delete(id));
    }
    const authored = visibleLibraryItems(marketplaceItems || [], user);
    const ids = new Set(authored.map(item => item.id));
    return [...STUDY_REPOSITORY_ITEMS.filter(item => !ids.has(item.id)), ...authored].filter(item => item.contentType === 'Book' && owned.has(item.id));
  }, [user, marketplaceItems, remote]);
  return {books, loading:cloud && (remote.uid !== user.id || remote.loading)};
}

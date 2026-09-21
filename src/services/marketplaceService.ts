/**
 * Marketplace shared-read client.
 *
 * StudentMarketplaceView ab bundled items + APNI listings ke saath-saath ye
 * shared rows bhi dikhata hai: platform ka audience-'all' content (Official
 * badge ke saath) aur apne institute ke teachers ka content. Server hi
 * audience-scope karta hai — client ko sirf read karna hai.
 */
import { authorizedFetch, explainAuthFailure } from './serverAuth';
import type { ResourceItem } from '../types';

export interface SharedMarketplaceResult {
  ok: boolean;
  message?: string;
  items?: ResourceItem[];
  scoped?: boolean; // viewer kisi institute se juda hai (teacher items mile)
}

export async function fetchSharedMarketplace(
  profile?: Record<string, unknown> | null
): Promise<SharedMarketplaceResult> {
  try {
    const res = await authorizedFetch(
      '/api/marketplace/shared',
      { method: 'GET' },
      { profile }
    );
    if (res.status === 401 || res.status === 403) {
      return { ok: false, message: explainAuthFailure(res.status, null) };
    }
    if (!res.ok) return { ok: false, message: 'Marketplace load nahi hua. Thodi der baad try karein.' };
    const body = (await res.json()) as { ok?: boolean; items?: unknown[]; scoped?: boolean };
    if (!body.ok || !Array.isArray(body.items)) return { ok: false, message: 'Marketplace response galat tha.' };
    return { ok: true, items: body.items as unknown as ResourceItem[], scoped: body.scoped === true };
  } catch {
    return { ok: false, message: 'Network issue — marketplace load nahi hua.' };
  }
}

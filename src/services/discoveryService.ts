/**
 * Institute Discovery API client.
 *
 * Three distinct concerns live here, all served by server routes that hold the
 * service-role key (RLS keeps `institution_profile` owner-only, so no browser
 * could ever list OTHER institutes directly):
 *
 *   1. PUBLIC (no session needed) — the approved directory and one institute's
 *      public profile. Plain fetch: a logged-out parent browsing the directory
 *      has no Authorization header to send, by design.
 *   2. AUTHENTICATED actions — filing a join request from a public profile,
 *      a verified review, the institution's incoming request queue.
 *   3. PLATFORM ADMIN — the capability check plus the Go-Live review queue.
 *      The server re-verifies the admin email on EVERY call; nothing here
 *      trusts the client-side `platformAdmin` flag.
 *
 * Every function never throws: callers get an {ok, code?, message?} result and
 * render the honest failure. Local/backend-less deployments answer 503 with
 * BACKEND_NOT_CONFIGURED — the UI words that as "this needs the live backend".
 */

import { authorizedFetch, explainAuthFailure } from './serverAuth';
import type {
  InstitutionJoinRequest,
  InstitutionReview,
  PublicInstitutionListing,
} from '../types';

export interface DiscoveryResult<T = undefined> {
  ok: boolean;
  code?: string;
  message?: string;
  data?: T;
}

/* -------------------------------------------------------------------------- */
/* 1. PUBLIC endpoints (no auth)                                              */
/* -------------------------------------------------------------------------- */

async function getJson<T>(path: string): Promise<DiscoveryResult<T>> {
  try {
    const res = await fetch(path, { headers: { accept: 'application/json' } });
    const body = (await res.json().catch(() => null)) as
      | { ok?: boolean; institutions?: unknown; institution?: unknown; reviews?: unknown; code?: string; error?: string }
      | null;
    if (!res.ok || body?.ok !== true) {
      return {
        ok: false,
        code: body?.code || (res.status === 503 ? 'BACKEND_NOT_CONFIGURED' : 'BAD_RESPONSE'),
        message:
          body?.error ||
          (res.status === 503
            ? 'Directory abhi available nahi hai. Thodi der baad koshish karein.'
            : `Server answered with status ${res.status}.`),
      };
    }
    return { ok: true, data: body as unknown as T };
  } catch {
    return { ok: false, code: 'NETWORK_ERROR', message: 'Could not reach the server. Check your connection.' };
  }
}

/** The approved institutes, newest approval first. No session required. */
export function fetchPublicInstitutions(): Promise<DiscoveryResult<{ institutions: PublicInstitutionListing[] }>> {
  return getJson('/api/institutions/public');
}

/** One approved institute + its verified reviews. No session required. */
export function fetchPublicInstitutionDetail(
  id: string
): Promise<DiscoveryResult<{ institution: PublicInstitutionListing; reviews: InstitutionReview[] }>> {
  return getJson(`/api/institutions/public/detail?id=${encodeURIComponent(id)}`);
}

/* -------------------------------------------------------------------------- */
/* 2. AUTHENTICATED actions                                                   */
/* -------------------------------------------------------------------------- */

function toDiscovery(res: Response, body: Record<string, unknown> | null): DiscoveryResult<undefined> {
  if (body?.ok === true) return { ok: true };
  return {
    ok: false,
    code: (body?.code as string) || (res.status === 401 ? 'SESSION_EXPIRED' : res.status === 403 ? 'FORBIDDEN' : undefined),
    message:
      res.status === 401 || res.status === 403
        ? explainAuthFailure(res.status, body)
        : (body?.message as string) || (body?.error as string) || 'Something went wrong. Please retry.',
  };
}

async function postJson(
  path: string,
  payload: Record<string, unknown>,
  profile?: Record<string, unknown> | null
): Promise<DiscoveryResult<undefined>> {
  let res: Response;
  try {
    res = await authorizedFetch(
      path,
      { method: 'POST', headers: { accept: 'application/json' }, body: JSON.stringify(payload) },
      { profile }
    );
  } catch {
    return { ok: false, code: 'NETWORK_ERROR', message: 'Could not reach the server. Check your connection and retry.' };
  }
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  return toDiscovery(res, body);
}

/** A student/parent asks to join an institute from its public profile. */
export function sendJoinRequest(
  institutionId: string,
  message: string,
  profile?: Record<string, unknown> | null
): Promise<DiscoveryResult<undefined>> {
  return postJson('/api/institution-join/request', { institutionId, message }, profile);
}

/** The institute admin's incoming join requests (pending first, then answered). */
export async function fetchIncomingJoinRequests(
  profile?: Record<string, unknown> | null
): Promise<DiscoveryResult<{ requests: InstitutionJoinRequest[] }>> {
  let res: Response;
  try {
    res = await authorizedFetch(
      '/api/institution-join/incoming',
      { headers: { accept: 'application/json' } },
      { profile }
    );
  } catch {
    return { ok: false, code: 'NETWORK_ERROR', message: 'Could not reach the server.' };
  }
  const body = (await res.json().catch(() => null)) as
    | { ok?: boolean; requests?: InstitutionJoinRequest[]; code?: string; error?: string }
    | null;
  if (!res.ok || body?.ok !== true) {
    return {
      ok: false,
      code: body?.code || (res.status === 503 ? 'BACKEND_NOT_CONFIGURED' : 'BAD_RESPONSE'),
      message:
        body?.error ||
        (res.status === 503
          ? 'Join requests ke liye live backend zaroori hai — thodi der baad koshish karein.'
          : `Server answered with status ${res.status}.`),
    };
  }
  return { ok: true, data: { requests: Array.isArray(body.requests) ? body.requests : [] } };
}

/** Institute admin approves/rejects one join request. */
export function respondJoinRequest(
  requestId: string,
  accept: boolean,
  profile?: Record<string, unknown> | null
): Promise<DiscoveryResult<undefined>> {
  return postJson('/api/institution-join/respond', { requestId, accept }, profile);
}

/** A VERIFIED (enrolled) student/parent reviews the institute. */
export function postInstitutionReview(
  institutionId: string,
  rating: number,
  text: string,
  profile?: Record<string, unknown> | null
): Promise<DiscoveryResult<undefined>> {
  return postJson('/api/institution-review', { institutionId, rating, text }, profile);
}

/* -------------------------------------------------------------------------- */
/* 3. PLATFORM ADMIN                                                          */
/* -------------------------------------------------------------------------- */

/** Does this session belong to a platform admin? Server-side email match. */
export async function fetchPlatformAdminStatus(profile?: Record<string, unknown> | null): Promise<boolean> {
  try {
    const res = await authorizedFetch(
      '/api/platform-admin/status',
      { headers: { accept: 'application/json' } },
      { profile }
    );
    const body = (await res.json().catch(() => null)) as { ok?: boolean; isAdmin?: boolean } | null;
    return res.ok && body?.ok === true && body.isAdmin === true;
  } catch {
    return false;
  }
}

export interface AdminListingRow extends PublicInstitutionListing {
  listingStatus: string; // 'off' | 'pending' | 'approved' | 'rejected'
  listingNote?: string;
  listingSubmittedAt?: string;
  contactEmail?: string;
}

/** The Go-Live review queue (pending first) + everything already reviewed. */
export async function fetchAdminListings(
  profile?: Record<string, unknown> | null
): Promise<DiscoveryResult<{ listings: AdminListingRow[]; pendingConfigured: boolean }>> {
  let res: Response;
  try {
    res = await authorizedFetch(
      '/api/platform-admin/listings',
      { headers: { accept: 'application/json' } },
      { profile }
    );
  } catch {
    return { ok: false, code: 'NETWORK_ERROR', message: 'Could not reach the server.' };
  }
  const body = (await res.json().catch(() => null)) as
    | { ok?: boolean; listings?: AdminListingRow[]; adminConfigured?: boolean; code?: string; error?: string }
    | null;
  if (!res.ok || body?.ok !== true) {
    return {
      ok: false,
      code: body?.code || (res.status === 403 ? 'NOT_PLATFORM_ADMIN' : res.status === 503 ? 'BACKEND_NOT_CONFIGURED' : 'BAD_RESPONSE'),
      message:
        body?.error ||
        (res.status === 403
          ? 'This account is not the platform admin.'
          : res.status === 503
          ? 'The review queue is not available right now. Please try again later.'
          : `Server answered with status ${res.status}.`),
    };
  }
  return {
    ok: true,
    data: { listings: Array.isArray(body.listings) ? body.listings : [], pendingConfigured: body.adminConfigured !== false },
  };
}

/**
 * Approve, reject, ya REVOKE one listing. `note` rejection ka reason hai
 * (institute ko dikhta hai). revoke = admin ka manual badge withdrawal —
 * listing 'off' ho jaati hai, featured bhi hat jaata hai.
 */
export function reviewAdminListing(
  institutionId: string,
  approve: boolean,
  note: string,
  profile?: Record<string, unknown> | null,
  revoke = false
): Promise<DiscoveryResult<undefined>> {
  return postJson('/api/platform-admin/listings/review', { institutionId, approve, note, revoke }, profile);
}

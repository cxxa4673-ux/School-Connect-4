/**
 * Campus timetable client.
 *
 * The grid is small (at most 12 periods × 7 days per batch), so every call
 * reads or writes one batch. The server owns authorization — this module never
 * sends an institution id, because the answer to "whose timetable is this?"
 * comes from the signed-in profile, not from the browser.
 */
import { authorizedFetch, authFailureMessage, explainAuthFailure } from './serverAuth';
import type { TimetableSlot } from '../lib/institutionPortalData';

export interface TimetableResult<T = undefined> {
  ok: boolean;
  data?: T;
  code?: string;
  message: string;
}

type Profile = Record<string, unknown> | null | undefined;

async function request<T>(
  path: string,
  method: 'GET' | 'PUT' | 'DELETE',
  body?: unknown,
  profile?: Profile,
): Promise<TimetableResult<T>> {
  let response: Response;
  try {
    response = await authorizedFetch(
      path,
      {
        method,
        headers: {
          accept: 'application/json',
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      },
      { profile },
    );
  } catch {
    return { ok: false, code: 'NETWORK_ERROR', message: 'Server tak nahi pahunch paye. Connection check karein.' };
  }

  const payload = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  if (response.ok && payload?.ok === true) {
    return { ok: true, message: 'Saved.', data: payload as unknown as T };
  }
  return {
    ok: false,
    code:
      typeof payload?.code === 'string'
        ? payload.code
        : response.status === 401
          ? 'SESSION_EXPIRED'
          : response.status === 403
            ? 'FORBIDDEN'
            : 'FAILED',
    message:
      response.status === 401 || response.status === 403
        ? explainAuthFailure(response.status, payload)
        : typeof payload?.message === 'string'
          ? payload.message
          : authFailureMessage(response) || 'The timetable request did not complete.',
  };
}

export async function fetchTimetable(
  batchId: string,
  profile?: Profile,
): Promise<TimetableResult<TimetableSlot[]>> {
  const query = batchId ? `?batchId=${encodeURIComponent(batchId)}` : '';
  const result = await request<{ slots?: TimetableSlot[] }>(
    `/api/institution/timetable${query}`,
    'GET',
    undefined,
    profile,
  );
  if (!result.ok) return { ...result, data: [] };
  return { ok: true, message: 'Loaded.', data: result.data?.slots || [] };
}

export async function saveTimetableSlot(
  slot: Omit<TimetableSlot, 'id'> & { id?: string },
  profile?: Profile,
): Promise<TimetableResult<TimetableSlot>> {
  const result = await request<{ slot?: TimetableSlot }>('/api/institution/timetable', 'PUT', slot, profile);
  if (!result.ok) return result as TimetableResult<TimetableSlot>;
  return { ok: true, message: 'Slot saved.', data: result.data?.slot };
}

export async function deleteTimetableSlot(
  slotId: string,
  profile?: Profile,
): Promise<TimetableResult> {
  return request(`/api/institution/timetable/${encodeURIComponent(slotId)}`, 'DELETE', undefined, profile);
}

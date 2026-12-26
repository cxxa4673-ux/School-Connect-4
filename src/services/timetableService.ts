/**
 * Campus timetable client.
 *
 * The grid is small (at most 12 periods × 7 days per batch), so every call
 * reads or writes one batch. The server owns authorization — this module never
 * sends an institution id, because the answer to "whose timetable is this?"
 * comes from the signed-in profile, not from the browser.
 */
import { authorizedFetch, authFailureMessage, explainAuthFailure } from './serverAuth';
import { deleteDemoRow, readDemoTable, writeDemoTable } from '../lib/demoLocalStore';
import { isDemoUser } from '../lib/userScope';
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
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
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

/**
 * THE DEMO'S OWN GRID.
 *
 * The timetable had no demo branch at all, so in the demo school every cell was
 * an empty "+ add" box and saving one failed with a network error — the one
 * screen of the Registrar pack that never showed a lesson, even though
 * `demoSchool.ts` seeds a full week of slots per batch. These three helpers are
 * the same contract the API answers with, served from the local school.
 */
const TABLE = 'institution_timetable_slots';
/** The login screen's preview personas have no demo school behind them; their grid lasts until a reload. */
let previewRows: Record<string, unknown>[] = [];

function writeDemoSlot(row: Record<string, unknown>): void {
  if (!writeDemoTable(TABLE, [row])) previewRows = [...previewRows.filter((item) => item.id !== row.id), row];
}

function demoSlots(batchId: string): TimetableSlot[] {
  const rows = readDemoTable(TABLE) || previewRows;
  return rows
    .filter((row) => !batchId || String(row.batch_id || '') === batchId)
    .map((row) => ({
      id: String(row.id),
      batchId: String(row.batch_id || ''),
      dayOfWeek: Number(row.day_of_week) || 1,
      periodNo: Number(row.period_no) || 1,
      subject: String(row.subject || ''),
      teacherId: String(row.teacher_id || ''),
      teacherName: String(row.teacher_name || ''),
      room: String(row.room || ''),
      startTime: row.start_time ? String(row.start_time) : null,
      endTime: row.end_time ? String(row.end_time) : null,
    }));
}

export async function fetchTimetable(
  batchId: string,
  profile?: Profile,
): Promise<TimetableResult<TimetableSlot[]>> {
  if (isDemoUser(profile)) {
    return { ok: true, message: 'Loaded.', data: demoSlots(batchId) };
  }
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
  if (isDemoUser(profile)) {
    // One row per (batch, day, period) — the same key the API upserts on, so a
    // second save replaces the cell instead of stacking two lessons in it.
    const id = slot.id || `demo_slot_${slot.batchId}_${slot.dayOfWeek}_${slot.periodNo}`;
    writeDemoSlot(
      {
        id,
        batch_id: slot.batchId,
        day_of_week: slot.dayOfWeek,
        period_no: slot.periodNo,
        subject: slot.subject,
        teacher_id: slot.teacherId,
        teacher_name: slot.teacherName,
        room: slot.room,
        start_time: slot.startTime || null,
        end_time: slot.endTime || null,
      },
    );
    return { ok: true, message: 'Slot saved.', data: { ...slot, id } as TimetableSlot };
  }
  const result = await request<{ slot?: TimetableSlot }>('/api/institution/timetable', 'PUT', slot, profile);
  if (!result.ok) return result as TimetableResult<TimetableSlot>;
  return { ok: true, message: 'Slot saved.', data: result.data?.slot };
}

export async function deleteTimetableSlot(
  slotId: string,
  profile?: Profile,
): Promise<TimetableResult> {
  if (isDemoUser(profile)) {
    if (!deleteDemoRow(TABLE, slotId)) previewRows = previewRows.filter((row) => row.id !== slotId);
    return { ok: true, message: 'Slot cleared.' };
  }
  return request(`/api/institution/timetable/${encodeURIComponent(slotId)}`, 'DELETE', undefined, profile);
}

/** Copy a day onto another. Periods already set on the target day are kept. */
export async function copyTimetableDay(
  batchId: string,
  fromDay: number,
  toDay: number,
  profile?: Profile,
): Promise<TimetableResult<{ copied: number; kept: number }>> {
  if (isDemoUser(profile)) {
    const slots = demoSlots(batchId);
    const source = slots.filter((slot) => slot.dayOfWeek === fromDay);
    if (!source.length) return { ok: false, message: 'There are no periods on that day to copy.' };
    const added = source.filter((slot) => !slots.some((other) => other.dayOfWeek === toDay && other.periodNo === slot.periodNo));
    for (const { id: _id, ...slot } of added) await saveTimetableSlot({ ...slot, dayOfWeek: toDay }, profile);
    return { ok: true, message: 'Copied.', data: { copied: added.length, kept: source.length - added.length } };
  }
  return request('/api/institution/timetable/copy-day', 'POST', { batchId, fromDay, toDay }, profile);
}

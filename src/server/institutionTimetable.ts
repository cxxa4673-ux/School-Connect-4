import type { Express, Request } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';
import { campusListsStaff, findCampusRow } from './campusMembership';

/**
 * Campus timetable API.
 *
 * One table (`institution_timetable_slots`, migration 20261022090000) and three
 * verbs. The rules that matter:
 *
 *   1. THE SCHOOL COMES FROM THE SESSION. The caller's campus is resolved from
 *      their profile's `institution_id`, never from the request body. A client
 *      that posts somebody else's `institutionId` gets its own campus anyway.
 *   2. THE BATCH MUST BELONG TO THAT CAMPUS. Both on write and on read — a slot
 *      for another school's batch is a 403, not a row.
 *   3. ONE SLOT PER BOX. `(batch, day, period)` is unique; the API upserts on
 *      that key so the screen's "pick a subject for period 3" is idempotent
 *      instead of creating a second ghost slot.
 *
 * Only an institution admin may write. A teacher reads the grid for the batches
 * they teach; a student or parent gets a 403 — the timetable is staff data.
 */

const MAX_SUBJECT = 40;
const MAX_ROOM = 24;
const MAX_TEACHER_NAME = 120;

interface Caller {
  id: string;
  role: string;
  schoolConnectId: string;
  institutionCode: string;
}

interface Campus {
  id: string;
  code: string;
  name: string;
  batchIds: Set<string>;
}

const text = (value: unknown, max: number): string =>
  String(value ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .trim()
    .slice(0, max);

const safeId = (value: unknown): string =>
  String(value ?? '')
    .trim()
    .replace(/[^A-Za-z0-9_-]/g, '')
    .slice(0, 100);

const messageOf = (error: unknown): string =>
  String((error as { message?: unknown } | null)?.message || error || '');

const migrationMissing = (error: unknown): boolean =>
  /does not exist|schema cache|could not find.*column|relation .* not found|PGRST20[045]/i.test(
    messageOf(error),
  );

const migrationRequired = (res: any) =>
  res.status(503).json({
    ok: false,
    code: 'MIGRATION_MISSING',
    message:
      'Apply 20261022090000_institution_timetable.sql (or the pending batch) before saving a timetable.',
  });

const dbError = (res: any) =>
  res.status(500).json({
    ok: false,
    code: 'DB_ERROR',
    message: 'The timetable could not be saved. Refresh and retry.',
  });

/** The one shape the client reads. */
const toSlot = (row: Record<string, unknown>) => ({
  id: String(row.id || ''),
  batchId: String(row.batch_id || ''),
  dayOfWeek: Number(row.day_of_week) || 1,
  periodNo: Number(row.period_no) || 1,
  subject: String(row.subject || ''),
  teacherId: String(row.teacher_id || ''),
  teacherName: String(row.teacher_name || ''),
  room: String(row.room || ''),
  startTime: row.start_time ? String(row.start_time).slice(0, 5) : null,
  endTime: row.end_time ? String(row.end_time).slice(0, 5) : null,
});

const timeOf = (value: unknown): string | null => {
  const raw = String(value ?? '').trim();
  if (!/^\d{2}:\d{2}$/.test(raw)) return null;
  const [hours, minutes] = raw.split(':').map(Number);
  if (hours > 23 || minutes > 59) return null;
  return `${raw}:00`;
};

export function registerInstitutionTimetable(
  app: Express,
  auth: any,
  limiter: any,
  getDb: () => SupabaseClient | null,
) {
  /** Who is calling, and which campus do they run? */
  const callerOf = async (req: Request, db: SupabaseClient): Promise<Caller | null> => {
    const user = (req as Request & { user?: { id?: string; role?: string } }).user;
    const id = String(user?.id || '');
    if (!id) return null;
    const { data, error } = await db
      .from('profiles')
      .select('id,role,school_connect_id,institution_id')
      .eq('id', id)
      .limit(1);
    if (error) throw error;
    const profile = (data as Array<Record<string, unknown>> | null)?.[0];
    if (!profile) return null;
    return {
      id,
      role: String(profile.role || user?.role || ''),
      schoolConnectId: text(profile.school_connect_id, 60),
      institutionCode: text(profile.institution_id, 60),
    };
  };

  const campusOf = async (db: SupabaseClient, caller: Caller): Promise<Campus | null> => {
    // The profile's campus is only a claim: the campus must list the caller.
    const row = await findCampusRow(
      db,
      caller.institutionCode || (caller.role === 'institution_admin' ? `inst_${caller.id}` : ''),
      'id,school_connect_id,name,batches,enrolled_teachers,teachers',
    );
    if (!row || !campusListsStaff(row, caller)) return null;
    const batches = Array.isArray(row.batches) ? (row.batches as Array<Record<string, unknown>>) : [];
    return {
      id: String(row.id || ''),
      code: String(row.school_connect_id || ''),
      name: String(row.name || ''),
      batchIds: new Set(batches.map((batch) => String(batch.id || '')).filter(Boolean)),
    };
  };

  app.get('/api/institution/timetable', auth, limiter, async (req: Request, res: any) => {
    const db = getDb();
    if (!db) {
      return res.status(503).json({ ok: false, code: 'BACKEND_NOT_CONFIGURED', message: 'No database backend configured.' });
    }
    try {
      const caller = await callerOf(req, db);
      if (!caller || (caller.role !== 'institution_admin' && caller.role !== 'teacher')) {
        return res.status(403).json({ ok: false, code: 'FORBIDDEN', message: 'The timetable is staff data.' });
      }
      const campus = await campusOf(db, caller);
      if (!campus) {
        return res.status(403).json({ ok: false, code: 'NO_CAMPUS', message: 'This account is not linked to a campus.' });
      }
      const batchId = safeId(req.query.batchId);
      if (batchId && !campus.batchIds.has(batchId)) {
        return res.status(403).json({ ok: false, code: 'FOREIGN_BATCH', message: 'That batch is not on this campus.' });
      }
      let query = db
        .from('institution_timetable_slots')
        .select('id,batch_id,day_of_week,period_no,subject,teacher_id,teacher_name,room,start_time,end_time')
        .eq('institution_id', campus.code);
      if (batchId) query = query.eq('batch_id', batchId);
      const { data, error } = await query
        .order('day_of_week', { ascending: true })
        .order('period_no', { ascending: true })
        .limit(600);
      if (error) {
        if (migrationMissing(error)) return migrationRequired(res);
        throw error;
      }
      return res.json({ ok: true, slots: ((data || []) as Array<Record<string, unknown>>).map(toSlot) });
    } catch (error) {
      if (migrationMissing(error)) return migrationRequired(res);
      console.error('[institution/timetable] read failed:', messageOf(error));
      return dbError(res);
    }
  });

  app.put('/api/institution/timetable', auth, limiter, async (req: Request, res: any) => {
    const db = getDb();
    if (!db) {
      return res.status(503).json({ ok: false, code: 'BACKEND_NOT_CONFIGURED', message: 'No database backend configured.' });
    }
    try {
      const caller = await callerOf(req, db);
      if (!caller || caller.role !== 'institution_admin') {
        return res.status(403).json({
          ok: false,
          code: 'FORBIDDEN',
          message: 'Only a campus admin can set the timetable.',
        });
      }
      const campus = await campusOf(db, caller);
      if (!campus) {
        return res.status(403).json({ ok: false, code: 'NO_CAMPUS', message: 'This account is not linked to a campus.' });
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const batchId = safeId(body.batchId);
      if (!batchId || !campus.batchIds.has(batchId)) {
        return res.status(403).json({ ok: false, code: 'FOREIGN_BATCH', message: 'That batch is not on this campus.' });
      }
      const dayOfWeek = Math.round(Number(body.dayOfWeek));
      const periodNo = Math.round(Number(body.periodNo));
      if (!(dayOfWeek >= 1 && dayOfWeek <= 7) || !(periodNo >= 1 && periodNo <= 12)) {
        return res.status(400).json({ ok: false, code: 'BAD_SLOT', message: 'Pick a day (1–7) and a period (1–12).' });
      }

      // A slot with no subject renders as an empty cell that a student cannot
      // read, and a period that ends before it starts draws backwards on the
      // grid. Both were accepted (the grid only computed times, it never checked
      // the pair) — so the order was silently savable straight from the API.
      const subject = text(body.subject, MAX_SUBJECT);
      if (!subject) {
        return res.status(400).json({
          ok: false,
          code: 'SUBJECT_REQUIRED',
          message: 'Which subject is this period? A slot without one shows as a blank cell.',
        });
      }
      const startTime = timeOf(body.startTime);
      const endTime = timeOf(body.endTime);
      if (startTime && endTime && endTime <= startTime) {
        return res.status(400).json({
          ok: false,
          code: 'BAD_TIME',
          message: 'The period cannot end before it starts.',
        });
      }

      const row = {
        institution_id: campus.code,
        batch_id: batchId,
        day_of_week: dayOfWeek,
        period_no: periodNo,
        subject,
        teacher_id: safeId(body.teacherId),
        teacher_name: text(body.teacherName, MAX_TEACHER_NAME),
        room: text(body.room, MAX_ROOM),
        start_time: startTime,
        end_time: endTime,
        updated_at: new Date().toISOString(),
      };

      const { data, error } = await db
        .from('institution_timetable_slots')
        .upsert(row, { onConflict: 'batch_id,day_of_week,period_no' })
        .select('id,batch_id,day_of_week,period_no,subject,teacher_id,teacher_name,room,start_time,end_time')
        .limit(1);
      if (error) {
        if (migrationMissing(error)) return migrationRequired(res);
        throw error;
      }
      const saved = ((data || []) as Array<Record<string, unknown>>)[0];
      if (!saved) return dbError(res);
      return res.json({ ok: true, slot: toSlot(saved) });
    } catch (error) {
      if (migrationMissing(error)) return migrationRequired(res);
      console.error('[institution/timetable] write failed:', messageOf(error));
      return dbError(res);
    }
  });

  // Copy one day onto another. Only empty periods are filled: a period the
  // office already set on the target day is never overwritten.
  app.post('/api/institution/timetable/copy-day', auth, limiter, async (req: Request, res: any) => {
    const db = getDb();
    if (!db) {
      return res.status(503).json({ ok: false, code: 'BACKEND_NOT_CONFIGURED', message: 'No database backend configured.' });
    }
    try {
      const caller = await callerOf(req, db);
      if (!caller || caller.role !== 'institution_admin') {
        return res.status(403).json({ ok: false, code: 'FORBIDDEN', message: 'Only a campus admin can set the timetable.' });
      }
      const campus = await campusOf(db, caller);
      if (!campus) {
        return res.status(403).json({ ok: false, code: 'NO_CAMPUS', message: 'This account is not linked to a campus.' });
      }
      const body = (req.body || {}) as Record<string, unknown>;
      const batchId = safeId(body.batchId);
      if (!batchId || !campus.batchIds.has(batchId)) {
        return res.status(403).json({ ok: false, code: 'FOREIGN_BATCH', message: 'That batch is not on this campus.' });
      }
      const fromDay = Number(body.fromDay);
      const toDay = Number(body.toDay);
      const isDay = (value: number) => Number.isInteger(value) && value >= 1 && value <= 7;
      if (!isDay(fromDay) || !isDay(toDay) || fromDay === toDay) {
        return res.status(400).json({ ok: false, code: 'BAD_DAY', message: 'Pick two different days.' });
      }

      const { data, error } = await db
        .from('institution_timetable_slots')
        .select('day_of_week,period_no,subject,teacher_id,teacher_name,room,start_time,end_time')
        .eq('institution_id', campus.code)
        .eq('batch_id', batchId)
        .in('day_of_week', [fromDay, toDay])
        .limit(100);
      if (error) throw error;
      const rows = (data || []) as Array<Record<string, unknown>>;
      const source = rows.filter((row) => Number(row.day_of_week) === fromDay);
      if (!source.length) {
        return res.status(409).json({ ok: false, code: 'EMPTY_DAY', message: 'There are no periods on that day to copy.' });
      }
      const filled = new Set(rows.filter((row) => Number(row.day_of_week) === toDay).map((row) => Number(row.period_no)));
      const added = source.filter((row) => !filled.has(Number(row.period_no)));
      if (added.length) {
        const { error: writeError } = await db.from('institution_timetable_slots').upsert(
          added.map((row) => ({ ...row, day_of_week: toDay, institution_id: campus.code, batch_id: batchId, updated_at: new Date().toISOString() })),
          { onConflict: 'batch_id,day_of_week,period_no', ignoreDuplicates: true },
        );
        if (writeError) throw writeError;
      }
      return res.json({ ok: true, copied: added.length, kept: source.length - added.length });
    } catch (error) {
      if (migrationMissing(error)) return migrationRequired(res);
      console.error('[institution/timetable] copy failed:', messageOf(error));
      return dbError(res);
    }
  });

  app.delete('/api/institution/timetable/:slotId', auth, limiter, async (req: Request, res: any) => {
    const db = getDb();
    if (!db) {
      return res.status(503).json({ ok: false, code: 'BACKEND_NOT_CONFIGURED', message: 'No database backend configured.' });
    }
    try {
      const caller = await callerOf(req, db);
      if (!caller || caller.role !== 'institution_admin') {
        return res.status(403).json({
          ok: false,
          code: 'FORBIDDEN',
          message: 'Only a campus admin can change the timetable.',
        });
      }
      const campus = await campusOf(db, caller);
      if (!campus) {
        return res.status(403).json({ ok: false, code: 'NO_CAMPUS', message: 'This account is not linked to a campus.' });
      }
      const slotId = safeId(req.params.slotId);
      if (!slotId) {
        return res.status(400).json({ ok: false, code: 'BAD_SLOT', message: 'No slot named.' });
      }
      // The campus filter IS the authorization: a slot id from another school
      // simply matches nothing.
      const { error } = await db
        .from('institution_timetable_slots')
        .delete()
        .eq('id', slotId)
        .eq('institution_id', campus.code);
      if (error) {
        if (migrationMissing(error)) return migrationRequired(res);
        throw error;
      }
      return res.json({ ok: true });
    } catch (error) {
      if (migrationMissing(error)) return migrationRequired(res);
      console.error('[institution/timetable] delete failed:', messageOf(error));
      return dbError(res);
    }
  });
}

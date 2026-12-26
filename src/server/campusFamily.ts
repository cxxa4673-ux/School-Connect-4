import type { Express, Request } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';
import { batchBelongsToTeacher } from '../lib/batchOwnership';
import { dateInAppZone } from '../lib/appDate';
import { hasCampusCap } from '../lib/designations';
import { campusListsStaff, findCampusRow } from './campusMembership';
import { feeEntriesForStudent } from '../lib/studentFeeLedger';
import {
  checkLeave,
  checkMeeting,
  checkNotice,
  checkRemedial,
  deskText,
  isMistakeReason,
  normalisePhone,
  studentKey,
  type ParentFeeEntry,
} from '../lib/campusFamily';
import type { StudentFeeLedgerEntry, UserProfile } from '../types';

/**
 * The school ↔ family desk: notices, leave notes, parent-teacher meetings,
 * remedial packs, mistake reasons and guardian numbers.
 *
 * Six server-only tables (migration 20261223090000). The browser never names a
 * campus, and naming a child or a batch is a request, not an answer:
 *
 *   • the campus comes from the caller's own profile, but staff can edit that
 *     column themselves, so the campus must also know them: its owner, someone
 *     on its faculty roster, or a teacher its batches name;
 *   • a parent's child must be on their `linked_child_ids` AND on that child's
 *     campus roster — one without the other shows nothing;
 *   • a teacher reads and answers for the batches they teach;
 *   • the office answers for its own campus, and needs C2 (student records) for
 *     anything about a child.
 */

type Row = Record<string, unknown>;

interface Caller {
  id: string;
  role: string;
  name: string;
  code: string;
  campusCode: string;
  linked: string[];
  designation: string;
}

interface Campus {
  /** Account id of the owner: `institution_profile.id` is their auth uid. */
  row: Row;
  ownerId: string;
  code: string;
  name: string;
  batches: Row[];
  students: Row[];
}

interface Child {
  id: string;
  name: string;
  campus: Campus;
  batch: Row;
}

const safeId = (value: unknown): string =>
  String(value ?? '').trim().replace(/[^A-Za-z0-9_.:-]/g, '').slice(0, 120);

const messageOf = (error: unknown): string =>
  String((error as { message?: unknown } | null)?.message || error || '');

const migrationMissing = (error: unknown): boolean =>
  /does not exist|schema cache|could not find.*(column|table)|relation .* not found|PGRST20[045]/i.test(messageOf(error));

const list = (value: unknown): Row[] => (Array.isArray(value) ? (value as Row[]) : []);
const batchIdOf = (row: Row): string => String(row.batchId ?? row.batch_id ?? '');
const studentIdOf = (row: Row): string => studentKey(row.studentId ?? row.student_id);
const nameOf = (row: Row): string => String(row.studentName ?? row.student_name ?? '');
const day = (value: unknown): string => String(value ?? '').slice(0, 10);

/** An answer the caller should read as it is written, not a server fault. */
class Refusal extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}

const batchName = (campus: Campus, id: unknown): string =>
  String(campus.batches.find((batch) => String(batch.id || '') === String(id || ''))?.name || '');

const toNotice = (campus: Campus) => (row: Row) => ({
  id: String(row.id),
  batchId: String(row.batch_id || ''),
  batchName: batchName(campus, row.batch_id),
  audience: String(row.audience),
  title: String(row.title || ''),
  body: String(row.body || ''),
  authorName: String(row.author_name || ''),
  createdAt: String(row.created_at || ''),
});

const toLeave = (campus: Campus) => (row: Row) => ({
  id: String(row.id),
  batchId: String(row.batch_id || ''),
  batchName: batchName(campus, row.batch_id),
  studentId: String(row.student_id || ''),
  studentName: String(row.student_name || ''),
  parentName: String(row.parent_name || ''),
  fromDate: day(row.from_date),
  toDate: day(row.to_date),
  reason: String(row.reason || 'other'),
  note: String(row.note || ''),
  status: String(row.status || 'pending'),
  reply: String(row.reply || ''),
  decidedBy: String(row.decided_by || ''),
  createdAt: String(row.created_at || ''),
});

const toMeeting = (campus: Campus) => (row: Row) => ({
  id: String(row.id),
  batchId: String(row.batch_id || ''),
  batchName: batchName(campus, row.batch_id),
  studentId: String(row.student_id || ''),
  studentName: String(row.student_name || ''),
  parentName: String(row.parent_name || ''),
  teacherId: String(row.teacher_id || ''),
  teacherName: String(row.teacher_name || ''),
  date: day(row.meeting_date),
  time: String(row.meeting_time || '').slice(0, 5),
  mode: String(row.mode || 'call'),
  topic: String(row.topic || ''),
  status: String(row.status || 'pending'),
  reply: String(row.reply || ''),
  createdAt: String(row.created_at || ''),
});

const toPack = (row: Row) => ({
  id: String(row.id),
  batchId: String(row.batch_id || ''),
  studentId: String(row.student_id || ''),
  studentName: String(row.student_name || ''),
  teacherName: String(row.teacher_name || ''),
  subject: String(row.subject || ''),
  chapter: String(row.chapter || ''),
  questionTarget: Number(row.question_target) || 0,
  includeFormulas: row.include_formulas === true,
  shareWithParent: row.share_with_parent === true,
  note: String(row.note || ''),
  doneAt: row.done_at ? String(row.done_at) : null,
  createdAt: String(row.created_at || ''),
});

/** The office's private note and the staff name on a ledger row stay in the office. */
const toParentFee = (entry: StudentFeeLedgerEntry): ParentFeeEntry => ({
  id: entry.id,
  kind: entry.kind,
  amountInr: entry.amountInr,
  date: entry.date,
  ...(entry.period ? { period: entry.period } : {}),
  ...(entry.method ? { method: entry.method } : {}),
  ...(entry.reference ? { reference: entry.reference } : {}),
  ...(entry.monthsCovered ? { monthsCovered: entry.monthsCovered } : {}),
});

const LIMIT = 200;

export function registerCampusFamily(
  app: Express,
  auth: any,
  limiter: any,
  getDb: () => SupabaseClient | null,
) {
  /** Every query result goes through here, so a failed read is never an empty list. */
  const rows = async (query: PromiseLike<{ data: unknown; error: unknown }>): Promise<Row[]> => {
    const { data, error } = await query;
    if (error) throw error;
    return Array.isArray(data) ? (data as Row[]) : data ? [data as Row] : [];
  };

  const callerOf = async (req: Request, db: SupabaseClient): Promise<Caller> => {
    const id = safeId((req as Request & { user?: { id?: string } }).user?.id);
    const [row] = id
      ? await rows(
          db
            .from('profiles')
            .select('id,name,role,school_connect_id,institution_id,linked_child_ids,institute_designation')
            .eq('id', id)
            .limit(1),
        )
      : [];
    if (!row) throw new Refusal(403, 'NO_PROFILE', 'Finish setting up your account first.');
    return {
      id,
      role: String(row.role || ''),
      name: deskText(row.name, 120),
      code: studentKey(row.school_connect_id),
      campusCode: String(row.institution_id || '').trim(),
      linked: (Array.isArray(row.linked_child_ids) ? row.linked_child_ids : []).map(studentKey).filter(Boolean),
      designation: String(row.institute_designation || ''),
    };
  };

  const readCampus = async (db: SupabaseClient, code: string): Promise<Campus | null> => {
    if (!code) return null;
    const row = await findCampusRow(db, code, 'id,school_connect_id,name,batches,enrolled_students,enrolled_teachers,teachers');
    return row
      ? { row, ownerId: String(row.id || ''), code: String(row.school_connect_id || code), name: String(row.name || ''), batches: list(row.batches), students: list(row.enrolled_students) }
      : null;
  };

  const teaches = (caller: Caller) => (batch: Row) =>
    batchBelongsToTeacher(batch as { teacherId?: string }, { id: caller.id, schoolConnectId: caller.code });

  const ownCampus = async (db: SupabaseClient, caller: Caller): Promise<Campus> => {
    // An owner whose profile never got its link still owns their own row.
    const campus = await readCampus(db, caller.campusCode || (caller.role === 'institution_admin' ? `inst_${caller.id}` : ''));
    if (!campus) throw new Refusal(403, 'NO_CAMPUS', 'This account is not linked to a campus.');
    if (!campusListsStaff(campus.row, { id: caller.id, schoolConnectId: caller.code })) {
      throw new Refusal(403, 'NOT_ON_STAFF', 'This campus does not list you as staff yet. Ask its owner to add you to the faculty.');
    }
    return campus;
  };

  const seat = (campus: Campus | null, code: string): Child | null => {
    const student = campus?.students.find((row) => studentIdOf(row) === code);
    const batch = student && campus?.batches.find((row) => String(row.id || '') === batchIdOf(student));
    return campus && student && batch ? { id: code, name: nameOf(student) || code, campus, batch } : null;
  };

  /** The caller's child, or the caller themselves when they are the student. */
  const learnerCode = (caller: Caller, asked: unknown): string => {
    if (caller.role === 'student') return caller.code;
    const code = studentKey(asked) || caller.linked[0] || '';
    if (!code) throw new Refusal(403, 'NO_CHILD', 'Link your child’s account first.');
    if (!caller.linked.includes(code)) throw new Refusal(403, 'CHILD_NOT_LINKED', 'That student is not linked to this account.');
    return code;
  };

  const childOf = async (db: SupabaseClient, caller: Caller, asked: unknown) => {
    const code = learnerCode(caller, asked);
    const [profile] = await rows(
      db.from('profiles').select('name,role,institution_id').eq('school_connect_id', code).limit(1),
    );
    if (!profile || String(profile.role) !== 'student') {
      throw new Refusal(403, 'CHILD_NOT_FOUND', 'That student account was not found.');
    }
    const campus = await readCampus(db, String(profile.institution_id || '').trim());
    return { code, name: String(profile.name || ''), campus, child: seat(campus, code) };
  };

  const parentChild = async (db: SupabaseClient, caller: Caller, asked: unknown): Promise<Child> => {
    if (caller.role !== 'parent') throw new Refusal(403, 'PARENT_ONLY', 'Only a parent account can send this.');
    const { child } = await childOf(db, caller, asked);
    if (!child) throw new Refusal(409, 'NO_BATCH', 'Your child is not in a school batch yet, so there is nobody to send this to.');
    return child;
  };

  const isOffice = (caller: Caller): boolean =>
    hasCampusCap(
      { role: caller.role as UserProfile['role'], instituteDesignation: caller.designation as UserProfile['instituteDesignation'] },
      'C2',
    );

  /** Which batches may this member of staff read about children in? */
  const staffScope = async (db: SupabaseClient, caller: Caller) => {
    const office = isOffice(caller);
    if (!office && caller.role !== 'teacher') {
      throw new Refusal(403, 'STAFF_ONLY', 'Only the school’s staff can open this.');
    }
    const campus = await ownCampus(db, caller);
    const batchIds = new Set(
      campus.batches.filter((batch) => office || teaches(caller)(batch)).map((batch) => String(batch.id || '')).filter(Boolean),
    );
    return { office, campus, batchIds };
  };

  const route = (
    verb: 'get' | 'post' | 'put' | 'delete',
    path: string,
    run: (db: SupabaseClient, caller: Caller, req: Request) => Promise<Row>,
  ) =>
    app[verb](path, auth, limiter, async (req: Request, res: any) => {
      const db = getDb();
      if (!db) {
        return res.status(503).json({ ok: false, code: 'BACKEND_NOT_CONFIGURED', message: 'The school records are not available right now. Try again in a moment.' });
      }
      try {
        return res.json({ ok: true, ...(await run(db, await callerOf(req, db), req)) });
      } catch (error) {
        if (error instanceof Refusal) {
          return res.status(error.status).json({ ok: false, code: error.code, message: error.message });
        }
        if (migrationMissing(error)) {
          return res.status(503).json({ ok: false, code: 'MIGRATION_MISSING', message: 'Apply 20261223090000_campus_family_desk.sql to the database to use this.' });
        }
        console.error(`[campus-family] ${verb} ${path} failed:`, messageOf(error));
        return res.status(500).json({ ok: false, code: 'DB_ERROR', message: 'The request could not be completed. Refresh and retry.' });
      }
    });

  const need = <T>(checked: { ok: true; value: T } | { ok: false; message: string }): T => {
    if (checked.ok === true) return checked.value;
    throw new Refusal(400, 'BAD_INPUT', (checked as { message: string }).message);
  };
  const bodyOf = (req: Request): Row => (req.body && typeof req.body === 'object' ? (req.body as Row) : {});
  const newestFirst = { ascending: false } as const;

  // ---------------------------------------------------------------------------
  // Notices
  // ---------------------------------------------------------------------------
  route('get', '/api/campus/notices', async (db, caller, req) => {
    let campus: Campus | null = null;
    let batches: string[] | null = null;
    let audiences: string[] = [];
    if (caller.role === 'institution_admin') {
      campus = await ownCampus(db, caller);
    } else if (caller.role === 'teacher') {
      if (!caller.campusCode || caller.campusCode === 'indep') return { notices: [] };
      campus = await ownCampus(db, caller);
      audiences = ['all', 'teachers'];
      batches = (campus?.batches || [])
        .filter(teaches(caller))
        .map((batch) => String(batch.id));
    } else if (caller.role === 'student' || caller.role === 'parent') {
      if (caller.role === 'parent' && !caller.linked.length) return { notices: [] };
      const { child } = await childOf(db, caller, req.query?.child);
      campus = child?.campus || null;
      audiences = ['all', caller.role === 'student' ? 'students' : 'parents'];
      batches = child ? [String(child.batch.id)] : [];
    }
    if (!campus) return { notices: [] };
    let query = db
      .from('campus_notices')
      .select('id,batch_id,audience,title,body,author_name,created_at')
      .eq('institution_id', campus.code);
    if (batches) query = query.in('audience', audiences).in('batch_id', ['', ...batches]);
    return { notices: (await rows(query.order('created_at', newestFirst).limit(50))).map(toNotice(campus)) };
  });

  route('post', '/api/campus/notices', async (db, caller, req) => {
    if (caller.role !== 'institution_admin') throw new Refusal(403, 'OFFICE_ONLY', 'Only the campus office can publish a notice.');
    const campus = await ownCampus(db, caller);
    const draft = need(checkNotice(bodyOf(req)));
    if (draft.batchId && !campus.batches.some((batch) => String(batch.id || '') === draft.batchId)) {
      throw new Refusal(403, 'FOREIGN_BATCH', 'That batch is not on this campus.');
    }
    const [saved] = await rows(
      db
        .from('campus_notices')
        .insert({
          institution_id: campus.code,
          batch_id: draft.batchId,
          audience: draft.audience,
          title: draft.title,
          body: draft.body,
          author_id: caller.id,
          author_name: caller.name,
        })
        .select('*')
        .limit(1),
    );
    return { notice: toNotice(campus)(saved) };
  });

  route('delete', '/api/campus/notices/:id', async (db, caller, req) => {
    if (caller.role !== 'institution_admin') throw new Refusal(403, 'OFFICE_ONLY', 'Only the campus office can remove a notice.');
    const campus = await ownCampus(db, caller);
    const gone = await rows(
      db.from('campus_notices').delete().eq('id', safeId(req.params.id)).eq('institution_id', campus.code).select('id'),
    );
    if (!gone.length) throw new Refusal(404, 'NOT_FOUND', 'That notice is already gone.');
    return { removed: gone[0].id };
  });

  // ---------------------------------------------------------------------------
  // The parent's desk
  // ---------------------------------------------------------------------------
  /** The people who actually teach this batch: its owner, then the timetable. */
  const teachersOf = async (db: SupabaseClient, child: Child) => {
    const slots = await rows(
      db
        .from('institution_timetable_slots')
        .select('teacher_id,teacher_name,subject')
        .eq('institution_id', child.campus.code)
        .eq('batch_id', String(child.batch.id))
        .limit(LIMIT),
    ).catch((error) => {
      if (migrationMissing(error)) return [] as Row[];
      throw error;
    });
    const found = new Map<string, { id: string; name: string; subject: string }>();
    const add = (idValue: unknown, name: unknown, subject: unknown) => {
      const id = safeId(idValue);
      if (!id || !String(name || '').trim()) return;
      const known = found.get(id);
      if (!known) found.set(id, { id, name: String(name), subject: String(subject || '') });
      else if (!known.subject) known.subject = String(subject || '');
    };
    add(child.batch.teacherId ?? child.batch.teacher_id, child.batch.teacherName ?? child.batch.teacher_name, '');
    for (const slot of slots) add(slot.teacher_id, slot.teacher_name, slot.subject);

    // A batch may name a teacher by School-Connect ID. Meetings are keyed by the
    // account, or one teacher could hold two meetings at once under two names.
    const codes = [...found.keys()];
    const accounts = codes.length
      ? await rows(db.from('profiles').select('id,school_connect_id').in('school_connect_id', codes).limit(LIMIT))
      : [];
    const byCode = new Map(accounts.map((row) => [String(row.school_connect_id), String(row.id)]));
    const people = new Map<string, { id: string; name: string; subject: string }>();
    for (const teacher of found.values()) {
      const id = byCode.get(teacher.id) || teacher.id;
      const same = people.get(id);
      people.set(id, { id, name: same?.name || teacher.name, subject: same?.subject || teacher.subject });
    }
    return [...people.values()];
  };

  route('get', '/api/parent/desk', async (db, caller, req) => {
    if (caller.role !== 'parent') throw new Refusal(403, 'PARENT_ONLY', 'This page is for a parent account.');
    const { code, name, campus, child } = await childOf(db, caller, req.query?.child);
    const empty = {
      student: { id: code, name },
      campus: campus ? { name: campus.name } : null,
      batch: null,
      fees: [], leaveNotes: [], meetings: [], teachers: [], busy: [], remedial: [],
    };
    if (!child) return empty;
    const teachers = await teachersOf(db, child);
    const mine = (table: string) =>
      db.from(table).select('*').eq('parent_id', caller.id).eq('student_id', code).eq('institution_id', child.campus.code)
        .order('created_at', newestFirst).limit(50);
    const [ledger, leaves, meetings, busy, packs] = await Promise.all([
      rows(db.from('institution_profile').select('student_fee_ledger').eq('id', child.campus.ownerId).limit(1)),
      rows(mine('leave_notes')),
      rows(mine('ptm_requests')),
      teachers.length
        ? rows(
            db.from('ptm_requests').select('teacher_id,meeting_date,meeting_time')
              .in('teacher_id', teachers.map((teacher) => teacher.id))
              .eq('status', 'confirmed').gte('meeting_date', dateInAppZone()).limit(LIMIT),
          )
        : Promise.resolve([] as Row[]),
      rows(
        db.from('remedial_packs').select('*').eq('student_id', code).eq('institution_id', child.campus.code)
          .eq('share_with_parent', true).order('created_at', newestFirst).limit(20),
      ),
    ]);
    return {
      ...empty,
      student: { id: code, name: child.name },
      batch: { id: String(child.batch.id), name: String(child.batch.name || '') },
      fees: feeEntriesForStudent(ledger[0]?.student_fee_ledger as StudentFeeLedgerEntry[], code).map(toParentFee),
      leaveNotes: leaves.map(toLeave(child.campus)),
      meetings: meetings.map(toMeeting(child.campus)),
      teachers,
      busy: busy.map((row) => ({ teacherId: String(row.teacher_id), date: day(row.meeting_date), time: String(row.meeting_time).slice(0, 5) })),
      remedial: packs.map(toPack),
    };
  });

  route('post', '/api/parent/leave-notes', async (db, caller, req) => {
    const child = await parentChild(db, caller, bodyOf(req).child);
    const draft = need(checkLeave(bodyOf(req)));
    const open = await rows(
      db.from('leave_notes').select('from_date,to_date,status').eq('student_id', child.id)
        .eq('institution_id', child.campus.code).in('status', ['pending', 'approved'])
        .lte('from_date', draft.toDate).gte('to_date', draft.fromDate).limit(1),
    );
    if (open.length) throw new Refusal(409, 'LEAVE_EXISTS', 'A leave note for those days is already with the school.');
    const [saved] = await rows(
      db.from('leave_notes').insert({
        institution_id: child.campus.code,
        batch_id: String(child.batch.id),
        student_id: child.id,
        student_name: child.name,
        parent_id: caller.id,
        parent_name: caller.name,
        from_date: draft.fromDate,
        to_date: draft.toDate,
        reason: draft.reason,
        note: draft.note,
      }).select('*').limit(1),
    );
    return { leaveNote: toLeave(child.campus)(saved) };
  });

  route('delete', '/api/parent/leave-notes/:id', async (db, caller, req) => {
    if (caller.role !== 'parent') throw new Refusal(403, 'PARENT_ONLY', 'Only the parent who sent a note can take it back.');
    const gone = await rows(
      db.from('leave_notes').delete().eq('id', safeId(req.params.id)).eq('parent_id', caller.id).eq('status', 'pending').select('id'),
    );
    if (!gone.length) throw new Refusal(409, 'ALREADY_ANSWERED', 'The school has already answered this note.');
    return { removed: gone[0].id };
  });

  route('post', '/api/parent/meetings', async (db, caller, req) => {
    const child = await parentChild(db, caller, bodyOf(req).child);
    const draft = need(checkMeeting(bodyOf(req)));
    const teacher = (await teachersOf(db, child)).find((item) => item.id === draft.teacherId);
    if (!teacher) throw new Refusal(403, 'NOT_THEIR_TEACHER', 'That teacher does not teach your child’s batch.');
    const [waiting, taken] = await Promise.all([
      rows(db.from('ptm_requests').select('id').eq('parent_id', caller.id).eq('student_id', child.id).eq('teacher_id', teacher.id).eq('status', 'pending').limit(1)),
      rows(db.from('ptm_requests').select('id').eq('teacher_id', teacher.id).eq('meeting_date', draft.date).eq('meeting_time', `${draft.time}:00`).eq('status', 'confirmed').limit(1)),
    ]);
    if (waiting.length) throw new Refusal(409, 'MEETING_WAITING', `${teacher.name} has not answered your last request yet.`);
    if (taken.length) throw new Refusal(409, 'SLOT_TAKEN', 'That time is already booked. Choose another.');
    const [saved] = await rows(
      db.from('ptm_requests').insert({
        institution_id: child.campus.code,
        batch_id: String(child.batch.id),
        student_id: child.id,
        student_name: child.name,
        parent_id: caller.id,
        parent_name: caller.name,
        teacher_id: teacher.id,
        teacher_name: teacher.name,
        meeting_date: draft.date,
        meeting_time: `${draft.time}:00`,
        mode: draft.mode,
        topic: draft.topic,
      }).select('*').limit(1),
    );
    return { meeting: toMeeting(child.campus)(saved) };
  });

  route('delete', '/api/parent/meetings/:id', async (db, caller, req) => {
    if (caller.role !== 'parent') throw new Refusal(403, 'PARENT_ONLY', 'Only the parent who asked can cancel this.');
    const changed = await rows(
      db.from('ptm_requests').update({ status: 'cancelled' }).eq('id', safeId(req.params.id)).eq('parent_id', caller.id)
        .in('status', ['pending', 'confirmed']).select('id'),
    );
    if (!changed.length) throw new Refusal(409, 'ALREADY_CLOSED', 'This meeting is already closed.');
    return { cancelled: changed[0].id };
  });

  // ---------------------------------------------------------------------------
  // The staff side of the same records
  // ---------------------------------------------------------------------------
  route('get', '/api/campus/family-requests', async (db, caller) => {
    const { office, campus, batchIds } = await staffScope(db, caller);
    const leaveQuery = db.from('leave_notes').select('*').eq('institution_id', campus.code);
    const meetingQuery = db.from('ptm_requests').select('*').eq('institution_id', campus.code);
    const [leaves, meetings] = await Promise.all([
      !office && !batchIds.size
        ? Promise.resolve([] as Row[])
        : rows((office ? leaveQuery : leaveQuery.in('batch_id', [...batchIds])).order('created_at', newestFirst).limit(LIMIT)),
      rows((office ? meetingQuery : meetingQuery.in('teacher_id', [caller.id, caller.code])).order('created_at', newestFirst).limit(LIMIT)),
    ]);
    return { leaveNotes: leaves.map(toLeave(campus)), meetings: meetings.map(toMeeting(campus)) };
  });

  const answer = (caller: Caller, body: Row, allowed: string[]) => {
    const status = String(body.status || '');
    if (!allowed.includes(status)) throw new Refusal(400, 'BAD_STATUS', 'Choose an answer.');
    return { status, reply: deskText(body.reply, 300), decided_by: caller.name, decided_at: new Date().toISOString() };
  };

  route('put', '/api/campus/leave-notes/:id', async (db, caller, req) => {
    const { campus, batchIds } = await staffScope(db, caller);
    const patch = answer(caller, bodyOf(req), ['approved', 'declined']);
    const changed = await rows(
      db.from('leave_notes').update(patch).eq('id', safeId(req.params.id)).eq('institution_id', campus.code)
        .in('batch_id', [...batchIds]).select('*').limit(1),
    );
    if (!changed.length) throw new Refusal(404, 'NOT_FOUND', 'That leave note is not on your list any more.');
    return { leaveNote: toLeave(campus)(changed[0]) };
  });

  route('put', '/api/campus/meetings/:id', async (db, caller, req) => {
    const { office, campus } = await staffScope(db, caller);
    const patch = answer(caller, bodyOf(req), ['confirmed', 'declined']);
    let query = db.from('ptm_requests').update(patch).eq('id', safeId(req.params.id)).eq('institution_id', campus.code)
      .in('status', ['pending', 'confirmed']);
    if (!office) query = query.in('teacher_id', [caller.id, caller.code]);
    const changed = await rows(query.select('*').limit(1)).catch((error) => {
      if (String((error as { code?: string })?.code) === '23505') {
        throw new Refusal(409, 'SLOT_TAKEN', 'This teacher already has a confirmed meeting at that time.');
      }
      throw error;
    });
    if (!changed.length) throw new Refusal(404, 'NOT_FOUND', 'That request is closed or not on your list.');
    return { meeting: toMeeting(campus)(changed[0]) };
  });

  // ---------------------------------------------------------------------------
  // Guardian numbers — the office writes, a teacher reads their own batches
  // ---------------------------------------------------------------------------
  route('get', '/api/campus/guardian-contacts', async (db, caller) => {
    const { campus, batchIds } = await staffScope(db, caller);
    const allowed = new Set(campus.students.filter((row) => batchIds.has(batchIdOf(row))).map(studentIdOf));
    const found = allowed.size
      ? await rows(db.from('guardian_contacts').select('student_id,guardian_name,phone').eq('institution_id', campus.code).limit(5000))
      : [];
    return {
      contacts: found
        .filter((row) => allowed.has(studentKey(row.student_id)))
        .map((row) => ({ studentId: String(row.student_id), guardianName: String(row.guardian_name || ''), phone: String(row.phone || '') })),
    };
  });

  route('put', '/api/campus/guardian-contacts', async (db, caller, req) => {
    if (!isOffice(caller)) throw new Refusal(403, 'OFFICE_ONLY', 'Only the campus office can change a parent’s number.');
    const campus = await ownCampus(db, caller);
    const body = bodyOf(req);
    const studentId = studentKey(body.studentId);
    if (!campus.students.some((row) => studentIdOf(row) === studentId)) {
      throw new Refusal(403, 'NOT_ENROLLED', 'That student is not on this campus.');
    }
    if (!String(body.phone ?? '').trim()) {
      await rows(db.from('guardian_contacts').delete().eq('institution_id', campus.code).eq('student_id', studentId).select('student_id'));
      return { contact: null };
    }
    const phone = normalisePhone(body.phone);
    if (!phone) throw new Refusal(400, 'BAD_PHONE', 'Enter a valid mobile number. Outside India, start with + and the country code.');
    const guardianName = deskText(body.guardianName, 120);
    await rows(
      db.from('guardian_contacts').upsert(
        { institution_id: campus.code, student_id: studentId, guardian_name: guardianName, phone, updated_by: caller.id, updated_at: new Date().toISOString() },
        { onConflict: 'institution_id,student_id' },
      ).select('student_id'),
    );
    return { contact: { studentId, guardianName, phone } };
  });

  // ---------------------------------------------------------------------------
  // Remedial packs
  // ---------------------------------------------------------------------------
  route('get', '/api/campus/remedial-packs', async (db, caller) => {
    const { campus, batchIds } = await staffScope(db, caller);
    if (!batchIds.size) return { packs: [] };
    const found = await rows(
      db.from('remedial_packs').select('*').eq('institution_id', campus.code).in('batch_id', [...batchIds]).order('created_at', newestFirst).limit(LIMIT),
    );
    return { packs: found.map(toPack) };
  });

  route('post', '/api/campus/remedial-packs', async (db, caller, req) => {
    // Setting work is teaching, so an office account needs to teach the batch too.
    if (caller.role !== 'teacher' && caller.role !== 'institution_admin') {
      throw new Refusal(403, 'STAFF_ONLY', 'Only a teacher can set remedial work.');
    }
    const campus = await ownCampus(db, caller);
    const draft = need(checkRemedial(bodyOf(req)));
    const child = seat(campus, draft.studentId);
    if (!child || !batchBelongsToTeacher(child.batch as { teacherId?: string }, { id: caller.id, schoolConnectId: caller.code })) {
      throw new Refusal(403, 'BATCH_NOT_YOURS', 'That student is not in a batch you teach.');
    }
    const open = await rows(
      db.from('remedial_packs').select('id').eq('student_id', child.id).eq('teacher_id', caller.id)
        .eq('chapter', draft.chapter).is('done_at', null).limit(1),
    );
    if (open.length) throw new Refusal(409, 'PACK_OPEN', `${child.name} already has this chapter to work on.`);
    const [saved] = await rows(
      db.from('remedial_packs').insert({
        institution_id: campus.code,
        batch_id: String(child.batch.id),
        student_id: child.id,
        student_name: child.name,
        teacher_id: caller.id,
        teacher_name: caller.name,
        subject: draft.subject,
        chapter: draft.chapter,
        question_target: draft.questionTarget,
        include_formulas: draft.includeFormulas,
        share_with_parent: draft.shareWithParent,
        note: draft.note,
      }).select('*').limit(1),
    );
    return { pack: toPack(saved) };
  });

  route('delete', '/api/campus/remedial-packs/:id', async (db, caller, req) => {
    const gone = await rows(
      db.from('remedial_packs').delete().eq('id', safeId(req.params.id)).eq('teacher_id', caller.id).select('id'),
    );
    if (!gone.length) throw new Refusal(404, 'NOT_FOUND', 'That pack is not one of yours.');
    return { removed: gone[0].id };
  });

  const studentOnly = (caller: Caller): string => {
    if (caller.role !== 'student' || !caller.code) throw new Refusal(403, 'STUDENT_ONLY', 'This is for a student account.');
    return caller.code;
  };

  route('get', '/api/learner/remedial-packs', async (db, caller) => {
    const found = await rows(
      db.from('remedial_packs').select('*').eq('student_id', studentOnly(caller)).order('created_at', newestFirst).limit(20),
    );
    return { packs: found.map(toPack) };
  });

  route('put', '/api/learner/remedial-packs/:id', async (db, caller, req) => {
    const code = studentOnly(caller);
    const changed = await rows(
      db.from('remedial_packs').update({ done_at: bodyOf(req).done === true ? new Date().toISOString() : null })
        .eq('id', safeId(req.params.id)).eq('student_id', code).select('*').limit(1),
    );
    if (!changed.length) throw new Refusal(404, 'NOT_FOUND', 'That pack is no longer set for you.');
    return { pack: toPack(changed[0]) };
  });

  // ---------------------------------------------------------------------------
  // Mistake reasons — the student's own tags
  // ---------------------------------------------------------------------------
  route('get', '/api/learner/mistake-reasons', async (db, caller) => {
    studentOnly(caller);
    const found = await rows(db.from('mistake_reasons').select('question_id,reason').eq('user_id', caller.id).limit(5000));
    return { reasons: Object.fromEntries(found.map((row) => [String(row.question_id), String(row.reason)])) };
  });

  route('put', '/api/learner/mistake-reasons', async (db, caller, req) => {
    studentOnly(caller);
    const { questionId, reason } = bodyOf(req);
    const id = deskText(questionId, 200);
    if (!id || id !== String(questionId)) throw new Refusal(400, 'BAD_QUESTION', 'Choose a question first.');
    if (reason === null) {
      await rows(db.from('mistake_reasons').delete().eq('user_id', caller.id).eq('question_id', id).select('question_id'));
      return { questionId: id, reason: null };
    }
    if (!isMistakeReason(reason)) throw new Refusal(400, 'BAD_REASON', 'Choose one of the listed reasons.');
    await rows(
      db.from('mistake_reasons')
        .upsert({ user_id: caller.id, question_id: id, reason, updated_at: new Date().toISOString() }, { onConflict: 'user_id,question_id' })
        .select('question_id'),
    );
    return { questionId: id, reason };
  });
}

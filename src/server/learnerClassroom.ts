import type { Express, Request } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * The learner's own view of the classroom — attendance, timetable, homework.
 *
 * WHY THIS EXISTS
 * ---------------
 * A student and a parent could see a test and a book list, but not the two
 * things a school actually runs on: "was my child in class?" and "what is
 * tomorrow's first period?". The records were already being written —
 * `teacher_attendance` by the faculty, `institution_timetable_slots` by the
 * office — but the only readers were the teacher desk and the campus console.
 *
 * THE BOUNDARY (and why it is not a parameter)
 * --------------------------------------------
 * Every route here answers for ONE learner, and that learner is resolved from
 * the session, never from the request:
 *
 *   • a student is always themselves;
 *   • a parent may name a child, but only one on their own `linked_child_ids`
 *     — asking for somebody else's child is a 403, not an empty screen;
 *   • staff (teacher / institution admin) are refused: the teacher desk and
 *     the console already read the same tables, and giving this endpoint a
 *     third audience would be a second authorization rule to keep in sync.
 *
 * WHAT IT READS
 *   attendance  → this student's rows for their current batch
 *   timetable   → the slots of THAT batch (the office's grid, not a copy)
 *   assignments → the batch's coursework, with this student's mark + submission
 *
 * Nothing here writes attendance or marks. A student cannot mark themselves
 * present, and a parent cannot edit a register.
 */

const MAX_NOTE = 1000;
const MAX_PATH = 400;
const MAX_FILE_NAME = 200;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

interface Caller {
  uid: string;
  role: string;
  name: string;
  schoolConnectId: string;
  linkedChildIds: string[];
}

interface Child {
  /** School-Connect ID — the roster's key. */
  code: string;
  name: string;
  institutionCode: string;
}

interface Campus {
  code: string;
  name: string;
  batches: Array<Record<string, unknown>>;
  students: Array<Record<string, unknown>>;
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

const noBackend = (res: any) =>
  res.status(503).json({
    ok: false,
    code: 'BACKEND_NOT_CONFIGURED',
    message: 'The school records are not available right now. Try again in a moment.',
  });

const dbError = (res: any) =>
  res.status(500).json({
    ok: false,
    code: 'DB_ERROR',
    message: 'The school records could not be loaded. Refresh and retry.',
  });

/** snake_case rows the client reads as camelCase. */
const toAssignment = (row: Record<string, unknown>) => ({
  id: String(row.id || ''),
  title: String(row.title || ''),
  subject: String(row.subject || ''),
  type: String(row.type || 'Homework'),
  instructions: String(row.instructions || ''),
  setOn: row.set_on ? String(row.set_on).slice(0, 10) : '',
  dueDate: row.due_date ? String(row.due_date).slice(0, 10) : null,
  criteria: Array.isArray(row.criteria) ? row.criteria : [],
  createdAt: String(row.created_at || ''),
});

const toSlot = (row: Record<string, unknown>) => ({
  id: String(row.id || ''),
  dayOfWeek: Number(row.day_of_week) || 1,
  periodNo: Number(row.period_no) || 1,
  subject: String(row.subject || ''),
  teacherName: String(row.teacher_name || ''),
  room: String(row.room || ''),
  startTime: row.start_time ? String(row.start_time).slice(0, 5) : null,
  endTime: row.end_time ? String(row.end_time).slice(0, 5) : null,
});

const toSubmission = (row: Record<string, unknown>) => ({
  assignmentId: String(row.assignment_id || ''),
  submittedAt: String(row.submitted_at || ''),
  note: String(row.note || ''),
  filePath: String(row.file_path || ''),
  fileName: String(row.file_name || ''),
  fileSize: Number(row.file_size) || 0,
});

/** The roster stores the student's School-Connect ID under one of two keys. */
const studentIdOf = (row: Record<string, unknown>): string =>
  String(row.studentId ?? row.student_id ?? '');

export function registerLearnerClassroom(
  app: Express,
  auth: any,
  limiter: any,
  getDb: () => SupabaseClient | null,
) {
  const callerOf = async (req: Request, db: SupabaseClient): Promise<Caller | null> => {
    const user = (req as Request & { user?: { id?: string; role?: string } }).user;
    const uid = safeId(user?.id);
    if (!uid) return null;
    const { data, error } = await db
      .from('profiles')
      .select('id,name,role,school_connect_id,institution_id,linked_child_ids')
      .eq('id', uid)
      .limit(1);
    if (error) throw error;
    const row = (data as Array<Record<string, unknown>> | null)?.[0];
    if (!row) return null;
    const linked = Array.isArray(row.linked_child_ids)
      ? (row.linked_child_ids as unknown[]).map((value) => String(value || '').trim().toUpperCase()).filter(Boolean)
      : [];
    return {
      uid,
      role: String(row.role || user?.role || ''),
      name: String(row.name || ''),
      schoolConnectId: String(row.school_connect_id || ''),
      linkedChildIds: linked,
    };
  };

  /**
   * Which learner is this request about?
   *
   * A student is themselves. A parent names one child and must already be
   * linked to it — the array is the authorization, not a UI hint.
   */
  const childOf = async (
    req: Request,
    db: SupabaseClient,
    caller: Caller,
  ): Promise<{ child: Child | null; code: string; reason: string }> => {
    if (caller.role === 'parent') {
      const requested = String(req.query?.child || '')
        .trim()
        .toUpperCase();
      const code = requested || caller.linkedChildIds[0] || '';
      if (!code) return { child: null, code: '', reason: 'NO_CHILD' };
      if (!caller.linkedChildIds.includes(code)) {
        return { child: null, code, reason: 'CHILD_NOT_LINKED' };
      }
      const { data, error } = await db
        .from('profiles')
        .select('name,school_connect_id,institution_id,role')
        .eq('school_connect_id', code)
        .limit(1);
      if (error) throw error;
      const row = (data as Array<Record<string, unknown>> | null)?.[0];
      if (!row || String(row.role || 'student') !== 'student') {
        return { child: null, code, reason: 'CHILD_NOT_FOUND' };
      }
      return {
        child: {
          code,
          name: String(row.name || ''),
          institutionCode: String(row.institution_id || ''),
        },
        code,
        reason: '',
      };
    }

    if (caller.role !== 'student') return { child: null, code: '', reason: 'LEARNER_ONLY' };
    if (!caller.schoolConnectId) return { child: null, code: '', reason: 'NO_STUDENT_ID' };
    return {
      child: { code: caller.schoolConnectId, name: caller.name, institutionCode: '' },
      code: caller.schoolConnectId,
      reason: '',
    };
  };

  /** A student's own institution code, read from their profile. */
  const institutionOf = async (db: SupabaseClient, code: string): Promise<string> => {
    const { data, error } = await db
      .from('profiles')
      .select('institution_id')
      .eq('school_connect_id', code)
      .limit(1);
    if (error) throw error;
    const row = (data as Array<Record<string, unknown>> | null)?.[0];
    return String(row?.institution_id || '');
  };

  const campusOf = async (db: SupabaseClient, code: string): Promise<Campus | null> => {
    if (!code) return null;
    const { data, error } = await db
      .from('institution_profile')
      .select('id,school_connect_id,name,batches,enrolled_students')
      .eq('school_connect_id', code)
      .limit(1);
    if (error) throw error;
    const row = (data as Array<Record<string, unknown>> | null)?.[0];
    if (!row) return null;
    return {
      code: String(row.school_connect_id || code),
      name: String(row.name || ''),
      batches: Array.isArray(row.batches) ? (row.batches as Array<Record<string, unknown>>) : [],
      students: Array.isArray(row.enrolled_students)
        ? (row.enrolled_students as Array<Record<string, unknown>>)
        : [],
    };
  };

  /** The batch this learner sits in, from the campus roster. */
  const batchOf = (campus: Campus, code: string): { id: string; name: string } | null => {
    const row = campus.students.find((student) => studentIdOf(student) === code);
    if (!row) return null;
    const id = String(row.batchId ?? row.batch_id ?? '');
    if (!id) return null;
    const batch = campus.batches.find((item) => String(item.id || '') === id);
    return { id, name: String(batch?.name || '') };
  };

  // -------------------------------------------------------------------------
  // GET — everything the dashboard card needs, in one round trip
  // -------------------------------------------------------------------------
  app.get('/api/learner/classroom', auth, limiter, async (req: Request, res: any) => {
    const db = getDb();
    if (!db) return noBackend(res);
    try {
      const caller = await callerOf(req, db);
      if (!caller) {
        return res.status(403).json({ ok: false, code: 'LEARNER_ONLY', message: 'Sign in to see your class.' });
      }
      if (caller.role !== 'student' && caller.role !== 'parent') {
        return res.status(403).json({
          ok: false,
          code: 'LEARNER_ONLY',
          message: 'This endpoint answers for a student or a parent.',
        });
      }

      const { child, code, reason } = await childOf(req, db, caller);
      if (!child) {
        return res.status(403).json({
          ok: false,
          code: reason || 'CHILD_NOT_LINKED',
          message:
            reason === 'NO_CHILD'
              ? 'Link your child’s account first — then their class appears here.'
              : 'That student is not linked to this account.',
        });
      }

      const institutionCode = child.institutionCode || (await institutionOf(db, code));
      const campus = await campusOf(db, institutionCode);
      const batch = campus ? batchOf(campus, code) : null;

      // No campus / no batch is a NORMAL state (a self-study student), not an
      // error: the card says "not in a school batch yet" and the dashboard
      // keeps working.
      if (!campus || !batch) {
        return res.json({
          ok: true,
          student: { id: code, name: child.name },
          campus: campus ? { code: campus.code, name: campus.name } : null,
          batch: null,
          attendance: [],
          timetable: [],
          assignments: [],
          marks: [],
          submissions: [],
          missing: [],
        });
      }

      const missing: string[] = [];

      let attendance: Array<{ date: string; status: string }> = [];
      {
        const { data, error } = await db
          .from('teacher_attendance')
          .select('class_date,status')
          .eq('batch_id', batch.id)
          .eq('student_id', code)
          .order('class_date', { ascending: false })
          .limit(400);
        if (error) {
          if (!migrationMissing(error)) throw error;
          missing.push('attendance');
        } else {
          attendance = ((data || []) as Array<Record<string, unknown>>)
            .map((row) => ({
              date: String(row.class_date || '').slice(0, 10),
              status: String(row.status || ''),
            }))
            .filter((row) => ISO_DATE.test(row.date));
        }
      }

      let timetable: ReturnType<typeof toSlot>[] = [];
      {
        const { data, error } = await db
          .from('institution_timetable_slots')
          .select('id,day_of_week,period_no,subject,teacher_name,room,start_time,end_time')
          .eq('institution_id', campus.code)
          .eq('batch_id', batch.id)
          .order('day_of_week', { ascending: true })
          .order('period_no', { ascending: true })
          .limit(300);
        if (error) {
          if (!migrationMissing(error)) throw error;
          missing.push('timetable');
        } else {
          timetable = ((data || []) as Array<Record<string, unknown>>).map(toSlot);
        }
      }

      let assignments: ReturnType<typeof toAssignment>[] = [];
      let marks: Array<{ assignmentId: string; status: string; marks: number | null; feedback: string }> = [];
      let submissions: ReturnType<typeof toSubmission>[] = [];
      {
        const { data, error } = await db
          .from('teacher_assignments')
          .select('id,title,subject,type,set_on,instructions,due_date,criteria,created_at')
          .eq('batch_id', batch.id)
          .order('created_at', { ascending: false })
          .limit(120);
        if (error) {
          if (!migrationMissing(error)) throw error;
          missing.push('assignments');
        } else {
          assignments = ((data || []) as Array<Record<string, unknown>>).map(toAssignment);
        }
      }

      const ids = assignments.map((assignment) => assignment.id).filter(Boolean);
      if (ids.length) {
        {
          const { data, error } = await db
            .from('teacher_assignment_marks')
            .select('assignment_id,status,marks,feedback')
            .eq('student_id', code)
            .in('assignment_id', ids)
            .limit(500);
          if (error) {
            if (!migrationMissing(error)) throw error;
          } else {
            marks = ((data || []) as Array<Record<string, unknown>>).map((row) => ({
              assignmentId: String(row.assignment_id || ''),
              status: String(row.status || 'pending'),
              marks: row.marks === null || row.marks === undefined ? null : Number(row.marks),
              feedback: String(row.feedback || ''),
            }));
          }
        }
        {
          const { data, error } = await db
            .from('teacher_assignment_submissions')
            .select('assignment_id,submitted_at,note,file_path,file_name,file_size')
            .eq('student_id', code)
            .in('assignment_id', ids)
            .limit(500);
          if (error) {
            if (!migrationMissing(error)) throw error;
            missing.push('submissions');
          } else {
            submissions = ((data || []) as Array<Record<string, unknown>>).map(toSubmission);
          }
        }
      }

      return res.json({
        ok: true,
        student: { id: code, name: child.name },
        campus: { code: campus.code, name: campus.name },
        batch,
        attendance,
        timetable,
        assignments,
        marks,
        submissions,
        missing,
      });
    } catch (error) {
      console.error('[learner/classroom] read failed:', messageOf(error));
      return dbError(res);
    }
  });

  // -------------------------------------------------------------------------
  // POST — the student hands work in
  // -------------------------------------------------------------------------
  app.post('/api/learner/assignments/:assignmentId/submit', auth, limiter, async (req: Request, res: any) => {
    const db = getDb();
    if (!db) return noBackend(res);
    try {
      const caller = await callerOf(req, db);
      if (!caller) {
        return res.status(403).json({ ok: false, code: 'LEARNER_ONLY', message: 'Sign in to submit work.' });
      }
      // A parent reads, never submits. The child owns their own answer.
      if (caller.role !== 'student') {
        return res.status(403).json({
          ok: false,
          code: 'STUDENT_ONLY',
          message: 'Only the student can submit this assignment.',
        });
      }
      if (!caller.schoolConnectId) {
        return res.status(400).json({
          ok: false,
          code: 'NO_STUDENT_ID',
          message: 'Your school ID is not linked yet. Ask the office to add you to the roster.',
        });
      }

      const assignmentId = safeId(req.params.assignmentId);
      if (!assignmentId) {
        return res.status(400).json({ ok: false, code: 'BAD_ASSIGNMENT', message: 'Which assignment?' });
      }

      const institutionCode = await institutionOf(db, caller.schoolConnectId);
      const campus = await campusOf(db, institutionCode);
      const batch = campus ? batchOf(campus, caller.schoolConnectId) : null;
      if (!campus || !batch) {
        return res.status(403).json({
          ok: false,
          code: 'NO_BATCH',
          message: 'You are not in a class batch yet, so there is nothing to submit.',
        });
      }

      const { data: rows, error } = await db
        .from('teacher_assignments')
        .select('id,batch_id,due_date')
        .eq('id', assignmentId)
        .limit(1);
      if (error) {
        if (migrationMissing(error)) {
          return res.status(503).json({
            ok: false,
            code: 'MIGRATION_MISSING',
            message: 'Homework is not set up yet. Ask your school to finish the update.',
          });
        }
        throw error;
      }
      const assignment = (rows as Array<Record<string, unknown>> | null)?.[0];
      if (!assignment || String(assignment.batch_id || '') !== batch.id) {
        return res.status(403).json({
          ok: false,
          code: 'NOT_YOUR_ASSIGNMENT',
          message: 'That assignment is not set for your batch.',
        });
      }

      const note = text(req.body?.note, MAX_NOTE);
      const filePath = text(req.body?.filePath, MAX_PATH);
      const fileName = text(req.body?.fileName, MAX_FILE_NAME);
      const fileSize = Math.max(0, Math.min(200 * 1024 * 1024, Number(req.body?.fileSize) || 0));

      // The uploaded object lives under the student's own uid. Anything else is
      // either a typo or an attempt to attach somebody else's file.
      if (filePath) {
        if (filePath.includes('..') || !filePath.startsWith(`${caller.uid}/`)) {
          return res.status(400).json({
            ok: false,
            code: 'BAD_FILE',
            message: 'That file does not belong to this account. Upload it again.',
          });
        }
      }
      if (!note && !filePath) {
        return res.status(400).json({
          ok: false,
          code: 'EMPTY_SUBMISSION',
          message: 'Add a note or attach a file — an empty submission cannot be marked.',
        });
      }

      const nowIso = new Date().toISOString();
      const { error: upsertError } = await db.from('teacher_assignment_submissions').upsert(
        [
          {
            assignment_id: assignmentId,
            institution_id: campus.code,
            batch_id: batch.id,
            student_id: caller.schoolConnectId,
            note,
            file_path: filePath,
            file_name: fileName,
            file_size: fileSize,
            submitted_at: nowIso,
            updated_at: nowIso,
          },
        ],
        { onConflict: 'assignment_id,student_id' },
      );
      if (upsertError) {
        if (migrationMissing(upsertError)) {
          return res.status(503).json({
            ok: false,
            code: 'MIGRATION_MISSING',
            message: 'Submissions are not set up yet. Ask your school to finish the update.',
          });
        }
        throw upsertError;
      }

      // The teacher's grading sheet reads `teacher_assignment_marks`; a handed-in
      // assignment must show up there as submitted. Never overwrite a grade.
      {
        const { data: markRows } = await db
          .from('teacher_assignment_marks')
          .select('status,marks,feedback')
          .eq('assignment_id', assignmentId)
          .eq('student_id', caller.schoolConnectId)
          .limit(1);
        const existing = (markRows as Array<Record<string, unknown>> | null)?.[0];
        if (String(existing?.status || '') !== 'graded') {
          const { error: markError } = await db.from('teacher_assignment_marks').upsert(
            [
              {
                assignment_id: assignmentId,
                student_id: caller.schoolConnectId,
                status: 'submitted',
                marks: existing?.marks ?? null,
                feedback: String(existing?.feedback || ''),
                updated_at: nowIso,
              },
            ],
            { onConflict: 'assignment_id,student_id' },
          );
          // The submission itself is saved; this mirror is what the teacher's
          // grading sheet lists. A failure here must be visible in the log
          // instead of leaving a handed-in assignment looking "pending".
          if (markError) {
            console.warn('[learner/assignments] mark mirror failed:', messageOf(markError));
          }
        }
      }

      return res.json({
        ok: true,
        submission: {
          assignmentId,
          submittedAt: nowIso,
          note,
          filePath,
          fileName,
          fileSize,
        },
      });
    } catch (error) {
      console.error('[learner/assignments] submit failed:', messageOf(error));
      return dbError(res);
    }
  });

  // -------------------------------------------------------------------------
  // DELETE — take the submission back (wrong file, wrong assignment)
  // -------------------------------------------------------------------------
  app.delete('/api/learner/assignments/:assignmentId/submission', auth, limiter, async (req: Request, res: any) => {
    const db = getDb();
    if (!db) return noBackend(res);
    try {
      const caller = await callerOf(req, db);
      if (!caller || caller.role !== 'student') {
        return res.status(403).json({ ok: false, code: 'STUDENT_ONLY', message: 'Only the student can withdraw it.' });
      }
      if (!caller.schoolConnectId) {
        return res.status(400).json({
          ok: false,
          code: 'NO_STUDENT_ID',
          message: 'Your school ID is not linked yet, so there is nothing to withdraw.',
        });
      }
      const assignmentId = safeId(req.params.assignmentId);
      if (!assignmentId) {
        return res.status(400).json({ ok: false, code: 'BAD_ASSIGNMENT', message: 'Which assignment?' });
      }

      // Once a teacher has judged the work it belongs to the register, not to
      // the student: withdrawing it would erase the thing that was graded.
      {
        const { data: markRows, error: markError } = await db
          .from('teacher_assignment_marks')
          .select('status')
          .eq('assignment_id', assignmentId)
          .eq('student_id', caller.schoolConnectId)
          .limit(1);
        if (markError && !migrationMissing(markError)) throw markError;
        const existing = (markRows as Array<Record<string, unknown>> | null)?.[0];
        if (String(existing?.status || '') === 'graded') {
          return res.status(403).json({
            ok: false,
            code: 'ALREADY_GRADED',
            message: 'This work has already been marked. Ask your teacher to reopen it.',
          });
        }
      }

      const { error } = await db
        .from('teacher_assignment_submissions')
        .delete()
        .eq('assignment_id', assignmentId)
        .eq('student_id', caller.schoolConnectId);
      if (error) {
        if (migrationMissing(error)) {
          return res.status(503).json({ ok: false, code: 'MIGRATION_MISSING', message: 'Submissions are not set up yet.' });
        }
        throw error;
      }
      // A withdrawn submission is "pending" again — unless it was already graded.
      {
        const { data: markRows } = await db
          .from('teacher_assignment_marks')
          .select('status,marks')
          .eq('assignment_id', assignmentId)
          .eq('student_id', caller.schoolConnectId)
          .limit(1);
        const existing = (markRows as Array<Record<string, unknown>> | null)?.[0];
        if (existing && String(existing.status || '') !== 'graded') {
          await db
            .from('teacher_assignment_marks')
            .upsert(
              [
                {
                  assignment_id: assignmentId,
                  student_id: caller.schoolConnectId,
                  status: 'pending',
                  marks: null,
                  feedback: '',
                  updated_at: new Date().toISOString(),
                },
              ],
              { onConflict: 'assignment_id,student_id' },
            );
        }
      }
      return res.json({ ok: true });
    } catch (error) {
      console.error('[learner/assignments] withdraw failed:', messageOf(error));
      return dbError(res);
    }
  });
}

export const LEARNER_CLASSROOM_LIMITS = { MAX_NOTE, MAX_PATH, MAX_FILE_NAME };

import type { Express, Request } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';
import { batchBelongsToTeacher, batchesAndStudentsForTeacher } from '../lib/batchOwnership';
import { dateInAppZone } from '../lib/appDate';

/**
 * Teacher classroom API — attendance registers and assignments.
 *
 * The screens used to keep these records in a per-account browser bucket, so a
 * teacher on a second device saw an empty register. They now live in
 * `teacher_attendance`, `teacher_assignments` and `teacher_assignment_marks`
 * (migration 20261018090000), all server-only.
 *
 * THE ONE RULE EVERY ROUTE ENFORCES
 * ---------------------------------
 * A teacher may only write against a batch they actually teach. Ownership uses
 * the same helper as the mobile roster (`src/lib/batchOwnership.ts`), so the
 * "which batches are mine" answer cannot drift between the two screens. A
 * request naming somebody else's batch gets a 403, not a silent no-op.
 */

const MAX_ENTRIES = 500;
const MAX_CRITERIA = 12;
const MAX_TITLE = 140;
const MAX_SUBJECT = 40;
const MAX_INSTRUCTIONS = 1500;
const MAX_FEEDBACK = 240;
const MAX_CRITERION_LABEL = 80;
const MAX_CRITERION_MARKS = 100;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const ATTENDANCE_STATUS = ['present', 'absent', 'late'] as const;
const ASSIGNMENT_STATUS = ['pending', 'submitted', 'graded'] as const;
/** The template's Type list, in its own order. */
const ASSIGNMENT_TYPES = ['Homework', 'Practical', 'Test', 'Quiz', 'Essay'] as const;

type AttendanceStatus = (typeof ATTENDANCE_STATUS)[number];
type AssignmentStatus = (typeof ASSIGNMENT_STATUS)[number];
type AssignmentType = (typeof ASSIGNMENT_TYPES)[number];

interface Caller {
  id: string;
  role?: string;
  schoolConnectId: string;
  institutionId: string;
  institutionName: string;
}

interface Ctx {
  caller: Caller;
  batchIds: Set<string>;
  batches: Array<Record<string, unknown>>;
  /** batchId → set of student School-Connect IDs on that roster */
  roster: Map<string, Set<string>>;
}

function text(value: unknown, max: number): string {
  return String(value ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .trim()
    .slice(0, max);
}

function safeId(value: unknown): string {
  return String(value ?? '')
    .trim()
    .replace(/[^A-Za-z0-9_-]/g, '')
    .slice(0, 100);
}

function messageOf(error: unknown): string {
  return String((error as { message?: unknown } | null)?.message || error || '');
}

function migrationMissing(error: unknown): boolean {
  return /does not exist|schema cache|could not find.*column|relation .* not found|PGRST20[045]/i.test(
    messageOf(error),
  );
}

function noBackend(res: any) {
  return res.status(503).json({
    ok: false,
    code: 'BACKEND_NOT_CONFIGURED',
    message:
      'Attendance and assignments need the protected database backend. Nothing was saved — the screen keeps working on this device.',
  });
}

function migrationRequired(res: any) {
  return res.status(503).json({
    ok: false,
    code: 'MIGRATION_MISSING',
    message:
      'Apply the teacher classroom migrations (20261018090000_teacher_classroom_records.sql and 20261020090000_teacher_assignments_type_and_set_on.sql) before using server-side classroom records.',
  });
}

function dbError(res: any) {
  return res.status(500).json({
    ok: false,
    code: 'DB_ERROR',
    message: 'The request could not be completed. Refresh and retry.',
  });
}

function isDate(value: unknown): value is string {
  if (typeof value !== 'string' || !ISO_DATE.test(value)) return false;
  const parsed = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(parsed);
}

/**
 * Not in the future, and not older than two academic years.
 *
 * "Today" is the SCHOOL's day (Asia/Kolkata). Using the UTC date here refused a
 * teacher's own today as "in the future" until 05:30 IST, so the morning
 * register could not be saved at all.
 */
function sensibleDate(value: string): boolean {
  const day = Date.parse(`${value}T00:00:00Z`);
  const today = Date.parse(`${dateInAppZone()}T00:00:00Z`);
  return day <= today && today - day <= 730 * 24 * 60 * 60 * 1000;
}

export function registerTeacherClassroom(
  app: Express,
  auth: any,
  limiter: any,
  getDb: () => SupabaseClient | null,
) {
  /**
   * Resolve who is calling, which batches they teach, and who is on each
   * roster. One read per request — every write below reuses this answer.
   */
  const context = async (req: Request, db: SupabaseClient): Promise<Ctx | null> => {
    const user = (req as Request & { user?: { id?: string; role?: string } }).user;
    const id = safeId(user?.id);
    if (!id) return null;

    const { data: rows, error: profileError } = await db
      .from('profiles')
      .select('id,role,school_connect_id,institution_id,institution_name')
      .eq('id', id)
      .limit(1);
    // A failed read is not "no teacher" — letting it through would turn a
    // database outage into a misleading 403.
    if (profileError) throw profileError;
    const profile = (rows as Array<Record<string, unknown>> | null)?.[0];
    if (!profile) return null;

    const caller: Caller = {
      id,
      role: typeof profile.role === 'string' ? profile.role : user?.role,
      schoolConnectId: text(profile.school_connect_id, 60),
      institutionId: text(profile.institution_id, 60),
      institutionName: text(profile.institution_name, 160),
    };
    if (caller.role !== 'teacher' && caller.role !== 'institution_admin') return null;
    if (!caller.institutionId) return { caller, batchIds: new Set(), batches: [], roster: new Map() };

    const { data: instRows, error: instError } = await db
      .from('institution_profile')
      .select('id,name,school_connect_id,batches,enrolled_students')
      .eq('school_connect_id', caller.institutionId)
      .limit(1);
    if (instError) throw instError;
    const inst = (instRows as Array<Record<string, unknown>> | null)?.[0];
    if (!inst) return { caller, batchIds: new Set(), batches: [], roster: new Map() };

    // The office reads the whole campus; a teacher reads their own batches.
    //
    // `institution_admin` used to be handed the same teacher-scoped slice as a
    // faculty member, which meant a principal opening the register saw nothing
    // at all — every row belonged to a teacher who was not them. The campus
    // console now shows the office what the school actually recorded. Writing
    // is still gated per batch by `ownerOf`, so this widens reading only.
    const campusWide = caller.role === 'institution_admin';
    const { batches, students } = campusWide
      ? {
          batches: (inst.batches as Array<Record<string, unknown>>) || [],
          students: (inst.enrolled_students as Array<Record<string, unknown>>) || [],
        }
      : batchesAndStudentsForTeacher(
          (inst.batches as Array<Record<string, unknown>>) || [],
          (inst.enrolled_students as Array<Record<string, unknown>>) || [],
          { id: caller.id, schoolConnectId: caller.schoolConnectId },
        );

    const roster = new Map<string, Set<string>>();
    for (const student of students) {
      const batchId = String(
        (student as { batchId?: string; batch_id?: string }).batchId ??
          (student as { batch_id?: string }).batch_id ??
          '',
      );
      const studentId = String(
        (student as { studentId?: string; student_id?: string }).studentId ??
          (student as { student_id?: string }).student_id ??
          '',
      );
      if (!batchId || !studentId) continue;
      const set = roster.get(batchId) || new Set<string>();
      set.add(studentId);
      roster.set(batchId, set);
    }

    return {
      caller,
      batches,
      batchIds: new Set(batches.map((batch) => String(batch.id || ''))),
      roster,
    };
  };

  const ownerOf = (ctx: Ctx, batchId: string): boolean => {
    if (!batchId || !ctx.batchIds.has(batchId)) return false;
    const batch = ctx.batches.find((item) => String(item.id || '') === batchId);
    return batchBelongsToTeacher(batch as { teacherId?: string }, {
      id: ctx.caller.id,
      schoolConnectId: ctx.caller.schoolConnectId,
    });
  };

  /**
   * The assignment list. `type` and `set_on` arrived with migration
   * 20261020090000; on a database that has not run it yet the select fails, and
   * losing the register over two extra columns would be the wrong trade. The
   * retry asks for the original columns only — the client then falls back to
   * the title and the created day, exactly as it did before.
   */
  const ASSIGNMENT_COLUMNS =
    'id,teacher_id,batch_id,title,subject,type,set_on,instructions,due_date,criteria,created_at';
  const LEGACY_ASSIGNMENT_COLUMNS =
    'id,teacher_id,batch_id,title,subject,instructions,due_date,criteria,created_at';

  const readAssignments = async (db: SupabaseClient, ctx: Ctx) => {
    if (!ctx.batchIds.size) {
      return {
        assignments: [] as Array<Record<string, unknown>>,
        marks: [] as Array<Record<string, unknown>>,
        submissions: [] as Array<Record<string, unknown>>,
      };
    }
    // Same rule as the register: the office sees every assignment set in its
    // batches, a teacher sees the ones they set.
    const query = (columns: string) => {
      const base = db
        .from('teacher_assignments')
        .select(columns)
        .in('batch_id', [...ctx.batchIds]);
      const scoped = ctx.caller.role === 'institution_admin' ? base : base.eq('teacher_id', ctx.caller.id);
      return scoped.order('created_at', { ascending: false }).limit(200);
    };

    let { data: assignmentRows, error } = await query(ASSIGNMENT_COLUMNS);
    if (error && migrationMissing(error)) {
      ({ data: assignmentRows, error } = await query(LEGACY_ASSIGNMENT_COLUMNS));
    }
    if (error) throw error;
    const assignments = ((assignmentRows || []) as unknown) as Array<Record<string, unknown>>;
    if (!assignments.length) return { assignments, marks: [], submissions: [] };

    const ids = assignments.map((row) => String(row.id));
    const { data: markRows, error: markError } = await db
      .from('teacher_assignment_marks')
      .select('assignment_id,student_id,status,marks,feedback')
      .in('assignment_id', ids)
      .limit(5000);
    if (markError) throw markError;

    // What the students actually handed in. A mark says the teacher saw the
    // work; the submission says there IS work to see, with its file and note.
    // Deployments that have not run the submissions migration keep working —
    // the list is simply empty and the screen shows the mark alone.
    let submissions: Array<Record<string, unknown>> = [];
    {
      const { data: submissionRows, error: submissionError } = await db
        .from('teacher_assignment_submissions')
        .select('assignment_id,student_id,submitted_at,note,file_path,file_name,file_size')
        .in('assignment_id', ids)
        .limit(5000);
      if (!submissionError) {
        submissions = (submissionRows as Array<Record<string, unknown>>) || [];
      } else if (!migrationMissing(submissionError)) {
        throw submissionError;
      }
    }
    return {
      assignments,
      marks: (markRows as Array<Record<string, unknown>>) || [],
      submissions,
    };
  };

  // -------------------------------------------------------------------------
  // GET — everything the two screens need, in one round trip
  // -------------------------------------------------------------------------
  app.get('/api/teacher/classroom', auth, limiter, async (req: Request, res: any) => {
    const db = getDb();
    if (!db) return noBackend(res);
    try {
      const ctx = await context(req, db);
      if (!ctx) {
        return res.status(403).json({
          ok: false,
          code: 'TEACHER_ONLY',
          message: 'This endpoint is for faculty accounts.',
        });
      }

      const { assignments, marks, submissions } = await readAssignments(db, ctx);

      let attendance: Array<Record<string, unknown>> = [];
      if (ctx.batchIds.size) {
        const attendanceQuery = db
          .from('teacher_attendance')
          .select('batch_id,student_id,class_date,status')
          .in('batch_id', [...ctx.batchIds]);
        const { data, error } = await (ctx.caller.role === 'institution_admin'
          ? attendanceQuery
          : attendanceQuery.eq('teacher_id', ctx.caller.id)
        )
          .order('class_date', { ascending: false })
          .limit(5000);
        if (error) {
          if (migrationMissing(error)) return migrationRequired(res);
          throw error;
        }
        attendance = (data as Array<Record<string, unknown>>) || [];
      }

      return res.json({
        ok: true,
        batches: [...ctx.batchIds],
        attendance,
        assignments,
        marks,
        submissions,
      });
    } catch (error) {
      if (migrationMissing(error)) return migrationRequired(res);
      console.error('[teacher/classroom] read failed:', messageOf(error));
      return dbError(res);
    }
  });

  // -------------------------------------------------------------------------
  // PUT — save one day's register for one batch
  // -------------------------------------------------------------------------
  app.put('/api/teacher/attendance', auth, limiter, async (req: Request, res: any) => {
    const db = getDb();
    if (!db) return noBackend(res);
    try {
      const ctx = await context(req, db);
      if (!ctx) {
        return res.status(403).json({ ok: false, code: 'TEACHER_ONLY', message: 'This endpoint is for faculty accounts.' });
      }

      const batchId = safeId(req.body?.batchId);
      const date = req.body?.date;
      const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];
      if (!batchId || !ownerOf(ctx, batchId)) {
        return res.status(403).json({
          ok: false,
          code: 'BATCH_NOT_YOURS',
          message: 'That batch is not assigned to you, so its register cannot be changed.',
        });
      }
      if (!isDate(date) || !sensibleDate(date)) {
        return res.status(400).json({
          ok: false,
          code: 'BAD_DATE',
          message: 'Pick a valid date: not in the future and within the last two years.',
        });
      }
      if (!entries.length || entries.length > MAX_ENTRIES) {
        return res.status(400).json({
          ok: false,
          code: 'BAD_ENTRIES',
          message: `A register needs between 1 and ${MAX_ENTRIES} students.`,
        });
      }

      const roster = ctx.roster.get(batchId) || new Set<string>();
      const rows: Array<Record<string, unknown>> = [];
      const seen = new Set<string>();
      for (const entry of entries) {
        const studentId = safeId((entry as { studentId?: unknown })?.studentId);
        const status = String((entry as { status?: unknown })?.status || '');
        if (!studentId || !roster.has(studentId)) {
          return res.status(400).json({
            ok: false,
            code: 'STUDENT_NOT_ON_BATCH',
            message: 'A student in that register is not on the batch roster.',
          });
        }
        if (!ATTENDANCE_STATUS.includes(status as AttendanceStatus)) {
          return res.status(400).json({
            ok: false,
            code: 'BAD_STATUS',
            message: 'Each entry must be present, absent or late.',
          });
        }
        if (seen.has(studentId)) continue;
        seen.add(studentId);
        rows.push({
          teacher_id: ctx.caller.id,
          batch_id: batchId,
          student_id: studentId,
          class_date: date,
          status,
          updated_at: new Date().toISOString(),
        });
      }

      const { error } = await db
        .from('teacher_attendance')
        .upsert(rows, { onConflict: 'batch_id,student_id,class_date' });
      if (error) {
        if (migrationMissing(error)) return migrationRequired(res);
        throw error;
      }
      return res.json({ ok: true, saved: rows.length, date, batchId });
    } catch (error) {
      if (migrationMissing(error)) return migrationRequired(res);
      console.error('[teacher/attendance] save failed:', messageOf(error));
      return dbError(res);
    }
  });

  // -------------------------------------------------------------------------
  // POST — create an assignment
  // -------------------------------------------------------------------------
  app.post('/api/teacher/assignments', auth, limiter, async (req: Request, res: any) => {
    const db = getDb();
    if (!db) return noBackend(res);
    try {
      const ctx = await context(req, db);
      if (!ctx) {
        return res.status(403).json({ ok: false, code: 'TEACHER_ONLY', message: 'This endpoint is for faculty accounts.' });
      }

      const batchId = safeId(req.body?.batchId);
      const title = text(req.body?.title, MAX_TITLE);
      const subject = text(req.body?.subject, MAX_SUBJECT) || 'Physics';
      const instructions = text(req.body?.instructions, MAX_INSTRUCTIONS);
      const rawType = String(req.body?.type || 'Homework');
      const type = (ASSIGNMENT_TYPES.includes(rawType as AssignmentType)
        ? rawType
        : 'Homework') as AssignmentType;
      const setOnRaw = req.body?.setOn;
      const setOn = isDate(setOnRaw)
        ? setOnRaw
        : dateInAppZone();
      const dueDateRaw = req.body?.dueDate;
      const dueDate = isDate(dueDateRaw) ? dueDateRaw : null;

      if (!batchId || !ownerOf(ctx, batchId)) {
        return res.status(403).json({
          ok: false,
          code: 'BATCH_NOT_YOURS',
          message: 'That batch is not assigned to you, so coursework cannot be set for it.',
        });
      }
      if (!title) {
        return res.status(400).json({ ok: false, code: 'BAD_TITLE', message: 'Give the assignment a title.' });
      }
      if (dueDate && dueDate < setOn) {
        return res.status(400).json({
          ok: false,
          code: 'BAD_DUE_DATE',
          message: 'The due date cannot be before the set date.',
        });
      }

      const rawCriteria = Array.isArray(req.body?.criteria) ? req.body.criteria : [];
      if (!rawCriteria.length || rawCriteria.length > MAX_CRITERIA) {
        return res.status(400).json({
          ok: false,
          code: 'BAD_RUBRIC',
          message: `A rubric needs between 1 and ${MAX_CRITERIA} criteria.`,
        });
      }
      const criteria = rawCriteria.map((criterion: unknown, index: number) => {
        const label =
          text((criterion as { label?: unknown })?.label, MAX_CRITERION_LABEL) || `Criterion ${index + 1}`;
        const marks = Number((criterion as { maxMarks?: unknown })?.maxMarks);
        return {
          id: safeId((criterion as { id?: unknown })?.id) || `crit-${index + 1}`,
          label,
          maxMarks: Number.isFinite(marks)
            ? Math.max(1, Math.min(MAX_CRITERION_MARKS, Math.round(marks)))
            : 1,
        };
      });

      const base = {
        teacher_id: ctx.caller.id,
        batch_id: batchId,
        title,
        subject,
        instructions,
        due_date: dueDate,
        criteria,
      };
      const write = (payload: Record<string, unknown>, columns: string) =>
        db.from('teacher_assignments').insert(payload).select(columns).limit(1);

      let { data, error } = await write(
        { ...base, type, set_on: setOn },
        ASSIGNMENT_COLUMNS,
      );
      if (error && migrationMissing(error)) {
        // Same trade as the read: an install that has not run the second
        // migration can still create assignments — only the two new fields
        // stay on this device until the SQL is applied.
        ({ data, error } = await write(base, LEGACY_ASSIGNMENT_COLUMNS));
      }
      if (error) {
        if (migrationMissing(error)) return migrationRequired(res);
        throw error;
      }
      const assignment = (data as Array<Record<string, unknown>> | null)?.[0];
      return res.status(201).json({ ok: true, assignment });
    } catch (error) {
      if (migrationMissing(error)) return migrationRequired(res);
      console.error('[teacher/assignments] create failed:', messageOf(error));
      return dbError(res);
    }
  });

  // -------------------------------------------------------------------------
  // DELETE — remove an assignment (its marks cascade)
  // -------------------------------------------------------------------------
  app.delete('/api/teacher/assignments/:assignmentId', auth, limiter, async (req: Request, res: any) => {
    const db = getDb();
    if (!db) return noBackend(res);
    try {
      const ctx = await context(req, db);
      if (!ctx) {
        return res.status(403).json({ ok: false, code: 'TEACHER_ONLY', message: 'This endpoint is for faculty accounts.' });
      }
      const assignmentId = safeId(req.params.assignmentId);
      const { error } = await db
        .from('teacher_assignments')
        .delete()
        .eq('id', assignmentId)
        .eq('teacher_id', ctx.caller.id);
      if (error) {
        if (migrationMissing(error)) return migrationRequired(res);
        throw error;
      }
      return res.json({ ok: true, removed: assignmentId });
    } catch (error) {
      if (migrationMissing(error)) return migrationRequired(res);
      console.error('[teacher/assignments] delete failed:', messageOf(error));
      return dbError(res);
    }
  });

  // -------------------------------------------------------------------------
  // PUT — save one student's marking row
  // -------------------------------------------------------------------------
  app.put('/api/teacher/assignments/:assignmentId/marks', auth, limiter, async (req: Request, res: any) => {
    const db = getDb();
    if (!db) return noBackend(res);
    try {
      const ctx = await context(req, db);
      if (!ctx) {
        return res.status(403).json({ ok: false, code: 'TEACHER_ONLY', message: 'This endpoint is for faculty accounts.' });
      }

      const assignmentId = safeId(req.params.assignmentId);
      const studentId = safeId(req.body?.studentId);
      const status = String(req.body?.status || '');
      const feedback = text(req.body?.feedback, MAX_FEEDBACK);

      const { data: rows, error } = await db
        .from('teacher_assignments')
        .select('id,teacher_id,batch_id,criteria')
        .eq('id', assignmentId)
        .eq('teacher_id', ctx.caller.id)
        .limit(1);
      if (error) {
        if (migrationMissing(error)) return migrationRequired(res);
        throw error;
      }
      const assignment = (rows as Array<Record<string, unknown>> | null)?.[0];
      if (!assignment) {
        return res.status(404).json({
          ok: false,
          code: 'ASSIGNMENT_NOT_FOUND',
          message: 'That assignment is not one of yours.',
        });
      }

      const batchId = String(assignment.batch_id || '');
      const roster = ctx.roster.get(batchId) || new Set<string>();
      if (!studentId || !roster.has(studentId)) {
        return res.status(400).json({
          ok: false,
          code: 'STUDENT_NOT_ON_BATCH',
          message: 'That student is not on this assignment’s batch.',
        });
      }
      if (!ASSIGNMENT_STATUS.includes(status as AssignmentStatus)) {
        return res.status(400).json({
          ok: false,
          code: 'BAD_STATUS',
          message: 'Status must be pending, submitted or graded.',
        });
      }

      const criteria = Array.isArray(assignment.criteria)
        ? (assignment.criteria as Array<{ maxMarks?: number }>)
        : [];
      const total = criteria.reduce((sum, item) => sum + (Number(item.maxMarks) || 0), 0);
      let marks: number | null = null;
      if (status === 'graded' && req.body?.marks !== null && req.body?.marks !== undefined && req.body?.marks !== '') {
        const raw = Number(req.body.marks);
        if (!Number.isFinite(raw)) {
          return res.status(400).json({
            ok: false,
            code: 'BAD_MARKS',
            message: 'Marks must be a number.',
          });
        }
        // A rubric with no criteria has no ceiling; capping at 0 there turned
        // every entered mark into a fail.
        marks = Math.max(0, total > 0 ? Math.min(total, raw) : raw);
      }
      // Graded with no mark entered stays `null` — "graded, mark not recorded" —
      // never 0. Writing 0 here showed the student a 0 out of the rubric total the
      // moment a teacher flipped the status, before any number was typed.

      const { error: upsertError } = await db.from('teacher_assignment_marks').upsert(
        [
          {
            assignment_id: assignmentId,
            student_id: studentId,
            status,
            marks,
            feedback,
            updated_at: new Date().toISOString(),
          },
        ],
        { onConflict: 'assignment_id,student_id' },
      );
      if (upsertError) {
        if (migrationMissing(upsertError)) return migrationRequired(res);
        throw upsertError;
      }
      return res.json({ ok: true, studentId, status, marks, feedback, rubricTotal: total });
    } catch (error) {
      if (migrationMissing(error)) return migrationRequired(res);
      console.error('[teacher/assignments] mark failed:', messageOf(error));
      return dbError(res);
    }
  });
}

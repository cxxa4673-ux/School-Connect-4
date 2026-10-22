import { authorizedFetch, explainAuthFailure } from './serverAuth';
import { readDemoTable, writeDemoTable, isDemoId } from '../lib/demoLocalStore';
import type {
  LearnerAssignment,
  LearnerAttendanceRow,
  LearnerBatch,
  LearnerCampusPayload,
  LearnerMark,
  LearnerSubmission,
  LearnerTimetableSlot,
} from '../lib/learnerCampus';

/**
 * Client for `/api/learner/classroom` — the student's and parent's own view.
 *
 * Read-only except the submit/withdraw pair. Nothing here sends a student id:
 * the server resolves the learner from the session (a student is themselves, a
 * parent is pinned to a linked child). The one thing a parent DOES send is
 * `child`, and the server refuses any id that is not on their link list.
 */

export interface LearnerResult<T = undefined> {
  ok: boolean;
  code?: string;
  message?: string;
  data?: T;
}

type Profile = Record<string, unknown> | null | undefined;

interface RawPayload {
  student?: { id?: string; name?: string };
  campus?: { code?: string; name?: string } | null;
  batch?: { id?: string; name?: string } | null;
  attendance?: Array<{ date?: string; status?: string }>;
  timetable?: Array<Record<string, unknown>>;
  assignments?: Array<Record<string, unknown>>;
  marks?: Array<Record<string, unknown>>;
  submissions?: Array<Record<string, unknown>>;
  missing?: string[];
}

async function request<T>(
  path: string,
  method: 'GET' | 'POST' | 'DELETE',
  payload?: unknown,
  profile?: Profile,
): Promise<LearnerResult<T>> {
  let response: Response;
  try {
    response = await authorizedFetch(
      path,
      {
        method,
        headers: {
          accept: 'application/json',
          ...(payload === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: payload === undefined ? undefined : JSON.stringify(payload),
      },
      { profile },
    );
  } catch {
    return { ok: false, code: 'NETWORK_ERROR', message: 'Server tak nahi pahunch paye. Connection check karein.' };
  }

  const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  if (response.ok && body?.ok === true) {
    return { ok: true, data: body as unknown as T };
  }
  return {
    ok: false,
    code:
      typeof body?.code === 'string'
        ? body.code
        : response.status === 401
          ? 'SESSION_EXPIRED'
          : response.status === 403
            ? 'FORBIDDEN'
            : 'FAILED',
    message:
      response.status === 401 || response.status === 403
        ? explainAuthFailure(response.status, body)
        : typeof body?.message === 'string'
          ? body.message
          : 'Class details load nahi hue. Dobara try karein.',
  };
}

/** The wire format → the pure shapes the card and its helpers read. */
function normalize(raw: RawPayload): LearnerCampusPayload {
  const attendance: LearnerAttendanceRow[] = (raw.attendance || [])
    .map((row) => ({ date: String(row.date || '').slice(0, 10), status: String(row.status || '') }))
    .filter((row) => /^\d{4}-\d{2}-\d{2}$/.test(row.date));

  const timetable: LearnerTimetableSlot[] = (raw.timetable || []).map((row) => ({
    id: String(row.id || ''),
    dayOfWeek: Number(row.dayOfWeek) || 1,
    periodNo: Number(row.periodNo) || 1,
    subject: String(row.subject || ''),
    teacherName: String(row.teacherName || ''),
    room: String(row.room || ''),
    startTime: row.startTime ? String(row.startTime).slice(0, 5) : null,
    endTime: row.endTime ? String(row.endTime).slice(0, 5) : null,
  }));

  const assignments: LearnerAssignment[] = (raw.assignments || []).map((row) => ({
    id: String(row.id || ''),
    title: String(row.title || ''),
    subject: String(row.subject || ''),
    type: String(row.type || 'Homework'),
    instructions: String(row.instructions || ''),
    setOn: String(row.setOn || '').slice(0, 10),
    dueDate: row.dueDate ? String(row.dueDate).slice(0, 10) : null,
    criteria: Array.isArray(row.criteria) ? row.criteria : [],
    createdAt: String(row.createdAt || ''),
  }));

  const marks: LearnerMark[] = (raw.marks || []).map((row) => ({
    assignmentId: String(row.assignmentId || ''),
    status: String(row.status || 'pending'),
    marks: row.marks === null || row.marks === undefined ? null : Number(row.marks),
    feedback: String(row.feedback || ''),
  }));

  const submissions: LearnerSubmission[] = (raw.submissions || []).map((row) => ({
    assignmentId: String(row.assignmentId || ''),
    submittedAt: String(row.submittedAt || ''),
    note: String(row.note || ''),
    filePath: String(row.filePath || ''),
    fileName: String(row.fileName || ''),
    fileSize: Number(row.fileSize) || 0,
  }));

  const batch: LearnerBatch | null = raw.batch?.id
    ? { id: String(raw.batch.id), name: String(raw.batch.name || '') }
    : null;

  return {
    student: { id: String(raw.student?.id || ''), name: String(raw.student?.name || '') },
    campus: raw.campus?.code
      ? { code: String(raw.campus.code), name: String(raw.campus.name || '') }
      : null,
    batch,
    attendance,
    timetable,
    assignments,
    marks,
    submissions,
    missing: Array.isArray(raw.missing) ? raw.missing.map(String) : [],
  };
}

/**
 * The demo student's/parent's classroom, built from the local school.
 *
 * Same reasoning as `demoTeacherClassroom`: nothing is seeded into the database
 * any more, so the learner API would answer 403/404 and the screen would open
 * empty. These rows are the ones the seeder used to write, already in the wire
 * shape `normalize()` expects.
 */
function demoLearnerPayload(profile?: Profile, childId?: string): RawPayload | null {
  const id = String(profile?.id || '');
  if (!isDemoId(id)) return null;

  // Parent lens: use the linked child; student lens: the student themselves.
  const profiles = readDemoTable('profiles') || [];
  const self = profiles.find((row) => String(row.id) === id);
  const linked = Array.isArray(self?.linked_child_ids) ? (self?.linked_child_ids as string[]) : [];
  const wantedChild = childId || linked[0] || '';
  const student =
    profiles.find((row) => String(row.school_connect_id) === String(wantedChild)) ||
    profiles.find((row) => String(row.role) === 'student' && String(row.id) === id) ||
    profiles.find((row) => String(row.role) === 'student');

  const school = (readDemoTable('institution_profile') || [])[0];
  const batches = (school?.batches as Array<Record<string, unknown>>) || [];
  const enrolled = (school?.enrolled_students as Array<Record<string, unknown>>) || [];
  const enrolment = enrolled.find((row) => String(row.studentId) === String(student?.school_connect_id));
  const batch = batches.find((row) => String(row.id) === String(enrolment?.batchId)) || null;

  const attendance = (readDemoTable('teacher_attendance') || [])
    .filter((row) => String(row.student_id) === String(student?.school_connect_id))
    .map((row) => ({ date: String(row.class_date), status: String(row.status) }));

  const timetable = (readDemoTable('institution_timetable_slots') || [])
    .filter((row) => !batch || String(row.batch_id) === String(batch.id))
    .map((row) => ({
      id: String(row.id),
      dayOfWeek: Number(row.day_of_week) || 1,
      periodNo: Number(row.period_no) || 1,
      subject: String(row.subject || ''),
      teacherName: String(row.teacher_name || ''),
      room: String(row.room || ''),
      startTime: row.start_time ? String(row.start_time) : null,
      endTime: row.end_time ? String(row.end_time) : null,
    }));

  const assignments = (readDemoTable('teacher_assignments') || [])
    .filter((row) => !batch || String(row.batch_id) === String(batch.id))
    .map((row) => ({
      id: String(row.id),
      title: String(row.title || ''),
      subject: String(row.subject || ''),
      type: String(row.type || 'Homework'),
      instructions: String(row.instructions || ''),
      setOn: String(row.set_on || ''),
      dueDate: row.due_date ? String(row.due_date) : null,
      criteria: row.criteria || [],
      createdAt: String(row.created_at || ''),
    }));
  const ids = new Set(assignments.map((row) => String(row.id)));

  const marks = (readDemoTable('teacher_assignment_marks') || [])
    .filter((row) => ids.has(String(row.assignment_id)) && String(row.student_id) === String(student?.school_connect_id))
    .map((row) => ({
      assignmentId: String(row.assignment_id),
      status: String(row.status || 'pending'),
      marks: row.marks === null || row.marks === undefined ? null : Number(row.marks),
      feedback: String(row.feedback || ''),
    }));

  const submissions = (readDemoTable('teacher_assignment_submissions') || [])
    .filter((row) => ids.has(String(row.assignment_id)) && String(row.student_id) === String(student?.school_connect_id))
    .map((row) => ({
      assignmentId: String(row.assignment_id),
      submittedAt: String(row.submitted_at || ''),
      note: String(row.note || ''),
      filePath: String(row.file_path || ''),
      fileName: String(row.file_name || ''),
      fileSize: Number(row.file_size) || 0,
    }));

  return {
    student: { id: String(student?.id || ''), name: String(student?.name || '') },
    campus: { code: String(school?.school_connect_id || ''), name: String(school?.name || '') },
    batch: batch ? { id: String(batch.id), name: String(batch.name || '') } : null,
    attendance,
    timetable,
    assignments,
    marks,
    submissions,
    missing: [],
  };
}

export async function fetchLearnerClassroom(
  profile?: Profile,
  childId?: string,
): Promise<LearnerResult<LearnerCampusPayload>> {
  const demo = demoLearnerPayload(profile, childId);
  if (demo) return { ok: true, data: normalize(demo) };
  const query = childId ? `?child=${encodeURIComponent(childId)}` : '';
  const result = await request<RawPayload>(`/api/learner/classroom${query}`, 'GET', undefined, profile);
  if (!result.ok || !result.data) {
    return { ok: result.ok, code: result.code, message: result.message };
  }
  return { ok: true, data: normalize(result.data) };
}

export function submitAssignmentWork(
  assignmentId: string,
  input: { note: string; filePath?: string; fileName?: string; fileSize?: number },
  profile?: Profile,
): Promise<LearnerResult<{ submission: LearnerSubmission }>> {
  if (isDemoId(String(profile?.id || ''))) {
    // Kept in the sandbox: the teacher lens sees it, the database never does.
    const submission = {
      assignmentId,
      submittedAt: new Date().toISOString(),
      note: input.note || '',
      filePath: input.filePath || '',
      fileName: input.fileName || '',
      fileSize: input.fileSize || 0,
    };
    writeDemoTable('teacher_assignment_submissions', [
      {
        id: `demo_local_sub_${assignmentId}_${String(profile?.schoolConnectId || profile?.id || '')}`,
        assignment_id: assignmentId,
        institution_id: '',
        batch_id: '',
        student_id: String(profile?.schoolConnectId || ''),
        note: submission.note,
        file_path: submission.filePath,
        file_name: submission.fileName,
        file_size: submission.fileSize,
        submitted_at: submission.submittedAt,
      },
    ]);
    return Promise.resolve({ ok: true, data: { submission } });
  }
  return request(
    `/api/learner/assignments/${encodeURIComponent(assignmentId)}/submit`,
    'POST',
    {
      note: input.note,
      filePath: input.filePath || '',
      fileName: input.fileName || '',
      fileSize: input.fileSize || 0,
    },
    profile,
  ) as Promise<LearnerResult<{ submission: LearnerSubmission }>>;
}

export function withdrawSubmission(assignmentId: string, profile?: Profile): Promise<LearnerResult> {
  return request(
    `/api/learner/assignments/${encodeURIComponent(assignmentId)}/submission`,
    'DELETE',
    undefined,
    profile,
  );
}

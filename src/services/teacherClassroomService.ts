import { authorizedFetch, explainAuthFailure } from './serverAuth';
import { readDemoTable, writeDemoTable, isDemoId } from '../lib/demoLocalStore';
import { assignmentTypeOf } from '../lib/teacherRecords';
import type { AttendanceStatus, Assignment, AssignmentStatus, AssignmentType } from '../lib/teacherRecords';

/**
 * Client for the teacher classroom API.
 *
 * The screens are usable offline/local: the caller keeps writing to the
 * per-account bucket and only treats the server as the shared copy. That is
 * deliberate — a register that silently disappears because the API was down
 * would be worse than one that says "saved on this device".
 */

export interface ClassroomResult<T = undefined> {
  ok: boolean;
  code?: string;
  message?: string;
  data?: T;
}

export interface ServerClassroom {
  batches: string[];
  attendance: Array<{ batch_id: string; student_id: string; class_date: string; status: AttendanceStatus }>;
  assignments: Array<{
    id: string;
    batch_id: string;
    title: string;
    subject: string;
    /** Present once migration 20261020090000 has run. */
    type?: string | null;
    set_on?: string | null;
    instructions: string;
    due_date: string | null;
    criteria: Array<{ id: string; label: string; maxMarks: number }>;
    created_at: string;
  }>;
  marks: Array<{
    assignment_id: string;
    student_id: string;
    status: AssignmentStatus;
    marks: number | null;
    feedback: string;
  }>;
  /** What the students actually handed in (migration 20261022110000). */
  submissions?: Array<{
    assignment_id: string;
    student_id: string;
    submitted_at: string;
    note: string;
    file_path: string;
    file_name: string;
    file_size: number;
  }>;
}

type Profile = Record<string, unknown> | null | undefined;

async function request<T>(
  path: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  payload?: unknown,
  profile?: Profile,
): Promise<ClassroomResult<T>> {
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
    return { ok: false, code: 'NETWORK_ERROR', message: 'Server tak nahi pahunch paye.' };
  }

  const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  if (response.ok && body?.ok === true) {
    return { ok: true, data: body as T };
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
          : 'Request poori nahi hui. Dobara try karein.',
  };
}

/**
 * The demo's own classroom, built from the local school.
 *
 * A demo persona has no rows in the database (nothing is seeded any more), so
 * `/api/teacher/classroom` would answer 403/404 and the teacher portal would open
 * empty. The same rows the seeder used to write live in `demoLocalStore`, so the
 * screen shows a real register and real coursework — instantly, offline, and
 * without touching Supabase.
 */
export function demoTeacherClassroom(profile?: Profile): ServerClassroom | null {
  const id = String(profile?.id || '');
  if (!isDemoId(id)) return null;
  // Rows are stamped with the teacher's SCHOOL-CONNECT id (that is what the
  // server stores), so match either that or the profile id — never only one,
  // or a persona without a code would open an empty portal.
  //
  // `schoolConnectId` is resolved from the DEMO STORE when the caller's
  // profile object does not carry it: the portal screens build a minimal
  // `{ id, email, role }` profile, and without this lookup every SC-stamped
  // row (assignments, register days) failed the ownership filter — the demo
  // teacher's Assignments board said "No assignment yet" and the register
  // opened with 0 of 15 marked while 22 assignments and 2,036 register rows
  // sat in the school.
  const profileRow = (readDemoTable('profiles') || []).find((row) => String(row.id) === id);
  const scId = String(profile?.schoolConnectId || profileRow?.school_connect_id || '');
  const mine = new Set([scId, id].filter(Boolean));
  /**
   * THE OFFICE READS THE WHOLE CAMPUS.
   *
   * `/api/teacher/classroom` serves an `institution_admin` every row on campus
   * (`campusWide` in src/server/teacherClassroom.ts) — a principal does not
   * teach a batch, so filtering by their own id returned NOTHING. The demo
   * followed the teacher rule for every persona, so the Principal lens opened a
   * campus console with "No register recorded yet" on every attendance screen
   * while 2,925 register rows sat in the demo school. The office's own screens
   * are built on this payload, so the whole console looked empty.
   */
  const campusWide = String(profile?.role || '') === 'institution_admin';
  const matches = (row: Record<string, unknown>, column: string) =>
    campusWide || mine.has(String(row[column] || ''));
  const school = (readDemoTable('institution_profile') || [])[0];
  const schoolBatches = ((school?.batches as Array<Record<string, unknown>>) || []).map((batch) =>
    String(batch.id),
  );
  const batches = new Set<string>(campusWide ? schoolBatches : []);
  const attendance = (readDemoTable('teacher_attendance') || [])
    .filter((row) => matches(row, 'teacher_id'))
    .map((row) => {
      batches.add(String(row.batch_id));
      return {
        batch_id: String(row.batch_id),
        student_id: String(row.student_id),
        class_date: String(row.class_date),
        status: String(row.status) as AttendanceStatus,
      };
    });
  const assignments = (readDemoTable('teacher_assignments') || [])
    .filter((row) => matches(row, 'teacher_id'))
    .map((row) => {
      batches.add(String(row.batch_id));
      return {
        id: String(row.id),
        batch_id: String(row.batch_id),
        title: String(row.title || ''),
        subject: String(row.subject || ''),
        type: (row.type as string | null) ?? null,
        set_on: (row.set_on as string | null) ?? null,
        instructions: String(row.instructions || ''),
        due_date: (row.due_date as string | null) ?? null,
        criteria: (row.criteria as ServerClassroom['assignments'][number]['criteria']) || [],
        created_at: String(row.created_at || ''),
      };
    });
  const ids = new Set(assignments.map((row) => row.id));
  const marks = (readDemoTable('teacher_assignment_marks') || [])
    .filter((row) => ids.has(String(row.assignment_id)))
    .map((row) => ({
      assignment_id: String(row.assignment_id),
      student_id: String(row.student_id),
      status: String(row.status) as AssignmentStatus,
      marks: row.marks === null || row.marks === undefined ? null : Number(row.marks),
      feedback: String(row.feedback || ''),
    }));
  const submissions = (readDemoTable('teacher_assignment_submissions') || [])
    .filter((row) => ids.has(String(row.assignment_id)))
    .map((row) => ({
      assignment_id: String(row.assignment_id),
      student_id: String(row.student_id),
      submitted_at: String(row.submitted_at || ''),
      note: String(row.note || ''),
      file_path: String(row.file_path || ''),
      file_name: String(row.file_name || ''),
      file_size: Number(row.file_size) || 0,
    }));
  return { batches: [...batches], attendance, assignments, marks, submissions };
}

export async function fetchClassroom(profile?: Profile): Promise<ClassroomResult<ServerClassroom>> {
  // Demo: local, instant, and nothing written to the database.
  const local = demoTeacherClassroom(profile);
  if (local) return { ok: true, data: local };
  return request<ServerClassroom>('/api/teacher/classroom', 'GET', undefined, profile);
}

export function saveAttendanceDay(
  batchId: string,
  date: string,
  entries: Array<{ studentId: string; status: AttendanceStatus }>,
  profile?: Profile,
): Promise<ClassroomResult<{ saved: number }>> {
  if (isDemoId(String(profile?.id || ''))) {
    // The register is the visitor's sandbox: it stays for this session and is
    // never written to the database.
    writeDemoTable(
      'teacher_attendance',
      entries.map((entry) => ({
        id: `demo_local_att_${batchId}_${entry.studentId}_${date}`,
        teacher_id: String(profile?.schoolConnectId || ''),
        batch_id: batchId,
        student_id: entry.studentId,
        class_date: date,
        status: entry.status,
      })),
    );
    return Promise.resolve({ ok: true, data: { saved: entries.length } });
  }
  return request('/api/teacher/attendance', 'PUT', { batchId, date, entries }, profile);
}

export function createAssignmentOnServer(
  draft: {
    batchId: string;
    title: string;
    subject: string;
    /** Sent when the API supports it; ignored by older servers. */
    type?: AssignmentType;
    setOn?: string;
    instructions: string;
    dueDate: string;
    criteria: Array<{ id: string; label: string; maxMarks: number }>;
  },
  profile?: Profile,
): Promise<ClassroomResult<{ assignment: ServerClassroom['assignments'][number] }>> {
  return request('/api/teacher/assignments', 'POST', draft, profile);
}

export function deleteAssignmentOnServer(
  assignmentId: string,
  profile?: Profile,
): Promise<ClassroomResult<{ removed: string }>> {
  return request('/api/teacher/assignments/' + encodeURIComponent(assignmentId), 'DELETE', undefined, profile);
}

export function saveAssignmentMark(
  assignmentId: string,
  input: { studentId: string; status: AssignmentStatus; marks: number | null; feedback: string },
  profile?: Profile,
): Promise<ClassroomResult<{ marks: number | null }>> {
  return request(
    '/api/teacher/assignments/' + encodeURIComponent(assignmentId) + '/marks',
    'PUT',
    input,
    profile,
  );
}

/** Server snapshot → the shape the screens already use. */
export function toLocalAssignments(snapshot: ServerClassroom): Assignment[] {
  return snapshot.assignments.map((row) => {
    const records: Assignment['records'] = {};
    for (const mark of snapshot.marks) {
      if (mark.assignment_id !== row.id) continue;
      records[mark.student_id] = {
        status: mark.status,
        marks: mark.marks === null ? null : Number(mark.marks),
        feedback: mark.feedback || '',
      };
    }
    return {
      id: row.id,
      batchId: row.batch_id,
      title: row.title,
      subject: row.subject,
      type: assignmentTypeOf({
        title: row.title,
        type: (row.type || undefined) as AssignmentType | undefined,
      }),
      setOn: (row.set_on || row.created_at || '').slice(0, 10),
      instructions: row.instructions,
      dueDate: row.due_date || '',
      criteria: (row.criteria || []).map((criterion, index) => ({
        id: criterion.id || `crit-${index + 1}`,
        label: criterion.label,
        maxMarks: Number(criterion.maxMarks) || 0,
      })),
      records,
      createdAt: row.created_at,
    };
  });
}

/** Server attendance rows → `{ batchId: { date: { studentId: status } } }`. */
export function toLocalAttendance(
  snapshot: ServerClassroom,
): Record<string, Record<string, Record<string, AttendanceStatus>>> {
  const log: Record<string, Record<string, Record<string, AttendanceStatus>>> = {};
  for (const row of snapshot.attendance) {
    const batch = (log[row.batch_id] ||= {});
    const day = (batch[row.class_date] ||= {});
    day[row.student_id] = row.status;
  }
  return log;
}

/** A failure that means "no shared copy exists", not "your data was rejected". */
export const isOfflineOnly = (code?: string): boolean =>
  code === 'BACKEND_NOT_CONFIGURED' ||
  code === 'MIGRATION_MISSING' ||
  code === 'NETWORK_ERROR' ||
  code === 'UNAVAILABLE';

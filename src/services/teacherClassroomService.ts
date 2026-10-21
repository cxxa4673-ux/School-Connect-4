import { authorizedFetch, explainAuthFailure } from './serverAuth';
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

export function fetchClassroom(profile?: Profile): Promise<ClassroomResult<ServerClassroom>> {
  return request<ServerClassroom>('/api/teacher/classroom', 'GET', undefined, profile);
}

export function saveAttendanceDay(
  batchId: string,
  date: string,
  entries: Array<{ studentId: string; status: AttendanceStatus }>,
  profile?: Profile,
): Promise<ClassroomResult<{ saved: number }>> {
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

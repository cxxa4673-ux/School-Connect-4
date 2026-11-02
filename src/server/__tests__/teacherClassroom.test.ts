import { beforeEach, describe, expect, it, vi } from 'vitest';
import { registerTeacherClassroom } from '../teacherClassroom';

type Handler = (req: any, res: any) => unknown;

function fakeApp() {
  const routes = new Map<string, Handler>();
  const register = (verb: string) => (path: string, ...middleware: unknown[]) => {
    routes.set(`${verb} ${path}`, middleware[middleware.length - 1] as Handler);
  };
  return {
    app: {
      get: register('GET'),
      post: register('POST'),
      put: register('PUT'),
      delete: register('DELETE'),
    } as any,
    routes,
  };
}

function fakeRes() {
  const out: { status: number; body: any } = { status: 200, body: null };
  const res: any = {
    status: (status: number) => {
      out.status = status;
      return res;
    },
    json: (body: any) => {
      out.body = body;
      return res;
    },
  };
  return { res, out };
}

interface Seed {
  profiles?: Record<string, unknown>[];
  institution_profile?: Record<string, unknown>[];
  teacher_attendance?: Record<string, unknown>[];
  teacher_assignments?: Record<string, unknown>[];
  teacher_assignment_marks?: Record<string, unknown>[];
}

/**
 * Small Supabase-shaped fake: enough of the builder to exercise our routes,
 * including `.eq()`/`.in()` filtering so a scoping bug cannot pass unnoticed.
 */
function fakeDb(seed: Seed, failure: string | null = null) {
  const written: { table: string; rows: Record<string, unknown>[]; conflict?: string }[] = [];

  const from = (table: keyof Seed | string) => {
    const filters: Array<{ kind: 'eq' | 'in'; column: string; value: unknown }> = [];
    let payload: Record<string, unknown>[] = [];
    let conflict: string | undefined;
    let single = false;

    const rows = () => {
      const source = (seed[table as keyof Seed] || []) as Record<string, unknown>[];
      return source.filter((row) =>
        filters.every((filter) =>
          filter.kind === 'eq'
            ? row[filter.column] === filter.value
            : Array.isArray(filter.value) && filter.value.includes(row[filter.column]),
        ),
      );
    };

    const builder: any = {
      select: () => builder,
      insert: (input: Record<string, unknown> | Record<string, unknown>[]) => {
        payload = Array.isArray(input) ? input : [input];
        return builder;
      },
      upsert: (input: Record<string, unknown> | Record<string, unknown>[], options?: { onConflict?: string }) => {
        payload = Array.isArray(input) ? input : [input];
        conflict = options?.onConflict;
        written.push({ table: String(table), rows: payload, conflict });
        return Promise.resolve({ data: null, error: failure ? { message: failure } : null });
      },
      delete: () => builder,
      eq: (column: string, value: unknown) => {
        filters.push({ kind: 'eq', column, value });
        return builder;
      },
      in: (column: string, value: unknown[]) => {
        filters.push({ kind: 'in', column, value });
        return builder;
      },
      order: () => builder,
      limit: () => builder,
      single: () => {
        single = true;
        return builder;
      },
      maybeSingle: () => builder,
      then: (resolve: (value: unknown) => unknown) => {
        if (failure) return resolve({ data: null, error: { message: failure } });
        if (payload.length) {
          written.push({ table: String(table), rows: payload, conflict });
          const inserted = payload.map((row, index) => ({
            id: `${String(table)}-${index + 1}`,
            created_at: '2026-10-18T00:00:00.000Z',
            ...row,
          }));
          return resolve({ data: single ? inserted[0] : inserted, error: null });
        }
        const result = rows();
        return resolve({ data: single ? result[0] : result, error: null });
      },
    };
    return builder;
  };

  return { db: { from } as any, written };
}

const profile = {
  id: 'teacher-1',
  role: 'teacher',
  school_connect_id: 'SC-TCH-1',
  institution_id: 'SC-INST-1',
  institution_name: 'Aurora Academy',
};

const institution = {
  id: 'inst-1',
  name: 'Aurora Academy',
  school_connect_id: 'SC-INST-1',
  batches: [
    { id: 'b1', name: '12A Physics', teacherId: 'SC-TCH-1' },
    { id: 'b2', name: '12B Physics', teacherId: 'SC-TCH-OTHER' },
  ],
  enrolled_students: [
    { studentId: 'SC-1', studentName: 'Aarav', batchId: 'b1' },
    { studentId: 'SC-2', studentName: 'Zoya', batchId: 'b1' },
    { studentId: 'SC-9', studentName: 'Outsider', batchId: 'b2' },
  ],
};

async function invoke(
  verb: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  options: {
    body?: Record<string, unknown>;
    params?: Record<string, string>;
    db?: ReturnType<typeof fakeDb> | null;
    /** Sign in as somebody else (an institution admin, say). */
    profile?: Record<string, unknown>;
  } = {},
) {
  const { app, routes } = fakeApp();
  const acting = options.profile || profile;
  const database =
    options.db === undefined
      ? fakeDb({ profiles: [acting], institution_profile: [institution] })
      : options.db;
  registerTeacherClassroom(app, vi.fn(), vi.fn(), () => (database ? database.db : null));

  // Route keys keep their `:param` placeholders; resolve them against the
  // requested path and hand the captured values to the handler.
  const wanted = `${verb} ${path}`;
  let handler: Handler | undefined;
  const params: Record<string, string> = { ...(options.params || {}) };
  for (const [key, candidate] of routes.entries()) {
    const [routeVerb, routePath] = key.split(' ');
    if (routeVerb !== verb) continue;
    const pattern = new RegExp(
      '^' + routePath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/:[^/]+/g, '([^/]+)') + '$',
    );
    const match = pattern.exec(path);
    if (!match) continue;
    const names = (routePath.match(/:[^/]+/g) || []).map((token) => token.slice(1));
    names.forEach((name, index) => {
      params[name] = decodeURIComponent(match[index + 1]);
    });
    handler = candidate;
    break;
  }
  expect(handler, `no route for ${wanted}`).toBeTruthy();

  const req: any = {
    user: { id: acting.id, role: acting.role },
    body: options.body || {},
    params,
    query: {},
  };
  const { res, out } = fakeRes();
  await handler!(req, res);
  return { out, database };
}

describe('teacher classroom API — ownership', () => {
  it('refuses a register for a batch the caller does not teach', async () => {
    const { out, database } = await invoke('PUT', '/api/teacher/attendance', {
      body: { batchId: 'b2', date: '2026-10-17', entries: [{ studentId: 'SC-9', status: 'present' }] },
    });
    expect(out.status).toBe(403);
    expect(out.body.code).toBe('BATCH_NOT_YOURS');
    expect(database?.written).toHaveLength(0);
  });

  it('refuses a student who is not on the batch roster', async () => {
    const { out } = await invoke('PUT', '/api/teacher/attendance', {
      body: { batchId: 'b1', date: '2026-10-17', entries: [{ studentId: 'SC-9', status: 'present' }] },
    });
    expect(out.status).toBe(400);
    expect(out.body.code).toBe('STUDENT_NOT_ON_BATCH');
  });

  it('rejects a future date', async () => {
    const future = new Date();
    future.setDate(future.getDate() + 3);
    const { out } = await invoke('PUT', '/api/teacher/attendance', {
      body: {
        batchId: 'b1',
        date: future.toISOString().slice(0, 10),
        entries: [{ studentId: 'SC-1', status: 'present' }],
      },
    });
    expect(out.status).toBe(400);
    expect(out.body.code).toBe('BAD_DATE');
  });

  it('accepts "today" during the IST hours that UTC still calls yesterday', async () => {
    // 2026-10-21 19:00Z is 2026-10-22 00:30 in Kolkata. The register a teacher
    // opens at half past midnight is the 22nd; the old UTC comparison called it
    // a future date and refused to save the whole morning register.
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-10-21T19:00:00Z'));
      const { out } = await invoke('PUT', '/api/teacher/attendance', {
        body: {
          batchId: 'b1',
          date: '2026-10-22',
          entries: [{ studentId: 'SC-1', status: 'present' }],
        },
      });
      expect(out.status).toBe(200);
    } finally {
      vi.useRealTimers();
    }
  });

  it('still refuses tomorrow, one day past the IST date', async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-10-21T19:00:00Z')); // 00:30 IST on the 22nd
      const { out } = await invoke('PUT', '/api/teacher/attendance', {
        body: {
          batchId: 'b1',
          date: '2026-10-23',
          entries: [{ studentId: 'SC-1', status: 'present' }],
        },
      });
      expect(out.status).toBe(400);
      expect(out.body.code).toBe('BAD_DATE');
    } finally {
      vi.useRealTimers();
    }
  });

  it('saves a valid register with an upsert key that matches the migration', async () => {
    const { out, database } = await invoke('PUT', '/api/teacher/attendance', {
      body: {
        batchId: 'b1',
        date: '2026-10-17',
        entries: [
          { studentId: 'SC-1', status: 'present' },
          { studentId: 'SC-2', status: 'absent' },
          // duplicate must be collapsed, not written twice
          { studentId: 'SC-1', status: 'late' },
        ],
      },
    });
    expect(out.status).toBe(200);
    expect(out.body.saved).toBe(2);
    expect(database?.written[0].table).toBe('teacher_attendance');
    expect(database?.written[0].conflict).toBe('batch_id,student_id,class_date');
    expect(database?.written[0].rows).toHaveLength(2);
  });
});

describe('teacher classroom API — assignments', () => {
  /** A due date that is always in the future — the server defaults `setOn` to
   *  today, so a hard-coded date quietly becomes a 400 the day after it passes. */
  const futureDate = () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  it('creates an assignment scoped to the caller and clamps rubric marks', async () => {
    const { out, database } = await invoke('POST', '/api/teacher/assignments', {
      body: {
        batchId: 'b1',
        title: '  Kinematics set  ',
        subject: 'Physics',
        instructions: 'Show working',
        dueDate: futureDate(),
        criteria: [
          { label: 'Diagram', maxMarks: 500 },
          { label: 'Answer', maxMarks: 5 },
        ],
      },
    });
    expect(out.status).toBe(201);
    const row = database?.written[0].rows[0];
    expect(row?.teacher_id).toBe('teacher-1');
    expect(row?.title).toBe('Kinematics set');
    const criteria = row?.criteria as Array<{ maxMarks: number }>;
    expect(criteria[0].maxMarks).toBe(100); // capped
    expect(criteria[1].maxMarks).toBe(5);
  });

  it('stores the template’s Type and Set on instead of dropping them', async () => {
    const { out, database } = await invoke('POST', '/api/teacher/assignments', {
      body: {
        batchId: 'b1',
        title: 'Slide test',
        subject: 'Physics',
        type: 'Practical',
        setOn: '2026-10-13',
        dueDate: futureDate(),
        criteria: [{ label: 'Diagram', maxMarks: 5 }],
      },
    });
    expect(out.status).toBe(201);
    const row = database?.written[0].rows[0];
    expect(row?.type).toBe('Practical');
    expect(row?.set_on).toBe('2026-10-13');
  });

  it('falls back to Homework for an unknown type and refuses due before Set on', async () => {
    const accepted = await invoke('POST', '/api/teacher/assignments', {
      body: {
        batchId: 'b1',
        title: 'Reading',
        type: 'Project',
        setOn: '2026-10-14',
        dueDate: '2026-10-15',
        criteria: [{ label: 'A', maxMarks: 5 }],
      },
    });
    expect(accepted.out.status).toBe(201);
    expect(accepted.database?.written[0].rows[0]?.type).toBe('Homework');

    const refused = await invoke('POST', '/api/teacher/assignments', {
      body: {
        batchId: 'b1',
        title: 'Reading',
        setOn: '2026-10-14',
        dueDate: '2026-10-13',
        criteria: [{ label: 'A', maxMarks: 5 }],
      },
    });
    expect(refused.out.status).toBe(400);
    expect(refused.out.body.code).toBe('BAD_DUE_DATE');
    expect(refused.database?.written).toHaveLength(0);
  });

  it('refuses an assignment for another teacher’s batch', async () => {
    const { out } = await invoke('POST', '/api/teacher/assignments', {
      body: { batchId: 'b2', title: 'Nope', criteria: [{ label: 'A', maxMarks: 5 }] },
    });
    expect(out.status).toBe(403);
    expect(out.body.code).toBe('BATCH_NOT_YOURS');
  });

  it('refuses marks above the rubric total and stores the cap', async () => {
    const seeded = fakeDb({
      profiles: [profile],
      institution_profile: [institution],
      teacher_assignments: [
        {
          id: 'asg-1',
          teacher_id: 'teacher-1',
          batch_id: 'b1',
          criteria: [{ id: 'c1', label: 'Diagram', maxMarks: 5 }],
        },
      ],
    });
    const { out, database } = await invoke('PUT', '/api/teacher/assignments/asg-1/marks', {
      db: seeded,
      params: { assignmentId: 'asg-1' },
      body: { studentId: 'SC-1', status: 'graded', marks: 99, feedback: 'Good' },
    });
    expect(out.status).toBe(200);
    expect(out.body.marks).toBe(5);
    expect(database?.written[0].rows[0].marks).toBe(5);
  });

  it('never invents a 0 for a paper marked graded with an empty box', async () => {
    // The gradebook's status dropdown used to send marks: 0 the instant a teacher
    // chose "Graded", so the student's card showed "0/5" before any number was
    // typed. An absent mark must stay absent — the student view renders that as
    // "Graded" rather than a fail.
    const seeded = fakeDb({
      profiles: [profile],
      institution_profile: [institution],
      teacher_assignments: [
        { id: 'asg-1', teacher_id: 'teacher-1', batch_id: 'b1', criteria: [{ maxMarks: 5 }] },
      ],
    });
    const { out, database } = await invoke('PUT', '/api/teacher/assignments/asg-1/marks', {
      db: seeded,
      params: { assignmentId: 'asg-1' },
      body: { studentId: 'SC-1', status: 'graded', marks: null, feedback: '' },
    });
    expect(out.status).toBe(200);
    expect(out.body.marks).toBeNull();
    expect(database?.written[0].rows[0].marks).toBeNull();
  });

  it('does not cap a mark at 0 when the rubric has no criteria', async () => {
    const seeded = fakeDb({
      profiles: [profile],
      institution_profile: [institution],
      teacher_assignments: [{ id: 'asg-1', teacher_id: 'teacher-1', batch_id: 'b1', criteria: [] }],
    });
    const { out } = await invoke('PUT', '/api/teacher/assignments/asg-1/marks', {
      db: seeded,
      params: { assignmentId: 'asg-1' },
      body: { studentId: 'SC-1', status: 'graded', marks: 7, feedback: '' },
    });
    expect(out.status).toBe(200);
    expect(out.body.marks).toBe(7);
    expect(out.body.rubricTotal).toBe(0);
  });

  it('refuses a non-numeric mark instead of storing 0', async () => {
    const seeded = fakeDb({
      profiles: [profile],
      institution_profile: [institution],
      teacher_assignments: [
        { id: 'asg-1', teacher_id: 'teacher-1', batch_id: 'b1', criteria: [{ maxMarks: 5 }] },
      ],
    });
    const { out } = await invoke('PUT', '/api/teacher/assignments/asg-1/marks', {
      db: seeded,
      params: { assignmentId: 'asg-1' },
      body: { studentId: 'SC-1', status: 'graded', marks: 'eight', feedback: '' },
    });
    expect(out.status).toBe(400);
    expect(out.body.code).toBe('BAD_MARKS');
  });

  it('refuses a mark on somebody else’s assignment', async () => {
    const seeded = fakeDb({
      profiles: [profile],
      institution_profile: [institution],
      teacher_assignments: [
        { id: 'asg-x', teacher_id: 'teacher-2', batch_id: 'b1', criteria: [{ maxMarks: 5 }] },
      ],
    });
    const { out } = await invoke('PUT', '/api/teacher/assignments/asg-x/marks', {
      db: seeded,
      params: { assignmentId: 'asg-x' },
      body: { studentId: 'SC-1', status: 'graded', marks: 3 },
    });
    expect(out.status).toBe(404);
    expect(out.body.code).toBe('ASSIGNMENT_NOT_FOUND');
  });
});

describe('teacher classroom API — backend states', () => {
  it('answers 503 BACKEND_NOT_CONFIGURED when there is no database', async () => {
    const { out } = await invoke('GET', '/api/teacher/classroom', { db: null });
    expect(out.status).toBe(503);
    expect(out.body.code).toBe('BACKEND_NOT_CONFIGURED');
  });

  it('answers 503 MIGRATION_MISSING instead of pretending the data is empty', async () => {
    const { out } = await invoke('GET', '/api/teacher/classroom', {
      db: fakeDb({ profiles: [profile], institution_profile: [institution] }, 'relation "teacher_attendance" does not exist'),
    });
    expect(out.status).toBe(503);
    expect(out.body.code).toBe('MIGRATION_MISSING');
  });

  it('returns only the caller’s attendance and assignments', async () => {
    const seeded = fakeDb({
      profiles: [profile],
      institution_profile: [institution],
      teacher_attendance: [
        { teacher_id: 'teacher-1', batch_id: 'b1', student_id: 'SC-1', class_date: '2026-10-17', status: 'present' },
        { teacher_id: 'teacher-2', batch_id: 'b1', student_id: 'SC-2', class_date: '2026-10-17', status: 'absent' },
      ],
      teacher_assignments: [
        { id: 'asg-1', teacher_id: 'teacher-1', batch_id: 'b1', title: 'Mine', criteria: [] },
        { id: 'asg-2', teacher_id: 'teacher-2', batch_id: 'b1', title: 'Not mine', criteria: [] },
      ],
      teacher_assignment_marks: [
        { assignment_id: 'asg-1', student_id: 'SC-1', status: 'graded', marks: 4, feedback: '' },
      ],
    });
    const { out } = await invoke('GET', '/api/teacher/classroom', { db: seeded });
    expect(out.status).toBe(200);
    expect(out.body.attendance).toHaveLength(1);
    expect(out.body.attendance[0].student_id).toBe('SC-1');
    expect(out.body.assignments.map((row: any) => row.title)).toEqual(['Mine']);
    expect(out.body.marks).toHaveLength(1);
  });
});

/**
 * The office reads the campus; it does not write it.
 *
 * A principal opening the register used to see nothing at all — the GET filtered
 * on `teacher_id = caller`, and no row had ever been written by them. The fix
 * widens READING for `institution_admin` only; every write still goes through
 * `ownerOf`, so an admin cannot mark a register they never took.
 */
describe('institution admin — campus-wide read, unchanged write rules', () => {
  const principal = {
    id: 'admin-1',
    role: 'institution_admin',
    school_connect_id: 'SC-INS-1',
    institution_id: 'SC-INST-1',
    institution_name: 'Aurora Academy',
  };

  const seeded = () =>
    fakeDb({
      profiles: [principal],
      institution_profile: [institution],
      teacher_attendance: [
        { teacher_id: 'teacher-1', batch_id: 'b1', student_id: 'SC-1', class_date: '2026-10-17', status: 'present' },
        { teacher_id: 'teacher-2', batch_id: 'b2', student_id: 'SC-9', class_date: '2026-10-17', status: 'late' },
      ],
      teacher_assignments: [
        { id: 'asg-1', teacher_id: 'teacher-1', batch_id: 'b1', title: 'Physics set', criteria: [] },
        { id: 'asg-2', teacher_id: 'teacher-2', batch_id: 'b2', title: 'Maths set', criteria: [] },
      ],
      teacher_assignment_marks: [],
    });

  it('returns every register in the campus, whoever wrote it', async () => {
    const { out } = await invoke('GET', '/api/teacher/classroom', { db: seeded(), profile: principal });
    expect(out.status).toBe(200);
    expect(out.body.attendance.map((row: any) => row.batch_id).sort()).toEqual(['b1', 'b2']);
    expect(out.body.assignments.map((row: any) => row.title).sort()).toEqual(['Maths set', 'Physics set']);
  });

  it('still refuses to mark a register itself', async () => {
    const database = seeded();
    const { out } = await invoke('PUT', '/api/teacher/attendance', {
      db: database,
      profile: principal,
      body: { batchId: 'b1', date: '2026-10-18', entries: [{ studentId: 'SC-1', status: 'absent' }] },
    });
    expect(out.status).toBe(403);
    expect(database.written).toHaveLength(0);
  });
});

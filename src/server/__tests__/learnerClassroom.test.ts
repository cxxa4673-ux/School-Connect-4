import { describe, expect, it, vi } from 'vitest';
import { registerLearnerClassroom } from '../learnerClassroom';

/**
 * The learner endpoint is the one place a student's (and a parent's) own school
 * record is served. Its whole safety argument is "the learner comes from the
 * session" — so the tests below are mostly about what a request CANNOT name:
 * another batch, another child, another account's file.
 */

type Handler = (req: any, res: any) => unknown;

function fakeApp() {
  const routes = new Map<string, Handler>();
  const register = (verb: string) => (path: string, ...middleware: unknown[]) => {
    routes.set(`${verb} ${path}`, middleware[middleware.length - 1] as Handler);
  };
  return {
    app: { get: register('GET'), post: register('POST'), put: register('PUT'), delete: register('DELETE') } as any,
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

type Seed = Record<string, Record<string, unknown>[]>;

/** Supabase-shaped fake: filtering is real so a scoping bug cannot pass. */
function fakeDb(seed: Seed) {
  const written: Array<{ table: string; rows: Record<string, unknown>[]; conflict?: string }> = [];
  const deleted: Array<{ table: string; filters: Array<{ column: string; value: unknown }> }> = [];

  const from = (table: string) => {
    const filters: Array<{ column: string; value: unknown }> = [];
    let payload: Record<string, unknown>[] = [];
    let conflict: string | undefined;
    let mode: 'read' | 'upsert' | 'delete' = 'read';

    const rows = () =>
      (seed[table] || []).filter((row) => filters.every((filter) => row[filter.column] === filter.value));

    const builder: any = {
      select: () => builder,
      insert: (input: any) => {
        payload = Array.isArray(input) ? input : [input];
        mode = 'upsert';
        return builder;
      },
      upsert: (input: any, options?: { onConflict?: string }) => {
        payload = Array.isArray(input) ? input : [input];
        conflict = options?.onConflict;
        written.push({ table, rows: payload, conflict });
        return Promise.resolve({ data: null, error: null });
      },
      delete: () => {
        mode = 'delete';
        return builder;
      },
      eq: (column: string, value: unknown) => {
        filters.push({ column, value });
        return builder;
      },
      in: (column: string, value: unknown[]) => {
        filters.push({ column, value: value as unknown });
        return builder;
      },
      order: () => builder,
      limit: () => builder,
      single: () => builder,
      maybeSingle: () => builder,
      then: (resolve: (value: unknown) => unknown) => {
        if (mode === 'delete') {
          deleted.push({ table, filters: [...filters] });
          return resolve({ data: null, error: null });
        }
        if (payload.length) return resolve({ data: payload, error: null });
        const source = seed[table] || [];
        const result = source.filter((row) =>
          filters.every((filter) =>
            Array.isArray(filter.value)
              ? (filter.value as unknown[]).includes(row[filter.column])
              : row[filter.column] === filter.value,
          ),
        );
        return resolve({ data: result, error: null });
      },
    };
    return builder;
  };

  return { db: { from } as any, written, deleted };
}

const student = {
  id: 'uid-student',
  role: 'student',
  name: 'Aarav Sen',
  school_connect_id: 'SC-1',
  institution_id: 'SC-INST-1',
};

const parent = {
  id: 'uid-parent',
  role: 'parent',
  name: 'Meera Sen',
  school_connect_id: 'SC-P-1',
  institution_id: '',
  linked_child_ids: ['SC-1'],
};

const otherParent = { ...parent, id: 'uid-parent-2', linked_child_ids: ['SC-2'] };

const institution = {
  id: 'inst-1',
  name: 'Aurora Academy',
  school_connect_id: 'SC-INST-1',
  batches: [
    { id: 'b1', name: '12A Physics' },
    { id: 'b2', name: '12B Physics' },
  ],
  enrolled_students: [
    { studentId: 'SC-1', studentName: 'Aarav Sen', batchId: 'b1' },
    { studentId: 'SC-2', studentName: 'Zoya Khan', batchId: 'b2' },
  ],
};

const assignments = [
  {
    id: 'a1',
    batch_id: 'b1',
    title: 'Ohm’s law sums',
    subject: 'Physics',
    type: 'Homework',
    instructions: 'Q1–Q10',
    set_on: '2026-10-20',
    due_date: '2026-10-22',
    criteria: [{ id: 'c1', label: 'Method', maxMarks: 5 }],
    created_at: '2026-10-20T00:00:00.000Z',
  },
  {
    id: 'a2',
    batch_id: 'b2',
    title: 'Someone else’s work',
    subject: 'Physics',
    type: 'Homework',
    instructions: '',
    set_on: '2026-10-20',
    due_date: null,
    criteria: [],
    created_at: '2026-10-20T00:00:00.000Z',
  },
];

const slots = [
  {
    id: 's1',
    institution_id: 'SC-INST-1',
    batch_id: 'b1',
    day_of_week: 1,
    period_no: 1,
    subject: 'Physics',
    teacher_name: 'R. Nair',
    room: 'Lab 2',
    start_time: '09:00:00',
    end_time: '09:45:00',
  },
  {
    id: 's2',
    institution_id: 'SC-INST-1',
    batch_id: 'b2',
    day_of_week: 1,
    period_no: 1,
    subject: 'Chemistry',
    teacher_name: 'S. Bose',
    room: 'Lab 1',
    start_time: '09:00:00',
    end_time: '09:45:00',
  },
];

function baseSeed(): Seed {
  return {
    profiles: [student, parent, otherParent],
    institution_profile: [institution],
    teacher_attendance: [
      { batch_id: 'b1', student_id: 'SC-1', class_date: '2026-10-20', status: 'present' },
      { batch_id: 'b1', student_id: 'SC-1', class_date: '2026-10-19', status: 'late' },
      { batch_id: 'b1', student_id: 'SC-1', class_date: '2026-10-18', status: 'absent' },
      { batch_id: 'b2', student_id: 'SC-2', class_date: '2026-10-20', status: 'present' },
    ],
    teacher_assignments: assignments,
    teacher_assignment_marks: [],
    teacher_assignment_submissions: [],
    institution_timetable_slots: slots,
  };
}

async function invoke(
  verb: 'GET' | 'POST' | 'DELETE',
  path: string,
  options: { body?: Record<string, unknown>; params?: Record<string, string>; query?: Record<string, string>; as?: Record<string, unknown>; seed?: Seed } = {},
) {
  const { app, routes } = fakeApp();
  const acting = options.as || student;
  const database = fakeDb(options.seed || baseSeed());
  registerLearnerClassroom(app, vi.fn(), vi.fn(), () => database.db);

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
  expect(handler, `no route for ${verb} ${path}`).toBeTruthy();

  const req: any = {
    user: { id: acting.id, role: acting.role },
    body: options.body || {},
    params,
    query: options.query || {},
  };
  const { res, out } = fakeRes();
  await handler!(req, res);
  return { out, database };
}

describe('GET /api/learner/classroom', () => {
  it('answers a student with their own batch only', async () => {
    const { out } = await invoke('GET', '/api/learner/classroom');
    expect(out.status).toBe(200);
    expect(out.body.ok).toBe(true);
    expect(out.body.student).toEqual({ id: 'SC-1', name: 'Aarav Sen' });
    expect(out.body.batch).toEqual({ id: 'b1', name: '12A Physics' });
    expect(out.body.attendance).toHaveLength(3);
    expect(out.body.timetable.map((slot: any) => slot.id)).toEqual(['s1']);
    expect(out.body.assignments.map((row: any) => row.id)).toEqual(['a1']);
  });

  it('lets a parent read a linked child, and refuses an unlinked one', async () => {
    const linked = await invoke('GET', '/api/learner/classroom', { as: parent });
    expect(linked.out.status).toBe(200);
    expect(linked.out.body.student.id).toBe('SC-1');

    const unlinked = await invoke('GET', '/api/learner/classroom', {
      as: parent,
      query: { child: 'SC-2' },
    });
    expect(unlinked.out.status).toBe(403);
    expect(unlinked.out.body.code).toBe('CHILD_NOT_LINKED');
  });

  it('refuses staff — the console and the desk have their own reads', async () => {
    const { out } = await invoke('GET', '/api/learner/classroom', {
      as: { ...student, id: 'uid-admin', role: 'institution_admin', school_connect_id: 'SC-ADM' },
    });
    expect(out.status).toBe(403);
    expect(out.body.code).toBe('LEARNER_ONLY');
  });

  it('is a calm empty answer, not an error, for a learner outside any batch', async () => {
    const seed = baseSeed();
    seed.profiles = [{ ...student, institution_id: '' }];
    const { out } = await invoke('GET', '/api/learner/classroom', { seed });
    expect(out.status).toBe(200);
    expect(out.body.ok).toBe(true);
    expect(out.body.batch).toBeNull();
    expect(out.body.attendance).toEqual([]);
  });
});

describe('POST /api/learner/assignments/:id/submit', () => {
  it('records the note and the object path, and mirrors a submitted mark', async () => {
    const { out, database } = await invoke('POST', '/api/learner/assignments/a1/submit', {
      body: { note: 'Q1–Q8 done', filePath: 'uid-student/material/x.pdf', fileName: 'x.pdf', fileSize: 1200 },
    });
    expect(out.status).toBe(200);
    expect(out.body.ok).toBe(true);

    const submission = database.written.find((row) => row.table === 'teacher_assignment_submissions');
    expect(submission?.conflict).toBe('assignment_id,student_id');
    expect(submission?.rows[0]).toMatchObject({
      assignment_id: 'a1',
      student_id: 'SC-1',
      batch_id: 'b1',
      institution_id: 'SC-INST-1',
      note: 'Q1–Q8 done',
      file_path: 'uid-student/material/x.pdf',
    });

    const mark = database.written.find((row) => row.table === 'teacher_assignment_marks');
    expect(mark?.rows[0]).toMatchObject({ status: 'submitted', student_id: 'SC-1' });
  });

  it('refuses a parent, another batch, a foreign file and an empty submission', async () => {
    const asParent = await invoke('POST', '/api/learner/assignments/a1/submit', {
      as: parent,
      body: { note: 'I did it' },
    });
    expect(asParent.out.status).toBe(403);
    expect(asParent.out.body.code).toBe('STUDENT_ONLY');

    const wrongBatch = await invoke('POST', '/api/learner/assignments/a2/submit', {
      body: { note: 'x' },
    });
    expect(wrongBatch.out.status).toBe(403);
    expect(wrongBatch.out.body.code).toBe('NOT_YOUR_ASSIGNMENT');

    const foreign = await invoke('POST', '/api/learner/assignments/a1/submit', {
      body: { note: 'x', filePath: 'someone-else/material/x.pdf' },
    });
    expect(foreign.out.status).toBe(400);
    expect(foreign.out.body.code).toBe('BAD_FILE');

    const empty = await invoke('POST', '/api/learner/assignments/a1/submit', { body: {} });
    expect(empty.out.status).toBe(400);
    expect(empty.out.body.code).toBe('EMPTY_SUBMISSION');
  });

  it('does not overwrite a grade that already exists', async () => {
    const seed = baseSeed();
    seed.teacher_assignment_marks = [
      { assignment_id: 'a1', student_id: 'SC-1', status: 'graded', marks: 4, feedback: 'Good' },
    ];
    const { database } = await invoke('POST', '/api/learner/assignments/a1/submit', {
      seed,
      body: { note: 're-uploading' },
    });
    expect(database.written.some((row) => row.table === 'teacher_assignment_marks')).toBe(false);
  });
});

describe('DELETE /api/learner/assignments/:id/submission', () => {
  it('refuses to withdraw work that has already been graded', async () => {
    const seed = baseSeed();
    seed.teacher_assignment_submissions = [
      { assignment_id: 'a1', student_id: 'SC-1', file_path: '', note: 'x' },
    ];
    seed.teacher_assignment_marks = [
      { assignment_id: 'a1', student_id: 'SC-1', status: 'graded', marks: 5 },
    ];
    const { out, database } = await invoke('DELETE', '/api/learner/assignments/a1/submission', { seed });
    expect(out.status).toBe(403);
    expect(out.body.code).toBe('ALREADY_GRADED');
    expect(database.deleted).toHaveLength(0);
  });

  it('withdraws only the caller’s own row and puts the status back to pending', async () => {
    const seed = baseSeed();
    seed.teacher_assignment_submissions = [
      { assignment_id: 'a1', student_id: 'SC-1', file_path: '', note: 'x' },
    ];
    seed.teacher_assignment_marks = [
      { assignment_id: 'a1', student_id: 'SC-1', status: 'submitted', marks: null, feedback: '' },
    ];
    const { out, database } = await invoke('DELETE', '/api/learner/assignments/a1/submission', { seed });
    expect(out.status).toBe(200);
    const removed = database.deleted.find((row) => row.table === 'teacher_assignment_submissions');
    expect(removed?.filters).toEqual(
      expect.arrayContaining([
        { column: 'assignment_id', value: 'a1' },
        { column: 'student_id', value: 'SC-1' },
      ]),
    );
    const mark = database.written.find((row) => row.table === 'teacher_assignment_marks');
    expect(mark?.rows[0]).toMatchObject({ status: 'pending' });
  });
});

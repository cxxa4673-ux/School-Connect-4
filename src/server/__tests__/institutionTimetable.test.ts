import { describe, expect, it, vi } from 'vitest';
import { registerInstitutionTimetable } from '../institutionTimetable';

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

interface Seed {
  profiles?: Record<string, unknown>[];
  institution_profile?: Record<string, unknown>[];
  institution_timetable_slots?: Record<string, unknown>[];
}

/** Supabase-shaped fake with real `.eq()`/`.in()` filtering and an upsert log. */
function fakeDb(seed: Seed, failure: string | null = null) {
  const written: Array<{ table: string; rows: Record<string, unknown>[]; conflict?: string }> = [];
  const deleted: Array<{ table: string; filters: Array<{ column: string; value: unknown }> }> = [];

  const from = (table: keyof Seed | string) => {
    const filters: Array<{ column: string; value: unknown }> = [];
    let payload: Record<string, unknown>[] = [];
    let conflict: string | undefined;
    let verb: 'select' | 'upsert' | 'delete' = 'select';

    const rows = () =>
      ((seed[table as keyof Seed] || []) as Record<string, unknown>[]).filter((row) =>
        filters.every((filter) =>
          Array.isArray(filter.value)
            ? filter.value.includes(row[filter.column])
            : row[filter.column] === filter.value,
        ),
      );

    const builder: any = {
      select: () => builder,
      upsert: (input: Record<string, unknown> | Record<string, unknown>[], options?: { onConflict?: string }) => {
        verb = 'upsert';
        payload = Array.isArray(input) ? input : [input];
        conflict = options?.onConflict;
        return builder;
      },
      delete: () => {
        verb = 'delete';
        return builder;
      },
      eq: (column: string, value: unknown) => {
        filters.push({ column, value });
        return builder;
      },
      in: (column: string, value: unknown[]) => {
        filters.push({ column, value });
        return builder;
      },
      order: () => builder,
      limit: () => builder,
      then: (resolve: (value: unknown) => unknown) => {
        if (failure) return resolve({ data: null, error: { message: failure } });
        if (verb === 'upsert') {
          written.push({ table: String(table), rows: payload, conflict });
          const saved = payload.map((row) => ({ id: 'slot-1', ...row, created_at: '2026-10-22T00:00:00Z' }));
          return resolve({ data: saved, error: null });
        }
        if (verb === 'delete') {
          deleted.push({ table: String(table), filters: [...filters] });
          return resolve({ data: null, error: null });
        }
        return resolve({ data: rows(), error: null });
      },
    };
    return builder;
  };

  return { db: { from } as any, written, deleted };
}

const principal = {
  id: 'admin-1',
  role: 'institution_admin',
  school_connect_id: 'SC-INS-1',
  institution_id: 'SC-INS-1',
};

const teacher = {
  id: 'teacher-1',
  role: 'teacher',
  school_connect_id: 'SC-TCH-1',
  institution_id: 'SC-INS-1',
};

const institution = {
  // The row's id IS its owner's uid.
  id: 'admin-1',
  name: 'Harbourview Academy',
  school_connect_id: 'SC-INS-1',
  batches: [{ id: 'b1', name: 'Class 10 A' }],
};

const slot = {
  id: 'slot-1',
  institution_id: 'SC-INS-1',
  batch_id: 'b1',
  day_of_week: 1,
  period_no: 3,
  subject: 'Physics',
  teacher_id: 'SC-TCH-1',
  teacher_name: 'Neha Roy',
  room: '101',
  start_time: '10:30:00',
  end_time: '11:15:00',
};

async function invoke(
  verb: 'GET' | 'PUT' | 'DELETE',
  path: string,
  options: {
    body?: Record<string, unknown>;
    params?: Record<string, string>;
    query?: Record<string, string>;
    profile?: Record<string, unknown>;
    db?: ReturnType<typeof fakeDb> | null;
  } = {},
) {
  const { app, routes } = fakeApp();
  const acting = options.profile || principal;
  const database =
    options.db === undefined
      ? fakeDb({ profiles: [acting], institution_profile: [institution], institution_timetable_slots: [slot] })
      : options.db;
  registerInstitutionTimetable(app, vi.fn(), vi.fn(), () => (database ? database.db : null));

  const params: Record<string, string> = { ...(options.params || {}) };
  let handler: Handler | undefined;
  for (const [key, candidate] of routes.entries()) {
    const [routeVerb, routePath] = key.split(' ');
    if (routeVerb !== verb) continue;
    const pattern = new RegExp(
      '^' + routePath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/:[^/]+/g, '([^/]+)') + '$',
    );
    const match = pattern.exec(path);
    if (!match) continue;
    (routePath.match(/:[^/]+/g) || []).forEach((token, index) => {
      params[token.slice(1)] = decodeURIComponent(match[index + 1]);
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

describe('campus timetable API', () => {
  it('lists this campus’s slots for one batch', async () => {
    const { out } = await invoke('GET', '/api/institution/timetable', { query: { batchId: 'b1' } });
    expect(out.status).toBe(200);
    expect(out.body.slots).toHaveLength(1);
    expect(out.body.slots[0]).toMatchObject({
      id: 'slot-1',
      batchId: 'b1',
      dayOfWeek: 1,
      periodNo: 3,
      subject: 'Physics',
      teacherName: 'Neha Roy',
      startTime: '10:30',
    });
  });

  it('refuses a batch that is not on this campus', async () => {
    const { out } = await invoke('GET', '/api/institution/timetable', { query: { batchId: 'other-batch' } });
    expect(out.status).toBe(403);
    expect(out.body.code).toBe('FOREIGN_BATCH');
  });

  it('saves one slot, upserting on (batch, day, period)', async () => {
    const database = fakeDb({ profiles: [principal], institution_profile: [institution], institution_timetable_slots: [] });
    const { out } = await invoke('PUT', '/api/institution/timetable', {
      db: database,
      body: { batchId: 'b1', dayOfWeek: 2, periodNo: 4, subject: '  Maths  ', teacherId: 'SC-TCH-1', teacherName: 'Neha Roy', room: '102', startTime: '11:20', endTime: '12:05' },
    });
    expect(out.status).toBe(200);
    expect(out.body.slot).toMatchObject({ batchId: 'b1', dayOfWeek: 2, periodNo: 4, subject: 'Maths' });
    expect(database.written).toHaveLength(1);
    expect(database.written[0].conflict).toBe('batch_id,day_of_week,period_no');
    // The school is taken from the session, never from the body.
    expect(database.written[0].rows[0].institution_id).toBe('SC-INS-1');
  });

  it('rejects a period outside the grid', async () => {
    const { out } = await invoke('PUT', '/api/institution/timetable', {
      body: { batchId: 'b1', dayOfWeek: 1, periodNo: 13 },
    });
    expect(out.status).toBe(400);
    expect(out.body.code).toBe('BAD_SLOT');
  });

  it('refuses a slot with no subject', async () => {
    // A blank subject renders as an unreadable cell on every student's timetable.
    const { out } = await invoke('PUT', '/api/institution/timetable', {
      body: { batchId: 'b1', dayOfWeek: 1, periodNo: 1, subject: '   ' },
    });
    expect(out.status).toBe(400);
    expect(out.body.code).toBe('SUBJECT_REQUIRED');
  });

  it('refuses a period that ends before it starts', async () => {
    const { out } = await invoke('PUT', '/api/institution/timetable', {
      body: { batchId: 'b1', dayOfWeek: 1, periodNo: 1, subject: 'Physics', startTime: '12:05', endTime: '11:20' },
    });
    expect(out.status).toBe(400);
    expect(out.body.code).toBe('BAD_TIME');
  });

  it('accepts a period with no times at all (a slot can be ordered by number)', async () => {
    const database = fakeDb({ profiles: [principal], institution_profile: [institution], institution_timetable_slots: [] });
    const { out } = await invoke('PUT', '/api/institution/timetable', {
      db: database,
      body: { batchId: 'b1', dayOfWeek: 3, periodNo: 5, subject: 'Chemistry' },
    });
    expect(out.status).toBe(200);
    expect(database.written[0].rows[0].start_time).toBeNull();
  });

  it('refuses a slot on another campus’s batch', async () => {
    const { out } = await invoke('PUT', '/api/institution/timetable', {
      body: { batchId: 'b-other', dayOfWeek: 1, periodNo: 1, subject: 'Physics' },
    });
    expect(out.status).toBe(403);
    expect(out.body.code).toBe('FOREIGN_BATCH');
  });

  it('refuses an office account that only claims this campus on its own profile', async () => {
    const intruder = { ...principal, id: 'admin-9', school_connect_id: 'SC-INS-9' };
    const own = { ...institution, id: 'admin-9', school_connect_id: 'SC-INS-9', batches: [] };
    const database = fakeDb({ profiles: [intruder], institution_profile: [own, institution], institution_timetable_slots: [slot] });
    const body = { batchId: 'b1', dayOfWeek: 1, periodNo: 3, subject: 'Hacked' };
    expect((await invoke('GET', '/api/institution/timetable', { profile: intruder, db: database })).out.status).toBe(403);
    expect((await invoke('PUT', '/api/institution/timetable', { profile: intruder, db: database, body })).out.status).toBe(403);
    expect((await invoke('DELETE', '/api/institution/timetable/slot-1', { profile: intruder, db: database })).out.status).toBe(403);
    expect(database.written).toHaveLength(0);
    expect(database.deleted).toHaveLength(0);
  });

  it('knows a teacher from the faculty roster, not from their own profile', async () => {
    const seed = (enrolled_teachers: unknown[]) =>
      fakeDb({ profiles: [teacher], institution_profile: [{ ...institution, enrolled_teachers }], institution_timetable_slots: [slot] });
    const read = async (rows: unknown[]) => (await invoke('GET', '/api/institution/timetable', { profile: teacher, db: seed(rows) })).out.status;
    expect(await read([{ teacherId: 'SC-TCH-1' }])).toBe(200);
    expect(await read([])).toBe(403);
  });

  it('still opens for an owner linked the old way or not linked at all', async () => {
    for (const institution_id of ['inst_admin-1', '']) {
      const owner = { ...principal, institution_id };
      const db = fakeDb({ profiles: [owner], institution_profile: [institution], institution_timetable_slots: [slot] });
      expect((await invoke('GET', '/api/institution/timetable', { profile: owner, db })).out.body.slots).toHaveLength(1);
    }
  });

  it('refuses writes from a teacher', async () => {
    const database = fakeDb({ profiles: [teacher], institution_profile: [institution], institution_timetable_slots: [] });
    const { out } = await invoke('PUT', '/api/institution/timetable', {
      db: database,
      profile: teacher,
      body: { batchId: 'b1', dayOfWeek: 1, periodNo: 1, subject: 'Physics' },
    });
    expect(out.status).toBe(403);
    expect(database.written).toHaveLength(0);
  });

  it('deletes a slot with the campus filter as the guard', async () => {
    const database = fakeDb({ profiles: [principal], institution_profile: [institution], institution_timetable_slots: [slot] });
    const { out } = await invoke('DELETE', '/api/institution/timetable/slot-1', {
      db: database,
      params: { slotId: 'slot-1' },
    });
    expect(out.status).toBe(200);
    expect(database.deleted).toHaveLength(1);
    expect(database.deleted[0].filters).toEqual(
      expect.arrayContaining([
        { column: 'id', value: 'slot-1' },
        { column: 'institution_id', value: 'SC-INS-1' },
      ]),
    );
  });

  it('answers MIGRATION_MISSING instead of a 500 before the table exists', async () => {
    const database = fakeDb({ profiles: [principal], institution_profile: [institution] }, 'relation "public.institution_timetable_slots" does not exist');
    const { out } = await invoke('GET', '/api/institution/timetable', { db: database });
    expect(out.status).toBe(503);
    expect(out.body.code).toBe('MIGRATION_MISSING');
  });
});

import { describe, expect, it } from 'vitest';
import { registerCampusFamily } from '../campusFamily';
import { registerInstitutionTimetable } from '../institutionTimetable';
import { addDaysIso, dateInAppZone } from '../../lib/appDate';

/**
 * Who may see or change what on the school ↔ family desk. The fake database
 * filters, writes and deletes for real, so a missing scope check shows up as
 * another family's row in the answer.
 */
type Row = Record<string, any>;
type Seed = Record<string, Row[]>;

function fakeDb(seed: Seed, fail: Record<string, unknown> = {}) {
  let next = 0;
  const from = (table: string) => {
    const tests: Array<(row: Row) => boolean> = [];
    let mode: 'read' | 'insert' | 'upsert' | 'update' | 'delete' = 'read';
    let payload: Row[] = [];
    let conflict: string[] = [];
    let keep = false;
    const rows = () => (seed[table] = seed[table] || []);
    const run = () => {
      if (fail[table]) return { data: null, error: fail[table] };
      const hits = rows().filter((row) => tests.every((test) => test(row)));
      if (mode === 'insert') {
        const added = payload.map((row) => ({ id: `${table}-${(next += 1)}`, status: 'pending', created_at: `2026-12-23T00:00:0${next}Z`, done_at: null, ...row }));
        rows().push(...added);
        return { data: added, error: null };
      }
      if (mode === 'upsert') {
        for (const row of payload) {
          const old = rows().find((item) => conflict.every((column) => item[column] === row[column]));
          if (!old) rows().push({ ...row });
          else if (!keep) Object.assign(old, row);
        }
        return { data: payload, error: null };
      }
      if (mode === 'update') {
        if (payload[0].status === 'confirmed') {
          const clash = hits.some((hit) => rows().some((row) => row !== hit && row.status === 'confirmed' && ['teacher_id', 'meeting_date', 'meeting_time'].every((column) => row[column] === hit[column])));
          if (clash) return { data: null, error: { code: '23505', message: 'duplicate key' } };
        }
        hits.forEach((row) => Object.assign(row, payload[0]));
      }
      if (mode === 'delete') seed[table] = rows().filter((row) => !hits.includes(row));
      return { data: hits.map((row) => ({ ...row })), error: null };
    };
    const builder: any = {
      select: () => builder, order: () => builder, limit: () => builder,
      insert: (row: Row | Row[]) => ((mode = 'insert'), (payload = [row].flat()), builder),
      update: (row: Row) => ((mode = 'update'), (payload = [row]), builder),
      upsert: (row: Row | Row[], options: { onConflict: string; ignoreDuplicates?: boolean }) => (
        (mode = 'upsert'), (payload = [row].flat()), (conflict = options.onConflict.split(',')), (keep = Boolean(options.ignoreDuplicates)), builder
      ),
      delete: () => ((mode = 'delete'), builder),
      eq: (column: string, value: unknown) => (tests.push((row) => row[column] === value), builder),
      in: (column: string, values: unknown[]) => (tests.push((row) => values.includes(row[column])), builder),
      is: (column: string, value: unknown) => (tests.push((row) => (row[column] ?? null) === value), builder),
      gte: (column: string, value: string) => (tests.push((row) => row[column] >= value), builder),
      lte: (column: string, value: string) => (tests.push((row) => row[column] <= value), builder),
      then: (resolve: (value: unknown) => unknown, reject: (error: unknown) => unknown) => Promise.resolve().then(run).then(resolve, reject),
    };
    builder.then = builder.then.bind(builder);
    builder.catch = (handler: (error: unknown) => unknown) => Promise.resolve(builder).catch(handler);
    return builder;
  };
  return { from } as any;
}

const profile = (id: string, role: string, code: string, extra: Row = {}): Row => ({
  id, role, name: `Name ${id}`, school_connect_id: code, institution_id: '', linked_child_ids: [], institute_designation: null, ...extra,
});

const makeSeed = (): Seed => ({
  profiles: [
    profile('mum', 'parent', 'SC-P1', { linked_child_ids: ['sc-1'] }),
    profile('other-mum', 'parent', 'SC-P2', { linked_child_ids: ['SC-2'] }),
    profile('far-mum', 'parent', 'SC-P3', { linked_child_ids: ['SC-9'] }),
    profile('kid', 'student', 'SC-1', { institution_id: 'A' }),
    profile('kid2', 'student', 'SC-2', { institution_id: 'A' }),
    profile('far-kid', 'student', 'SC-9', { institution_id: 'B' }),
    profile('drifter', 'student', 'SC-7', { institution_id: 'A' }),
    profile('physics', 'teacher', 'SC-T1', { institution_id: 'A' }),
    profile('chem', 'teacher', 'SC-T2', { institution_id: 'A' }),
    profile('office', 'institution_admin', 'A-1', { institution_id: 'A' }),
    profile('coord', 'institution_admin', 'A-2', { institution_id: 'A', institute_designation: 'coordinator' }),
    profile('far-office', 'institution_admin', 'B-1', { institution_id: 'B' }),
  ],
  institution_profile: [
    {
      id: 'office', school_connect_id: 'A', name: 'Alpha', enrolled_teachers: [{ teacherId: 'A-2' }],
      batches: [
        { id: 'b1', name: '12A', teacherId: 'SC-T1', teacherName: 'Physics Sir' },
        { id: 'b2', name: '12B', teacherId: 'chem', teacherName: 'Chem Maam' },
      ],
      enrolled_students: [
        { studentId: 'SC-1', studentName: 'Kid One', batchId: 'b1' },
        { studentId: 'SC-2', studentName: 'Kid Two', batchId: 'b2' },
      ],
      student_fee_ledger: [
        { id: 'f1', studentId: 'SC-1', studentName: 'Kid One', kind: 'charge', amountInr: 5000, date: '2026-12-01', recordedAt: '2026-12-01T00:00:00Z', recordedBy: 'Clerk', note: 'asked for more time' },
        { id: 'f2', studentId: 'SC-2', studentName: 'Kid Two', kind: 'charge', amountInr: 9000, date: '2026-12-01', recordedAt: '2026-12-01T00:00:00Z', recordedBy: 'Clerk' },
      ],
    },
    {
      id: 'far-office', school_connect_id: 'B', name: 'Beta',
      batches: [{ id: 'z1', name: '9Z', teacherId: 'nobody', teacherName: 'Z' }],
      enrolled_students: [{ studentId: 'SC-9', studentName: 'Far Kid', batchId: 'z1' }],
    },
  ],
});

function desk(seed: Seed = makeSeed(), fail?: Record<string, unknown>) {
  const routes = new Map<string, (req: any, res: any) => unknown>();
  const add = (verb: string) => (path: string, ...handlers: any[]) => void routes.set(`${verb} ${path}`, handlers.at(-1));
  const app: any = { get: add('GET'), post: add('POST'), put: add('PUT'), delete: add('DELETE') };
  const db = fakeDb(seed, fail);
  registerCampusFamily(app, null, null, () => db);
  registerInstitutionTimetable(app, null, null, () => db);
  const as = async (id: string, route: string, body: Row = {}, params: Row = {}, query: Row = {}) => {
    const out: { status: number; body: any } = { status: 200, body: null };
    const res: any = { status: (value: number) => ((out.status = value), res), json: (value: any) => ((out.body = value), res) };
    await routes.get(route)!({ user: { id }, body, params, query }, res);
    return out;
  };
  return { as, seed };
}

const tomorrow = addDaysIso(dateInAppZone(), 1);
const leave = { fromDate: tomorrow, toDate: tomorrow, reason: 'medical', note: 'Fever' };
const meeting = { teacherId: 'physics', date: tomorrow, time: '10:00', mode: 'call', topic: 'Mocks' };

describe('notices', () => {
  const notice = (extra: Row = {}) => ({ audience: 'all', batchId: '', title: 'Holiday', body: 'Closed on Friday.', ...extra });

  it('reach only the audience, batch and campus they were written for', async () => {
    const { as } = desk();
    await as('office', 'POST /api/campus/notices', notice({ title: 'everyone' }));
    await as('office', 'POST /api/campus/notices', notice({ title: 'staff', audience: 'teachers' }));
    await as('office', 'POST /api/campus/notices', notice({ title: 'parents 12A', audience: 'parents', batchId: 'b1' }));
    const titles = async (id: string) => (await as(id, 'GET /api/campus/notices')).body.notices.map((row: Row) => row.title);
    expect(await titles('mum')).toEqual(['everyone', 'parents 12A']);
    expect(await titles('other-mum')).toEqual(['everyone']);
    expect(await titles('kid')).toEqual(['everyone']);
    expect(await titles('physics')).toEqual(['everyone', 'staff']);
    expect(await titles('far-mum')).toEqual([]);
    expect(await titles('drifter')).toEqual([]);
    expect(await titles('far-office')).toEqual([]);
  });

  it('are written and removed only by that campus office', async () => {
    const { as, seed } = desk();
    for (const id of ['mum', 'kid', 'physics']) expect((await as(id, 'POST /api/campus/notices', notice())).status).toBe(403);
    expect((await as('office', 'POST /api/campus/notices', notice({ batchId: 'z1' }))).body.code).toBe('FOREIGN_BATCH');
    const { id } = (await as('office', 'POST /api/campus/notices', notice())).body.notice;
    expect((await as('far-office', 'DELETE /api/campus/notices/:id', {}, { id })).status).toBe(404);
    expect(seed.campus_notices).toHaveLength(1);
    expect((await as('office', 'DELETE /api/campus/notices/:id', {}, { id })).status).toBe(200);
    expect(seed.campus_notices).toHaveLength(0);
  });
});

describe('staff who only claim a campus', () => {
  const reads = ['GET /api/campus/family-requests', 'GET /api/campus/guardian-contacts', 'GET /api/campus/remedial-packs'];

  it('get nothing by editing their own profile', async () => {
    const seed = makeSeed();
    for (const row of seed.profiles) if (row.id === 'far-office') row.institution_id = 'A';
    seed.profiles.push(profile('stranger', 'teacher', 'SC-T9', { institution_id: 'A' }));
    const { as } = desk(seed);
    for (const id of ['far-office', 'stranger']) {
      for (const route of [...reads, 'GET /api/campus/notices']) expect((await as(id, route)).body).toMatchObject({ ok: false, code: 'NOT_ON_STAFF' });
    }
    expect((await as('far-office', 'POST /api/campus/notices', { audience: 'all', title: 'x', body: 'Hello all' })).status).toBe(403);
    expect((await as('coord', 'GET /api/campus/guardian-contacts')).status).toBe(200);
  });

  it('get nothing by copying another campus’s code onto their own row', async () => {
    const seed = makeSeed();
    seed.profiles.find((row) => row.id === 'office')!.school_connect_id = 'A';
    seed.profiles.find((row) => row.id === 'far-office')!.institution_id = 'A';
    seed.institution_profile[1].school_connect_id = 'A';
    seed.institution_profile.reverse();
    const { as } = desk(seed);
    for (const route of reads) expect((await as('far-office', route)).body.code).toBe('NOT_ON_STAFF');
    expect((await as('office', reads[0])).status).toBe(200);
    expect((await as('mum', 'GET /api/parent/desk')).body.fees).toHaveLength(1);
  });
});

describe('the parent desk', () => {
  it('shows one linked child, without the office note or staff name', async () => {
    const { as } = desk();
    const { body } = await as('mum', 'GET /api/parent/desk', {}, {}, { child: 'SC-1' });
    expect(body.fees).toEqual([{ id: 'f1', kind: 'charge', amountInr: 5000, date: '2026-12-01' }]);
    expect(body.teachers).toEqual([{ id: 'physics', name: 'Physics Sir', subject: '' }]);
    expect((await as('mum', 'GET /api/parent/desk', {}, {}, { child: 'SC-2' })).body.code).toBe('CHILD_NOT_LINKED');
    expect((await as('kid', 'GET /api/parent/desk')).status).toBe(403);
  });

  it('takes a leave note for the linked child only, once per day', async () => {
    const { as, seed } = desk();
    expect((await as('mum', 'POST /api/parent/leave-notes', { child: 'SC-2', ...leave })).status).toBe(403);
    expect((await as('kid', 'POST /api/parent/leave-notes', { child: 'SC-1', ...leave })).status).toBe(403);
    expect((await as('mum', 'POST /api/parent/leave-notes', { child: 'SC-1', ...leave })).status).toBe(200);
    expect(seed.leave_notes[0]).toMatchObject({ institution_id: 'A', batch_id: 'b1', student_id: 'SC-1', parent_id: 'mum' });
    expect((await as('mum', 'POST /api/parent/leave-notes', { child: 'SC-1', ...leave })).body.code).toBe('LEAVE_EXISTS');
  });

  it('books only a teacher of the child’s batch', async () => {
    const { as } = desk();
    expect((await as('mum', 'POST /api/parent/meetings', { child: 'SC-1', ...meeting, teacherId: 'chem' })).body.code).toBe('NOT_THEIR_TEACHER');
    expect((await as('mum', 'POST /api/parent/meetings', { child: 'SC-1', ...meeting })).status).toBe(200);
    expect((await as('mum', 'POST /api/parent/meetings', { child: 'SC-1', ...meeting, time: '11:00' })).body.code).toBe('MEETING_WAITING');
  });

  it('lets nobody else withdraw or cancel', async () => {
    const { as, seed } = desk();
    await as('mum', 'POST /api/parent/leave-notes', { child: 'SC-1', ...leave });
    await as('mum', 'POST /api/parent/meetings', { child: 'SC-1', ...meeting });
    const [note, ask] = [seed.leave_notes[0].id, seed.ptm_requests[0].id];
    expect((await as('other-mum', 'DELETE /api/parent/leave-notes/:id', {}, { id: note })).status).toBe(409);
    expect((await as('other-mum', 'DELETE /api/parent/meetings/:id', {}, { id: ask })).status).toBe(409);
    expect(seed.leave_notes).toHaveLength(1);
    expect(seed.ptm_requests[0].status).toBe('pending');
  });
});

describe('answers from the school', () => {
  const asked = async () => {
    const kit = desk();
    await kit.as('mum', 'POST /api/parent/leave-notes', { child: 'SC-1', ...leave });
    await kit.as('mum', 'POST /api/parent/meetings', { child: 'SC-1', ...meeting });
    return { ...kit, note: kit.seed.leave_notes[0].id, ask: kit.seed.ptm_requests[0].id };
  };

  it('come from that batch’s teacher or the office, never a neighbour', async () => {
    const { as, note, ask, seed } = await asked();
    expect((await as('chem', 'GET /api/campus/family-requests')).body).toMatchObject({ leaveNotes: [], meetings: [] });
    expect((await as('far-office', 'GET /api/campus/family-requests')).body).toMatchObject({ leaveNotes: [], meetings: [] });
    expect((await as('mum', 'GET /api/campus/family-requests')).status).toBe(403);
    for (const id of ['chem', 'far-office']) {
      expect((await as(id, 'PUT /api/campus/leave-notes/:id', { status: 'approved' }, { id: note })).status).toBe(404);
      expect((await as(id, 'PUT /api/campus/meetings/:id', { status: 'confirmed' }, { id: ask })).status).toBe(404);
    }
    expect(seed.leave_notes[0].status).toBe('pending');
    expect((await as('physics', 'PUT /api/campus/leave-notes/:id', { status: 'approved', reply: 'Get well' }, { id: note })).body.leaveNote).toMatchObject({ status: 'approved', reply: 'Get well', decidedBy: 'Name physics' });
    expect((await as('physics', 'PUT /api/campus/meetings/:id', { status: 'confirmed' }, { id: ask })).status).toBe(200);
    expect((await as('mum', 'DELETE /api/parent/leave-notes/:id', {}, { id: note })).body.code).toBe('ALREADY_ANSWERED');
  });

  it('cannot confirm two meetings in one slot, or reopen a cancelled one', async () => {
    const { as, ask, seed } = await asked();
    seed.ptm_requests.push({ ...seed.ptm_requests[0], id: 'second', status: 'confirmed' });
    expect((await as('physics', 'PUT /api/campus/meetings/:id', { status: 'confirmed' }, { id: ask })).body.code).toBe('SLOT_TAKEN');
    await as('mum', 'DELETE /api/parent/meetings/:id', {}, { id: ask });
    expect((await as('physics', 'PUT /api/campus/meetings/:id', { status: 'confirmed' }, { id: ask })).status).toBe(404);
  });
});

describe('guardian numbers', () => {
  it('are saved by the office and read per batch', async () => {
    const { as } = desk();
    const save = (id: string, body: Row) => as(id, 'PUT /api/campus/guardian-contacts', body);
    expect((await save('physics', { studentId: 'SC-1', phone: '9876543210' })).status).toBe(403);
    expect((await save('office', { studentId: 'SC-9', phone: '9876543210' })).body.code).toBe('NOT_ENROLLED');
    expect((await save('office', { studentId: 'SC-1', phone: '12' })).body.code).toBe('BAD_PHONE');
    expect((await save('office', { studentId: 'sc-1', guardianName: 'Mum', phone: '98765 43210' })).body.contact).toEqual({ studentId: 'SC-1', guardianName: 'Mum', phone: '919876543210' });
    await save('office', { studentId: 'SC-2', phone: '9876543211' });
    const read = async (id: string) => (await as(id, 'GET /api/campus/guardian-contacts')).body.contacts?.map((row: Row) => row.studentId);
    expect(await read('physics')).toEqual(['SC-1']);
    expect(await read('chem')).toEqual(['SC-2']);
    expect(await read('far-office')).toEqual([]);
    expect(await read('mum')).toBeUndefined();
    await save('office', { studentId: 'SC-1', phone: '' });
    expect(await read('office')).toEqual(['SC-2']);
  });
});

describe('remedial packs and mistake reasons', () => {
  const pack = { studentId: 'SC-1', subject: 'Physics', chapter: 'Optics', questionTarget: 10, includeFormulas: true, shareWithParent: false, note: '' };

  it('are set by the student’s own teacher and closed by that student', async () => {
    const { as, seed } = desk();
    for (const id of ['chem', 'office', 'far-office', 'mum']) expect((await as(id, 'POST /api/campus/remedial-packs', pack)).status).toBe(403);
    const { id } = (await as('physics', 'POST /api/campus/remedial-packs', pack)).body.pack;
    expect((await as('physics', 'POST /api/campus/remedial-packs', pack)).body.code).toBe('PACK_OPEN');
    expect((await as('chem', 'GET /api/campus/remedial-packs')).body.packs).toEqual([]);
    expect((await as('kid2', 'GET /api/learner/remedial-packs')).body.packs).toEqual([]);
    expect((await as('kid2', 'PUT /api/learner/remedial-packs/:id', { done: true }, { id })).status).toBe(404);
    expect((await as('kid', 'PUT /api/learner/remedial-packs/:id', { done: true }, { id })).body.pack.doneAt).toBeTruthy();
    expect((await as('mum', 'GET /api/parent/desk')).body.remedial).toEqual([]);
    seed.remedial_packs[0].share_with_parent = true;
    expect((await as('mum', 'GET /api/parent/desk')).body.remedial).toHaveLength(1);
    expect((await as('chem', 'DELETE /api/campus/remedial-packs/:id', {}, { id })).status).toBe(404);
  });

  it('keep each student’s reasons to themselves', async () => {
    const { as } = desk();
    const put = (id: string, reason: unknown) => as(id, 'PUT /api/learner/mistake-reasons', { questionId: 'q 1/a', reason });
    expect((await put('kid', 'lazy')).status).toBe(400);
    expect((await put('mum', 'concept')).status).toBe(403);
    await put('kid', 'concept');
    expect((await as('kid', 'GET /api/learner/mistake-reasons')).body.reasons).toEqual({ 'q 1/a': 'concept' });
    expect((await as('kid2', 'GET /api/learner/mistake-reasons')).body.reasons).toEqual({});
    await put('kid', null);
    expect((await as('kid', 'GET /api/learner/mistake-reasons')).body.reasons).toEqual({});
  });
});

describe('copying a timetable day', () => {
  const slot = (day: number, period: number, subject: string) => ({ id: `${day}-${period}`, institution_id: 'A', batch_id: 'b1', day_of_week: day, period_no: period, subject });
  it('fills empty periods, keeps the rest, and stays on its campus', async () => {
    const seed = { ...makeSeed(), institution_timetable_slots: [slot(1, 1, 'Physics'), slot(1, 2, 'Maths'), slot(2, 2, 'English')] };
    const { as } = desk(seed);
    const copy = (id: string, body: Row = {}) => as(id, 'POST /api/institution/timetable/copy-day', { batchId: 'b1', fromDay: 1, toDay: 2, ...body });
    expect((await copy('physics')).status).toBe(403);
    expect((await copy('far-office')).body.code).toBe('FOREIGN_BATCH');
    expect((await copy('office', { toDay: 1 })).body.code).toBe('BAD_DAY');
    expect((await copy('office')).body).toMatchObject({ copied: 1, kept: 1 });
    const tuesday = seed.institution_timetable_slots.filter((row) => row.day_of_week === 2).map((row) => `${row.period_no} ${row.subject}`).sort();
    expect(tuesday).toEqual(['1 Physics', '2 English']);
    expect((await copy('office', { fromDay: 5 })).body.code).toBe('EMPTY_DAY');
  });
});

it('reports a missing migration and a failed read instead of an empty desk', async () => {
  expect((await desk(makeSeed(), { campus_notices: { message: 'relation "campus_notices" does not exist' } }).as('kid', 'GET /api/campus/notices')).body.code).toBe('MIGRATION_MISSING');
  expect((await desk(makeSeed(), { leave_notes: { message: 'timeout' } }).as('mum', 'GET /api/parent/desk')).status).toBe(500);
});

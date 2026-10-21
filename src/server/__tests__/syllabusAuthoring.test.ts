/**
 * Syllabus authoring routes — "teacher/admin kisi bhi class/exam ka syllabus
 * add kar sake".
 *
 * Three separate things used to make the Publish button a lie:
 *   1. the write never left the browser (local state + localStorage only);
 *   2. RLS on `syllabus_chapters` accepts only teacher/institution_admin
 *      profiles — the platform owner is identified by EMAIL, so the owner's own
 *      account was refused while the console said "published";
 *   3. the payload carried `exams`, a column no migration ever created, so
 *      PostgREST rejected the WHOLE row (migration 047 adds it).
 */
import { describe, expect, it, vi } from 'vitest';
import { normalizeChapterPayload, registerSyllabusAuthoring } from '../syllabusAuthoring';

type Handler = (req: any, res: any) => unknown;

function fakeApp() {
  const routes = new Map<string, Handler>();
  const register = (verb: string) => (p: string, ..._mw: unknown[]) => {
    routes.set(`${verb} ${p}`, _mw[_mw.length - 1] as Handler);
  };
  return {
    app: { get: register('GET'), post: register('POST'), put: register('PUT'), delete: register('DELETE') } as any,
    routes,
  };
}

function fakeRes() {
  const out: { status: number; body: any } = { status: 200, body: null };
  const res: any = {
    status: (s: number) => { out.status = s; return res; },
    json: (b: any) => { out.body = b; return res; },
  };
  return { res, out };
}

function fakeDb(
  role = 'student',
  opts: {
    institutionId?: string;
    /** A syllabus row already stored under the id being written. */
    existingChapter?: { id: string; institution_id: string | null } | null;
  } = {},
) {
  const writes: { table: string; op: string; payload?: any; id?: string }[] = [];
  const from = (table: string) => {
    const builder: any = {
      _filters: [] as [string, unknown][],
      select: () => builder,
      eq: (col: string, value: unknown) => { builder._filters.push([col, value]); return builder; },
      limit: () => builder,
      maybeSingle: () =>
        Promise.resolve({
          data:
            table === 'profiles'
              ? { id: 'u1', role, institution_id: opts.institutionId ?? null }
              : table === 'syllabus_chapters'
                ? (opts.existingChapter ?? null)
                : null,
          error: null,
        }),
      upsert: (payload: any) => {
        writes.push({ table, op: 'upsert', payload });
        return Promise.resolve({ data: null, error: null });
      },
      delete: () => { builder._deleting = true; return builder; },
      contains: () => builder,
      then: (resolve: (v: unknown) => void) => {
        if (builder._deleting) {
          const idFilter = (builder._filters as [string, unknown][]).find(([c]) => c === 'id');
          writes.push({ table, op: 'delete', id: String(idFilter?.[1] ?? '') });
          return resolve({ data: null, error: null });
        }
        return resolve({ data: [], error: null });
      },
    };
    return builder;
  };
  return { db: { from } as any, writes };
}

async function call(
  body: Record<string, unknown>,
  opts: {
    isPlatformAdmin?: boolean;
    role?: string;
    email?: string;
    institutionId?: string;
    existingChapter?: { id: string; institution_id: string | null } | null;
  } = {},
) {
  const { app, routes } = fakeApp();
  const { db, writes } = fakeDb(opts.role ?? 'student', opts);
  registerSyllabusAuthoring(app, vi.fn(), vi.fn(), () => db, () => opts.isPlatformAdmin === true);
  const handler = routes.get('POST /api/syllabus/chapters')!;
  const { res, out } = fakeRes();
  await handler(
    { user: { id: 'u1', email: opts.email ?? 'someone@example.com' }, body, query: {}, params: {} },
    res,
  );
  return { out, writes };
}

const chapter = {
  id: 'ch_bio_cell',
  subject: 'Biology',
  name: 'Cell: The Unit of Life',
  standardClass: 'Class 9',
  targetExam: 'Boards',
  topics: [{ id: 't1', name: 'Prokaryotic Cells' }, { id: 't2', name: 'Eukaryotic Cells' }],
};

describe('normalizeChapterPayload', () => {
  it('keeps the class and exam a chapter was authored for', () => {
    const parsed = normalizeChapterPayload(chapter);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.row.standard_class).toBe('Class 9');
    expect(parsed.row.exams).toEqual(['Boards']);
    expect(parsed.row.target_exam).toBe('Boards');
  });

  it('accepts a chapter aimed at several exams', () => {
    const parsed = normalizeChapterPayload({ ...chapter, exams: ['JEE Main', 'WBJEE', 'Boards'] });
    expect(parsed.ok && parsed.row.exams).toEqual(['JEE Main', 'WBJEE', 'Boards']);
  });

  it('accepts Science subject for Class 6–10 chapters', () => {
    const parsed = normalizeChapterPayload({
      ...chapter,
      subject: 'Science',
      standardClass: 'Class 10',
      targetExam: 'CBSE Class 10',
    });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.row.subject).toBe('Science');
      expect(parsed.row.standard_class).toBe('Class 10');
    }
  });

  it('never marks a published topic as completed (that is the student\'s own progress)', () => {
    const parsed = normalizeChapterPayload({
      ...chapter,
      topics: [{ id: 't1', name: 'Prokaryotic Cells', completed: true }],
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    // The AUTHOR's tick is ignored; the student's own record decides this.
    expect(parsed.row.topics[0].completed).toBe(false);
  });

  it('keeps each topic\'s in/reduced/out syllabus status (Add Chapter ka pill)', () => {
    const parsed = normalizeChapterPayload({
      ...chapter,
      topics: [
        { id: 't1', name: 'Prokaryotic Cells', syllabusStatus: 'reduced' },
        { id: 't2', name: 'Eukaryotic Cells', syllabusStatus: 'out' },
        { id: 't3', name: 'Cell Theory' },
        { id: 't4', name: 'Cell Wall', syllabusStatus: 'nonsense' },
      ],
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.row.topics.map((t) => t.syllabusStatus)).toEqual(['reduced', 'out', 'in', 'in']);
  });

  it('rejects a chapter with no name, no class, or no topics', () => {
    expect(normalizeChapterPayload({ ...chapter, name: '  ' }).ok).toBe(false);
    expect(normalizeChapterPayload({ ...chapter, standardClass: '' }).ok).toBe(false);
    expect(normalizeChapterPayload({ ...chapter, topics: [] }).ok).toBe(false);
    expect(normalizeChapterPayload({ ...chapter, subject: 'Economics' }).ok).toBe(false);
  });
});

describe('POST /api/syllabus/chapters — who may publish', () => {
  it('lets a teacher publish for any class + exam', async () => {
    const { out, writes } = await call({ action: 'publish', chapter }, { role: 'teacher' });
    expect(out.body.ok).toBe(true);
    expect(writes[0]).toMatchObject({ table: 'syllabus_chapters', op: 'upsert' });
    expect(writes[0].payload.standard_class).toBe('Class 9');
  });

  it('lets an institution admin publish', async () => {
    const { out } = await call({ action: 'publish', chapter }, { role: 'institution_admin' });
    expect(out.body.ok).toBe(true);
  });

  it('lets the platform owner publish even though their profile role is not staff', async () => {
    const { out } = await call({ action: 'publish', chapter }, { isPlatformAdmin: true, role: 'student' });
    expect(out.body.ok).toBe(true);
    expect(out.body.message).toMatch(/Class 9/);
  });

  it('refuses a student with an actionable message', async () => {
    const { out, writes } = await call({ action: 'publish', chapter }, { role: 'student' });
    expect(out.status).toBe(403);
    expect(out.body.code).toBe('NOT_STAFF');
    expect(out.body.message).toMatch(/teacher|institution admin/i);
    expect(writes).toHaveLength(0);
  });

  it('stamps the publisher school on the row (never trusts a client field)', async () => {
    const { out, writes } = await call(
      { action: 'publish', chapter: { ...chapter, institutionId: 'ins_someone_else' } },
      { role: 'teacher', institutionId: 'ins_mine' },
    );
    expect(out.body.ok).toBe(true);
    // The payload said `ins_someone_else`; the server writes the caller's own.
    expect(writes[0].payload.institution_id).toBe('ins_mine');
  });

  it('writes a NULL owner only for the platform owner', async () => {
    const { writes } = await call(
      { action: 'publish', chapter: { ...chapter, institutionId: 'ins_mine' } },
      { isPlatformAdmin: true, role: 'student', institutionId: 'ins_mine' },
    );
    expect(writes[0].payload.institution_id).toBeNull();
  });

  it("refuses to overwrite another school's chapter", async () => {
    const { out, writes } = await call(
      { action: 'publish', chapter },
      {
        role: 'teacher',
        institutionId: 'ins_b',
        existingChapter: { id: 'ch_bio_cell', institution_id: 'ins_a' },
      },
    );
    expect(out.status).toBe(403);
    expect(out.body.code).toBe('NOT_YOURS');
    expect(writes).toHaveLength(0);
  });

  it('lets a school update its own copy', async () => {
    const { out } = await call(
      { action: 'publish', chapter },
      {
        role: 'institution_admin',
        institutionId: 'ins_a',
        existingChapter: { id: 'ch_bio_cell', institution_id: 'ins_a' },
      },
    );
    expect(out.body.ok).toBe(true);
  });

  it("refuses to delete another school's chapter", async () => {
    const { out, writes } = await call(
      { action: 'remove', id: 'ch_bio_cell' },
      {
        role: 'teacher',
        institutionId: 'ins_b',
        existingChapter: { id: 'ch_bio_cell', institution_id: 'ins_a' },
      },
    );
    expect(out.status).toBe(403);
    expect(writes.find((w) => w.op === 'delete')).toBeUndefined();
  });

  it('deletes a chapter by id on remove', async () => {
    const { out, writes } = await call({ action: 'remove', id: 'ch_bio_cell' }, { role: 'teacher' });
    expect(out.body.ok).toBe(true);
    expect(writes.find((w) => w.op === 'delete')).toMatchObject({ table: 'syllabus_chapters', id: 'ch_bio_cell' });
  });
});

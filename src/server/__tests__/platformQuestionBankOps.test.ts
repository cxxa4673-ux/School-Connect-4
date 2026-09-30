/**
 * Platform-admin question bank WRITE paths.
 *
 * The console could add questions but not run a real PYQ product on them:
 *
 *  1. the import route never wrote `shift_or_set`, so "2025 Jan 22 Shift 1"
 *     was lost and shift-wise papers were impossible;
 *  2. it forced `question_type: 'mcq'` — not one of the three shapes the app
 *     understands — so every JEE Section-B numerical lost its answer;
 *  3. ids were `Date.now() + Math.random()`, so re-importing the same file
 *     doubled the bank instead of correcting it;
 *  4. the answer key could not be edited at all, and a withdraw could not be
 *     undone;
 *  5. bulk delete was all-or-nothing (`confirm=PURGE`, hard, no filter).
 *
 * These cases pin each of those fixes.
 */
import { describe, expect, it, vi } from 'vitest';
import { registerPlatformContent } from '../platformContent';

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

/** In-memory PostgREST double: enough of the chain for these routes. */
function memoryDb(seed: Record<string, unknown>[] = []) {
  const tables: Record<string, Record<string, unknown>[]> = { questions: [...seed], tests: [] };
  const calls: string[] = [];

  const from = (table: string) => {
    let rows = () => tables[table] || (tables[table] = []);
    const filters: Array<(r: Record<string, unknown>) => boolean> = [];
    let op: 'select' | 'update' | 'delete' | 'insert' | 'upsert' = 'select';
    let payload: any = null;
    let single = false;

    const run = () => {
      const all = rows();
      if (op === 'insert' || op === 'upsert') {
        const items: Record<string, unknown>[] = Array.isArray(payload) ? payload : [payload];
        items.forEach((item) => {
          const i = all.findIndex((r) => r.id === item.id);
          if (i >= 0 && op === 'upsert') all[i] = { ...all[i], ...item };
          else if (i >= 0) return;
          else all.push({ ...item });
        });
        return { data: items, error: null, count: items.length };
      }
      const matched = all.filter((r) => filters.every((f) => f(r)));
      if (op === 'update') {
        matched.forEach((r) => Object.assign(r, payload));
        return { data: matched, error: null, count: matched.length };
      }
      if (op === 'delete') {
        tables[table] = all.filter((r) => !matched.includes(r));
        rows = () => tables[table];
        return { data: matched, error: null, count: matched.length };
      }
      return { data: single ? (matched[0] ?? null) : matched, error: null, count: matched.length };
    };

    const builder: any = {
      select: (_s?: string) => { if (op === 'select') calls.push(`${table}.select`); return builder; },
      insert: (p: any) => { op = 'insert'; payload = p; return builder; },
      upsert: (p: any) => { op = 'upsert'; payload = p; calls.push(`${table}.upsert`); return builder; },
      update: (p: any) => { op = 'update'; payload = p; return builder; },
      delete: () => { op = 'delete'; return builder; },
      eq: (c: string, v: unknown) => { filters.push((r) => String(r[c] ?? '') === String(v)); return builder; },
      in: (c: string, v: unknown[]) => { filters.push((r) => v.map(String).includes(String(r[c] ?? ''))); return builder; },
      is: (c: string, v: unknown) => { filters.push((r) => (v === null ? r[c] === null || r[c] === undefined : r[c] === v)); return builder; },
      not: (c: string, _o: string, v: unknown) => { filters.push((r) => !(v === null ? r[c] === null || r[c] === undefined : r[c] === v)); return builder; },
      or: () => builder,
      order: () => builder,
      range: () => builder,
      limit: () => builder,
      maybeSingle: () => { single = true; return builder; },
      then: (resolve: (v: unknown) => void) => resolve(run()),
    };
    return builder;
  };

  return { db: { from } as any, tables, calls };
}

function setup(seed: Record<string, unknown>[] = []) {
  const { app, routes } = fakeApp();
  const { db, tables, calls } = memoryDb(seed);
  registerPlatformContent(app, vi.fn(), vi.fn(), () => db, () => true);
  const call = async (key: string, req: any) => {
    const handler = routes.get(key);
    if (!handler) throw new Error(`no route ${key}`);
    const { res, out } = fakeRes();
    await handler({ user: { email: 'owner@example.com', id: 'u1' }, query: {}, params: {}, body: {}, ...req }, res);
    return out;
  };
  return { call, tables, calls, routes };
}

const mcq = (over: Record<string, unknown> = {}) => ({
  questionText: 'A body is projected at 45°. Max height?',
  options: ['u²/2g', 'u²/4g', 'u²/8g', 'u²/g'],
  correctOptionIndex: 1,
  examType: 'JEE Main',
  subject: 'Physics',
  chapter: 'Kinematics',
  year: 2025,
  shiftOrSet: '2025 Jan 22 Shift 1',
  explanation: 'H = u²sin²θ/2g',
  ...over,
});

describe('question import — shift, numericals and duplicates', () => {
  it('persists the shift so year → date → shift browsing is possible', async () => {
    const { call, tables } = setup();
    const out = await call('POST /api/platform-content/questions', { body: { items: [mcq()] } });

    expect(out.body.ok).toBe(true);
    expect(tables.questions).toHaveLength(1);
    expect(tables.questions[0].shift_or_set).toBe('2025 Jan 22 Shift 1');
    // …and the canonical type the app renders, never the bogus 'mcq'.
    expect(tables.questions[0].question_type).toBe('single_correct');
  });

  it('keeps a numerical question numerical, with its answer and tolerance', async () => {
    const { call, tables } = setup();
    const out = await call('POST /api/platform-content/questions', {
      body: {
        items: [mcq({
          questionText: 'If 2x + 3 = 11, find x.',
          options: [],
          correctOptionIndex: undefined,
          questionType: 'numerical',
          numericalAnswer: 4,
          numericalTolerance: 0.01,
        })],
      },
    });

    expect(out.body.ok).toBe(true);
    const row = tables.questions[0];
    expect(row.question_type).toBe('numerical');
    expect(row.numerical_answer).toBe(4);
    expect(row.numerical_tolerance).toBe(0.01);
  });

  it('refuses a numerical question with no answer instead of storing a broken one', async () => {
    const { call, tables } = setup();
    const out = await call('POST /api/platform-content/questions', {
      body: { items: [mcq({ options: [], questionType: 'numerical' })] },
    });

    expect(out.status).toBe(400);
    expect(out.body.code).toBe('ALL_INVALID');
    expect(tables.questions).toHaveLength(0);
  });

  it('re-importing the same file updates in place instead of duplicating', async () => {
    const { call, tables } = setup();
    await call('POST /api/platform-content/questions', { body: { items: [mcq()] } });
    const again = await call('POST /api/platform-content/questions', {
      body: { items: [mcq({ explanation: 'corrected solution' })] },
    });

    expect(tables.questions).toHaveLength(1);
    expect(again.body.inserted).toBe(0);
    expect(again.body.updated).toBe(1);
    expect(tables.questions[0].explanation).toBe('corrected solution');
  });

  it('drops duplicates inside one batch and reports them', async () => {
    const { call, tables } = setup();
    const out = await call('POST /api/platform-content/questions', { body: { items: [mcq(), mcq()] } });

    expect(tables.questions).toHaveLength(1);
    expect(out.body.skipped.join(' ')).toMatch(/duplicate/i);
  });

  it('rejects an oversized batch so one request can never blow the body limit', async () => {
    const { call } = setup();
    const items = Array.from({ length: 501 }, (_, i) => mcq({ questionText: `Q${i}` }));
    const out = await call('POST /api/platform-content/questions', { body: { items } });

    expect(out.status).toBe(400);
    expect(out.body.code).toBe('BATCH_TOO_LARGE');
  });
});

describe('question edit — the answer key is fixable', () => {
  const seeded = () => setup([{
    id: 'q1', exam_type: 'JEE Main', subject: 'Physics', chapter: 'Optics',
    question_text: 'Q?', question_type: 'single_correct', options: ['a', 'b', 'c', 'd'],
    correct_option_index: 0, numerical_answer: null, numerical_tolerance: null, deleted_at: null,
  }]);

  it('updates options and the correct option together', async () => {
    const { call, tables } = seeded();
    const out = await call('PUT /api/platform-content/questions/:id', {
      params: { id: 'q1' },
      body: { options: ['a', 'b', 'c', 'd'], correctOptionIndex: 2 },
    });

    expect(out.body.ok).toBe(true);
    expect(tables.questions[0].correct_option_index).toBe(2);
  });

  it('refuses an answer index outside the options', async () => {
    const { call, tables } = seeded();
    const out = await call('PUT /api/platform-content/questions/:id', {
      params: { id: 'q1' },
      body: { correctOptionIndex: 9 },
    });

    expect(out.status).toBe(400);
    expect(tables.questions[0].correct_option_index).toBe(0);
  });

  it('can retype an MCQ as numerical without leaving a stale key behind', async () => {
    const { call, tables } = seeded();
    await call('PUT /api/platform-content/questions/:id', {
      params: { id: 'q1' },
      body: { questionType: 'numerical', numericalAnswer: 7 },
    });

    expect(tables.questions[0].question_type).toBe('numerical');
    expect(tables.questions[0].numerical_answer).toBe(7);
  });

  it('restores a withdrawn question', async () => {
    const { call, tables } = seeded();
    await call('DELETE /api/platform-content/questions/:id', { params: { id: 'q1' } });
    expect(tables.questions[0].deleted_at).toBeTruthy();

    await call('PUT /api/platform-content/questions/:id', { params: { id: 'q1' }, body: { restore: true } });
    expect(tables.questions[0].deleted_at).toBeNull();
  });
});

describe('bulk delete — scoped, reversible by default', () => {
  const seeded = () => setup([
    { id: 'a', exam_type: 'JEE Main', year: 2019, subject: 'Physics', chapter: 'C', question_text: 'a', options: [], deleted_at: null },
    { id: 'b', exam_type: 'JEE Main', year: 2024, subject: 'Physics', chapter: 'C', question_text: 'b', options: [], deleted_at: null },
  ]);

  it('refuses a scopeless bulk delete', async () => {
    const { call, tables } = seeded();
    const out = await call('DELETE /api/platform-content/questions', { query: {}, body: {} });

    expect(out.status).toBe(400);
    expect(out.body.code).toBe('SCOPE_REQUIRED');
    expect(tables.questions.every((r) => r.deleted_at === null)).toBe(true);
  });

  it('withdraws only the filtered year, and the rows survive for restore', async () => {
    const { call, tables } = seeded();
    const out = await call('DELETE /api/platform-content/questions', { query: { year: '2019' }, body: {} });

    expect(out.body.ok).toBe(true);
    expect(out.body.mode).toBe('withdraw');
    expect(tables.questions.find((r) => r.id === 'a')!.deleted_at).toBeTruthy();
    expect(tables.questions.find((r) => r.id === 'b')!.deleted_at).toBeNull();

    await call('POST /api/platform-content/questions/restore', { query: { year: '2019' }, body: {} });
    expect(tables.questions.find((r) => r.id === 'a')!.deleted_at).toBeNull();
  });

  it('needs an explicit confirmation before anything is permanently deleted', async () => {
    const { call, tables } = seeded();
    const blocked = await call('DELETE /api/platform-content/questions', { query: { year: '2019', mode: 'hard' }, body: {} });
    expect(blocked.status).toBe(400);
    expect(blocked.body.code).toBe('CONFIRM_REQUIRED');
    expect(tables.questions).toHaveLength(2);

    const done = await call('DELETE /api/platform-content/questions', {
      query: { year: '2019', mode: 'hard', confirm: 'DELETE' },
      body: {},
    });
    expect(done.body.ok).toBe(true);
    expect(tables.questions.map((r) => r.id)).toEqual(['b']);
  });
});

describe('paper auto-build', () => {
  const seeded = () => setup([
    { id: 'p1', exam_type: 'JEE Main', year: 2025, shift_or_set: '2025 Jan 22 Shift 1', subject: 'Mathematics', chapter: 'C', question_text: 'm', question_type: 'single_correct', options: ['a', 'b'], correct_option_index: 0, deleted_at: null },
    { id: 'p2', exam_type: 'JEE Main', year: 2025, shift_or_set: '2025 Jan 22 Shift 1', subject: 'Physics', chapter: 'C', question_text: 'p', question_type: 'single_correct', options: ['a', 'b'], correct_option_index: 1, deleted_at: null },
    { id: 'p3', exam_type: 'JEE Main', year: 2025, shift_or_set: '2025 Jan 22 Shift 2', subject: 'Physics', chapter: 'C', question_text: 'x', question_type: 'numerical', options: [], correct_option_index: 0, numerical_answer: 5, deleted_at: null },
  ]);

  it('groups the bank into one paper per shift, in real paper order', async () => {
    const { call, tables } = seeded();
    const out = await call('POST /api/platform-content/papers', { body: { examType: 'JEE Main', year: 2025 } });

    expect(out.body.ok).toBe(true);
    expect(out.body.papers).toHaveLength(2);
    expect(tables.tests).toHaveLength(2);
    const shift1 = tables.tests.find((t: any) => String(t.title).includes('Shift 1')) as any;
    // Physics before Mathematics, exactly like the printed paper.
    expect(shift1.questions.map((q: any) => q.subject)).toEqual(['Physics', 'Mathematics']);
    expect(shift1.test_type).toBe('PYQ Paper');
    // …and every question is linked back to its paper.
    expect(tables.questions.find((r) => r.id === 'p1')!.test_id).toBe(shift1.id);
  });

  it('is idempotent — re-running refreshes the same papers, never duplicates', async () => {
    const { call, tables } = seeded();
    await call('POST /api/platform-content/papers', { body: { examType: 'JEE Main', year: 2025 } });
    await call('POST /api/platform-content/papers', { body: { examType: 'JEE Main', year: 2025 } });

    expect(tables.tests).toHaveLength(2);
  });

  it('previews without publishing when dryRun is set', async () => {
    const { call, tables } = seeded();
    const out = await call('POST /api/platform-content/papers', { body: { examType: 'JEE Main', dryRun: true } });

    expect(out.body.dryRun).toBe(true);
    expect(out.body.papers).toHaveLength(2);
    expect(tables.tests).toHaveLength(0);
  });

  it('never embeds the answer key in the world-readable tests row', async () => {
    const { call, tables } = seeded();
    await call('POST /api/platform-content/papers', { body: { examType: 'JEE Main', year: 2025 } });

    const embedded = (tables.tests as any[]).flatMap((t) => t.questions as any[]);
    expect(embedded.length).toBeGreaterThan(0);
    embedded.forEach((q) => {
      expect(q).not.toHaveProperty('correctOptionIndex');
      expect(q).not.toHaveProperty('numericalAnswer');
      expect(q).not.toHaveProperty('numericalTolerance');
      expect(q).not.toHaveProperty('explanation');
    });
    // The key still exists where only the service role can read it.
    expect(tables.questions.find((r) => r.id === 'p3')!.numerical_answer).toBe(5);
  });

  it('strips the answer key from a hand-composed test too', async () => {
    const { call, tables } = seeded();
    await call('POST /api/platform-content/tests', {
      body: { title: 'Mixed mock', targetExam: 'JEE Main', questionIds: ['p1', 'p2'] },
    });

    const embedded = (tables.tests[0] as any).questions as any[];
    expect(embedded).toHaveLength(2);
    embedded.forEach((q) => expect(q).not.toHaveProperty('correctOptionIndex'));
  });

  it('says so instead of publishing an empty paper', async () => {
    const { call } = setup();
    const out = await call('POST /api/platform-content/papers', { body: { examType: 'JEE Main' } });

    expect(out.status).toBe(400);
    expect(out.body.code).toBe('EMPTY_SCOPE');
  });
});

describe('scope safety — a filter the admin cannot see must not widen the blast radius', () => {
  const mixed = () => setup([
    { id: 'live', exam_type: 'JEE Main', year: 2019, subject: 'Physics', chapter: 'C', question_text: 'live', options: [], deleted_at: null, test_id: null },
    { id: 'gone', exam_type: 'JEE Main', year: 2019, subject: 'Physics', chapter: 'C', question_text: 'gone', options: [], deleted_at: '2026-01-01T00:00:00Z', test_id: null },
  ]);

  it('permanently deletes only the rows the status filter shows', async () => {
    const { call, tables } = mixed();
    const out = await call('DELETE /api/platform-content/questions', {
      query: { year: '2019', status: 'withdrawn', mode: 'hard', confirm: 'DELETE' },
      body: {},
    });

    expect(out.body.ok).toBe(true);
    // The live question the admin was NOT looking at survives.
    expect(tables.questions.map((r) => r.id)).toEqual(['live']);
  });

  it('refuses a scopeless restore, so deliberately withdrawn questions stay out', async () => {
    const { call, tables } = mixed();
    const out = await call('POST /api/platform-content/questions/restore', { query: {}, body: {} });

    expect(out.status).toBe(400);
    expect(out.body.code).toBe('SCOPE_REQUIRED');
    expect(tables.questions.find((r) => r.id === 'gone')!.deleted_at).toBeTruthy();

    const all = await call('POST /api/platform-content/questions/restore', { query: { confirm: 'ALL' }, body: {} });
    expect(all.body.ok).toBe(true);
    expect(tables.questions.find((r) => r.id === 'gone')!.deleted_at).toBeNull();
  });

  it('warns when a withdraw breaks a published paper instead of letting students find out at Submit', async () => {
    const { call } = setup([
      { id: 'inpaper', exam_type: 'JEE Main', year: 2025, subject: 'Physics', chapter: 'C', question_text: 'q', options: [], deleted_at: null, test_id: 'test_pyq_abc' },
    ]);
    const out = await call('DELETE /api/platform-content/questions/:id', { params: { id: 'inpaper' } });

    expect(out.body.ok).toBe(true);
    expect(out.body.linkedTestId).toBe('test_pyq_abc');
    expect(out.body.message).toMatch(/Build/i);
  });
});

describe('composer and builder do not fight over the same questions', () => {
  it('a custom mock never steals a question that already belongs to a PYQ paper', async () => {
    const { call, tables } = setup([
      { id: 'pyq', exam_type: 'JEE Main', year: 2025, subject: 'Physics', chapter: 'C', question_text: 'a', question_type: 'single_correct', options: ['a', 'b'], correct_option_index: 0, deleted_at: null, test_id: 'test_pyq_original' },
      { id: 'loose', exam_type: 'JEE Main', year: 2025, subject: 'Physics', chapter: 'C', question_text: 'b', question_type: 'single_correct', options: ['a', 'b'], correct_option_index: 1, deleted_at: null, test_id: null },
    ]);
    await call('POST /api/platform-content/tests', {
      body: { title: 'Custom mock', targetExam: 'JEE Main', questionIds: ['pyq', 'loose'] },
    });

    // The PYQ paper keeps its question; only the unlinked one joins the mock.
    expect(tables.questions.find((r) => r.id === 'pyq')!.test_id).toBe('test_pyq_original');
    expect(String(tables.questions.find((r) => r.id === 'loose')!.test_id)).toMatch(/^test_pf_/);
    // …and the mock itself still contains both questions.
    expect((tables.tests[0] as any).questions).toHaveLength(2);
  });

  it('says the selection is unavailable instead of blaming the database', async () => {
    const { call } = setup([
      { id: 'w', exam_type: 'JEE Main', subject: 'Physics', chapter: 'C', question_text: 'w', options: ['a', 'b'], correct_option_index: 0, deleted_at: '2026-01-01T00:00:00Z' },
    ]);
    const out = await call('POST /api/platform-content/tests', {
      body: { title: 'Mock', targetExam: 'JEE Main', questionIds: ['w'] },
    });

    expect(out.status).toBe(400);
    expect(out.body.code).toBe('QUESTIONS_UNAVAILABLE');
  });

  it('previews a too-large scope instead of refusing it', async () => {
    const seed = Array.from({ length: 6 }, (_, i) => ({
      id: `s${i}`, exam_type: 'JEE Main', year: 2025, shift_or_set: `Shift ${i}`,
      subject: 'Physics', chapter: 'C', question_text: `q${i}`, question_type: 'single_correct',
      options: ['a', 'b'], correct_option_index: 0, deleted_at: null,
    }));
    const { call, tables } = setup(seed);
    const preview = await call('POST /api/platform-content/papers', {
      body: { examType: 'JEE Main', dryRun: true, maxPapers: 2 },
    });

    expect(preview.body.ok).toBe(true);
    expect(preview.body.overLimit).toBe(true);
    expect(preview.body.papers).toHaveLength(6);
    expect(tables.tests).toHaveLength(0);

    const build = await call('POST /api/platform-content/papers', { body: { examType: 'JEE Main', maxPapers: 2 } });
    expect(build.status).toBe(400);
    expect(build.body.code).toBe('TOO_MANY_PAPERS');
  });

  it('keeps the original publish date when a paper is rebuilt', async () => {
    const { call, tables } = setup([
      { id: 'p1', exam_type: 'JEE Main', year: 2019, shift_or_set: '2019 Apr 08 Shift 1', subject: 'Physics', chapter: 'C', question_text: 'q', question_type: 'single_correct', options: ['a', 'b'], correct_option_index: 0, deleted_at: null },
    ]);
    await call('POST /api/platform-content/papers', { body: { examType: 'JEE Main', year: 2019 } });
    const firstPublished = (tables.tests[0] as any).created_at;
    expect(firstPublished).toBeTruthy();

    await new Promise((r) => setTimeout(r, 5));
    await call('POST /api/platform-content/papers', { body: { examType: 'JEE Main', year: 2019 } });

    expect(tables.tests).toHaveLength(1);
    expect((tables.tests[0] as any).created_at).toBe(firstPublished);
  });
});

describe('numerical tolerance', () => {
  it('defaults to a usable tolerance instead of demanding exact float equality', async () => {
    const { call, tables } = setup();
    await call('POST /api/platform-content/questions', {
      body: { items: [mcq({ options: [], questionType: 'numerical', numericalAnswer: 0.33 })] },
    });

    expect(tables.questions[0].numerical_tolerance).toBe(0.01);
  });

  it('still respects an author who explicitly wants an exact match', async () => {
    const { call, tables } = setup();
    await call('POST /api/platform-content/questions', {
      body: { items: [mcq({ options: [], questionType: 'numerical', numericalAnswer: 7, numericalTolerance: 0 })] },
    });

    expect(tables.questions[0].numerical_tolerance).toBe(0);
  });
});

/**
 * CUSTOM PYQ TEST — build one paper from syllabus filters (years, subjects,
 * chapters, topics, difficulty, type) instead of from a single sitting.
 *
 * The two dangers this route has to avoid:
 *  1. stealing `questions.test_id` from the real paper the question belongs to
 *     (the shift-replay route sets it; a custom mix must not), and
 *  2. leaking the answer key through the world-readable `tests.questions` jsonb.
 */
const bankRow = (over: Record<string, unknown> = {}) => ({
  id: 'q1',
  test_id: 'test_pyq_real',
  exam_type: 'JEE Main',
  subject: 'Physics',
  chapter: 'Kinematics',
  topic: 'Projectile',
  year: 2024,
  shift_or_set: '2024 Jan 27 Shift 1',
  difficulty: 'Medium',
  question_text: 'A body is projected at 45 degrees. What is its maximum height?',
  question_type: 'single_correct',
  options: ['u²/2g', 'u²/4g', 'u²/8g', 'u²/g'],
  correct_option_index: 1,
  numerical_answer: null,
  numerical_tolerance: null,
  explanation: 'H = u²sin²θ/2g',
  formula_used: 'H = u²sin²θ/2g',
  key_concept: 'Projectile motion',
  tags: [],
  author_id: 'u1',
  deleted_at: null,
  ...over,
});

describe('custom PYQ test', () => {
  const seedBank = () => [
    bankRow({ id: 'q1', chapter: 'Kinematics', year: 2024 }),
    bankRow({ id: 'q2', chapter: 'Kinematics', year: 2023, test_id: 'test_pyq_other' }),
    bankRow({ id: 'q3', chapter: 'Kinematics', year: 2022, test_id: 'test_pyq_other' }),
    bankRow({ id: 'q4', chapter: 'Optics', year: 2024, subject: 'Physics' }),
    bankRow({ id: 'q5', chapter: 'Optics', year: 2023 }),
    bankRow({ id: 'q6', chapter: 'Amines', subject: 'Chemistry', year: 2024 }),
  ];

  it('refuses to build from the whole bank with no filter at all', async () => {
    const { call, tables } = setup(seedBank());
    const out = await call('POST /api/platform-content/custom-test', { body: { examType: 'JEE Main', count: 5 } });

    expect(out.status).toBe(400);
    expect(out.body.code).toBe('SCOPE_REQUIRED');
    expect(tables.tests).toHaveLength(0);
  });

  it('builds a test from a chapter filter and publishes it', async () => {
    const { call, tables } = setup(seedBank());
    const out = await call('POST /api/platform-content/custom-test', {
      body: { examType: 'JEE Main', chapters: ['Kinematics'], count: 10 },
    });

    expect(out.body.ok).toBe(true);
    expect(out.body.questions).toBe(3);
    expect(tables.tests).toHaveLength(1);
    expect(String(tables.tests[0].id)).toMatch(/^test_cpyq_/);
    expect(tables.tests[0].test_type).toBe('Custom PYQ');
    expect(tables.tests[0].is_public).toBe(true);
  });

  /**
   * The bug this prevents: re-pointing `test_id` would silently empty the real
   * 2024 Jan 27 Shift 1 paper of the questions borrowed into the custom test.
   */
  it('leaves every question attached to its original paper', async () => {
    const { call, tables } = setup(seedBank());
    await call('POST /api/platform-content/custom-test', {
      body: { examType: 'JEE Main', chapters: ['Kinematics'], count: 10 },
    });

    expect(tables.questions.map((r) => r.test_id)).toEqual([
      'test_pyq_real', 'test_pyq_other', 'test_pyq_other', 'test_pyq_real', 'test_pyq_real', 'test_pyq_real',
    ]);
  });

  it('never embeds the answer key in the world-readable test row', async () => {
    const { call, tables } = setup(seedBank());
    await call('POST /api/platform-content/custom-test', {
      body: { examType: 'JEE Main', chapters: ['Kinematics'], count: 10 },
    });

    const embedded = tables.tests[0].questions as Array<Record<string, unknown>>;
    expect(embedded.length).toBe(3);
    for (const q of embedded) {
      expect(q.id).toBeTruthy();
      for (const leak of [
        'correctOptionIndex', 'correct_option_index', 'numericalAnswer', 'numerical_answer',
        'numericalTolerance', 'numerical_tolerance', 'explanation', 'formulaUsed', 'formula_used',
        'keyConcept', 'key_concept',
      ]) {
        expect(q[leak]).toBeUndefined();
      }
    }
  });

  /**
   * Taking the first N of an id-ordered pool hands back one chapter's worth of
   * questions. Round-robin across chapters is what makes a "revision test"
   * actually cover the selected syllabus.
   */
  it('spreads a small count across the selected chapters', async () => {
    const { call, tables } = setup(seedBank());
    await call('POST /api/platform-content/custom-test', {
      body: { examType: 'JEE Main', subjects: ['Physics'], count: 2 },
    });

    const chapters = (tables.tests[0].questions as Array<Record<string, unknown>>).map((q) => q.chapter);
    expect(new Set(chapters).size).toBe(2);
  });

  it('honours spread:false when the admin wants paper order', async () => {
    const { call, tables } = setup(seedBank());
    await call('POST /api/platform-content/custom-test', {
      body: { examType: 'JEE Main', subjects: ['Physics'], count: 2, spread: false },
    });

    const chapters = (tables.tests[0].questions as Array<Record<string, unknown>>).map((q) => q.chapter);
    expect(chapters).toEqual(['Kinematics', 'Kinematics']);
  });

  it('the same filters rebuild the same test instead of duplicating it', async () => {
    const { call, tables } = setup(seedBank());
    const first = await call('POST /api/platform-content/custom-test', {
      body: { examType: 'JEE Main', chapters: ['Kinematics'], count: 10 },
    });
    const second = await call('POST /api/platform-content/custom-test', {
      body: { examType: 'JEE Main', chapters: ['Kinematics'], count: 10 },
    });

    expect(second.body.testId).toBe(first.body.testId);
    expect(tables.tests).toHaveLength(1);
    // Filter order must not change the id either — the spec is sorted first.
    const third = await call('POST /api/platform-content/custom-test', {
      body: { examType: 'JEE Main', chapters: ['Kinematics'], years: [2024, 2023, 2022], count: 10 },
    });
    const fourth = await call('POST /api/platform-content/custom-test', {
      body: { examType: 'JEE Main', chapters: ['Kinematics'], years: [2022, 2023, 2024], count: 10 },
    });
    expect(fourth.body.testId).toBe(third.body.testId);
  });

  it('previews without writing anything', async () => {
    const { call, tables } = setup(seedBank());
    const out = await call('POST /api/platform-content/custom-test', {
      body: { examType: 'JEE Main', chapters: ['Kinematics'], count: 10, dryRun: true },
    });

    expect(out.body.ok).toBe(true);
    expect(out.body.dryRun).toBe(true);
    expect(out.body.selected).toBe(3);
    expect(out.body.byChapter[0]).toMatchObject({ name: 'Kinematics', count: 3 });
    expect(tables.tests).toHaveLength(0);
  });

  it('answers EMPTY_SCOPE rather than publishing an empty test', async () => {
    const { call, tables } = setup(seedBank());
    const out = await call('POST /api/platform-content/custom-test', {
      body: { examType: 'JEE Main', chapters: ['Thermodynamics'], count: 10 },
    });

    expect(out.status).toBe(400);
    expect(out.body.code).toBe('EMPTY_SCOPE');
    expect(tables.tests).toHaveLength(0);
  });

  it('caps the question count so one test cannot swallow the bank', async () => {
    const many = Array.from({ length: 260 }, (_, i) => bankRow({ id: `qq${i}`, chapter: `Ch${i % 13}` }));
    const { call, tables } = setup(many);
    await call('POST /api/platform-content/custom-test', {
      body: { examType: 'JEE Main', subjects: ['Physics'], count: 999 },
    });

    expect((tables.tests[0].questions as unknown[]).length).toBe(200);
  });

  it('skips withdrawn questions', async () => {
    const { call, tables } = setup([
      bankRow({ id: 'live1', chapter: 'Kinematics' }),
      bankRow({ id: 'gone1', chapter: 'Kinematics', deleted_at: '2026-01-01T00:00:00.000Z' }),
    ]);
    await call('POST /api/platform-content/custom-test', {
      body: { examType: 'JEE Main', chapters: ['Kinematics'], count: 10 },
    });

    expect((tables.tests[0].questions as Array<Record<string, unknown>>).map((q) => q.id)).toEqual(['live1']);
  });
});

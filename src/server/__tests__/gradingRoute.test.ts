/**
 * Confirming a mark for a written answer actually writes.
 *
 * The route's UPDATE payload named `test_attempts.grading_status`, a column no
 * migration ever created. PostgREST rejects the WHOLE statement with
 * `42703 column … does not exist` when one payload key is unknown, so every
 * teacher press of "Confirm" answered 502 "The marks could not be saved" and the
 * paper stayed in the queue forever — a feature that looked present and had
 * never once worked against a real project.
 *
 * `scripts/check-sql-applies.mjs` now holds that line (it checks `.insert()`,
 * `.update()` and `.upsert()` payload columns, not only filters and selects),
 * and this test holds the route itself: a real POST through Express with a fake
 * PostgREST that FAILS any payload naming an unknown column, exactly like the
 * real one.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import http from 'node:http';
import { registerGrading } from '../grading';

/** Columns `test_attempts` really has (see supabase/dashboard_setup.sql). */
const TEST_ATTEMPT_COLUMNS = new Set([
  'id',
  'test_id',
  'test_title',
  'user_id',
  'user_name',
  'user_school_connect_id',
  'institution_id',
  'target_exam',
  'started_at',
  'completed_at',
  'total_questions',
  'attempted_questions',
  'correct_answers',
  'incorrect_answers',
  'unattempted',
  'score',
  'max_score',
  'accuracy',
  'percentile',
  'time_spent_seconds',
  'subject_scores',
  'question_responses',
  'ai_analysis',
  'created_at',
]);

const attemptRow = {
  id: 'att-1',
  test_id: 'test-1',
  test_title: 'Unit test — thermodynamics',
  user_id: 'uid-student',
  user_name: 'Ishita Roy',
  target_exam: 'JEE Main',
  started_at: '2026-10-20T09:00:00.000Z',
  completed_at: '2026-10-20T10:00:00.000Z',
  total_questions: 2,
  attempted_questions: 2,
  correct_answers: 1,
  incorrect_answers: 0,
  unattempted: 0,
  score: 4,
  max_score: 10,
  accuracy: 50,
  time_spent_seconds: 3600,
  subject_scores: {},
  question_responses: {
    'q-objective': { questionId: 'q-objective', selectedOption: 1, isCorrect: true },
    'q-written': { questionId: 'q-written', textAnswer: 'Entropy increases…', gradingStatus: 'pending' },
  },
};

type WriteCall = { table: string; payload: Record<string, unknown> };

function fakeSupabase(writes: WriteCall[]) {
  const from = (table: string) => {
    const filters: Array<{ column: string; value: unknown }> = [];
    const tableRows = () =>
      table === 'test_attempts'
        ? [attemptRow]
        : table === 'tests'
          ? [{ id: 'test-1', author_id: 'uid-teacher', marks_per_question: 5, institution_id: 'inst-a' }]
          : table === 'profiles'
            ? [{ id: viewer.id, institution_id: callerInstitution }]
            : [];
    const source = () => tableRows().filter((row) => filters.every((f) => (row as Record<string, unknown>)[f.column] === f.value));
    const builder: Record<string, unknown> = {
      select: () => builder,
      eq: (column: string, value: unknown) => {
        filters.push({ column, value });
        return builder;
      },
      maybeSingle: () => Promise.resolve({ data: source()[0] || null, error: null }),
      /**
       * The real PostgREST contract: ONE unknown key fails the statement.
       * The fake enforces it, so a payload that names a column the schema does
       * not have can never look successful here.
       */
      update: (payload: Record<string, unknown>) => {
        writes.push({ table, payload });
        const unknown = Object.keys(payload).filter((key) => !TEST_ATTEMPT_COLUMNS.has(key));
        return {
          eq: () =>
            Promise.resolve(
              unknown.length
                ? { data: null, error: { code: '42703', message: `column test_attempts.${unknown[0]} does not exist` } }
                : { data: null, error: null },
            ),
        };
      },
    };
    return builder;
  };
  return { from } as never;
}

let server: http.Server | null = null;
let base = '';
let writes: WriteCall[] = [];
let viewer: { id: string; role: string } = { id: 'uid-teacher', role: 'teacher' };
/** Which campus the caller's profile row says they belong to. */
let callerInstitution: string | null = 'inst-a';

async function start() {
  const app = express();
  app.use(express.json());
  registerGrading(app, {
    requireAppAuth: (req, _res, next) => {
      (req as unknown as { user: unknown }).user = viewer;
      next();
    },
    limiter: (_req, _res, next) => next(),
    getSupabaseRest: () => fakeSupabase(writes),
  });
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const address = server?.address() as { port: number };
      base = `http://127.0.0.1:${address.port}`;
      resolve();
    });
  });
}

const postMarks = async (body: Record<string, unknown>) => {
  const res = await fetch(`${base}/api/grading/marks`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json()) as Record<string, any> };
};

beforeEach(() => {
  server = null;
  base = '';
  writes = [];
  viewer = { id: 'uid-teacher', role: 'teacher' };
  callerInstitution = 'inst-a';
});

afterEach(async () => {
  if (server) await new Promise<void>((resolve) => server?.close(() => resolve()));
  vi.restoreAllMocks();
});

describe('POST /api/grading/marks', () => {
  it('saves the mark instead of failing on a column the table does not have', async () => {
    await start();
    const { status, body } = await postMarks({ attemptId: 'att-1', grades: { 'q-written': 3 } });
    expect(body.ok).toBe(true);
    expect(status).toBe(200);
    // The write happened, and it named only real columns.
    expect(writes).toHaveLength(1);
    for (const key of Object.keys(writes[0].payload)) {
      expect(TEST_ATTEMPT_COLUMNS.has(key)).toBe(true);
    }
    expect(writes[0].payload.question_responses).toBeTruthy();
    // The graded answer carries the teacher's mark, and the score moved.
    const responses = writes[0].payload.question_responses as Record<string, Record<string, unknown>>;
    expect(responses['q-written'].gradingStatus).toBe('graded');
    expect(responses['q-written'].gradedMarks).toBe(3);
    // The score is recomputed from the responses, so the 3 marks now count.
    expect(Number(writes[0].payload.score)).toBe(3);
  });

  it('still refuses a mark on a paper the caller did not set', async () => {
    viewer = { id: 'uid-other-teacher', role: 'teacher' };
    await start();
    const { status, body } = await postMarks({ attemptId: 'att-1', grades: { 'q-written': 3 } });
    expect(status).toBe(403);
    expect(body.code).toBe('NOT_PAPER_AUTHOR');
    expect(writes).toHaveLength(0);
  });

  it('never grades a question that is not waiting for a mark', async () => {
    await start();
    const { status, body } = await postMarks({ attemptId: 'att-1', grades: { 'q-objective': 0 } });
    expect(status).toBe(409);
    expect(body.code).toBe('NOTHING_PENDING');
    expect(writes).toHaveLength(0);
  });

  // CROSS-TENANT ADMIN, found in the 2026-11-05 audit: the owner check was
  // `authorId === callerId || role === 'institution_admin'` with no campus
  // comparison, so ANY campus admin could mark — and read the answer sheet of —
  // ANY other institution's paper.
  it('lets an admin of the SAME institution mark the paper', async () => {
    viewer = { id: 'uid-admin-a', role: 'institution_admin' };
    callerInstitution = 'inst-a';
    await start();
    const { status, body } = await postMarks({ attemptId: 'att-1', grades: { 'q-written': 3 } });
    expect(status).toBe(200);
    expect(body.ok).toBe(true);
  });

  it('refuses an admin of a DIFFERENT institution', async () => {
    viewer = { id: 'uid-admin-b', role: 'institution_admin' };
    callerInstitution = 'inst-b';
    await start();
    const { status, body } = await postMarks({ attemptId: 'att-1', grades: { 'q-written': 3 } });
    expect(status).toBe(403);
    expect(body.code).toBe('NOT_PAPER_AUTHOR');
    expect(writes).toHaveLength(0);
  });

  it('refuses an admin whose campus cannot be resolved (fail closed)', async () => {
    viewer = { id: 'uid-admin-unknown', role: 'institution_admin' };
    callerInstitution = null;
    await start();
    const { status } = await postMarks({ attemptId: 'att-1', grades: { 'q-written': 3 } });
    expect(status).toBe(403);
    expect(writes).toHaveLength(0);
  });

  it('rejects an empty or non-numeric mark before touching the database', async () => {
    await start();
    expect((await postMarks({ attemptId: 'att-1', grades: {} })).body.code).toBe('NO_GRADES');
    expect((await postMarks({ attemptId: 'att-1', grades: { 'q-written': 'three' } })).body.code).toBe('NO_GRADES');
    expect((await postMarks({ grades: { 'q-written': 3 } })).body.code).toBe('BAD_REQUEST');
    expect(writes).toHaveLength(0);
  });
});

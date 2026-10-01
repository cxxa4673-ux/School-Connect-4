import { describe, expect, it, vi } from 'vitest';
import { registerPlatformContent } from '../platformContent';

type Handler = (req: any, res: any) => Promise<unknown>;

function routesFor(db: any) {
  const handlers = new Map<string, Handler>();
  const register = (method: string) => (path: string, ...middleware: unknown[]) => {
    handlers.set(`${method} ${path}`, middleware[middleware.length - 1] as Handler);
  };
  registerPlatformContent({
    get: register('GET'), post: register('POST'), put: register('PUT'), delete: register('DELETE'),
  } as any, vi.fn(), vi.fn(), () => db, () => true);
  const run = async (method: string, path: string, body: any) => {
    const result: { status: number; body: any } = { status: 200, body: null };
    const response: any = {
      status: (status: number) => { result.status = status; return response; },
      json: (value: any) => { result.body = value; return response; },
    };
    await handlers.get(`${method} ${path}`)!({
      user: { email: 'owner@example.com', id: 'owner' }, body, params: { id: 'q1' },
    }, response);
    return result;
  };
  return { run };
}

const question = {
  questionText: 'Verified question text', options: ['one', 'two', 'three', 'four'],
  correctOptionIndex: 1, examType: 'NEET UG', subject: 'Physics', chapter: 'Mechanics', topic: 'Motion',
  year: 2022, shiftOrSet: '2022-09-04 | NEET-UG | Re-test',
  explanation: 'Verified concept and step-by-step reasoning from the official key.',
};

function editDb() {
  const stored = {
    exam_type: question.examType, subject: question.subject, chapter: question.chapter,
    topic: question.topic, year: question.year, shift_or_set: question.shiftOrSet,
    explanation: question.explanation, options: question.options, correct_option_index: question.correctOptionIndex,
  };
  const eq = vi.fn().mockResolvedValue({ error: null });
  const update = vi.fn().mockReturnValue({ eq });
  const maybeSingle = vi.fn().mockResolvedValue({ data: stored, error: null });
  const select = vi.fn().mockReturnValue({ eq: () => ({ maybeSingle }) });
  return { db: { from: () => ({ select, update }) }, update };
}

describe('platform PYQ sitting labels', () => {
  it('stores the label with actual imported questions', async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    const { run } = routesFor({ from: () => ({ insert }) });
    const result = await run('POST', '/api/platform-content/questions', { items: [question] });
    expect(result.body.ok).toBe(true);
    expect(insert).toHaveBeenCalledOnce();
    expect(insert.mock.calls[0][0][0].shift_or_set).toBe(question.shiftOrSet);
    expect(insert.mock.calls[0][0][0].year).toBe(2022);
    expect(insert.mock.calls[0][0][0].topic).toBe(question.topic);
    expect(insert.mock.calls[0][0][0].question_type).toBe('single_correct');
    expect(insert.mock.calls[0][0][0].correct_option_index).toBe(1);
    expect(insert.mock.calls[0][0][0].explanation).toBe(question.explanation);
  });

  it('keeps a full detailed solution instead of truncating it to the old 2,000-character limit', async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    const longSolution = 'Step by step reasoning. '.repeat(130);
    const result = await routesFor({ from: () => ({ insert }) }).run('POST', '/api/platform-content/questions', {
      ...question, explanation: longSolution,
    });
    expect(result.body.ok).toBe(true);
    expect(insert.mock.calls[0][0][0].explanation).toBe(longSolution.trim());
    expect(insert.mock.calls[0][0][0].explanation.length).toBeGreaterThan(2000);
  });

  it('preserves long authentic statement/options instead of silently cutting them', async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    const longText = 'Important context with formula. '.repeat(85);
    const longOption = 'Precise answer text. '.repeat(40);
    const result = await routesFor({ from: () => ({ insert }) }).run('POST', '/api/platform-content/questions', {
      ...question, questionText: longText, options: [longOption, ...question.options.slice(1)],
    });
    expect(result.body.ok).toBe(true);
    expect(insert.mock.calls[0][0][0].question_text).toBe(longText.trim());
    expect(insert.mock.calls[0][0][0].options[0]).toBe(longOption.trim());
    expect(longText.length).toBeGreaterThan(2000);
    expect(longOption.length).toBeGreaterThan(500);
  });

  it('rejects the entire import if even one paper row is invalid', async () => {
    const insert = vi.fn();
    const { run } = routesFor({ from: () => ({ insert }) });
    const result = await run('POST', '/api/platform-content/questions', {
      items: [question, { ...question, questionText: 'No key', correctOptionIndex: undefined }],
    });
    expect(result.status).toBe(400);
    expect(result.body.code).toBe('INVALID_ROWS');
    expect(insert).not.toHaveBeenCalled();
  });

  it.each([
    ['missing topic', { topic: '' }],
    ['missing explanation', { explanation: '   ' }],
    ['wrong year', { year: 2023 }],
    ['missing option D', { options: ['one', 'two', 'three'] }],
    ['unrecognised subject', { subject: 'Mathematics' }],
  ])('rejects an incomplete date-wise NEET PYQ (%s) without partial insert', async (_name, patch) => {
    const insert = vi.fn();
    const { run } = routesFor({ from: () => ({ insert }) });
    const result = await run('POST', '/api/platform-content/questions', { items: [question, { ...question, ...patch }] });
    expect(result.status).toBe(400);
    expect(result.body.code).toBe('INVALID_ROWS');
    expect(insert).not.toHaveBeenCalled();
  });

  it('keeps ordinary NEET practice uploads flexible (catalog paper validation is opt-in)', async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    const { run } = routesFor({ from: () => ({ insert }) });
    const result = await run('POST', '/api/platform-content/questions', {
      ...question, shiftOrSet: 'Practice Set', topic: '', explanation: '', options: ['one', 'two'],
    });
    expect(result.body.ok).toBe(true);
    expect(insert).toHaveBeenCalledOnce();
  });

  it('allows correcting a paper label and answer/options in an existing question', async () => {
    const { db, update } = editDb();
    const { run } = routesFor(db);
    const result = await run('PUT', '/api/platform-content/questions/:id', {
      shiftOrSet: question.shiftOrSet, correctOptionIndex: 2,
      options: ['one', 'two', 'corrected answer', 'four'],
    });
    expect(result.body.ok).toBe(true);
    expect(update).toHaveBeenCalledWith({
      shift_or_set: question.shiftOrSet, correct_option_index: 2,
      options: ['one', 'two', 'corrected answer', 'four'],
    });
  });

  it('preserves a long corrected explanation when editing a paper', async () => {
    const { db, update } = editDb();
    const explanation = 'NCERT concept and careful calculation. '.repeat(100);
    const result = await routesFor(db).run('PUT', '/api/platform-content/questions/:id', { explanation });
    expect(result.body.ok).toBe(true);
    expect(update).toHaveBeenCalledWith({ explanation: explanation.trim() });
    expect(explanation.length).toBeGreaterThan(2000);
  });

  it.each([
    ['blanked topic', { topic: '' }],
    ['blanked solution', { explanation: '' }],
    ['mismatched year', { year: 2023 }],
    ['removed option D', { options: ['one', 'two', 'three'] }],
    ['invalid answer key', { correctOptionIndex: -1 }],
    ['null answer key (must never mean A)', { correctOptionIndex: null }],
  ])('rejects a partial edit leaving a dated paper without complete metadata (%s)', async (_name, patch) => {
    const { db, update } = editDb();
    const result = await routesFor(db).run('PUT', '/api/platform-content/questions/:id', patch);
    expect(result.status).toBe(400);
    expect(result.body.ok).toBe(false);
    expect(update).not.toHaveBeenCalled();
  });

  it('preserves the sitting label when composing a test from banked questions', async () => {
    let published: any;
    const row = {
      id: 'q1', exam_type: question.examType, subject: question.subject,
      chapter: question.chapter, topic: '', year: question.year, shift_or_set: question.shiftOrSet,
      question_text: question.questionText, options: question.options, correct_option_index: 1,
    };
    const inIds = vi.fn().mockResolvedValue({ data: [row], error: null });
    const db = {
      from: (table: string) => table === 'questions'
        ? { select: () => ({ is: () => ({ in: inIds }) }) }
        : { insert: vi.fn((test: any) => { published = test; return Promise.resolve({ error: null }); }) },
    };
    const { run } = routesFor(db);
    const result = await run('POST', '/api/platform-content/tests', {
      title: 'Verified paper', targetExam: 'NEET UG', testType: 'PYQ Paper', questionIds: ['q1'],
    });
    expect(result.body.ok).toBe(true);
    expect(published.questions[0].shiftOrSet).toBe(question.shiftOrSet);
  });
});

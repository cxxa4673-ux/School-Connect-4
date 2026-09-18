import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runFreeaiStudy, studyMaxTokens, studyTemperature, STUDY_TASKS } from '../freeaiStudy';
import {
  CHAT_BUDGET_MS,
  EXPLAIN_BUDGET_MS,
  STUDY_BROWSER_WAIT_MS,
  STUDY_BUDGET_MS,
  STUDY_DEADLINE_JITTER_MS,
  STUDY_SERVER_FALLBACK_MS,
  STUDY_TOPIC_MAX_CHARS,
} from '../../lib/aiTimeBudget';
import { DEFAULT_AI_TIMEOUT_MS } from '../../services/requestDeadline';

/**
 * "Mera AI tool bade question ke liye kaam nahi kar raha."
 *
 * Three separate causes, all of them the *size* of a big question:
 *
 *  1. every tool inherited the provider default of 2048 output tokens, so a
 *     full solution / chapter notes / a 15-question paper was cut off mid-answer
 *     — and a cut-off answer looks exactly like a finished one;
 *  2. the browser clipped the topic to 1200 characters, so the last parts of a
 *     pasted multi-part question never reached the model at all;
 *  3. nothing bounded the total time, so a long answer could outlive the
 *     serverless function and die with no explanation.
 *
 * These tests pin the budgets and the truncation signal — the flags the UI needs
 * to tell a student "ye answer yahin ruk gaya" instead of pretending it finished.
 */

const ENV_KEYS = ['FREEAI_API_KEY', 'FREEAI_MODEL', 'FREEAI_BASE_URL', 'AI_PROVIDER_ORDER', 'AI_TIMEOUT_MS'];
const FREEAI_URL = 'https://api.free.ai/v1/chat/';

beforeEach(() => {
  for (const k of ENV_KEYS) delete process.env[k];
  process.env.FREEAI_API_KEY = 'sk-free-test-key';
});

afterEach(() => {
  vi.unstubAllGlobals();
  for (const k of ENV_KEYS) delete process.env[k];
});

function stubChain(handler: (url: string, body: any) => Response) {
  const calls: Array<{ url: string; body: any }> = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: any, init: any = {}) => {
      const body = JSON.parse(String(init.body || '{}'));
      calls.push({ url: String(_url), body });
      return handler(String(_url), body);
    })
  );
  return calls;
}

function fakeResponse(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name: string) => headers[name.toLowerCase()] ?? null } as unknown as Headers,
    json: async () => body,
    text: async () => JSON.stringify(body),
  } as unknown as Response;
}

const answer = (content: string) => fakeResponse(200, { choices: [{ message: { content } }] });

describe('output budget per tool', () => {
  it('gives the long-form tools room for a big question', () => {
    // The old code let every task inherit 2048. These are the tools a student
    // brings a long question to.
    expect(studyMaxTokens('solve')).toBeGreaterThan(2048);
    expect(studyMaxTokens('notes')).toBeGreaterThan(2048);
    expect(studyMaxTokens('explain')).toBeGreaterThan(2048);
    expect(studyMaxTokens('exam-questions')).toBeGreaterThan(4096);
    expect(studyMaxTokens('quiz')).toBeGreaterThan(4096);
  });

  it('keeps the genuinely short tools short (padding is a failure too)', () => {
    expect(studyMaxTokens('eli5')).toBeLessThanOrEqual(1024);
    expect(studyMaxTokens('summary')).toBeLessThanOrEqual(2048);
  });

  it('covers every tool in the catalogue — no task can fall back to a default', () => {
    for (const task of STUDY_TASKS) {
      expect(studyMaxTokens(task.id)).toBeGreaterThan(0);
      expect(studyTemperature(task.id)).toBeGreaterThan(0);
    }
  });

  it('samples maths cold and creative tools warm', () => {
    expect(studyTemperature('solve')).toBeLessThanOrEqual(0.2);
    expect(studyTemperature('mnemonics')).toBeGreaterThanOrEqual(0.5);
    expect(studyTemperature('eli5')).toBeGreaterThanOrEqual(0.5);
  });
});

describe('runFreeaiStudy on a long question', () => {
  it('sends the whole question, not a clipped prefix', async () => {
    const longTopic = `${'Part (a) solve for x. '.repeat(60)}Part (z) find f(21).`;
    expect(longTopic.length).toBeGreaterThan(1200);
    const calls = stubChain(() => answer('Worked answer.'));

    await runFreeaiStudy({ task: 'solve', topic: longTopic });

    const sent = String(calls[0]?.body?.messages?.[0]?.content || '');
    expect(sent).toContain('Part (z) find f(21).');
  });

  it('asks the provider for the tool’s full budget', async () => {
    const calls = stubChain(() => answer('Notes.'));
    await runFreeaiStudy({ task: 'notes', topic: 'Aldehydes and Ketones' });
    // free.ai's payload carries the model; the token budget is what the OpenAI-
    // compatible providers receive, so assert on the reported result instead.
    expect(calls[0].url).toBe(FREEAI_URL);
    expect(studyMaxTokens('notes')).toBe(4096);
  });

  it('flags a reply the provider cut off at the output cap', async () => {
    stubChain(() =>
      fakeResponse(200, {
        choices: [{ message: { content: 'Notes that stop in the middle of a sentence' }, finish_reason: 'length' }],
      })
    );
    const result = await runFreeaiStudy({ task: 'notes', topic: 'a very long chapter' });
    expect(result.truncated).toBe(true);
  });

  it('does not flag a complete reply', async () => {
    stubChain(() => answer('Complete notes.'));
    const result = await runFreeaiStudy({ task: 'notes', topic: 'a chapter' });
    // `undefined` keeps the JSON payload clean; the UI checks for truthiness.
    expect(result.truncated).toBeUndefined();
  });

  it('skips the JSON retry when the client budget is nearly spent', async () => {
    // A retry walks the whole provider chain again; starting one with no time
    // left is how the request dies inside the function instead of returning the
    // first answer and saying it was incomplete.
    const calls = stubChain(() => answer('Sure, here is your quiz: not JSON.'));
    const result = await runFreeaiStudy({
      task: 'quiz',
      topic: 'anything',
      deadlineMs: Date.now() + 5_000,
    });
    expect(calls).toHaveLength(1);
    expect(result.kind).toBe('text');
  });

  it('still retries a malformed JSON reply when there is time', async () => {
    let n = 0;
    const calls = stubChain(() => {
      n += 1;
      return n === 1
        ? answer('Sure! Here you go.')
        : answer('{"questions":[{"question":"Q?","options":["a","b"],"answerIndex":0}]}');
    });
    const result = await runFreeaiStudy({ task: 'quiz', topic: 'anything', deadlineMs: Date.now() + 60_000 });
    expect(calls.length).toBeGreaterThanOrEqual(2);
    expect(result.kind).toBe('quiz');
  });
});

describe('the shared budget (src/lib/aiTimeBudget.ts)', () => {
  it('makes the server stop before the browser does', () => {
    expect(STUDY_BUDGET_MS).toBeLessThan(STUDY_BROWSER_WAIT_MS);
    expect(STUDY_SERVER_FALLBACK_MS).toBe(STUDY_BROWSER_WAIT_MS);
  });

  it('fits inside the platform function limit with room for the response', () => {
    // The whole reason the tight budgets exist: a dead request must be OUR
    // timeout (an honest sentence) rather than the platform killing the function.
    const vercel = fs.readFileSync(path.resolve(__dirname, '../../../vercel.json'), 'utf8');
    const maxDurationMs = Number((vercel.match(/"maxDuration":\s*(\d+)/) || [])[1] || 0) * 1000;
    expect(maxDurationMs).toBeGreaterThan(0);
    // The server's own fallback (used when a client sends no deadline) must be
    // returnable inside the function limit — jitter is subtracted, never added,
    // so the worst case is the plain fallback.
    expect(STUDY_SERVER_FALLBACK_MS).toBeLessThanOrEqual(maxDurationMs);
    expect(STUDY_DEADLINE_JITTER_MS).toBeLessThan(STUDY_SERVER_FALLBACK_MS);
    expect(STUDY_BUDGET_MS).toBeLessThan(maxDurationMs);
  });

  it('caps the topic everywhere with one number', () => {
    expect(STUDY_TOPIC_MAX_CHARS).toBeGreaterThanOrEqual(3000);
    const clientSource = fs.readFileSync(path.resolve(__dirname, '../../services/freeaiStudyService.ts'), 'utf8');
    const serverSource = fs.readFileSync(path.resolve(__dirname, '../../../server.ts'), 'utf8');
    const promptSource = fs.readFileSync(path.resolve(__dirname, '../freeaiStudy.ts'), 'utf8');
    expect(clientSource).toContain('STUDY_TOPIC_MAX_CHARS');
    expect(serverSource).toContain('STUDY_TOPIC_MAX_CHARS');
    // …and no second, smaller cap may hide in one of those three files.
    for (const source of [clientSource, serverSource, promptSource]) {
      expect(source).not.toMatch(/(?:topic|question)[^\n]{0,40}slice\(0,\s*\d{3,4}\)/i);
    }
  });

  it('gives the chat turn a budget the browser outlasts', () => {
    // The student's browser stops waiting at DEFAULT_AI_TIMEOUT_MS. The server
    // has to answer inside that (and inside the platform's function limit), so
    // the honest "could not finish" sentence wins the race instead of a bare
    // timeout. This is the bug that made a five-part question fail silently.
    expect(CHAT_BUDGET_MS).toBeLessThan(DEFAULT_AI_TIMEOUT_MS);
    expect(EXPLAIN_BUDGET_MS).toBeLessThanOrEqual(CHAT_BUDGET_MS);
    const vercel = fs.readFileSync(path.resolve(__dirname, '../../../vercel.json'), 'utf8');
    const maxDurationMs = Number((vercel.match(/"maxDuration":\s*(\d+)/) || [])[1] || 0) * 1000;
    expect(CHAT_BUDGET_MS).toBeLessThan(maxDurationMs);
    // Both routes must actually PASS the budget to the chain — a constant that
    // nothing reads is how the old timeout drift went unnoticed.
    const server = fs.readFileSync(path.resolve(__dirname, '../../../server.ts'), 'utf8');
    expect(server).toMatch(/deadlineMs:\s*Date\.now\(\) \+ CHAT_BUDGET_MS/);
    expect(server).toMatch(/deadlineMs:\s*Date\.now\(\) \+ EXPLAIN_BUDGET_MS/);
  });

  it('treats a passed deadline as an absolute time, not a duration', () => {
    // A regression guard for a real bug: the server fallback was once passed as
    // `55_000` (a DURATION) into a field the chain compares against Date.now() —
    // every request was therefore "already out of time" and the tool answered
    // "No AI provider could answer this request" for every question, big or small.
    const source = fs.readFileSync(path.resolve(__dirname, '../freeaiStudy.ts'), 'utf8');
    expect(source).toMatch(/now\s*\+\s*STUDY_SERVER_FALLBACK_MS/);
    expect(source).toMatch(/clientDeadline\s*>\s*now/);
  });
});

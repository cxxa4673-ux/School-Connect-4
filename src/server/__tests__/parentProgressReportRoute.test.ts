import http from 'node:http';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

let server: http.Server;
let base: string;
const nativeFetch = globalThis.fetch;
const envNames = ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY', 'GROQ_API_KEY', 'NVIDIA_API_KEY', 'GEMINI_API_KEY', 'FREEAI_API_KEY', 'AI_PROVIDER_ORDER', 'ALLOW_ANONYMOUS_AI'];
const saved = Object.fromEntries(envNames.map(key => [key, process.env[key]]));
let providerReply: 'success' | 'error' | 'hang' = 'success';
let sentPrompt = '';

beforeAll(async () => {
  for (const key of envNames) delete process.env[key];
  process.env.ALLOW_ANONYMOUS_AI = 'true';
  const app = (await import('../../../server')).default;
  await new Promise<void>(resolve => { server = app.listen(0, '127.0.0.1', () => resolve()); });
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    if (String(input).startsWith('https://api.groq.com/')) {
      sentPrompt = String((JSON.parse(String(init?.body || '{}')).messages || []).map((m: any) => m.content).join(' '));
      if (providerReply === 'hang') return new Promise<Response>((_, reject) => { init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')), {once:true}); });
      if (providerReply === 'error') return new Response(JSON.stringify({ error: 'provider unavailable' }), { status: 503 });
      const report = { reportTitle: 'AI-written report', executiveSummary: 'Based on recorded data', keyStrengths: ['Physics'], areasNeedingSupport: ['Chemistry'], parentActionableAdvice: 'Review', attendanceAndEffort: 'Not supplied', institutionRating: '' };
      return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(report) } }], usage: { total_tokens: 10 } }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return nativeFetch(input, init);
  });
});

afterAll(async () => {
  vi.unstubAllGlobals();
  for (const key of envNames) {
    if (saved[key] === undefined) delete process.env[key]; else process.env[key] = saved[key];
  }
  if (server) await new Promise<void>(resolve => server.close(() => resolve()));
});

async function post(input: unknown = { studentName: 'Student', testHistory: [{ accuracy: 70, score: 7, maxScore: 10 }], syllabusProgress: [] }) {
  const response = await nativeFetch(`${base}/api/ai/progress-report`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return { status: response.status, body: await response.json() };
}

describe('parent AI progress report route', () => {
  it('labels a no-provider summary instead of claiming AI wrote it', async () => {
    const res = await post();
    expect(res.status).toBe(200);
    expect(res.body.source).toBe('local');
    expect(res.body.note).toMatch(/AI analysis is currently unavailable/i);
  });
  it('does not turn missing accuracy into zero or compare unlike papers as a trend', async () => {
    const res = await post({studentName:'Student', testHistory:[{accuracy:null, score:2,maxScore:10}, {score:8,maxScore:10}], syllabusProgress:[]});
    expect(res.body.executiveSummary).not.toMatch(/averaging|moved|trend/i);
    expect(res.body.institutionRating).toMatch(/not rated/i);
  });
  it('uses a configured model and labels its response AI-written', async () => {
    process.env.GROQ_API_KEY = 'gsk_test-key';
    process.env.AI_PROVIDER_ORDER = 'groq';
    providerReply = 'success';
    const res = await post();
    expect(res.status).toBe(200);
    expect(res.body.source).toBe('ai');
    expect(res.body.reportTitle).toBe('AI-written report');
    expect(sentPrompt).toMatch(/Syllabus completion by subject/);
  });
  it('explains provider failure and does not claim the summary is AI-written', async () => {
    providerReply = 'error';
    const res = await post();
    expect(res.status).toBe(200);
    expect(res.body.source).toBe('local');
    expect(res.body.note).toMatch(/could not complete/i);
  });
  it('returns an honest local report when a provider hangs instead of exceeding the client deadline', async () => {
    providerReply = 'hang';
    const started = Date.now();
    const res = await post();
    expect(Date.now() - started).toBeLessThan(35_000);
    expect(res.body.source).toBe('local');
    expect(res.body.note).toMatch(/could not complete/i);
  }, 35_000);
  it('still requires authentication when anonymous AI is disabled', async () => {
    process.env.ALLOW_ANONYMOUS_AI = 'false';
    const res = await post();
    expect([401, 403, 503]).toContain(res.status);
    expect(res.body.source).not.toBe('ai');
  });
});

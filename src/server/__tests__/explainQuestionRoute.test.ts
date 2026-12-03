import http from 'node:http';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
const gemini = vi.hoisted(() => ({ key: '', text: '' }));
vi.mock('@google/genai', () => ({ GoogleGenAI: class { models = {generateContent: async () => ({text:gemini.text})}; constructor(opts: {apiKey:string}) { gemini.key = opts.apiKey; } }, ThinkingLevel: { LOW: 'LOW' } }));
let server: http.Server; let base: string; let prompt = ''; let reply: unknown;
const nativeFetch = globalThis.fetch;
const keys = ['SUPABASE_URL','SUPABASE_ANON_KEY','VITE_SUPABASE_URL','VITE_SUPABASE_ANON_KEY','GROQ_API_KEY','NVIDIA_API_KEY','GEMINI_API_KEY','FREEAI_API_KEY','AI_PROVIDER_ORDER','ALLOW_ANONYMOUS_AI'];
const saved = Object.fromEntries(keys.map(k => [k, process.env[k]]));
beforeAll(async () => {
  keys.forEach(k => delete process.env[k]); process.env.ALLOW_ANONYMOUS_AI = 'true';
  const app = (await import('../../../server')).default;
  await new Promise<void>(r => { server = app.listen(0,'127.0.0.1',r); });
  base = `http://127.0.0.1:${(server.address() as {port:number}).port}`;
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    if (String(input).startsWith('https://api.groq.com/')) {
      prompt = JSON.parse(String(init?.body)).messages.map((m: {content:string}) => m.content).join(' ');
      return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(reply)}}]}), {status:200,headers:{'Content-Type':'application/json'}});
    }
    return nativeFetch(input,init);
  });
});
afterAll(async () => { vi.unstubAllGlobals(); keys.forEach(k => {if(saved[k] === undefined) delete process.env[k]; else process.env[k]=saved[k]}); if(server) await new Promise<void>(r => server.close(() => r())); });
const post = async (correctOption?: number | null, byokKey?: string) => (await nativeFetch(`${base}/api/ai/explain-question`, { method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({questionText:'He+ wavelength is 100 nm. Find H wavelength.', options:['1000','100','4000','2000'],subject:'Physics',chapter:'Atomic Structure',correctOption,byokKey})})).json();
describe('explain question route', () => {
  it('returns no fake worked steps when no provider is configured', async () => {
    const out = await post(); expect(out.source).toBe('fallback'); expect(out.stepByStepSolution).toEqual([]); expect(out.note).toMatch(/retry/i);
  });
  it('asks for question-specific calculations without inventing option A for an unknown key', async () => {
    process.env.GROQ_API_KEY='gsk_test-key'; process.env.AI_PROVIDER_ORDER='groq';
    reply={conceptTitle:'Wavelength',intuition:'Use Z squared',stepByStepSolution:['Take the ratio','Convert nm to Å'],shortcutTrick:'Ratio',commonPitfall:'Units'};
    const out=await post(null); expect(prompt).toContain('No verified answer key was provided'); expect(prompt).toContain('show the calculation and units'); expect(out.stepByStepSolution).toHaveLength(2); expect(out.source).not.toBe('fallback');
    await post(2); expect(prompt).toContain('Option C (4000)');
  });
  it('uses a caller-provided key even without a platform provider', async () => {
    delete process.env.GROQ_API_KEY; process.env.AI_PROVIDER_ORDER='groq';
    gemini.text=JSON.stringify({intuition:'Use ratio', stepByStepSolution:['Use Z squared','Convert units']});
    const key='AIza' + 'A'.repeat(35);
    const out=await post(undefined,key);
    expect(gemini.key).toBe(key); expect(out.keySource).toBe('byok'); expect(out.stepByStepSolution).toHaveLength(2);
  });
  it('rejects a model response without a worked solution', async () => {
    process.env.GROQ_API_KEY='gsk_test-key'; reply={intuition:'Generic advice'}; const out=await post(); expect(out.source).toBe('fallback'); expect(out.stepByStepSolution).toEqual([]); expect(out.note).toMatch(/retry/i);
  });
});

/**
 * @vitest-environment node
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Diagnostics around the provider chain — the half that decides whether a
 * "keys are set but the bot answers with canned text" report can be answered at
 * all:
 *
 *   1. the output-token budget actually reaches the provider, and a response cut
 *      off at that budget is REPORTED as truncated (a half-finished derivation
 *      otherwise reads like a finished one);
 *   2. `only` restricts the chain, which is how /api/ai/probe tests one provider;
 *   3. `generateAndReport` carries the per-provider upstream message that
 *      `generateWithFallback()` drops on its way to `null`;
 *   4. key-state diagnostics distinguish "never set" from "set but rejected for
 *      whitespace/quotes", because `configuredValue()` refuses both silently.
 */

vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    models = { generateContent: async () => ({ text: 'gemini-reply' }) };
  },
  ThinkingLevel: { LOW: 'LOW', HIGH: 'HIGH' },
}));

import {
  aiProviderKeyStates,
  aiProviderStatus,
  generateAndReport,
  generateWithFallback,
  providerHitTokenCap,
  providerModel,
  aiProviderConfig,
} from '../aiProvider';

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

function fakeResponse(status: number, body: unknown): Response {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => (typeof body === 'string' ? {} : body),
    text: async () => text,
    clone: () => fakeResponse(status, body),
  } as unknown as Response;
}

const ENV_KEYS = [
  'GROQ_API_KEY',
  'GROQ_MODEL',
  'GROQ_BASE_URL',
  'GROQ_VISION_MODEL',
  'NVIDIA_API_KEY',
  'NVIDIA_MODEL',
  'NVIDIA_AUTO_MODEL',
  'GEMINI_API_KEY',
  'GEMINI_MODEL',
  'FREEAI_API_KEY',
  'AI_PROVIDER_ORDER',
  'AI_TIMEOUT_MS',
];

const bodies: any[] = [];
function stubChatCompletion(handler: () => Response) {
  bodies.length = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: any, init: any = {}) => {
      if (String(url) === GROQ_URL) bodies.push(JSON.parse(String(init.body || '{}')));
      return handler();
    })
  );
}

beforeEach(() => {
  for (const k of ENV_KEYS) delete process.env[k];
});

afterEach(() => {
  vi.unstubAllGlobals();
  for (const k of ENV_KEYS) delete process.env[k];
});

describe('output budget', () => {
  it('sends max_tokens to an OpenAI-compatible provider', async () => {
    process.env.GROQ_API_KEY = 'gsk_test';
    stubChatCompletion(() =>
      fakeResponse(200, { choices: [{ message: { content: 'x' }, finish_reason: 'stop' }] })
    );
    await generateWithFallback({ prompt: 'q', maxTokens: 4096, label: 'chat' });
    // Groq's catalogue names the field `max_completion_tokens`; NVIDIA keeps
    // `max_tokens`. Either way, the caller's budget must reach the provider.
    expect(bodies[0].max_completion_tokens).toBe(4096);
  });

  it('defaults to 2048 when a caller does not set one', async () => {
    process.env.GROQ_API_KEY = 'gsk_test';
    stubChatCompletion(() =>
      fakeResponse(200, { choices: [{ message: { content: 'x' }, finish_reason: 'stop' }] })
    );
    await generateWithFallback({ prompt: 'q' });
    expect(bodies[0].max_completion_tokens).toBe(2048);
  });

  it('marks a completion that hit the cap as truncated, and a normal one as not', async () => {
    process.env.GROQ_API_KEY = 'gsk_test';
    stubChatCompletion(() =>
      fakeResponse(200, { choices: [{ message: { content: 'step 1 …' }, finish_reason: 'length' }] })
    );
    const cut = await generateWithFallback({ prompt: 'q', maxTokens: 16 });
    expect(cut?.truncated).toBe(true);

    stubChatCompletion(() =>
      fakeResponse(200, { choices: [{ message: { content: 'done' }, finish_reason: 'stop' }] })
    );
    const whole = await generateWithFallback({ prompt: 'q' });
    expect(whole?.truncated).toBeFalsy();
    expect(providerHitTokenCap({ choices: [{ finish_reason: 'LENGTH' }] })).toBe(true);
    expect(providerHitTokenCap({})).toBe(false);
  });
});

describe('aiProviderKeyStates', () => {
  it('separates "unset" from "present but unusable"', () => {
    process.env.GROQ_API_KEY = 'gsk_clean_value';
    process.env.NVIDIA_API_KEY = 'nvapi-abc\ndef'; // a newline INSIDE the value
    process.env.GEMINI_API_KEY = '"AIza-something"'; // quoted
    process.env.FREEAI_API_KEY = '   ';
    const states = aiProviderKeyStates();
    expect(states.groq.state).toBe('ok');
    expect(states.nvidia.state).toBe('rejected');
    expect(states.nvidia.why).toMatch(/space or newline/);
    expect(states.gemini.state).toBe('rejected');
    expect(states.gemini.why).toMatch(/quotes/);
    expect(states.freeai.state).toBe('empty');
  });

  it('still USES a key whose only flaw is trailing whitespace, and says so', () => {
    process.env.GROQ_API_KEY = 'gsk_real_key\n';
    expect(aiProviderKeyStates().groq).toEqual({
      state: 'ok',
      why: 'had leading/trailing whitespace (trimmed before use)',
    });
    expect(aiProviderConfig().groq.key).toBe('gsk_real_key');
  });

  it('reports a whitespace-corrupted key on the status route without leaking it', () => {
    process.env.GROQ_API_KEY = 'gsk_123 456';
    const status = aiProviderStatus();
    expect(status.groqConfigured).toBe(false);
    expect((status.keyStates as any).groq.state).toBe('rejected');
    // The value never appears anywhere in the payload.
    expect(JSON.stringify(status)).not.toContain('gsk_123');
  });

  it('never exposes a key for a provider that is configured and working', () => {
    process.env.GROQ_API_KEY = 'gsk_topsecret';
    expect(JSON.stringify(aiProviderStatus())).not.toContain('gsk_topsecret');
    expect(aiProviderConfig().groq.key).toBe('gsk_topsecret');
  });
});

describe('generateAndReport', () => {
  it('returns the upstream message per provider when the chain gives up', async () => {
    process.env.GROQ_API_KEY = 'gsk_test';
    process.env.AI_PROVIDER_ORDER = 'groq';
    stubChatCompletion(() =>
      fakeResponse(401, { error: { message: 'The provided API key is invalid.' } })
    );
    const report = await generateAndReport({ prompt: 'ping', label: 'probe' });
    expect(report.failed).toBe(true);
    expect(report.text).toBeUndefined();
    expect(report.attempts.join(' ')).toMatch(/groq: groq 401/);
    expect(report.attempts.join(' ')).toMatch(/invalid/);
    expect(typeof report.latencyMs).toBe('number');
  });

  it('passes the answer through when a provider replies', async () => {
    process.env.GROQ_API_KEY = 'gsk_test';
    process.env.AI_PROVIDER_ORDER = 'groq';
    stubChatCompletion(() =>
      fakeResponse(200, { choices: [{ message: { content: 'OK' }, finish_reason: 'stop' }] })
    );
    const report = await generateAndReport({ prompt: 'ping', label: 'probe' });
    expect(report.failed).toBe(false);
    expect(report.text).toBe('OK');
    expect(report.provider).toBe('groq');
    expect(report.attempts).toEqual([]);
  });

  it('honours `only` — a probe naming one provider never calls the others', async () => {
    process.env.GROQ_API_KEY = 'gsk_test';
    process.env.GEMINI_API_KEY = 'AIza-test';
    stubChatCompletion(() => fakeResponse(503, { error: { message: 'upstream down' } }));
    const report = await generateAndReport({ prompt: 'ping', only: ['groq'], label: 'probe' });
    expect(report.failed).toBe(true);
    expect(report.attempts.length).toBe(1);
    expect(report.attempts[0]).toMatch(/^groq:/);
    // Nothing else was attempted: the chain would otherwise have moved on to Gemini.
    expect(report.attempts.join(' ')).not.toMatch(/gemini|nvidia|freeai/);
  });

  it('reports "failed" with no attempts when nothing is configured', async () => {
    const report = await generateAndReport({ prompt: 'ping' });
    expect(report.failed).toBe(true);
    expect(report.attempts).toEqual([]);
    expect(report.provider).toBeUndefined();
  });

  it('still gives a plain null to the chat path (unchanged contract)', async () => {
    process.env.GROQ_API_KEY = 'gsk_test';
    process.env.AI_PROVIDER_ORDER = 'groq';
    stubChatCompletion(() => fakeResponse(429, { error: { message: 'rate limit' } }));
    await expect(generateWithFallback({ prompt: 'q' })).resolves.toBeNull();
  });
});

describe('providerModel', () => {
  it('routes an image to the configured vision model, never the text model', () => {
    process.env.GROQ_MODEL = 'openai/gpt-oss-20b';
    process.env.GROQ_VISION_MODEL = 'qwen/vision-27b';
    const cfg = aiProviderConfig();
    expect(providerModel('groq', cfg)).toBe('openai/gpt-oss-20b');
    expect(providerModel('groq', cfg, true)).toBe('qwen/vision-27b');
  });
});

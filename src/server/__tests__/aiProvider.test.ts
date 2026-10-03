import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The provider chain is the part that decides "which key answers this request",
 * so the behaviour pinned down here is:
 *
 *   1. the order comes from AI_PROVIDER_ORDER (Groq first by default);
 *   2. a provider that fails — or reports an exhausted quota (429) — hands the same request to the next one;
 *   3. a provider without a key is never called at all;
 *   4. an image is never sent to a text-only provider (it would answer as if it
 *      had seen the photo);
 *   5. nothing here ever returns a key value.
 */

const state = vi.hoisted(() => ({
  geminiCalls: [] as any[],
  geminiReply: 'gemini-reply' as string | Error,
  geminiTokens: 42,
  geminiFailFirstCall: null as null | Error,
}));

vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    opts: any;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    constructor(opts: any) {
      this.opts = opts;
    }
    models = {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      generateContent: async (req: any) => {
        state.geminiCalls.push(req);
        if (state.geminiFailFirstCall && state.geminiCalls.length === 1) throw state.geminiFailFirstCall;
        if (state.geminiReply instanceof Error) throw state.geminiReply;
        return { text: state.geminiReply, usageMetadata: { totalTokenCount: state.geminiTokens } };
      },
    };
  },
  ThinkingLevel: { LOW: 'LOW', HIGH: 'HIGH' },
}));

import {
  aiImageProviderOrder,
  aiProviderOrder,
  aiProviderOrderForRequest,
  aiProviderStatus,
  extractOpenAIText,
  generateWithFallback,
  hasAnyAiProvider,
  resetAiProviderDiagnostics,
  selectNvidiaChatModel,
  tightenJson,
} from '../aiProvider';

/** A minimal stand-in for a fetch Response. */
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

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const NVIDIA_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';
const NVIDIA_MODELS_URL = 'https://integrate.api.nvidia.com/v1/models';
const FREEAI_URL = 'https://api.free.ai/v1/chat/';

/** Record every fetch the chain makes, and reply per-URL. */
function stubFetch(handler: (url: string, init: RequestInit) => Response | Promise<Response>) {
  const calls: Array<{ url: string; body: any; headers: any }> = [];
  const fn = vi.fn(async (url: any, init: any = {}) => {
    calls.push({ url: String(url), body: JSON.parse(String(init.body || '{}')), headers: init.headers });
    return handler(String(url), init);
  });
  vi.stubGlobal('fetch', fn);
  return calls;
}

const ENV_KEYS = [
  'GROQ_API_KEY',
  'GROQ_MODEL',
  'GROQ_BASE_URL',
  'GROQ_VISION_MODEL',
  'NVIDIA_API_KEY',
  'NVIDIA_MODEL',
  'NVIDIA_VISION_MODEL',
  'NVIDIA_BASE_URL',
  'NVIDIA_AUTO_MODEL',
  'NVIDIA_MODEL_REFRESH_MS',
  'GEMINI_API_KEY',
  'GEMINI_MODEL',
  'GEMINI_ENABLE_SEARCH',
  'FREEAI_API_KEY',
  'FREEAI_MODEL',
  'FREEAI_BASE_URL',
  'AI_PROVIDER_ORDER',
  'AI_TIMEOUT_MS',
];

beforeEach(() => {
  for (const k of ENV_KEYS) delete process.env[k];
  state.geminiCalls = [];
  state.geminiReply = 'gemini-reply';
  state.geminiTokens = 42;
  state.geminiFailFirstCall = null;
  resetAiProviderDiagnostics();
});

afterEach(() => {
  vi.unstubAllGlobals();
  for (const k of ENV_KEYS) delete process.env[k];
});

describe('AI_PROVIDER_ORDER', () => {
  it('defaults text requests to Groq, NVIDIA, Gemini and free.ai', () => {
    expect(aiProviderOrder()).toEqual(['groq', 'nvidia', 'gemini', 'freeai']);
  });

  it('honours a custom order', () => {
    process.env.AI_PROVIDER_ORDER = 'gemini,groq,freeai,nvidia';
    expect(aiProviderOrder()).toEqual(['gemini', 'groq', 'freeai', 'nvidia']);
  });

  it('drops unknown names and duplicates instead of throwing at boot', () => {
    process.env.AI_PROVIDER_ORDER = 'groq, gemin ,groq,freeai';
    expect(aiProviderOrder()).toEqual(['groq', 'freeai']);
  });

  it('falls back to the default when the value is placeholder text', () => {
    process.env.AI_PROVIDER_ORDER = 'your_order_here';
    // `your_…` is template text, so envValue() reads it as unset.
    expect(aiProviderOrder()).toEqual(['groq', 'nvidia', 'gemini', 'freeai']);
  });

  it('allows a single-provider chain', () => {
    process.env.AI_PROVIDER_ORDER = 'gemini';
    expect(aiProviderOrder()).toEqual(['gemini']);
  });

  it('uses the requested Groq → Gemini → free.ai → NVIDIA ordering for image requests', () => {
    const configured: Array<'groq' | 'nvidia' | 'gemini' | 'freeai'> = ['groq', 'nvidia', 'gemini', 'freeai'];
    expect(aiImageProviderOrder(configured)).toEqual(['groq', 'gemini', 'freeai', 'nvidia']);
    expect(aiProviderOrderForRequest({ image: { data: 'AAAA', mimeType: 'image/png' } }, configured)).toEqual([
      'groq',
      'gemini',
      'freeai',
      'nvidia',
    ]);
    expect(aiProviderOrderForRequest({ image: null }, configured)).toEqual(configured);
  });
});

describe('generateWithFallback', () => {
  it('uses Groq first when its key is configured', async () => {
    process.env.GROQ_API_KEY = 'gsk_test-key';
    process.env.GEMINI_API_KEY = 'gemini-test-key';
    const calls = stubFetch(() =>
      fakeResponse(200, { choices: [{ message: { content: 'from groq' } }], usage: { total_tokens: 9 } })
    );

    const result = await generateWithFallback({ prompt: '2+2?', label: 'test' });

    expect(result?.provider).toBe('groq');
    expect(result?.text).toBe('from groq');
    expect(result?.tokens).toBe(9);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(GROQ_URL);
    expect(calls[0].body.model).toBe('openai/gpt-oss-20b');
    expect(calls[0].body.max_completion_tokens).toBe(2048);
    // The key is sent as a bearer token, never in the URL.
    expect(calls[0].url).not.toContain('gsk_test-key');
    expect(calls[0].headers.Authorization).toBe('Bearer gsk_test-key');
    // Gemini must not be touched when Groq answers.
    expect(state.geminiCalls).toHaveLength(0);
  });

  it('falls back to Gemini when Groq fails', async () => {
    process.env.GROQ_API_KEY = 'gsk_test-key';
    process.env.GEMINI_API_KEY = 'gemini-test-key';
    const calls = stubFetch((url) => (url === GROQ_URL ? fakeResponse(429, { error: 'quota exceeded' }) : fakeResponse(200, {})));

    const result = await generateWithFallback({ prompt: 'explain Newton law', label: 'test' });

    expect(result?.provider).toBe('gemini');
    expect(result?.text).toBe('gemini-reply');
    expect(calls.map((c) => c.url)).toEqual([GROQ_URL]);
    expect(state.geminiCalls).toHaveLength(1);
  });

  it('gives the Gemini SDK call the same hard deadline as the other providers', async () => {
    // Only the Gemini key is set, so only the SDK path runs — the other three
    // providers all go through fetchWithTimeout, and Gemini (the SDK) must
    // carry the same budget or one hung Google endpoint holds the request
    // open while the chain pretends to have a timeout.
    process.env.GEMINI_API_KEY = 'gemini-test-key';
    const calls = stubFetch(() => fakeResponse(200, {}));

    const result = await generateWithFallback({ prompt: 'hello', label: 'test' });

    expect(result?.provider).toBe('gemini');
    expect(state.geminiCalls).toHaveLength(1);
    // Default AI_TIMEOUT_MS is 45 s; the SDK honours httpOptions.timeout.
    expect(state.geminiCalls[0].config.httpOptions?.timeout).toBe(45_000);

    // A per-call override wins.
    await generateWithFallback({ prompt: 'hello', timeoutMs: 12_000, label: 'test' });
    expect(state.geminiCalls).toHaveLength(2);
    expect(state.geminiCalls[1].config.httpOptions?.timeout).toBe(12_000);
    expect(calls).toHaveLength(0); // Gemini answers via the SDK, never fetch
  });

  it('moves from Groq directly to NVIDIA before Gemini for text requests', async () => {
    process.env.GROQ_API_KEY = 'gsk_test-key';
    process.env.NVIDIA_API_KEY = 'nvapi-test-key';
    process.env.GEMINI_API_KEY = 'gemini-test-key';
    const calls = stubFetch((url) =>
      url === GROQ_URL
        ? fakeResponse(503, { error: 'groq unavailable' })
        : fakeResponse(200, { choices: [{ message: { content: 'from nvidia' } }] })
    );

    const result = await generateWithFallback({ prompt: 'explain momentum', label: 'test' });

    expect(result).toMatchObject({ provider: 'nvidia', text: 'from nvidia' });
    expect(calls.map((call) => call.url)).toEqual([GROQ_URL, NVIDIA_URL]);
    expect(state.geminiCalls).toHaveLength(0);
  });

  it('uses NVIDIA when Groq and Gemini have no configured key', async () => {
    process.env.NVIDIA_API_KEY = 'nvapi-test-key';
    const calls = stubFetch(() => fakeResponse(200, { choices: [{ message: { content: 'from nvidia' } }], usage: { total_tokens: 7 } }));

    const result = await generateWithFallback({ prompt: '2+2?', label: 'test' });

    expect(result?.provider).toBe('nvidia');
    expect(result?.text).toBe('from nvidia');
    expect(result?.tokens).toBe(7);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(NVIDIA_URL);
    expect(calls[0].body.model).toBe('z-ai/glm-5.3-flash');
    // The key is sent as a bearer token, never in the URL.
    expect(calls[0].url).not.toContain('nvapi-test-key');
    // Gemini must not be touched when NVIDIA answers.
    expect(state.geminiCalls).toHaveLength(0);
  });

  it('falls back to Gemini when the NVIDIA call fails', async () => {
    process.env.AI_PROVIDER_ORDER = 'nvidia,gemini';
    process.env.NVIDIA_API_KEY = 'nvapi-test-key';
    process.env.GEMINI_API_KEY = 'gemini-test-key';
    const calls = stubFetch((url) => (url === NVIDIA_URL ? fakeResponse(401, { error: 'bad key' }) : fakeResponse(200, {})));

    const result = await generateWithFallback({ prompt: 'explain Newton law', label: 'test' });

    expect(result?.provider).toBe('gemini');
    expect(result?.text).toBe('gemini-reply');
    expect(calls.map((c) => c.url)).toEqual([NVIDIA_URL]);
    expect(state.geminiCalls).toHaveLength(1);
  });

  it('shifts to Gemini when the NVIDIA quota is exhausted (429)', async () => {
    process.env.AI_PROVIDER_ORDER = 'nvidia,gemini';
    process.env.NVIDIA_API_KEY = 'nvapi-test-key';
    process.env.GEMINI_API_KEY = 'gemini-test-key';
    const calls = stubFetch((url) =>
      url === NVIDIA_URL ? fakeResponse(429, { error: 'quota exceeded' }) : fakeResponse(200, {})
    );

    const result = await generateWithFallback({ prompt: 'free tokens over?', label: 'test' });

    expect(result?.provider).toBe('gemini');
    expect(result?.text).toBe('gemini-reply');
    expect(calls.map((c) => c.url)).toEqual([NVIDIA_URL]);
    expect(state.geminiCalls).toHaveLength(1);
  });

  it('falls back to free.ai when both NVIDIA and Gemini fail', async () => {
    process.env.NVIDIA_API_KEY = 'nvapi-test-key';
    process.env.GEMINI_API_KEY = 'gemini-test-key';
    process.env.FREEAI_API_KEY = 'freeai-test-key';
    state.geminiReply = new Error('gemini exploded');
    stubFetch((url) => {
      if (url === NVIDIA_URL) return fakeResponse(500, 'upstream down');
      return fakeResponse(200, { choices: [{ message: { content: 'from freeai' } }] });
    });

    const result = await generateWithFallback({ prompt: 'hi', label: 'test' });

    expect(result?.provider).toBe('freeai');
    expect(result?.text).toBe('from freeai');
  });

  it('returns null (never throws) when every provider fails', async () => {
    process.env.NVIDIA_API_KEY = 'nvapi-test-key';
    process.env.GEMINI_API_KEY = 'gemini-test-key';
    process.env.FREEAI_API_KEY = 'freeai-test-key';
    state.geminiReply = new Error('gemini exploded');
    stubFetch(() => fakeResponse(429, 'rate limited'));

    await expect(generateWithFallback({ prompt: 'hi', label: 'test' })).resolves.toBeNull();
  });

  it('returns null without a single network call when no key is configured', async () => {
    const calls = stubFetch(() => fakeResponse(200, {}));
    const result = await generateWithFallback({ prompt: 'hi', label: 'test' });
    expect(result).toBeNull();
    expect(calls).toHaveLength(0);
    expect(hasAnyAiProvider()).toBe(false);
  });

  it('skips a provider that has no key instead of calling it', async () => {
    // Only Gemini configured, but NVIDIA is first in the default order.
    process.env.GEMINI_API_KEY = 'gemini-test-key';
    const calls = stubFetch(() => fakeResponse(200, {}));
    const result = await generateWithFallback({ prompt: 'hi', label: 'test' });
    expect(result?.provider).toBe('gemini');
    expect(calls).toHaveLength(0);
  });

  it('never sends an image to a provider that cannot see it', async () => {
    process.env.GROQ_API_KEY = 'gsk_test-key'; // text-only model -> not vision capable
    process.env.NVIDIA_API_KEY = 'nvapi-test-key'; // text-only model -> not vision capable
    process.env.GEMINI_API_KEY = 'gemini-test-key';
    const calls = stubFetch(() => fakeResponse(200, { choices: [{ message: { content: 'x' } }] }));

    await generateWithFallback({
      prompt: 'solve this',
      image: { data: 'AAAA', mimeType: 'image/png' },
      label: 'test',
    });

    // Groq, NVIDIA and free.ai have no configured vision model, so only Gemini should be called.
    expect(calls).toHaveLength(0);
    expect(state.geminiCalls).toHaveLength(1);
    const contents = state.geminiCalls[0].contents;
    const last = contents[contents.length - 1];
    expect(last.parts[0].inlineData.mimeType).toBe('image/png');
  });

  it('uses an explicitly configured Groq vision model for image questions', async () => {
    process.env.GROQ_API_KEY = 'gsk_test-key';
    process.env.GROQ_VISION_MODEL = 'qwen/qwen3.8-27b';
    const calls = stubFetch(() => fakeResponse(200, { choices: [{ message: { content: 'image answer' } }] }));

    const result = await generateWithFallback({
      prompt: 'solve this',
      image: { data: 'AAAA', mimeType: 'image/png' },
      label: 'test',
    });

    expect(result?.provider).toBe('groq');
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(GROQ_URL);
    expect(calls[0].body.model).toBe('qwen/qwen3.8-27b');
    expect(calls[0].body.messages.at(-1).content).toEqual([
      { type: 'image_url', image_url: { url: 'data:image/png;base64,AAAA' } },
      { type: 'text', text: 'solve this' },
    ]);
  });

  it('uses Groq then Gemini before NVIDIA for an image request', async () => {
    process.env.GROQ_API_KEY = 'gsk_test-key';
    process.env.GROQ_VISION_MODEL = 'qwen/qwen3.8-27b';
    process.env.NVIDIA_API_KEY = 'nvapi-test-key';
    process.env.NVIDIA_VISION_MODEL = 'meta/llama-3.2-90b-vision-instruct';
    process.env.GEMINI_API_KEY = 'gemini-test-key';
    const calls = stubFetch((url) =>
      url === GROQ_URL ? fakeResponse(503, { error: 'groq temporarily unavailable' }) : fakeResponse(200, {})
    );

    const result = await generateWithFallback({
      prompt: 'solve this photo',
      image: { data: 'AAAA', mimeType: 'image/png' },
      label: 'test',
    });

    expect(result?.provider).toBe('gemini');
    expect(calls.map((call) => call.url)).toEqual([GROQ_URL]);
    expect(state.geminiCalls).toHaveLength(1);
  });

  it('keeps NVIDIA last for an image after Groq and Gemini fail; free.ai is safely skipped', async () => {
    process.env.GROQ_API_KEY = 'gsk_test-key';
    process.env.GROQ_VISION_MODEL = 'qwen/qwen3.8-27b';
    process.env.NVIDIA_API_KEY = 'nvapi-test-key';
    process.env.NVIDIA_VISION_MODEL = 'meta/llama-3.2-90b-vision-instruct';
    process.env.GEMINI_API_KEY = 'gemini-test-key';
    process.env.FREEAI_API_KEY = 'freeai-test-key';
    state.geminiReply = new Error('gemini unavailable');
    const calls = stubFetch((url) =>
      url === GROQ_URL
        ? fakeResponse(503, { error: 'groq temporarily unavailable' })
        : fakeResponse(200, { choices: [{ message: { content: 'nvidia vision answer' } }] })
    );

    const result = await generateWithFallback({
      prompt: 'solve this photo',
      image: { data: 'AAAA', mimeType: 'image/png' },
      label: 'test',
    });

    expect(result).toMatchObject({ provider: 'nvidia', model: 'meta/llama-3.2-90b-vision-instruct' });
    // free.ai never receives an image that it cannot read, even though it stays
    // between Gemini and NVIDIA in the image fallback order.
    expect(calls.map((call) => call.url)).toEqual([GROQ_URL, NVIDIA_URL]);
    expect(state.geminiCalls).toHaveLength(1);
  });

  it('retries NVIDIA once without JSON mode when the model rejects it', async () => {
    process.env.NVIDIA_API_KEY = 'nvapi-test-key';
    let attempt = 0;
    const calls = stubFetch(() => {
      attempt += 1;
      // First call (with response_format) is rejected, second succeeds.
      return attempt === 1 ? fakeResponse(400, 'response_format not supported') : fakeResponse(200, { choices: [{ message: { content: '{"ok":true}' } }] });
    });

    const result = await generateWithFallback({ prompt: 'give json', json: true, label: 'test' });

    expect(calls).toHaveLength(2);
    expect(calls[0].body.response_format).toEqual({ type: 'json_object' });
    expect(calls[1].body.response_format).toBeUndefined();
    expect(result?.text).toBe('{"ok":true}');
  });

  it('passes the persona and history through to whichever provider answers', async () => {
    process.env.NVIDIA_API_KEY = 'nvapi-test-key';
    const calls = stubFetch(() => fakeResponse(200, { choices: [{ message: { content: 'ok' } }] }));

    await generateWithFallback({
      system: 'You are a JEE tutor.',
      prompt: 'what is torque?',
      history: [
        { role: 'user', text: 'hi' },
        { role: 'assistant', text: 'hello' },
      ],
      label: 'test',
    });

    expect(calls[0].body.messages).toEqual([
      { role: 'system', content: 'You are a JEE tutor.' },
      { role: 'user', content: 'hi' },
      { role: 'assistant', content: 'hello' },
      { role: 'user', content: 'what is torque?' },
    ]);
  });
});

describe('NVIDIA live model tracking', () => {
  it('uses a vetted live text-chat model when NVIDIA_MODEL=auto', async () => {
    process.env.NVIDIA_API_KEY = 'nvapi-test-key';
    process.env.NVIDIA_MODEL = 'auto';
    process.env.AI_PROVIDER_ORDER = 'nvidia';
    const calls = stubFetch((url) => {
      if (url === NVIDIA_MODELS_URL) {
        return fakeResponse(200, {
          data: [
            { id: 'nvidia/nv-embed-v2' },
            { id: 'meta/llama-3.2-90b-vision-instruct' },
            { id: 'acme/general-chat' },
            { id: 'z-ai/glm-5.3-flash' },
          ],
        });
      }
      return fakeResponse(200, { choices: [{ message: { content: 'live answer' } }] });
    });

    const result = await generateWithFallback({ prompt: 'hello', label: 'test' });

    expect(result).toMatchObject({ provider: 'nvidia', model: 'z-ai/glm-5.3-flash', text: 'live answer' });
    expect(calls.map((call) => call.url)).toEqual([NVIDIA_MODELS_URL, NVIDIA_URL]);
    expect(calls[1].body.model).toBe('z-ai/glm-5.3-flash');
    expect(calls[0].headers.Authorization).toBe('Bearer nvapi-test-key');
    const status = aiProviderStatus();
    expect(status.nvidiaModelAuto).toBe(true);
    expect(status.nvidiaResolvedModel).toBe('z-ai/glm-5.3-flash');
  });

  it('filters media, safety, embedding and vision catalogue entries when selecting chat', () => {
    expect(
      selectNvidiaChatModel([
        { id: 'nvidia/nv-embed-v2' },
        { id: 'meta/llama-3.2-90b-vision-instruct' },
        { id: 'nvidia/llama-3.1-nemotron-nano-vl-8b-v1' },
        { id: 'provider/opaque-id', capabilities: ['chat', 'vision'] },
        { id: 'nvidia/llama-guard-4-12b' },
        { id: 'nvidia/tts-fast' },
        { id: 'school/general-chat' },
      ])
    ).toBe('school/general-chat');
  });

  it('honours a still-working pinned NVIDIA model without catalog discovery', async () => {
    process.env.NVIDIA_API_KEY = 'nvapi-test-key';
    process.env.NVIDIA_MODEL = 'operator/pinned-chat-model';
    process.env.AI_PROVIDER_ORDER = 'nvidia';
    const calls = stubFetch(() => fakeResponse(200, { choices: [{ message: { content: 'pinned answer' } }] }));

    const result = await generateWithFallback({ prompt: 'hello', label: 'test' });

    expect(result?.model).toBe('operator/pinned-chat-model');
    expect(calls.map((call) => call.url)).toEqual([NVIDIA_URL]);
    expect(calls[0].body.model).toBe('operator/pinned-chat-model');
  });

  it.each([404, 410])('recovers from a retired pinned model after NVIDIA returns %i', async (retiredStatus) => {
    process.env.NVIDIA_API_KEY = 'nvapi-test-key';
    process.env.NVIDIA_MODEL = 'operator/retired-chat-model';
    process.env.NVIDIA_AUTO_MODEL = 'true';
    process.env.AI_PROVIDER_ORDER = 'nvidia';
    const calls = stubFetch((url, init) => {
      if (url === NVIDIA_MODELS_URL) return fakeResponse(200, { data: [{ id: 'z-ai/glm-5.3-flash' }] });
      const model = JSON.parse(String(init.body || '{}')).model;
      return model === 'operator/retired-chat-model'
        ? fakeResponse(retiredStatus, { detail: 'model not found or retired' })
        : fakeResponse(200, { choices: [{ message: { content: 'recovered answer' } }] });
    });

    const result = await generateWithFallback({ prompt: 'hello', label: 'test' });

    expect(result).toMatchObject({ provider: 'nvidia', model: 'z-ai/glm-5.3-flash', text: 'recovered answer' });
    expect(calls.map((call) => call.url)).toEqual([NVIDIA_URL, NVIDIA_MODELS_URL, NVIDIA_URL]);
    expect(calls.map((call) => call.body.model)).toEqual(['operator/retired-chat-model', undefined, 'z-ai/glm-5.3-flash']);
    expect(aiProviderStatus().nvidiaResolvedModel).toBe('z-ai/glm-5.3-flash');
  });

  it('recovers from NVIDIA’s model-specific 400 response but not an unrelated JSON-mode 400', async () => {
    process.env.NVIDIA_API_KEY = 'nvapi-test-key';
    process.env.NVIDIA_MODEL = 'operator/retired-chat-model';
    process.env.AI_PROVIDER_ORDER = 'nvidia';
    const calls = stubFetch((url, init) => {
      if (url === NVIDIA_MODELS_URL) return fakeResponse(200, { data: [{ id: 'z-ai/glm-5.3-flash' }] });
      const model = JSON.parse(String(init.body || '{}')).model;
      return model === 'operator/retired-chat-model'
        ? fakeResponse(400, { error: { message: 'The requested model is unavailable' } })
        : fakeResponse(200, { choices: [{ message: { content: 'recovered answer' } }] });
    });

    const result = await generateWithFallback({ prompt: 'hello', json: true, label: 'test' });

    expect(result?.model).toBe('z-ai/glm-5.3-flash');
    // A model-specific 400 must move directly to discovery, not be mistaken for
    // unsupported JSON mode and re-sent to the known-retired model.
    expect(calls.map((call) => call.url)).toEqual([NVIDIA_URL, NVIDIA_MODELS_URL, NVIDIA_URL]);
  });

  it('does not query the catalog when automatic retirement recovery is disabled', async () => {
    process.env.NVIDIA_API_KEY = 'nvapi-test-key';
    process.env.NVIDIA_MODEL = 'operator/retired-chat-model';
    process.env.NVIDIA_AUTO_MODEL = 'false';
    process.env.AI_PROVIDER_ORDER = 'nvidia';
    const calls = stubFetch(() => fakeResponse(410, { detail: 'model retired' }));

    await expect(generateWithFallback({ prompt: 'hello', label: 'test' })).resolves.toBeNull();

    expect(calls.map((call) => call.url)).toEqual([NVIDIA_URL]);
    expect((aiProviderStatus().lastError as Record<string, { message: string }>).nvidia.message).toContain(
      'automatic model tracking is off'
    );
  });

  it('uses a discovered auto model from the cache rather than re-listing models for every message', async () => {
    process.env.NVIDIA_API_KEY = 'nvapi-test-key';
    process.env.NVIDIA_MODEL = 'auto';
    process.env.AI_PROVIDER_ORDER = 'nvidia';
    const calls = stubFetch((url) =>
      url === NVIDIA_MODELS_URL
        ? fakeResponse(200, { data: [{ id: 'z-ai/glm-5.3-flash' }] })
        : fakeResponse(200, { choices: [{ message: { content: 'answer' } }] })
    );

    await generateWithFallback({ prompt: 'first', label: 'test' });
    await generateWithFallback({ prompt: 'second', label: 'test' });

    expect(calls.map((call) => call.url)).toEqual([NVIDIA_MODELS_URL, NVIDIA_URL, NVIDIA_URL]);
  });

  it('deduplicates concurrent automatic catalogue lookups', async () => {
    process.env.NVIDIA_API_KEY = 'nvapi-test-key';
    process.env.NVIDIA_MODEL = 'auto';
    process.env.AI_PROVIDER_ORDER = 'nvidia';
    let releaseCatalogue: ((response: Response) => void) | undefined;
    const catalogue = new Promise<Response>((resolve) => {
      releaseCatalogue = resolve;
    });
    const calls = stubFetch((url) =>
      url === NVIDIA_MODELS_URL
        ? catalogue
        : fakeResponse(200, { choices: [{ message: { content: 'answer' } }] })
    );

    const first = generateWithFallback({ prompt: 'first', label: 'test' });
    await vi.waitFor(() => expect(calls).toHaveLength(1));
    const second = generateWithFallback({ prompt: 'second', label: 'test' });
    expect(calls).toHaveLength(1);
    releaseCatalogue?.(fakeResponse(200, { data: [{ id: 'z-ai/glm-5.3-flash' }] }));

    await expect(Promise.all([first, second])).resolves.toEqual([
      expect.objectContaining({ model: 'z-ai/glm-5.3-flash' }),
      expect.objectContaining({ model: 'z-ai/glm-5.3-flash' }),
    ]);
    expect(calls.map((call) => call.url)).toEqual([NVIDIA_MODELS_URL, NVIDIA_URL, NVIDIA_URL]);
  });

  it('never applies automatic text-model replacement to an explicitly configured vision model', async () => {
    process.env.NVIDIA_API_KEY = 'nvapi-test-key';
    process.env.NVIDIA_MODEL = 'auto';
    process.env.NVIDIA_VISION_MODEL = 'meta/llama-3.2-90b-vision-instruct';
    process.env.AI_PROVIDER_ORDER = 'nvidia';
    const calls = stubFetch(() => fakeResponse(200, { choices: [{ message: { content: 'vision answer' } }] }));

    const result = await generateWithFallback({
      prompt: 'read this question',
      image: { data: 'AAAA', mimeType: 'image/png' },
      label: 'test',
    });

    expect(result?.model).toBe('meta/llama-3.2-90b-vision-instruct');
    expect(calls.map((call) => call.url)).toEqual([NVIDIA_URL]);
    expect(calls[0].body.messages.at(-1).content[0].type).toBe('image_url');
  });
});

describe('output cleanup', () => {
  it('reads thinking-model replies that leave content empty', () => {
    expect(extractOpenAIText({ choices: [{ message: { content: null, reasoning_content: 'the answer is 4' } }] })).toBe('the answer is 4');
    expect(extractOpenAIText({ choices: [{ message: { content: 'plain' } }] })).toBe('plain');
    expect(extractOpenAIText({})).toBe('');
  });

  it('reduces a chatty reply to its JSON object', () => {
    expect(tightenJson('Sure! Here it is:\n```json\n{"a":1}\n```')).toBe('{"a":1}');
    expect(tightenJson('no json here')).toBe('no json here');
    expect(tightenJson('')).toBe('');
  });
});

describe('aiProviderStatus', () => {
  it('reports the chain without ever exposing a key', async () => {
    process.env.AI_PROVIDER_ORDER = 'nvidia,gemini,freeai';
    process.env.NVIDIA_API_KEY = 'nvapi-super-secret-key';
    process.env.GEMINI_API_KEY = 'gemini-super-secret-key';
    process.env.FREEAI_API_KEY = 'freeai-super-secret-key';
    state.geminiReply = new Error('boom: nvapi-super-secret-key leaked in an SDK error message');
    // Force the failure path so a redacted message lands in diagnostics.
    await generateWithFallback({ prompt: 'hi', label: 'test', temperature: 0 });

    const status = aiProviderStatus();
    const serialised = JSON.stringify(status);
    expect(serialised).not.toContain('nvapi-super-secret-key');
    expect(serialised).not.toContain('gemini-super-secret-key');
    expect(serialised).not.toContain('freeai-super-secret-key');
    expect(status.configured).toBe(true);
    expect(status.activeProvider).toBe('nvidia');
    expect(status.nvidiaConfigured).toBe(true);
    expect((status.lastError as Record<string, { message: string }>).gemini.message).toContain('nvapi-***');
  });

  it('reports Groq securely and identifies a configured provider omitted from the order', async () => {
    process.env.GROQ_API_KEY = 'gsk_this-must-not-leak';
    process.env.GEMINI_API_KEY = 'gemini-test-key';
    process.env.AI_PROVIDER_ORDER = 'gemini';
    state.geminiReply = new Error('gsk_this-must-not-leak appeared in an upstream error');

    await generateWithFallback({ prompt: 'hi', label: 'test' });

    const status = aiProviderStatus();
    const serialised = JSON.stringify(status);
    expect(status.groqConfigured).toBe(true);
    expect(status.configuredButExcluded).toEqual(['groq']);
    expect(serialised).not.toContain('gsk_this-must-not-leak');
    expect((status.lastError as Record<string, { message: string }>).gemini.message).toContain('gsk_***');
  });
});

// ---------------------------------------------------------------------------
// Search grounding.
//
// Live failure this pins down: the chatbot stated stale/invented current
// affairs "facts" (a retired CM, a non-existent MP) with full confidence.
// NVIDIA retirement recovery is covered alongside model discovery above.
// ---------------------------------------------------------------------------
describe('Gemini search grounding', () => {
  beforeEach(() => {
    process.env.GEMINI_API_KEY = 'gemini-test-key';
    process.env.AI_PROVIDER_ORDER = 'gemini';
  });

  it('attaches the Google Search tool to free-form chat turns by default', async () => {
    const result = await generateWithFallback({ prompt: 'Who is the current CM of Bihar?', label: 'test' });
    expect(result?.provider).toBe('gemini');
    expect(state.geminiCalls).toHaveLength(1);
    expect(state.geminiCalls[0].config.tools).toEqual([{ googleSearch: {} }]);
  });

  it('keeps JSON-mode analysis calls ungrounded', async () => {
    state.geminiReply = '{"ok":true}';
    await generateWithFallback({ prompt: 'analyse this attempt', json: true, label: 'test' });
    expect(state.geminiCalls[0].config.tools).toBeUndefined();
    expect(state.geminiCalls[0].config.responseMimeType).toBe('application/json');
  });

  it('honours GEMINI_ENABLE_SEARCH=false', async () => {
    process.env.GEMINI_ENABLE_SEARCH = 'false';
    await generateWithFallback({ prompt: 'hi', label: 'test' });
    expect(state.geminiCalls[0].config.tools).toBeUndefined();
  });

  it('retries once without the tool when Gemini rejects search grounding', async () => {
    state.geminiFailFirstCall = new Error('400 INVALID_ARGUMENT: google_search tool is not supported here');
    const result = await generateWithFallback({ prompt: 'current affairs question', label: 'test' });
    expect(result?.text).toBe('gemini-reply');
    expect(state.geminiCalls).toHaveLength(2);
    expect(state.geminiCalls[0].config.tools).toEqual([{ googleSearch: {} }]);
    expect(state.geminiCalls[1].config.tools).toBeUndefined();
  });

  it('does not retry on a real outage (503 high demand)', async () => {
    state.geminiReply = new Error('503 UNAVAILABLE: high demand, try again later');
    await expect(generateWithFallback({ prompt: 'hi', label: 'test' })).resolves.toBeNull();
    expect(state.geminiCalls).toHaveLength(1);
  });
});

/**
 * Regression for the reported "my AI has a key, but it says Nitish Kumar is
 * Bihar's CM" bug: Groq (first in the default order) answered a "who holds
 * this office right now" question from its training cutoff, so the Gemini
 * key the operator had ALSO configured — the one with live Google Search
 * grounding — was never even tried. `aiProviderOrderForRequest` now puts the
 * search-grounded provider first for exactly this shape of question.
 */
describe('current-affairs routing (the "who is the current CM" bug)', () => {
  it('tries the search-grounded provider FIRST for a "who holds this office now" question', () => {
    const configured: Array<'groq' | 'nvidia' | 'gemini' | 'freeai'> = ['groq', 'nvidia', 'gemini', 'freeai'];
    expect(aiProviderOrderForRequest({ prompt: 'Who is the current CM of Bihar?' }, configured)).toEqual([
      'gemini',
      'groq',
      'nvidia',
      'freeai',
    ]);
    // Hinglish phrasing, no literal "current" — still an implicit "right now" ask.
    expect(aiProviderOrderForRequest({ prompt: 'abhi Bihar ka CM kaun hai' }, configured)).toEqual([
      'gemini',
      'groq',
      'nvidia',
      'freeai',
    ]);
  });

  it('leaves a clearly historical question on the configured (cost/speed) order', () => {
    const configured: Array<'groq' | 'nvidia' | 'gemini' | 'freeai'> = ['groq', 'nvidia', 'gemini', 'freeai'];
    expect(aiProviderOrderForRequest({ prompt: 'Who was the first CM of Bihar?' }, configured)).toEqual(configured);
    expect(aiProviderOrderForRequest({ prompt: 'Who was the former CM before Nitish Kumar?' }, configured)).toEqual(
      configured,
    );
  });

  it('leaves an ordinary doubt-solving question untouched', () => {
    const configured: Array<'groq' | 'nvidia' | 'gemini' | 'freeai'> = ['groq', 'nvidia', 'gemini', 'freeai'];
    expect(aiProviderOrderForRequest({ prompt: 'Solve x^2 + 2x + 1 = 0' }, configured)).toEqual(configured);
  });

  it('does nothing when Gemini is not even in the configured chain', () => {
    const configured: Array<'groq' | 'nvidia'> = ['groq', 'nvidia'];
    expect(aiProviderOrderForRequest({ prompt: 'Who is the current CM of Bihar?' }, configured)).toEqual(configured);
  });

  it('end-to-end: Gemini answers (with search) even though Groq is configured and would have succeeded', async () => {
    process.env.GROQ_API_KEY = 'gsk_test-key';
    process.env.GEMINI_API_KEY = 'gemini-test-key';
    state.geminiReply = 'Samrat Choudhary is the current CM of Bihar.';
    const calls = stubFetch(() =>
      fakeResponse(200, { choices: [{ message: { content: 'Nitish Kumar (stale training data)' } }] })
    );

    const result = await generateWithFallback({ prompt: 'Who is the current CM of Bihar?', label: 'test' });

    expect(result?.provider).toBe('gemini');
    expect(result?.text).toBe('Samrat Choudhary is the current CM of Bihar.');
    // Groq — first in AI_PROVIDER_ORDER — must never even be called for this question.
    expect(calls).toHaveLength(0);
    expect(state.geminiCalls).toHaveLength(1);
    expect(state.geminiCalls[0].config.tools).toEqual([{ googleSearch: {} }]);
  });

  it('still falls back to Groq for this same question when no Gemini key is configured', async () => {
    process.env.GROQ_API_KEY = 'gsk_test-key';
    const calls = stubFetch(() =>
      fakeResponse(200, { choices: [{ message: { content: 'from groq' } }] })
    );

    const result = await generateWithFallback({ prompt: 'Who is the current CM of Bihar?', label: 'test' });

    expect(result?.provider).toBe('groq');
    expect(calls).toHaveLength(1);
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  aiProviderConfig,
  byokFirstOrder,
  configForRequest,
  generateWithFallback,
  hasAnyAiProvider,
  hasAnyAiProviderForRequest,
  redactKeyFromError,
  resetAiProviderDiagnostics,
} from '../aiProvider';

/**
 * BYOK / community / campus keys.
 *
 * The client's quota engine (`checkAndConsumeAiQuota`) picks a key for each AI
 * call — the student's own, a shared community key, or the school's campus key
 * — and the server is expected to spend THAT key for that one request. Before
 * this, nothing ever reached the server: the box said "Unlimited (Own Key)"
 * while every call was billed to the platform key.
 *
 * The rules pinned here:
 *   1. an override replaces the Gemini key;
 *   2. the caller's key goes FIRST in the chain (bug, 2026-10-29: swapping only
 *      `gemini.key` left Groq — on the PLATFORM key — answering every request,
 *      so the panel said "your own key" while the reply block said `groq`, and
 *      the learner's key was never even tested);
 *   3. every other provider, model and search setting stays as configured;
 *   4. the base config object is never mutated (requests are per-request);
 *   5. no override (or a blank one) leaves the platform config exactly as is;
 *   6. a result carries `keySource` so the UI labels the answer honestly, and a
 *      refused caller key is reported (redacted) instead of silently ignored.
 */
const ENV_KEYS = [
  'GROQ_API_KEY',
  'NVIDIA_API_KEY',
  'GEMINI_API_KEY',
  'FREEAI_API_KEY',
  'AI_PROVIDER_ORDER',
];

beforeEach(() => {
  for (const key of ENV_KEYS) delete process.env[key];
});

describe('configForRequest — caller-supplied Gemini key', () => {
  it('replaces only the Gemini key and leaves everything else as configured', () => {
    process.env.GEMINI_API_KEY = 'platform-gemini-key';
    process.env.GROQ_API_KEY = 'platform-groq-key';
    process.env.AI_PROVIDER_ORDER = 'groq,gemini,freeai';

    const base = aiProviderConfig();
    const scoped = configForRequest({ geminiKeyOverride: 'AIzaUserSuppliedKey1234567890abcdefghij' });

    expect(scoped.gemini.key).toBe('AIzaUserSuppliedKey1234567890abcdefghij');
    expect(scoped.groq.key).toBe(base.groq.key);
    expect(scoped.gemini.model).toBe(base.gemini.model);
    // The caller's key leads; the rest of the configured order is untouched.
    expect(scoped.order).toEqual(['gemini', 'groq', 'freeai']);
    expect(scoped.order.filter((n) => n !== 'gemini')).toEqual(base.order.filter((n) => n !== 'gemini'));
    // The shared config is rebuilt per request; the override must not leak into it.
    expect(aiProviderConfig().gemini.key).toBe('platform-gemini-key');
  });

  it('trims the key and ignores a blank one', () => {
    process.env.GEMINI_API_KEY = 'platform-gemini-key';

    expect(configForRequest({ geminiKeyOverride: '  AIzaPadded  ' }).gemini.key).toBe('AIzaPadded');
    expect(configForRequest({ geminiKeyOverride: '   ' }).gemini.key).toBe('platform-gemini-key');
    expect(configForRequest({}).gemini.key).toBe('platform-gemini-key');
  });
});

describe('hasAnyAiProviderForRequest — a student key is a provider', () => {
  it('answers yes for a BYOK request even when the server holds no key', () => {
    // The study route used to gate on the platform config alone and answered 503
    // "AI not configured" to a learner who had just supplied their own key.
    expect(hasAnyAiProvider()).toBe(false);
    expect(hasAnyAiProviderForRequest({ geminiKeyOverride: 'AIzaUserSuppliedKey1234567890abcdefghij' })).toBe(true);
  });

  it('still answers no when neither side has a key', () => {
    expect(hasAnyAiProviderForRequest({})).toBe(false);
    expect(hasAnyAiProviderForRequest({ geminiKeyOverride: '   ' })).toBe(false);
  });
});

describe('byokFirstOrder', () => {
  it('moves the caller-key provider to the front exactly once', () => {
    expect(byokFirstOrder(['groq', 'nvidia', 'gemini', 'freeai'])).toEqual(['gemini', 'groq', 'nvidia', 'freeai']);
    expect(byokFirstOrder(['gemini', 'groq'])).toEqual(['gemini', 'groq']);
    expect(byokFirstOrder(['groq', 'nvidia'])).toEqual(['gemini', 'groq', 'nvidia']);
  });
});

describe('redactKeyFromError', () => {
  it('never echoes the key back to the browser', () => {
    const key = 'AIzaSyVerySecretKey1234567890abcdefg';
    const out = redactKeyFromError(`400 API key not valid: ${key}`, key);
    expect(out).not.toContain(key);
    expect(out).toContain('API key not valid');
  });
});

describe('generateWithFallback — key attribution', () => {
  const KEY = 'AIzaSyMyOwnPersonalKey1234567890abcdef';

  beforeEach(() => {
    resetAiProviderDiagnostics();
    vi.unstubAllGlobals();
    for (const k of ENV_KEYS) delete process.env[k];
  });

  it('reports byok when the caller key answered', async () => {
    process.env.GEMINI_API_KEY = 'platform-gemini-key';
    process.env.GROQ_API_KEY = 'platform-groq-key';
    // Gemini answers 200, Groq would too — the caller key must be tried first.
    const fetchMock = vi.fn(async (url: any) => {
      const href = String(url);
      if (href.includes('generativelanguage')) {
        return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'OK' }] } }] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      throw new Error(`unexpected fetch: ${href}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await generateWithFallback({ prompt: 'hi', geminiKeyOverride: KEY, only: ['gemini'] });
    expect(result?.keySource).toBe('byok');
    expect(result?.byokError).toBeUndefined();
    expect(fetchMock).toHaveBeenCalled();
  });

  it('falls back to a platform provider and says the key was refused', async () => {
    process.env.GEMINI_API_KEY = 'platform-gemini-key';
    process.env.GROQ_API_KEY = 'platform-groq-key';
    process.env.AI_PROVIDER_ORDER = 'gemini,groq';

    const fetchMock = vi.fn(async (url: any) => {
      const href = String(url);
      if (href.includes('generativelanguage')) {
        return new Response(JSON.stringify({ error: { code: 400, message: `API key not valid: ${KEY}` } }), {
          status: 400,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (href.includes('api.groq.com')) {
        return new Response(
          JSON.stringify({ choices: [{ message: { content: 'ok from groq' } }], usage: { total_tokens: 4 } }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      throw new Error(`unexpected fetch: ${href}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await generateWithFallback({ prompt: 'hi', geminiKeyOverride: KEY });
    expect(result?.provider).toBe('groq');
    expect(result?.keySource).toBe('platform');
    // The reason travels back for the UI, with the key removed.
    expect(result?.byokError).toBeTruthy();
    expect(result?.byokError).not.toContain(KEY);
  });
});

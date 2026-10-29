import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  checkGeminiKey,
  GEMINI_KEY_SHAPE,
  keyFingerprint,
  looksLikeGeminiKey,
  redactApiKey,
} from '../aiKeyCheck';

/**
 * "Kisi ki key active karne se pehle system me kuch run karke dekho."
 *
 * These tests pin the check that decides whether a pasted key may be activated.
 * The report behind them: a student saved a key, deleted it in Google AI Studio,
 * and the app still showed "your own key" for every answer. Shape validation
 * alone cannot catch that — only a real round-trip can.
 *
 * Everything here runs offline: Google's two calls are faked, and the point of
 * each case is the VERDICT (what the UI is allowed to claim), not the transport.
 */

const KEY = 'AIzaSyFakeButWellShapedKey1234567890abc'; // AIza + 35 chars
const MODEL = 'gemini-test-flash';

type Reply = { status: number; body: any };

function mockGoogle(opts: {
  models?: Reply;
  generate?: Reply;
  throwOn?: 'models' | 'generate';
}): typeof fetch {
  return (async (url: any) => {
    const href = String(url);
    const isModels = /\/models\?/.test(href) || href.endsWith('/models');
    const reply = isModels ? opts.models : opts.generate;
    if (opts.throwOn === (isModels ? 'models' : 'generate')) {
      throw Object.assign(new Error('getaddrinfo ENOTFOUND generativelanguage.googleapis.com'), {
        name: 'TypeError',
      });
    }
    const body = reply ?? { status: 200, body: { models: [] } };
    return new Response(JSON.stringify(body.body), {
      status: body.status,
      headers: { 'content-type': 'application/json' },
    });
  }) as unknown as typeof fetch;
}

const okModels: Reply = {
  status: 200,
  body: { models: [{ name: `models/${MODEL}`, supportedGenerationMethods: ['generateContent', 'countTokens'] }] },
};
const okGenerate: Reply = {
  status: 200,
  body: { candidates: [{ content: { parts: [{ text: 'OK' }] } }] },
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('key shape + redaction helpers', () => {
  it('accepts a real-looking AI Studio key and rejects the rest', () => {
    expect(looksLikeGeminiKey(KEY)).toBe(true);
    expect(looksLikeGeminiKey(`  ${KEY}  `)).toBe(true);
    expect(looksLikeGeminiKey('sk-proj-something')).toBe(false);
    expect(looksLikeGeminiKey('AIza short')).toBe(false);
    expect(looksLikeGeminiKey('')).toBe(false);
    expect(looksLikeGeminiKey(undefined)).toBe(false);
    // The regex is exported so the server route and the browser agree.
    expect(GEMINI_KEY_SHAPE.test(KEY)).toBe(true);
  });

  it('shows only the last four characters', () => {
    expect(keyFingerprint(KEY)).toBe(`…${KEY.slice(-4)}`);
    expect(keyFingerprint('ab')).toBe('');
  });

  it('redacts the key (and its tail) from any message we return', () => {
    const message = `400 INVALID_ARGUMENT: API key not valid ${KEY} (tail ${KEY.slice(-6)})`;
    const out = redactApiKey(message, KEY);
    expect(out).not.toContain(KEY);
    expect(out).not.toContain(KEY.slice(-6));
    expect(out).toContain('API key not valid');
  });
});

describe('checkGeminiKey — a key is valid ONLY after a real generation', () => {
  it('reports valid when Google accepts the key AND a generation comes back', async () => {
    const result = await checkGeminiKey(KEY, {
      model: MODEL,
      fetchImpl: mockGoogle({ models: okModels, generate: okGenerate }),
    });

    expect(result.ok).toBe(true);
    expect(result.verdict).toBe('valid');
    expect(result.model).toBe(MODEL);
    expect(result.fingerprint).toBe(`…${KEY.slice(-4)}`);
    expect(result.message).toMatch(/pass/i);
    // The response must never carry the key itself.
    expect(JSON.stringify(result)).not.toContain(KEY);
  });

  it('reports invalid (and does NOT save) when Google says the key is not valid', async () => {
    const result = await checkGeminiKey(KEY, {
      model: MODEL,
      fetchImpl: mockGoogle({
        models: {
          status: 400,
          body: { error: { code: 400, status: 'INVALID_ARGUMENT', message: `API key not valid. ${KEY}` } },
        },
      }),
    });

    expect(result.ok).toBe(false);
    expect(result.verdict).toBe('invalid');
    expect(result.status).toBe(400);
    expect(result.message).toMatch(/reject|delete|revoke|galat|invalid/i);
    expect(result.message).not.toContain(KEY);
  });

  it('separates a disabled API / key restriction from a dead key', async () => {
    const result = await checkGeminiKey(KEY, {
      model: MODEL,
      fetchImpl: mockGoogle({
        models: {
          status: 403,
          body: { error: { code: 403, status: 'PERMISSION_DENIED', message: 'Generative Language API has not been used in project 1' } },
        },
      }),
    });

    expect(result.ok).toBe(false);
    expect(result.verdict).toBe('blocked');
    expect(result.retryable).toBe(true);
    expect(result.message).toMatch(/restriction|enable|permission/i);
  });

  it('treats a rate-limited key as quota, not as valid', async () => {
    const result = await checkGeminiKey(KEY, {
      model: MODEL,
      fetchImpl: mockGoogle({
        models: okModels,
        generate: {
          status: 429,
          body: { error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: 'Resource has been exhausted' } },
        },
      }),
    });

    expect(result.ok).toBe(false);
    expect(result.verdict).toBe('quota');
    expect(result.retryable).toBe(true);
  });

  it('reports model trouble when the key works but no usable model exists', async () => {
    const result = await checkGeminiKey(KEY, {
      model: MODEL,
      fetchImpl: mockGoogle({ models: { status: 200, body: { models: [] } } }),
    });

    expect(result.ok).toBe(false);
    expect(result.verdict).toBe('model');
  });

  it('survives an offline network and says the key is not the problem', async () => {
    const result = await checkGeminiKey(KEY, {
      model: MODEL,
      fetchImpl: mockGoogle({ throwOn: 'models' }),
    });

    expect(result.ok).toBe(false);
    expect(result.verdict).toBe('network');
    expect(result.retryable).toBe(true);
    expect(result.message).toMatch(/thodi der|network|pahunch|jawab/i);
  });

  it('never calls Google for a value that is not shaped like a key', async () => {
    const spy = vi.fn();
    vi.stubGlobal('fetch', spy);
    const result = await checkGeminiKey('my-secret-password', { fetchImpl: spy as unknown as typeof fetch });

    expect(result.verdict).toBe('shape');
    expect(result.ok).toBe(false);
    expect(spy).not.toHaveBeenCalled();
  });

  it('tests the configured model when Google offers it', async () => {
    const result = await checkGeminiKey(KEY, {
      model: MODEL,
      fetchImpl: mockGoogle({
        models: okModels,
        generate: okGenerate,
      }),
    });
    expect(result.model).toBe(MODEL);
  });

  it('falls back to another generateContent model instead of failing on a retired model id', async () => {
    const result = await checkGeminiKey(KEY, {
      model: 'gemini-retired-model',
      fetchImpl: mockGoogle({
        models: {
          status: 200,
          body: {
            models: [
              { name: 'models/text-embedding-004', supportedGenerationMethods: ['embedContent'] },
              { name: 'models/gemini-live-flash', supportedGenerationMethods: ['generateContent'] },
            ],
          },
        },
        generate: okGenerate,
      }),
    });

    expect(result.ok).toBe(true);
    expect(result.model).toBe('gemini-live-flash');
  });
});

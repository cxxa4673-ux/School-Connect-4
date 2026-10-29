import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  checkGeminiKey,
  API_KEY_SHAPE,
  KEY_CHECK_QUESTION,
  keyFingerprint,
  looksLikeApiKey,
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
 * Second report (same day): a real key was refused with "this does not look
 * like a key", because the check demanded the `AIza` prefix — but AI Studio also
 * issues `AQ.Ab8RN6…` keys. So the shape test is now prefix-agnostic, and the
 * ONLY thing that makes a key valid is the AI answering a question.
 *
 * Everything here runs offline: Google's two calls are faked, and the point of
 * each case is the VERDICT (what the UI is allowed to claim), not the transport.
 */

const KEY = 'AIzaSyFakeButWellShapedKey1234567890abc'; // AIza + 35 chars
const MODEL = 'gemini-test-flash';

type Reply = { status: number; body: any };

interface MockCalls {
  headers: Record<string, string>[];
  bodies: any[];
}

function mockGoogle(
  opts: {
    models?: Reply;
    generate?: Reply;
    throwOn?: 'models' | 'generate';
  },
  calls: MockCalls = { headers: [], bodies: [] },
): typeof fetch {
  return (async (url: any, init: any = {}) => {
    const href = String(url);
    const isModels = /\/models(\?|$)/.test(href);
    const reply = isModels ? opts.models : opts.generate;
    calls.headers.push({ ...(init.headers || {}) });
    if (init.body) {
      try {
        calls.bodies.push(JSON.parse(String(init.body)));
      } catch {
        calls.bodies.push(String(init.body));
      }
    }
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
  body: { candidates: [{ content: { parts: [{ text: '42' }] } }] },
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('key shape + redaction helpers', () => {
  const NEW_FORMAT_KEY = 'AQ.Ab8RN6Lkx9Q2vT3mW1pZ0aBcDeFgHiJkLmN'; // what AI Studio now issues

  it('does NOT demand the AIza prefix — newer AI Studio keys must work', () => {
    // The reported bug: a real key was rejected before Google was even asked.
    expect(looksLikeApiKey(NEW_FORMAT_KEY)).toBe(true);
    expect(looksLikeApiKey(KEY)).toBe(true);
    expect(API_KEY_SHAPE.test(NEW_FORMAT_KEY)).toBe(true);
  });

  it('still rejects what is always a broken paste', () => {
    expect(looksLikeApiKey(`  ${KEY}  `)).toBe(true); // outer whitespace is trimmed
    expect(looksLikeApiKey('AIzaSy Key With Spaces 1234567890abcdef')).toBe(false);
    expect(looksLikeApiKey('AIza short')).toBe(false);
    expect(looksLikeApiKey('')).toBe(false);
    expect(looksLikeApiKey(undefined)).toBe(false);
    expect(looksLikeApiKey('x'.repeat(400))).toBe(false);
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

  it('ASKS A QUESTION and shows the answer as the proof', async () => {
    const calls: MockCalls = { headers: [], bodies: [] };
    const result = await checkGeminiKey(KEY, {
      model: MODEL,
      fetchImpl: mockGoogle({ models: okModels, generate: okGenerate }, calls),
    });

    // The prompt sent to Google is a real question, not "reply with OK".
    const sent = JSON.stringify(calls.bodies.at(-1));
    expect(sent).toContain('19 + 23');
    expect(result.question).toBe(KEY_CHECK_QUESTION);
    expect(result.answer).toBe('42');
    expect(result.answeredCorrectly).toBe(true);
    // …and the student is shown the exchange, not just a claim.
    expect(result.message).toContain('42');
  });

  it('sends the key in a header, never in the URL (access logs stay clean)', async () => {
    const urls: string[] = [];
    const fetchImpl = (async (url: any, init: any = {}) => {
      urls.push(String(url));
      expect(String(init.headers?.['x-goog-api-key'])).toBe(KEY);
      const isModels = /\/models(\?|$)/.test(String(url));
      const body = isModels ? okModels.body : okGenerate.body;
      return new Response(JSON.stringify(body), { status: 200 });
    }) as unknown as typeof fetch;

    await checkGeminiKey(KEY, { model: MODEL, fetchImpl });
    expect(urls.length).toBeGreaterThan(0);
    for (const url of urls) expect(url).not.toContain(KEY);
  });

  it('works for a newer-format (AQ…) key end to end', async () => {
    const newKey = 'AQ.Ab8RN6Lkx9Q2vT3mW1pZ0aBcDeFgHiJkLmN';
    const result = await checkGeminiKey(newKey, {
      model: MODEL,
      fetchImpl: mockGoogle({ models: okModels, generate: okGenerate }),
    });
    expect(result.ok).toBe(true);
    expect(result.verdict).toBe('valid');
    expect(result.fingerprint).toBe(`…${newKey.slice(-4)}`);
  });

  it('refuses to call a key valid when nothing answered', async () => {
    // 200 with no candidate text = request accepted, but no answer. By the
    // agreed rule ("AI reply diya to key kaam kar rahi hai"), that is NOT proof.
    const result = await checkGeminiKey(KEY, {
      model: MODEL,
      fetchImpl: mockGoogle({ models: okModels, generate: { status: 200, body: { candidates: [] } } }),
    });

    expect(result.ok).toBe(false);
    expect(result.verdict).toBe('noreply');
    expect(result.retryable).toBe(true);
    expect(result.message).toMatch(/jawab nahi diya/i);
  });

  it('accepts an answer that is right in words, and says so honestly', async () => {
    const result = await checkGeminiKey(KEY, {
      model: MODEL,
      fetchImpl: mockGoogle({
        models: okModels,
        generate: { status: 200, body: { candidates: [{ content: { parts: [{ text: '19 + 23 = 42' }] } }] } },
      }),
    });
    expect(result.ok).toBe(true);
    expect(result.answeredCorrectly).toBe(true);
    expect(result.answer).toBe('19 + 23 = 42');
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

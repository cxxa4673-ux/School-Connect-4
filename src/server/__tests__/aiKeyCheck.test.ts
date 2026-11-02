import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  checkGeminiKey,
  API_KEY_SHAPE,
  KEY_CHECK_QUESTION,
  keyFingerprint,
  looksLikeApiKey,
  redactApiKey,
  transportProfile,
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
    expect(result.message).toMatch(/khaali jawab|jawab nahi diya/i);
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

  it('reports model trouble when every model on the key fails as "not found"', async () => {
    const result = await checkGeminiKey(KEY, {
      model: MODEL,
      fetchImpl: mockGoogle({
        models: { status: 200, body: { models: [{ name: `models/${MODEL}`, supportedGenerationMethods: ['generateContent'] }] } },
        generate: { status: 404, body: { error: { code: 404, status: 'NOT_FOUND', message: 'model not found' } } },
      }),
    });

    expect(result.ok).toBe(false);
    expect(result.verdict).toBe('model');
  });

  it('falls back to well-known models when the catalogue comes back empty', async () => {
    // An empty catalogue is not an answer; the question still has to be asked.
    const calls: MockCalls = { headers: [], bodies: [] };
    const result = await checkGeminiKey(KEY, {
      model: MODEL,
      fetchImpl: mockGoogle({ models: { status: 200, body: { models: [] } }, generate: okGenerate }, calls),
    });
    expect(result.ok).toBe(true);
    expect(calls.bodies.length).toBeGreaterThan(0);
  });

  it('survives an offline network and says the key is not the problem', async () => {
    const result = await checkGeminiKey(KEY, {
      model: MODEL,
      fetchImpl: mockGoogle({ throwOn: 'generate' }),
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
    // The configured model id is retired (404) — the catalogue names a live one.
    const fetchImpl = (async (url: any) => {
      const href = String(url);
      if (/\/models(\?|$)/.test(href)) {
        return new Response(
          JSON.stringify({
            models: [
              { name: 'models/text-embedding-004', supportedGenerationMethods: ['embedContent'] },
              { name: 'models/gemini-live-flash', supportedGenerationMethods: ['generateContent'] },
            ],
          }),
          { status: 200 },
        );
      }
      if (href.includes('gemini-retired-model')) {
        return new Response(JSON.stringify({ error: { code: 404, status: 'NOT_FOUND', message: 'not found' } }), {
          status: 404,
        });
      }
      return new Response(JSON.stringify(okGenerate.body), { status: 200 });
    }) as unknown as typeof fetch;

    const result = await checkGeminiKey(KEY, { model: 'gemini-retired-model', fetchImpl });
    expect(result.ok).toBe(true);
    expect(result.model).toBe('gemini-live-flash');
  });
});

describe('a flaky hop is not a verdict about the key', () => {
  const flaky = (failTimes: number, mode: 'throw' | 'timeout' = 'throw'): typeof fetch => {
    let seen = 0;
    return (async (url: any) => {
      const isModels = /\/models(\?|$)/.test(String(url));
      seen += 1;
      if (isModels && seen <= failTimes) {
        if (mode === 'timeout') throw Object.assign(new Error('The operation was aborted'), { name: 'AbortError' });
        throw new TypeError('fetch failed: getaddrinfo ENOTFOUND generativelanguage.googleapis.com');
      }
      const body = isModels ? okModels.body : okGenerate.body;
      return new Response(JSON.stringify(body), { status: 200 });
    }) as unknown as typeof fetch;
  };

  it('retries a failed call once and still proves the key', async () => {
    // First /models call throws (DNS/connection blip) — the retry succeeds.
    const result = await checkGeminiKey(KEY, { model: MODEL, fetchImpl: flaky(1) });
    expect(result.ok).toBe(true);
    expect(result.verdict).toBe('valid');
  });

  it('proves the key even when the catalogue cannot be reached', async () => {
    // The configured model id is unknown (404), and /models is unreachable — the
    // catalogue is a convenience, so the known model names must still be asked.
    let modelsCalls = 0;
    const fetchImpl = (async (url: any) => {
      const href = String(url);
      if (/\/models(\?|$)/.test(href)) {
        modelsCalls += 1;
        throw new TypeError('fetch failed: getaddrinfo ENOTFOUND');
      }
      if (href.includes(encodeURIComponent(MODEL)) || href.includes(MODEL)) {
        return new Response(JSON.stringify({ error: { code: 404, status: 'NOT_FOUND' } }), { status: 404 });
      }
      return new Response(JSON.stringify(okGenerate.body), { status: 200 });
    }) as unknown as typeof fetch;

    const result = await checkGeminiKey(KEY, { model: MODEL, fetchImpl });
    expect(modelsCalls).toBeGreaterThan(0); // the catalogue WAS consulted
    expect(result.ok).toBe(true);
    expect(result.answer).toBe('42');
  });

  it('reports network WITH a cause when nothing answers at all', async () => {
    const fetchImpl = (async () => {
      throw new TypeError('fetch failed: getaddrinfo ENOTFOUND generativelanguage.googleapis.com');
    }) as unknown as typeof fetch;

    const result = await checkGeminiKey(KEY, { model: MODEL, fetchImpl });
    expect(result.verdict).toBe('network');
    expect(result.ok).toBe(false);
    expect(result.detail).toMatch(/DNS|ENOTFOUND/);
    // The key is never echoed back in the diagnostic.
    expect(JSON.stringify(result)).not.toContain(KEY);
  });

  it('names a timeout as a timeout', async () => {
    const fetchImpl = (async () => {
      throw Object.assign(new Error('The operation was aborted'), { name: 'AbortError' });
    }) as unknown as typeof fetch;

    const result = await checkGeminiKey(KEY, { model: MODEL, timeoutMs: 2_000, fetchImpl });
    expect(result.verdict).toBe('network');
    expect(result.detail).toMatch(/timeout/i);
  });
});

describe('the question is the test — nothing else is on the critical path', () => {
  it('proves a healthy key with a single request (no catalogue round-trip)', async () => {
    // The reported failure came from an extra `/models` call that could fail on
    // its own; it is now a fallback, so a working key costs exactly one call.
    const urls: string[] = [];
    const fetchImpl = (async (url: any) => {
      urls.push(String(url));
      return new Response(JSON.stringify(okGenerate.body), { status: 200 });
    }) as unknown as typeof fetch;

    const result = await checkGeminiKey(KEY, { model: MODEL, fetchImpl });
    expect(result.ok).toBe(true);
    expect(urls).toHaveLength(1);
    expect(urls[0]).toContain(':generateContent');
  });

  it('a catalogue called later never overwrites a real verdict', async () => {
    // Key rejected on the question → reported at once, no catalogue detour.
    const urls: string[] = [];
    const fetchImpl = (async (url: any) => {
      urls.push(String(url));
      return new Response(
        JSON.stringify({ error: { code: 400, status: 'INVALID_ARGUMENT', message: 'API key not valid' } }),
        { status: 400 },
      );
    }) as unknown as typeof fetch;

    const result = await checkGeminiKey(KEY, { model: MODEL, fetchImpl });
    expect(result.verdict).toBe('invalid');
    expect(urls).toHaveLength(1);
  });
});

describe('thinking models must not make a valid key look dead', () => {
  /**
   * The production failure (2026-10-30): the deployment answers with
   * `gemini-3.7-flash`, a THINKING model. The check asked its question with
   * `maxOutputTokens: 32`, the model spent the whole budget thinking and returned
   * `finishReason: MAX_TOKENS` with zero text — so a key Google had just accepted
   * came back as "no answer". Verified against Google: the same key listed models
   * and `gemini-3.7-flash` fine; only the answer was missing.
   */
  const thinkingModel = (opts: { honourThinkingConfig: boolean }): typeof fetch =>
    (async (url: any, init: any = {}) => {
      const body = JSON.parse(String(init.body || '{}'));
      const cfg = body.generationConfig || {};
      if (cfg.thinkingConfig && !opts.honourThinkingConfig) {
        return new Response(
          JSON.stringify({ error: { code: 400, status: 'INVALID_ARGUMENT', message: 'Unknown name "thinkingConfig"' } }),
          { status: 400 },
        );
      }
      const thinkingBudget = cfg.thinkingConfig ? 0 : Number(cfg.maxOutputTokens || 0);
      // A thinking model with a small budget writes its reasoning and stops.
      if (thinkingBudget < 200) {
        return new Response(
          JSON.stringify({
            candidates: [
              {
                finishReason: 'MAX_TOKENS',
                content: { parts: [{ text: 'Let me think about 19 + 23. Nineteen plus twenty', thought: true }] },
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: '42' }] } }] }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;

  it('turns thinking off, so the question gets a real answer', async () => {
    const result = await checkGeminiKey(KEY, { model: MODEL, fetchImpl: thinkingModel({ honourThinkingConfig: true }) });
    expect(result.ok).toBe(true);
    expect(result.answer).toBe('42');
    expect(result.answeredCorrectly).toBe(true);
  });

  it('retries without thinkingConfig when the model rejects it', async () => {
    const result = await checkGeminiKey(KEY, { model: MODEL, fetchImpl: thinkingModel({ honourThinkingConfig: false }) });
    expect(result.ok).toBe(true);
    expect(result.answer).toBe('42');
  });

  it('never counts the model\'s private reasoning as an answer', async () => {
    // Only thought parts came back → that is NOT proof the key can answer.
    const fetchImpl = (async () =>
      new Response(
        JSON.stringify({
          candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: 'thinking…', thought: true }] } }],
        }),
        { status: 200 },
      )) as unknown as typeof fetch;

    const result = await checkGeminiKey(KEY, {
      model: MODEL,
      fetchImpl,
      totalBudgetMs: 6_000,
    });
    expect(result.ok).toBe(false);
    expect(['noreply', 'model']).toContain(result.verdict);
    expect(result.detail).toMatch(/MAX_TOKENS|NOT_FOUND|model/i);
  });
});

describe('credential transport must never decide the verdict', () => {
  it('retries with ?key= when header auth is refused for credential reasons', async () => {
    const urls: string[] = [];
    const fetchImpl = (async (url: any, init: any = {}) => {
      const href = String(url);
      urls.push(href);
      const hasQueryKey = /[?&]key=/.test(href);
      const hasHeader = Boolean(init.headers?.['x-goog-api-key']);
      if (hasHeader && !hasQueryKey) {
        return new Response(
          JSON.stringify({ error: { code: 401, status: 'UNAUTHENTICATED', message: 'API key not valid' } }),
          { status: 401 },
        );
      }
      return new Response(JSON.stringify(okGenerate.body), { status: 200 });
    }) as unknown as typeof fetch;

    const result = await checkGeminiKey(KEY, { model: MODEL, fetchImpl });
    expect(result.ok).toBe(true);
    expect(result.answer).toBe('42');
  });
});

describe('a hung connection is a routing fact, not a verdict about the key', () => {
  const hung = (() => {
    const err = new Error('This operation was aborted');
    err.name = 'AbortError';
    return Promise.reject(err);
  }) as unknown as typeof fetch;

  it('retries the same request over IPv4 before giving up', async () => {
    // fetch's socket sits there until the timeout (what an unroutable IPv6 path
    // does); the IPv4-pinned transport answers at once.
    const calls: Array<{ family?: number; body?: string }> = [];
    const httpsImpl = (async (url: string, opts: any) => {
      calls.push({ family: opts.family, body: opts.body });
      expect(url).toContain(':generateContent');
      return { status: 200, text: JSON.stringify(okGenerate.body) };
    }) as any;

    const result = await checkGeminiKey(KEY, { model: MODEL, fetchImpl: hung, httpsImpl });
    expect(result.ok).toBe(true);
    expect(result.answer).toBe('42');
    expect(calls[0].family).toBe(4);
    // The key still travels in the header, and it is the same question.
    expect(calls[0].body).toContain('19 + 23');
  });

  it('says which hop failed instead of blaming the student', async () => {
    const httpsImpl = (async () => {
      throw new Error('connect ETIMEDOUT 142.250.x.x:443');
    }) as any;

    const result = await checkGeminiKey(KEY, {
      model: MODEL,
      fetchImpl: hung,
      httpsImpl,
      probeImpl: async () => 'dns 2x4/2x6 tcp4 no 3500ms tcp6 no 3500ms',
    });

    expect(result.ok).toBe(false);
    expect(result.verdict).toBe('network');
    expect(result.retryable).toBe(true);
    expect(result.message).toMatch(/Google tak nahi pahunch paye/);
    expect(result.message).toMatch(/Key galat nahi hai/);
    // The small print names the reachability facts — that is what makes this
    // debuggable without server logs.
    expect(result.detail).toContain('tcp4 no');
    expect(result.detail).toContain('tcp6 no');
    // And the budget message is not double-labelled any more.
    expect(result.detail).not.toMatch(/timeout: timeout:/);
  });

  it('does not run the probe when Google actually answered', async () => {
    let probes = 0;
    const fetchImpl = (async () =>
      new Response(
        JSON.stringify({ error: { code: 400, status: 'INVALID_ARGUMENT', message: 'API key not valid' } }),
        { status: 400 },
      )) as unknown as typeof fetch;

    const result = await checkGeminiKey(KEY, {
      model: MODEL,
      fetchImpl,
      probeImpl: async () => {
        probes += 1;
        return 'dns 2x4/2x6';
      },
    });

    expect(result.verdict).toBe('invalid');
    expect(probes).toBe(0);
  });

  it('profiles DNS and both families without touching the key', async () => {
    const profile = await transportProfile('localhost', 250);
    expect(profile).toMatch(/^dns \d+x4\/\d+x6/);
    // Port 1 on loopback is closed in every sane environment.
    expect(profile).toMatch(/tcp[46] (no|ok)/);
    expect(profile).not.toMatch(/AIza|AQ\./);
  });
});

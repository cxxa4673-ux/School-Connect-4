import { afterEach, describe, expect, it, vi } from 'vitest';
import { freeaiTts } from '../freeaiService';

/**
 * The free.ai proxies used to answer a bare "TTS failed (502)", which told the
 * student nothing and sent the developer looking for a bug that was really an
 * upstream quota/model problem. The server now returns the upstream reason in
 * `detail`, and the client must actually show it.
 */

function jsonResponse(status: number, body: unknown): Response {
  const text = JSON.stringify(body);
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => text,
    blob: async () => new Blob([text]),
  } as unknown as Response;
}

function audioResponse(): Response {
  return {
    ok: true,
    status: 200,
    json: async () => ({}),
    text: async () => 'audio',
    blob: async () => new Blob(['ID3audio'], { type: 'audio/mpeg' }),
  } as unknown as Response;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('freeaiTts error messages', () => {
  it('returns audio on success', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => audioResponse()));
    const blob = await freeaiTts('hello');
    expect(blob.type).toBe('audio/mpeg');
  });

  it('shows the upstream reason, not just "failed (502)"', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse(502, {
          error: 'free.ai TTS request failed.',
          detail: 'free.ai 402: {"error":"insufficient tokens for tts model"}',
        })
      )
    );

    await expect(freeaiTts('hello')).rejects.toThrow(/insufficient tokens for tts model/);
  });

  it('says the key is missing on a 503', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse(503, { error: 'FREEAI_API_KEY is not configured on the server.' }))
    );
    await expect(freeaiTts('hello')).rejects.toThrow(/FREEAI_API_KEY/);
  });

  it('asks for sign-in on a 401', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(401, { error: 'unauthorized' })));
    await expect(freeaiTts('hello')).rejects.toThrow(/sign-in/);
  });

  it('says to slow down on a 429', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(429, { error: 'rate limited' })));
    await expect(freeaiTts('hello')).rejects.toThrow(/thodi der baad/);
  });

  it('returns 504 as "ne time limit ke andar jawab nahi diya"', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse(504, { error: 'free.ai TTS request timed out.', detail: 'free.ai took longer than 45000ms to respond' })
      )
    );
    // The server's own `detail` is more useful than a translated guess, so it wins.
    await expect(freeaiTts('hello')).rejects.toThrow(/timed out/);
    await expect(freeaiTts('hello')).rejects.toThrow(/45000ms/);
  });

  it('explains a stalled request instead of leaving the spinner running', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        const err = new Error('The operation was aborted due to timeout');
        err.name = 'AbortError';
        throw err;
      })
    );
    // TTS ka apna deadline hai (100 s — lambi text ka clip banana chat se
    // zyada der leta hai), isliye message 100 second bolta hai, 60 nahi.
    await expect(freeaiTts('hello')).rejects.toThrow(/100 second me jawab nahi diya/);
  });

  it('names a dead network instead of the bare "fetch failed"', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('fetch failed'); }));
    await expect(freeaiTts('hello')).rejects.toThrow(/Server se connect nahi ho paya/);
  });

  it('posts the text to the same-origin proxy (the key stays on the server)', async () => {
    const calls: Array<{ url: string; body: any }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: any, init: any = {}) => {
        calls.push({ url: String(url), body: JSON.parse(String(init.body || '{}')) });
        return audioResponse();
      })
    );

    await freeaiTts('Namaste', { voice: 'alloy', model: 'kokoro' });
    expect(calls[0].url).toBe('/api/freeai/tts');
    expect(calls[0].body).toMatchObject({ text: 'Namaste', voice: 'alloy', model: 'kokoro' });
  });
});

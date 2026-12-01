import { afterEach, describe, expect, it, vi } from 'vitest';
import { getProgressReport, sendAIChatMessage } from '../aiService';
import { deadlineSignal, describeNetworkError } from '../requestDeadline';

/**
 * sendAIChatMessage backs the Connect AI assistant and the peer/AI chat in
 * AppContext. It used to fire an unbounded fetch and rethrow the browser's own
 * "fetch failed", so a stalled or offline call produced a spinner that never
 * stopped and then a message that explained nothing.
 */

function jsonResponse(status: number, body: unknown, asText = false): Response {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => (asText ? Promise.reject(new Error('not json')) : body),
    text: async () => text,
  } as unknown as Response;
}

function abortError(): Error {
  const err = new Error('The operation timed out');
  err.name = 'AbortError';
  return err;
}

const call = () =>
  sendAIChatMessage([{ id: 'm1', sender: 'user', text: 'explain torque', timestamp: 'now' }], 'student', 'JEE Main', 'u1');

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('sendAIChatMessage', () => {
  it('returns the reply text', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(200, { reply: 'Torque is r × F.' })));
    await expect(call()).resolves.toEqual({
        text: 'Torque is r × F.',
        source: undefined,
        note: undefined,
        // Absent from the payload means 'skip': the service must not let a missing
        // check read as approval.
        check: 'skip',
        weakness: undefined,
        weaknessKind: undefined,
      });
  });

  it('reports when the server refused the key it was sent', async () => {
    // The badge said "your own key", the quota engine charged it as BYOK, and the
    // route refused the shape and answered with the platform key. The reply has
    // to carry that fact or the panel keeps the wrong badge.
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse(200, { reply: 'ok', byokIgnored: true })),
    );
    const answer = await call();
    expect(answer.byokIgnored).toBe(true);
  });

  it('leaves the flag off when the key was used', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(200, { reply: 'ok' })));
    // Not `false`: existing callers compare the whole result object.
    expect('byokIgnored' in (await call())).toBe(false);
  });

  /**
   * BYOK / community / campus keys: the quota engine picks one, and the server
   * must receive it — otherwise "Unlimited (Own Key)" is a lie and the platform
   * key pays for every call.
   */
  it('forwards the caller-supplied AI key the quota engine selected', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(200, { reply: 'ok' }));
    vi.stubGlobal('fetch', fetchMock);
    const key = `AIza${'a'.repeat(35)}`;

    await sendAIChatMessage(
      [{ id: 'm1', sender: 'user', text: 'hi', timestamp: 'now' }],
      'student',
      'JEE Main',
      'u1',
      undefined,
      undefined,
      key,
    );

    const body = JSON.parse(String((fetchMock.mock.calls[0] as unknown[])[1] && ((fetchMock.mock.calls[0] as unknown[])[1] as RequestInit).body));
    expect(body.byokKey).toBe(key);
  });

  it('drops a key that is not shaped like a Google AI Studio key', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(200, { reply: 'ok' }));
    vi.stubGlobal('fetch', fetchMock);

    await sendAIChatMessage(
      [{ id: 'm1', sender: 'user', text: 'hi', timestamp: 'now' }],
      'student',
      'JEE Main',
      'u1',
      undefined,
      undefined,
      'sk-not-a-google-key',
    );

    const body = JSON.parse(String(((fetchMock.mock.calls[0] as unknown[])[1] as RequestInit).body));
    expect(body.byokKey).toBeUndefined();
  });

  /**
   * A canned offline reply has to be identifiable as DATA, not only as prose:
   * the bubble renders a "canned reply" band from `source`/`note`, so a student
   * cannot mistake generic "3-step approach" text for a solved question.
   */
  it('carries the server source and note so a fallback is visibly a fallback', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse(200, { reply: "Here's a reliable 3-step approach:", source: 'fallback', note: 'no AI provider key is configured' })
      )
    );
    await expect(call()).resolves.toEqual({
      text: "Here's a reliable 3-step approach:",
      source: 'fallback',
      note: 'no AI provider key is configured',
      check: 'skip',
    });
  });

  it('passes a server verification verdict through to the transcript', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse(200, { reply: 'x = 5', source: 'groq', check: 'agree' })
      )
    );
    await expect(call()).resolves.toEqual({
      text: 'x = 5',
      source: 'groq',
      note: undefined,
      check: 'agree',
      weakness: undefined,
      weaknessKind: undefined,
    });
    // Anything other than the two real verdicts is normalised to 'skip', so a
    // provider that returns garbage in `check` can never render a green tick.
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(200, { reply: 'x = 5', check: 'verified-by-model' })));
    await expect(call()).resolves.toMatchObject({ check: 'skip' });
  });

  it('carries the weakness labels as data, and drops anything malformed', async () => {
    // The UI stamps that paragraph "from your own records", which is only true when it IS
    // a row of records — so a `tail` that is not an array (or is empty) must not survive.
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse(200, {
          reply: 'Torque = r × F.',
          tail: [{ label: 'Physics — Rotational Motion', howMany: 3 }],
          weaknessKind: 'linked',
        })
      )
    );
    await expect(call()).resolves.toMatchObject({
      weakness: [{ label: 'Physics — Rotational Motion', howMany: 3 }],
      weaknessKind: 'linked',
    });

    for (const tail of [undefined, 'you are weak in Physics', [], {}]) {
      vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(200, { reply: 'ok', tail })));
      const out = await call();
      expect(out.weakness).toBeUndefined();
      expect(out.weaknessKind).toBeUndefined();
    }
  });

  it('sends a deadline so the spinner cannot hang forever', async () => {
    let init: RequestInit | undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, i: RequestInit = {}) => {
        init = i;
        return jsonResponse(200, { reply: 'ok' });
      })
    );
    await call();
    expect(init?.signal).toBeTruthy();
  });

  it('says the server stalled instead of leaking "The operation timed out"', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw abortError(); }));
    await expect(call()).rejects.toThrow(/60 second me jawab nahi diya/);
  });

  it('names a dead network', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('fetch failed'); }));
    await expect(call()).rejects.toThrow(/Server se connect nahi ho paya \(fetch failed\)/);
  });

  it('keeps a plain-text error body rather than dropping it', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(500, 'upstream exploded', true)));
    await expect(call()).rejects.toThrow(/upstream exploded/);
  });

  it('maps 401 / 429 / 504 to messages a student can act on', async () => {
    const cases: Array<[number, unknown, RegExp]> = [
      [401, { error: 'nope' }, /sign-in/],
      [429, { error: 'slow down' }, /thodi der baad/],
      [504, { error: 'upstream timed out' }, /upstream timed out/],
    ];
    for (const [status, body, expected] of cases) {
      vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(status, body)));
      await expect(call()).rejects.toThrow(expected);
    }
  });
});

describe('requestDeadline helpers', () => {
  it('produces a signal when AbortSignal.timeout exists', () => {
    expect(deadlineSignal(10)).toBeTruthy();
  });

  it('describes a stall and a network failure differently', () => {
    expect(describeNetworkError(abortError(), 5000).message).toMatch(/5 second/);
    expect(describeNetworkError(new TypeError('fetch failed')).message).toMatch(/connect nahi ho paya/);
  });
});



describe('progress report privacy', () => {
  it('selects the latest ten attempts in chronological order regardless of input order', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(200, { source: 'local' }));
    vi.stubGlobal('fetch', fetchMock);
    const attempts = Array.from({ length: 12 }, (_, i) => ({ testTitle: `Test ${i + 1}`, completedAt: `2026-10-${String(i + 1).padStart(2, '0')}` } as any));
    await getProgressReport('Child', attempts.reverse(), []);
    const body = JSON.parse(String(((fetchMock.mock.calls[0] as unknown[])[1] as RequestInit).body));
    expect(body.testHistory.map((a: any) => a.testTitle)).toEqual(Array.from({ length: 10 }, (_, i) => `Test ${i + 3}`));
  });

  it('sends only the information needed for analysis, not account IDs or individual responses', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(200, { source: 'ai' }));
    vi.stubGlobal('fetch', fetchMock);
    await getProgressReport('Child', [{
      id: 'private-id', userId: 'private-user', testId: 'private-test', testTitle: 'Mock',
      completedAt: '2026-10-01', score: 7, maxScore: 10, accuracy: 70,
      subjectScores: { Physics: { attempted: 10, correct: 7 } }, questionResponses: { secret: 'answer' },
      aiAnalysis: { private: 'text' },
    } as any], [{ id: 'private-chapter', subject: 'Physics', name: 'Light', status: 'In Progress', topics: [{ id: 'private-topic', name: 'Lenses', completed: true }] } as any]);
    const body = JSON.parse(String(((fetchMock.mock.calls[0] as unknown[])[1] as RequestInit).body));
    expect(body.studentName).toBe('Child');
    expect(body.testHistory[0]).toEqual({ testTitle: 'Mock', completedAt: '2026-10-01', score: 7, maxScore: 10, accuracy: 70, subjectScores: { Physics: { attempted: 10, correct: 7 } } });
    expect(body.syllabusProgress[0]).toEqual({ subject: 'Physics', name: 'Light', status: 'In Progress', topics: [{ name: 'Lenses', completed: true }] });
    expect(JSON.stringify(body)).not.toMatch(/private-|questionResponses|aiAnalysis/);
  });
});

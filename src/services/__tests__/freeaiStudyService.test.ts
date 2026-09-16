import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runStudyTool } from '../freeaiStudyService';

/**
 * The study call is the slowest one in the app (the server allows ~90s before
 * it gives up). Without a client deadline the "Generating…" spinner simply
 * never stops, and a late answer can overwrite the thing the student actually
 * asked for next — so cancellation has to be quiet.
 */

// The service attaches the Supabase session via serverAuth's dynamic import.
// Mock the singleton so the self-heal path (401 → refreshSession → retry once)
// is exercised without a real Supabase project.
const supabaseAuth = vi.hoisted(() => ({
  getSession: vi.fn(),
  refreshSession: vi.fn(),
}));
vi.mock('../../lib/supabase', () => ({
  getSupabase: () => ({ auth: supabaseAuth }),
}));

const input = { task: 'explain' as const, subject: 'Physics', level: 'Class 11', topic: 'torque' };

function jsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as unknown as Response;
}

function abortError(name = 'AbortError', message = 'aborted'): Error {
  const err = new Error(message);
  err.name = name;
  return err;
}

let lastInit: RequestInit | undefined;

beforeEach(() => {
  lastInit = undefined;
  supabaseAuth.getSession.mockReset();
  supabaseAuth.refreshSession.mockReset();
  // Default: no Supabase session at all (demo/local mode) — plain JSON headers.
  supabaseAuth.getSession.mockResolvedValue({ data: { session: null } });
  supabaseAuth.refreshSession.mockResolvedValue({ data: { session: null } });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function sessionWith(token: string, expiresInSec = 900) {
  return { access_token: token, expires_at: Math.floor(Date.now() / 1000) + expiresInSec };
}

describe('runStudyTool', () => {
  it('posts the tool, subject, level and topic to the same-origin route', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init: RequestInit = {}) => {
        lastInit = init;
        return jsonResponse(200, { task: 'explain', kind: 'text', text: 'ok' });
      })
    );

    const out = await runStudyTool(input);
    expect(out).toMatchObject({ kind: 'text' });
    expect(JSON.parse(String(lastInit?.body))).toMatchObject({
      task: 'explain',
      subject: 'Physics',
      level: 'Class 11',
      topic: 'torque',
      language: 'hinglish',
    });
    expect(lastInit?.signal).toBeTruthy();
  });

  it('gives up with an actionable message when the server stalls', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw abortError('AbortError', 'timed out'); }));
    await expect(runStudyTool(input)).rejects.toThrow(/120 second me jawab nahi diya/);
  });

  it('treats a caller cancellation as a cancellation, not a failure', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw abortError('AbortError', 'timed out'); }));
    const controller = new AbortController();
    controller.abort();

    const err = await runStudyTool(input, { signal: controller.signal }).catch((e) => e);
    expect((err as Error).name).toBe('AbortError');
    expect((err as Error).message).not.toMatch(/120 second/);
  });

  it('names the network error instead of the bare "fetch failed"', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('fetch failed'); }));
    await expect(runStudyTool(input)).rejects.toThrow(/Server se connect nahi ho pa raha \(fetch failed\)/);
  });

  it('maps server statuses to messages a student can act on', async () => {
    const cases: Array<[number, { error: string }, RegExp]> = [
      [503, { error: 'no key' }, /koi AI key set nahi hai/],
      [429, { error: 'slow down' }, /thodi der baad/],
      [401, { error: 'nope' }, /sign-in/],
      [400, { error: 'topic is required' }, /topic is required/],
      [504, { error: 'upstream timed out' }, /upstream timed out/],
    ];

    for (const [status, body, expected] of cases) {
      vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(status, body)));
      await expect(runStudyTool(input)).rejects.toThrow(expected);
    }
  });

  it('self-heals a stale token: 401 → refresh → retry carries the fresh token', async () => {
    supabaseAuth.getSession.mockResolvedValue({ data: { session: sessionWith('stale-token') } });
    supabaseAuth.refreshSession.mockResolvedValue({ data: { session: sessionWith('fresh-token') } });

    const authHeaders: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init: RequestInit = {}) => {
        authHeaders.push(String(new Headers(init.headers).get('Authorization')));
        return authHeaders.length === 1
          ? jsonResponse(401, { error: 'expired' })
          : jsonResponse(200, { task: 'explain', kind: 'text', text: 'ok' });
      })
    );

    const out = await runStudyTool(input);
    expect(out).toMatchObject({ kind: 'text', text: 'ok' });
    expect(authHeaders).toEqual(['Bearer stale-token', 'Bearer fresh-token']);
    expect(supabaseAuth.refreshSession).toHaveBeenCalledTimes(1);
  });

  it('proactively refreshes an EXPIRED token before the first attempt', async () => {
    supabaseAuth.getSession.mockResolvedValue({
      data: { session: sessionWith('expired-token', -60) },
    });
    supabaseAuth.refreshSession.mockResolvedValue({
      data: { session: sessionWith('minted-token') },
    });

    const authHeaders: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init: RequestInit = {}) => {
        authHeaders.push(String(new Headers(init.headers).get('Authorization')));
        return jsonResponse(200, { task: 'explain', kind: 'text', text: 'ok' });
      })
    );

    await expect(runStudyTool(input)).resolves.toMatchObject({ kind: 'text' });
    expect(authHeaders).toEqual(['Bearer minted-token']);
  });

  it('after a failed refresh it says re-login is needed instead of a vague retry', async () => {
    // Session exists but is dead: server 401s, refresh mints nothing new.
    supabaseAuth.getSession.mockResolvedValue({ data: { session: sessionWith('stale-token') } });
    supabaseAuth.refreshSession.mockResolvedValue({ data: { session: sessionWith('stale-token') } });
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(401, { error: 'nope' })));

    await expect(runStudyTool(input)).rejects.toThrow(/logout karke dobara sign-in/i);
  });
});

/**
 * Regression tests for the 2026-09-08 deep-audit fixes (C/H/M/L list).
 *
 * Covers the pure/testable cores: async OTP consumption (H6), the shared
 * reset policy (L4), unguessable link-request ids (H4), and the embedded
 * answer-key strip (M12). Server wiring (Express routes, RLS) is verified by
 * `tsc` + review, not here — server.ts cannot be unit-tested directly.
 */
import { describe, expect, it } from 'vitest';
import {
  consumeOtpAsync,
  performPasswordResetAsync,
  type AsyncOtpStore,
  type OtpEntry,
} from '../authCore';
import { planLinkRequest } from '../parentLink';
import { stripEmbeddedAnswers } from '../../services/dataService';

/** Map-backed AsyncOtpStore fake (same contract as the shared stores). */
function fakeStore(entries: Record<string, OtpEntry> = {}): AsyncOtpStore & { map: Map<string, OtpEntry> } {
  const map = new Map<string, OtpEntry>(Object.entries(entries));
  return {
    map,
    get: async (key: string) => map.get(key),
    set: async (key: string, value: OtpEntry) => {
      map.set(key, value);
    },
    delete: async (key: string) => {
      map.delete(key);
    },
  };
}

const entry = (over: Partial<OtpEntry> = {}): OtpEntry => ({
  identifier: 'kid@example.com',
  otp: '123456',
  expiresAt: Date.now() + 10 * 60 * 1000,
  attempts: 0,
  createdAt: Date.now(),
  ...over,
});

describe('H6 — consumeOtpAsync', () => {
  it('accepts the correct code', async () => {
    const store = fakeStore({ 'kid@example.com': entry() });
    const res = await consumeOtpAsync(store, 'kid@example.com', '123456');
    expect(res.ok).toBe(true);
  });

  it('persists consumed attempts across reads (no shared reference to mutate)', async () => {
    const store = fakeStore({ 'kid@example.com': entry() });
    const bad = await consumeOtpAsync(store, 'kid@example.com', '000000');
    expect(bad.ok).toBe(false);
    // A FRESH read must show attempts: 1 — the increment was written back.
    expect((await store.get('kid@example.com'))?.attempts).toBe(1);
    const good = await consumeOtpAsync(store, 'kid@example.com', '123456');
    expect(good.ok).toBe(true);
  });

  it('burns the code after the attempt budget is spent', async () => {
    const store = fakeStore({ 'kid@example.com': entry({ attempts: 5 }) });
    const res = await consumeOtpAsync(store, 'kid@example.com', '123456');
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.status).toBe(429);
    expect(await store.get('kid@example.com')).toBeUndefined();
  });

  it('rejects expired codes', async () => {
    const store = fakeStore({ 'kid@example.com': entry({ expiresAt: Date.now() - 1000 }) });
    const res = await consumeOtpAsync(store, 'kid@example.com', '123456');
    expect(res.ok).toBe(false);
  });

  it('rejects unknown identifiers', async () => {
    const store = fakeStore();
    const res = await consumeOtpAsync(store, 'nobody@example.com', '123456');
    expect(res.ok).toBe(false);
  });
});

describe('L4 — performPasswordResetAsync enforces the shared password policy', () => {
  const fakeAuth = {
    findUserIdByEmail: async () => 'uid-1',
    updatePassword: async () => ({ ok: true }),
  };

  it('resets with a strong password + correct code', async () => {
    const store = fakeStore({ 'kid@example.com': entry() });
    const res = await performPasswordResetAsync(
      { store, auth: fakeAuth },
      { email: 'kid@example.com', otp: '123456', newPassword: 'StrongPass9' }
    );
    expect(res.ok).toBe(true);
    expect(await store.get('kid@example.com')).toBeUndefined();
  });

  it('rejects a weak password even with a correct code', async () => {
    const store = fakeStore({ 'kid@example.com': entry() });
    const res = await performPasswordResetAsync(
      { store, auth: fakeAuth },
      { email: 'kid@example.com', otp: '123456', newPassword: 'short' }
    );
    expect(res.ok).toBe(false);
    // The code stays valid for a retry with a better password.
    expect(await store.get('kid@example.com')).toBeDefined();
  });
});

describe('H4 — link request ids are unguessable', () => {
  const parent = { id: 'p1', name: 'Mom', role: 'parent', school_connect_id: 'SC-PAR-1' };
  const child = { id: 'c1', name: 'Kid', role: 'student', school_connect_id: 'SC-STU-1' };

  it('mints a crypto-shaped id (prefix + timestamp + 16 base64url chars)', () => {
    const out = planLinkRequest(parent, child, 'SC-STU-1');
    expect(out.ok).toBe(true);
    const sent = (out.parentPatch?.sent_child_requests as { id: string }[]) || [];
    expect(sent).toHaveLength(1);
    expect(sent[0].id).toMatch(/^req_\d+_[A-Za-z0-9_-]{16}$/);
  });

  it('never repeats an id', () => {
    const ids = new Set<string>();
    for (let i = 0; i < 50; i++) {
      const out = planLinkRequest(parent, child, 'SC-STU-1');
      const sent = (out.parentPatch?.sent_child_requests as { id: string }[]) || [];
      ids.add(sent[0].id);
    }
    expect(ids.size).toBe(50);
  });
});

describe('M12 — stripEmbeddedAnswers', () => {
  it('removes every answer-key field but keeps the stem + options', () => {
    const [clean] = stripEmbeddedAnswers([
      {
        id: 'q1',
        questionText: 'What is 2+2?',
        options: ['3', '4'],
        correctOptionIndex: 1,
        numericalAnswer: 4,
        numerical_answer: 4,
        numericalTolerance: 0,
        explanation: 'Because.',
        formulaUsed: 'x',
        keyConcept: 'y',
        difficulty: 'Easy',
      },
    ]);
    expect(clean.questionText).toBe('What is 2+2?');
    expect(clean.options).toEqual(['3', '4']);
    expect(clean.difficulty).toBe('Easy');
    for (const k of [
      'correctOptionIndex', 'correct_option_index', 'numericalAnswer', 'numerical_answer',
      'numericalTolerance', 'numerical_tolerance', 'explanation', 'formulaUsed',
      'formula_used', 'keyConcept', 'key_concept',
    ]) {
      expect(clean[k]).toBeUndefined();
    }
  });

  it('passes through non-objects untouched', () => {
    expect(stripEmbeddedAnswers([null as unknown as Record<string, unknown>])).toEqual([null]);
  });
});

describe('mintSupabaseSession token extraction', () => {
  function extractTokenHash(link: any): string | null {
    return (
      link?.properties?.hashed_token ||
      link?.hashed_token ||
      (typeof link?.properties?.action_link === 'string'
        ? link.properties.action_link.match(/token=([^&]+)/)?.[1]
        : null) ||
      null
    );
  }

  it('extracts token from supabase-js v2 link.properties.hashed_token', () => {
    const link = {
      properties: {
        action_link: 'https://example.supabase.co/auth/v1/verify?token=pkce123&type=magiclink',
        hashed_token: 'hash_abc_123',
        verification_type: 'magiclink',
      },
      user: { id: 'u1' },
    };
    expect(extractTokenHash(link)).toBe('hash_abc_123');
  });

  it('extracts token from flat hashed_token if present', () => {
    const link = {
      hashed_token: 'flat_hash_456',
    };
    expect(extractTokenHash(link)).toBe('flat_hash_456');
  });

  it('extracts token from action_link fallback if hashed_token is omitted', () => {
    const link = {
      properties: {
        action_link: 'https://example.supabase.co/auth/v1/verify?token=url_token_789&type=magiclink',
      },
    };
    expect(extractTokenHash(link)).toBe('url_token_789');
  });

  it('returns null when no token is present', () => {
    expect(extractTokenHash(null)).toBeNull();
    expect(extractTokenHash({})).toBeNull();
  });
});

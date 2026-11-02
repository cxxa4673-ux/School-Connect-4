import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Client half of the "key label vs answering provider" fix (2026-10-29).
 *
 * The report: the panel said "Your own key", the answer block said `groq`, and
 * the key had already been deleted in Google AI Studio. Two guarantees are
 * pinned here:
 *
 *   A. nothing is activated without a real, successful key-check;
 *   B. whatever the server says actually answered is what the student is told —
 *      and the bookkeeping (BYOK refund → plan charge, dead key marked) follows
 *      that answer, not the pre-call guess.
 *
 * Supabase/localStorage live behind mocked services, so this runs offline.
 */

const KEY = 'AIzaSyUnitTestOwnKey1234567890abcdefg';

const mocks = vi.hoisted(() => ({
  authorizedFetch: vi.fn(),
  loadUserSubscription: vi.fn(),
  saveUserByokGeminiKey: vi.fn(),
  setByokKeyStatus: vi.fn(),
  checkAndConsumeAiQuota: vi.fn(),
  refundByokUsage: vi.fn(),
  chargePlanForAiReply: vi.fn(),
  retireCommunityKey: vi.fn(),
  markCampusKeyFailure: vi.fn(),
  clearCampusKeyFailure: vi.fn(),
  markCommunityKeyVerified: vi.fn(),
}));

vi.mock('../serverAuth', () => ({ authorizedFetch: mocks.authorizedFetch }));
vi.mock('../monetizationService', () => ({
  loadUserSubscription: mocks.loadUserSubscription,
  saveUserByokGeminiKey: mocks.saveUserByokGeminiKey,
  setByokKeyStatus: mocks.setByokKeyStatus,
  checkAndConsumeAiQuota: mocks.checkAndConsumeAiQuota,
  refundByokUsage: mocks.refundByokUsage,
  chargePlanForAiReply: mocks.chargePlanForAiReply,
  retireCommunityKey: mocks.retireCommunityKey,
  markCampusKeyFailure: mocks.markCampusKeyFailure,
  clearCampusKeyFailure: mocks.clearCampusKeyFailure,
  markCommunityKeyVerified: mocks.markCommunityKeyVerified,
}));

const { verifyAiKey, verifyAndSaveByokKey, retestSavedByokKey, settleAiReplyKeySource, isTransientKeyVerdict } =
  await import('../byokKeyService');

const user = { id: 'u-1', role: 'student' as const, schoolConnectId: 'SC-1', institutionId: undefined, standardClass: '10' };

function jsonResponse(status: number, body: any) {
  return { status, json: async () => body } as unknown as Response;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.loadUserSubscription.mockReturnValue({ byokGeminiKey: '', byokKeyStatus: undefined });
  mocks.checkAndConsumeAiQuota.mockReturnValue({ allowed: true, usingByok: false, dailyUsed: 1, dailyLimit: 20 });
});

describe('verifyAiKey — the server really runs the key', () => {
  it('refuses an obviously broken paste without spending a request', async () => {
    // A key with a space in it is always a bad copy-paste — and nothing else is
    // rejected locally any more (see the next test).
    const result = await verifyAiKey('sk not a google key at all 1234567890');
    expect(result.ok).toBe(false);
    expect(result.verdict).toBe('shape');
    expect(mocks.authorizedFetch).not.toHaveBeenCalled();
  });

  it('does NOT reject a newer-format key for lacking the AIza prefix', async () => {
    // Reported: a real key was refused with "AIza se shuru". AI Studio now also
    // issues AQ… keys, so the shape gate must stay prefix-agnostic.
    const newKey = 'AQ.Ab8RN6Lkx9Q2vT3mW1pZ0aBcDeFgHiJkLmN';
    mocks.authorizedFetch.mockResolvedValue(
      jsonResponse(200, { ok: true, verdict: 'valid', model: 'gemini-2.5-flash', message: 'done', question: 'q', answer: '42' }),
    );
    const result = await verifyAiKey(newKey);
    expect(result.ok).toBe(true);
    expect(JSON.parse((mocks.authorizedFetch.mock.calls[0][1] as any).body)).toEqual({ key: newKey });
  });

  it('posts the key to /api/ai/key-check and returns the verdict', async () => {
    mocks.authorizedFetch.mockResolvedValue(
      jsonResponse(200, { ok: true, verdict: 'valid', model: 'gemini-2.5-flash', fingerprint: '…wxyz', message: 'done' }),
    );
    const result = await verifyAiKey(KEY);
    expect(mocks.authorizedFetch).toHaveBeenCalledWith('/api/ai/key-check', expect.objectContaining({ method: 'POST' }));
    expect(JSON.parse((mocks.authorizedFetch.mock.calls[0][1] as any).body)).toEqual({ key: KEY });
    expect(result.ok).toBe(true);
  });

  it('does not treat ok:true as valid when the verdict disagrees', async () => {
    mocks.authorizedFetch.mockResolvedValue(
      jsonResponse(200, { ok: true, verdict: 'invalid', message: 'Google rejected it' }),
    );
    const result = await verifyAiKey(KEY);
    expect(result.ok).toBe(false);
  });

  it('reports the key-check rate limit as retryable quota', async () => {
    mocks.authorizedFetch.mockResolvedValue(jsonResponse(429, {}));
    const result = await verifyAiKey(KEY);
    expect(result.verdict).toBe('quota');
    expect(result.retryable).toBe(true);
  });

  it('survives a broken response and an offline browser', async () => {
    mocks.authorizedFetch.mockResolvedValue(jsonResponse(502, null));
    expect((await verifyAiKey(KEY)).verdict).toBe('network');

    mocks.authorizedFetch.mockRejectedValue(new Error('Failed to fetch'));
    const offline = await verifyAiKey(KEY);
    expect(offline.verdict).toBe('network');
    expect(offline.retryable).toBe(true);
  });
});

describe('verifyAndSaveByokKey — save only what was proven', () => {
  it('an empty box removes the key and says so (this is not an error)', async () => {
    const result = await verifyAndSaveByokKey({ userId: 'u-1', apiKey: '   ' });
    expect(result).toMatchObject({ ok: true, removed: true });
    expect(mocks.saveUserByokGeminiKey).toHaveBeenCalledWith('u-1', '', false, undefined, undefined, null);
  });

  it('a rejected key is NOT saved and a working key is not overwritten', async () => {
    mocks.authorizedFetch.mockResolvedValue(
      jsonResponse(200, { ok: false, verdict: 'invalid', message: 'Key deleted ya galat hai.' }),
    );
    const result = await verifyAndSaveByokKey({ userId: 'u-1', apiKey: KEY, contributeToCommunity: true });
    expect(result.ok).toBe(false);
    expect(result.verdict).toBe('invalid');
    expect(mocks.saveUserByokGeminiKey).not.toHaveBeenCalled();
    expect(mocks.setByokKeyStatus).not.toHaveBeenCalled();
  });

  it('a proven key is saved together with its proof', async () => {
    mocks.authorizedFetch.mockResolvedValue(
      jsonResponse(200, {
        ok: true,
        verdict: 'valid',
        model: 'gemini-2.5-flash',
        fingerprint: '…cdefg',
        question: 'What is 19 + 23? Reply with the number only.',
        answer: '42',
        message: 'tested',
      }),
    );
    const result = await verifyAndSaveByokKey({
      userId: 'u-1',
      apiKey: KEY,
      contributeToCommunity: true,
      userName: 'a@b.c',
      standardClass: '10',
    });

    expect(result.ok).toBe(true);
    // The success message quotes the model's real answer, not a promise.
    expect(result.message).toContain('42');
    const [, savedKey, shared, , , status] = mocks.saveUserByokGeminiKey.mock.calls[0];
    expect(savedKey).toBe(KEY);
    expect(shared).toBe(true);
    expect(status).toMatchObject({ state: 'valid', model: 'gemini-2.5-flash', fingerprint: '…cdefg' });
    expect(status.checkedAt).toBeTruthy();
  });
});

describe('retestSavedByokKey — God forbid the key dies later', () => {
  it('says there is nothing to test when no key is stored', async () => {
    const result = await retestSavedByokKey('u-1');
    expect(result.ok).toBe(false);
    expect(mocks.authorizedFetch).not.toHaveBeenCalled();
  });

  it('marks the stored key invalid when Google now refuses it', async () => {
    mocks.loadUserSubscription.mockReturnValue({ byokGeminiKey: KEY, byokKeyStatus: { state: 'valid' } });
    mocks.authorizedFetch.mockResolvedValue(
      jsonResponse(200, { ok: false, verdict: 'invalid', message: 'API key not valid' }),
    );

    const result = await retestSavedByokKey('u-1');
    expect(result.ok).toBe(false);
    expect(mocks.setByokKeyStatus).toHaveBeenCalledWith(
      'u-1',
      expect.objectContaining({ state: 'invalid', reason: expect.stringContaining('API key not valid') }),
    );
  });

  it('re-stamps a key that still works', async () => {
    mocks.loadUserSubscription.mockReturnValue({ byokGeminiKey: KEY, byokKeyStatus: { state: 'invalid' } });
    mocks.authorizedFetch.mockResolvedValue(
      jsonResponse(200, { ok: true, verdict: 'valid', model: 'gemini-2.5-flash', message: 'ok' }),
    );

    const result = await retestSavedByokKey('u-1');
    expect(result.ok).toBe(true);
    expect(mocks.setByokKeyStatus).not.toHaveBeenCalled();
  });
});

describe('settleAiReplyKeySource — the badge must match whoever answered', () => {
  const peekedOwn = { allowed: true, usingByok: true, byokSource: 'user' as const, dailyUsed: 1, dailyLimit: 200 };

  it('keeps the badge when the own key really answered', () => {
    mocks.loadUserSubscription.mockReturnValue({ byokGeminiKey: KEY, byokKeyStatus: { state: 'valid' } });
    mocks.checkAndConsumeAiQuota.mockReturnValue({ ...peekedOwn, dailyUsed: 2 });

    const settled = settleAiReplyKeySource({ user, kind: 'aiTools', peeked: peekedOwn, actual: 'byok' });
    expect(settled.badge.source).toBe('own');
    expect(settled.warning).toBeUndefined();
    expect(settled.keyInvalidated).toBe(false);
    expect(mocks.refundByokUsage).not.toHaveBeenCalled();
    expect(mocks.chargePlanForAiReply).not.toHaveBeenCalled();
  });

  it('corrects the badge, refunds BYOK, charges the plan and kills the dead key', () => {
    mocks.loadUserSubscription.mockReturnValue({ byokGeminiKey: KEY, byokKeyStatus: { state: 'valid' } });
    mocks.checkAndConsumeAiQuota.mockReturnValue({ allowed: true, usingByok: false, dailyUsed: 2, dailyLimit: 20 });

    const settled = settleAiReplyKeySource({
      user,
      kind: 'aiChat',
      peeked: peekedOwn,
      actual: 'platform',
      keyError: 'API key not valid',
    });

    expect(settled.badge.source).toBe('platform');
    expect(settled.badge.label).toBe('Platform AI');
    expect(settled.keyInvalidated).toBe(true);
    // Nobody should be billed twice for one answer.
    expect(mocks.refundByokUsage).toHaveBeenCalledWith('u-1', 'aiChat', 'user');
    expect(mocks.chargePlanForAiReply).toHaveBeenCalledWith('u-1', 'aiChat');
    // The stored reason is our own Hinglish sentence, never Google's English
    // error text (that string is quoted back at a student).
    expect(mocks.setByokKeyStatus).toHaveBeenCalledWith(
      'u-1',
      expect.objectContaining({ state: 'invalid', reason: expect.stringMatching(/accept nahi ki|restriction/) }),
    );
    // And the student is told, in words, what actually happened.
    expect(settled.warning).toMatch(/platform AI/i);
    expect(settled.warning).toMatch(/Test key/i);
  });

  it('retires a dead community key so nobody else draws it', () => {
    mocks.checkAndConsumeAiQuota.mockReturnValue({ allowed: true, usingByok: false, dailyUsed: 3, dailyLimit: 20 });

    const settled = settleAiReplyKeySource({
      user,
      kind: 'aiChat',
      peeked: { usingByok: true, byokSource: 'community', byokKey: 'AIzaCommunityDeadKey1234567890abcdef' },
      actual: 'platform',
      // Evidence is required: a shared key is only retired when Google actually
      // refused it (a network blip must not remove a key from the pool).
      keyError: 'API key not valid',
    });

    expect(mocks.retireCommunityKey).toHaveBeenCalledWith('AIzaCommunityDeadKey1234567890abcdef');
    expect(settled.badge.source).toBe('platform');
    expect(settled.warning).toMatch(/Community key/i);
  });

  it('refunds the campus unit when the campus key did not answer', () => {
    mocks.checkAndConsumeAiQuota.mockReturnValue({ allowed: true, usingByok: false, dailyUsed: 4, dailyLimit: 20 });
    settleAiReplyKeySource({
      user,
      kind: 'aiTools',
      peeked: { usingByok: true, byokSource: 'campus', byokKey: 'AIzaCampusKey1234567890abcdefghij' },
      actual: 'platform',
    });
    expect(mocks.refundByokUsage).toHaveBeenCalledWith('u-1', 'aiTools', 'campus');
    // The school owns that key, so it is cooled down rather than deleted.
    expect(mocks.markCampusKeyFailure).toHaveBeenCalledWith('u-1', undefined);
  });

  it('clears the campus cool-down once the campus key answers again', () => {
    mocks.checkAndConsumeAiQuota.mockReturnValue({ allowed: true, usingByok: true, byokSource: 'campus', dailyUsed: 2, dailyLimit: 300 });
    settleAiReplyKeySource({
      user,
      kind: 'aiTools',
      peeked: { usingByok: true, byokSource: 'campus', byokKey: 'AIzaCampusKey1234567890abcdefghij' },
      actual: 'byok',
    });
    expect(mocks.clearCampusKeyFailure).toHaveBeenCalledWith('u-1');
  });

  it('a plain plan reply is not a mismatch and must not nag', () => {
    mocks.checkAndConsumeAiQuota.mockReturnValue({ allowed: true, usingByok: false, dailyUsed: 5, dailyLimit: 20 });
    const settled = settleAiReplyKeySource({
      user,
      kind: 'aiChat',
      peeked: { usingByok: false, dailyUsed: 4, dailyLimit: 20 },
      actual: 'platform',
    });
    expect(settled.warning).toBeUndefined();
    expect(mocks.chargePlanForAiReply).not.toHaveBeenCalled();
    expect(mocks.refundByokUsage).not.toHaveBeenCalled();
    expect(settled.badge.source).toBe('platform');
  });

  it('an older server without a verdict keeps the pre-call badge', () => {
    const settled = settleAiReplyKeySource({ user, kind: 'aiChat', peeked: peekedOwn, actual: undefined });
    expect(settled.badge.source).toBe('own');
    expect(settled.warning).toBeUndefined();
    expect(mocks.checkAndConsumeAiQuota).not.toHaveBeenCalled();
  });

  it('promotes a legacy unverified key to verified on its first real success', () => {
    mocks.loadUserSubscription.mockReturnValue({ byokGeminiKey: KEY, byokKeyStatus: undefined });
    mocks.checkAndConsumeAiQuota.mockReturnValue({ ...peekedOwn, dailyUsed: 2 });

    settleAiReplyKeySource({ user, kind: 'aiTools', peeked: peekedOwn, actual: 'byok' });
    expect(mocks.setByokKeyStatus).toHaveBeenCalledWith(
      'u-1',
      expect.objectContaining({ state: 'valid', fingerprint: `…${KEY.slice(-4)}` }),
    );
  });
});

describe('policy refusals stay human, not stack traces', () => {
  it('reports a Class 1-8 refusal from saveUserByokGeminiKey as a message', async () => {
    mocks.authorizedFetch.mockResolvedValue(
      jsonResponse(200, { ok: true, verdict: 'valid', model: 'gemini-2.5-flash', message: 'ok' }),
    );
    mocks.saveUserByokGeminiKey.mockImplementation(() => {
      throw new Error('Personal AI key feature is available for Class 9+ students only');
    });

    const result = await verifyAndSaveByokKey({ userId: 'u-1', apiKey: KEY, standardClass: 'Class 5' });
    expect(result.ok).toBe(false);
    expect(result.verdict).toBe('blocked');
    expect(result.message).toMatch(/Class 1-8/i);
  });

  it('can always clear a key, even for a junior account', async () => {
    mocks.saveUserByokGeminiKey.mockReset();
    await verifyAndSaveByokKey({ userId: 'u-1', apiKey: '', standardClass: 'Class 5' });
    const [, , , , standardClass] = mocks.saveUserByokGeminiKey.mock.calls[0];
    expect(standardClass).toBeUndefined();
  });
});

describe('a shared (community) key is proven by real answers too', () => {
  it('stamps verified as soon as that key answers a real question', () => {
    mocks.checkAndConsumeAiQuota.mockReturnValue({ allowed: true, usingByok: true, byokSource: 'community', dailyUsed: 2 });
    settleAiReplyKeySource({
      user,
      kind: 'aiChat',
      peeked: { usingByok: true, byokSource: 'community', byokKey: 'AIzaCommunityKey1234567890abcdefgh' },
      actual: 'byok',
    });
    expect(mocks.markCommunityKeyVerified).toHaveBeenCalledWith('AIzaCommunityKey1234567890abcdefgh');
  });
});

describe('a key is only "rejected" when Google actually said no', () => {
  // The reported screen: header said "Key rejected" while the line under the box
  // said "Key galat nahi hai — thodi der baad test karein". Both cannot be true.
  const transient = ['network', 'quota', 'noreply'] as const;

  it.each(transient)('%s clears the proof instead of marking the key rejected', async (verdict) => {
    mocks.loadUserSubscription.mockReturnValue({ byokGeminiKey: KEY, byokKeyStatus: { state: 'invalid' } });
    mocks.authorizedFetch.mockResolvedValue(
      jsonResponse(200, { ok: false, verdict, message: 'try later', detail: 'DNS: ENOTFOUND' }),
    );

    const result = await retestSavedByokKey('u-1');
    expect(result.ok).toBe(false);
    expect(isTransientKeyVerdict(result.verdict)).toBe(true);
    // Proof cleared → the panel says "not tested yet", not "rejected".
    expect(mocks.setByokKeyStatus).toHaveBeenCalledWith('u-1', null);
  });

  it.each(['invalid', 'blocked'] as const)('%s is a real rejection and is recorded', async (verdict) => {
    mocks.loadUserSubscription.mockReturnValue({ byokGeminiKey: KEY, byokKeyStatus: { state: 'valid' } });
    mocks.authorizedFetch.mockResolvedValue(
      jsonResponse(200, { ok: false, verdict, message: 'Google said no' }),
    );

    const result = await retestSavedByokKey('u-1');
    expect(result.ok).toBe(false);
    expect(mocks.setByokKeyStatus).toHaveBeenCalledWith(
      'u-1',
      expect.objectContaining({ state: 'invalid' }),
    );
  });

  it('carries the technical cause through to the UI', async () => {
    mocks.authorizedFetch.mockResolvedValue(
      jsonResponse(200, { ok: false, verdict: 'network', message: 'try later', detail: 'DNS: ENOTFOUND' }),
    );
    const result = await verifyAndSaveByokKey({ userId: 'u-1', apiKey: KEY });
    expect(result.detail).toBe('DNS: ENOTFOUND');
    expect(result.verdict).toBe('network');
  });

  it('does not blame the key when our own server is unreachable', async () => {
    mocks.authorizedFetch.mockRejectedValue(new TypeError('Failed to fetch'));
    const result = await verifyAiKey(KEY);
    expect(result.verdict).toBe('network');
    expect(result.message).toMatch(/galat nahi hai/i);
  });
});

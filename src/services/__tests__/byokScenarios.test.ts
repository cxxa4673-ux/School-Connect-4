/**
 * THE WHOLE KEY LIFECYCLE, AS A TABLE.
 *
 * Every bug reported in this area came from the same shape of mistake: one code
 * path knew something the others did not. The paste-time check learned that a
 * network blip is not a verdict; the CHAT path still marked the key dead. The
 * client cleaned whitespace; the server truncated at 200. Fixing them one report
 * at a time is how a product ends up with bugs forever, so this file enumerates
 * the scenarios instead: each row is a condition a real student can hit, and the
 * expectation is written in the words they will read.
 *
 * Rows are end-to-end: `localStorage` subscription + service layer + the HTTP
 * response the server would send (mocked at `authorizedFetch`), asserted through
 * the same functions the components call.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const KEY = 'AQ.Ab8RN6KGy4EWEAIlyhPe4IjmKtzP8oQiHidCeYQzRxGaaHnhlQ';
const OTHER_KEY = 'AQ.Ab8RN6KGy4EWEAIlyhPe4IjmKtzP8oQiHidCeYQzRxGaaHnhlX';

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

const {
  verifyAiKey,
  verifyAndSaveByokKey,
  retestSavedByokKey,
  settleAiReplyKeySource,
  classifyByokChatFailure,
} = await import('../byokKeyService');

const { describeSavedKeyStatus } = await import('../../lib/aiKeySource');
const { normalizeApiKey, looksLikeApiKey } = await import('../../lib/apiKey');

const user = { id: 'u-1', role: 'student' as const, schoolConnectId: 'SC-1', institutionId: undefined, standardClass: '10' };
const peekedOwn = { allowed: true, usingByok: true, byokSource: 'user' as const, dailyUsed: 1, dailyLimit: 200 };

const json = (status: number, body: any) => ({ status, json: async () => body }) as unknown as Response;
const throwNetwork = () => {
  throw new TypeError('Failed to fetch');
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.loadUserSubscription.mockReturnValue({ byokGeminiKey: '', byokKeyStatus: undefined });
  mocks.checkAndConsumeAiQuota.mockReturnValue({ allowed: true, usingByok: false, dailyUsed: 2, dailyLimit: 20 });
});

// ───────────────────────────────────────────────────────────────────────────
// 1. WHAT THE BOX ACCEPTS
// ───────────────────────────────────────────────────────────────────────────
describe('SCENARIO 1 — a paste from Google Console', () => {
  it('accepts a clean key, with or without the AIza prefix', () => {
    expect(looksLikeApiKey(KEY)).toBe(true);
    expect(looksLikeApiKey('AIzaSyA1234567890abcdefghijklmnopqrstuv')).toBe(true);
  });

  it('repairs a paste that wrapped: newline, tab, zero-width space, NBSP, BOM', () => {
    const wrapped = `${KEY.slice(0, 20)}\n${KEY.slice(20, 40)}\r\n\t${KEY.slice(40)}\u200b\u00a0\ufeff`;
    const parsed = normalizeApiKey(wrapped);
    expect(parsed.ok).toBe(true);
    expect(parsed.cleaned).toBe(KEY);
    expect(parsed.changed).toBe(true);
  });

  it('trims the surrounding spaces every copy drags along', () => {
    expect(normalizeApiKey(`   ${KEY}  `).cleaned).toBe(KEY);
  });

  it('still refuses real garbage — and says which kind', () => {
    expect(normalizeApiKey('').reason).toBe('empty');
    expect(normalizeApiKey('AIza short').reason).toBe('too-short');
    expect(normalizeApiKey('x'.repeat(400)).reason).toBe('too-long');
    // An interior space means text, not a key (a wrapped key gains newlines, not
    // spaces) — so this must not be sent to Google as if it were a key.
    expect(normalizeApiKey('AIzaSy Key With Spaces 1234567890abcdef').reason).toBe('bad-chars');
  });

  it('keeps a 250-character key intact instead of truncating it to 200', () => {
    // The server used to slice at 200 while the shape allowed 300.
    const long = `AIza${'a'.repeat(246)}`;
    expect(long.length).toBe(250);
    expect(normalizeApiKey(long).cleaned).toBe(long);
  });
});

// ───────────────────────────────────────────────────────────────────────────
// 2. EVERY VERDICT THE SERVER CAN RETURN, AND WHAT THE STUDENT SEES
// ───────────────────────────────────────────────────────────────────────────
describe('SCENARIO 2 — verification verdicts', () => {
  const cases: Array<{
    name: string;
    response: any;
    activates: boolean;
    messageMust: RegExp;
    messageMustNot?: RegExp;
  }> = [
    {
      name: 'Google answered the question',
      response: { ok: true, verdict: 'valid', model: 'gemini-3.7-flash', message: 'pass', question: '19 + 23?', answer: '42' },
      activates: true,
      messageMust: /42/,
    },
    {
      name: 'a dead / revoked key',
      response: { ok: false, verdict: 'invalid', message: 'Google ne ye key reject kar di — nayi banayein.', retryable: false },
      activates: false,
      messageMust: /nayi|revoke|galat/i,
    },
    {
      name: 'the API is disabled or the key is restricted',
      response: { ok: false, verdict: 'blocked', message: 'Key exist karti hai par Google ise use nahi karne de raha.', retryable: true },
      activates: false,
      messageMust: /Google/i,
    },
    {
      name: 'rate limited (quota)',
      response: { ok: false, verdict: 'quota', message: 'Key sahi hai par abhi limit lagi hui hai.', retryable: true },
      activates: false,
      messageMust: /limit/i,
    },
    {
      name: 'Google unreachable from our server',
      response: { ok: false, verdict: 'network', message: 'Google tak nahi pahunch paye. Key galat nahi hai.', retryable: true, detail: 'timeout 12000ms · dns 2x4/2x6 tcp4 no' },
      activates: false,
      messageMust: /Key galat nahi hai/i,
    },
    {
      name: 'request accepted, model said nothing (thinking ate the budget)',
      response: { ok: false, verdict: 'noreply', message: 'Khaali jawab aaya — key galat nahi hai.', retryable: true },
      activates: false,
      messageMust: /Key galat nahi hai|Khaali/i,
    },
    {
      name: 'the deployment model id does not exist for this key',
      response: { ok: false, verdict: 'model', message: 'Key sahi hai par koi model available nahi.', retryable: true },
      activates: false,
      messageMust: /model|Key sahi hai/i,
    },
  ];

  for (const c of cases) {
    it(`${c.activates ? 'ACTIVATES' : 'refuses'} on: ${c.name}`, async () => {
      mocks.authorizedFetch.mockResolvedValue(json(200, c.response));
      const saved = await verifyAndSaveByokKey({ userId: 'u-1', apiKey: KEY });

      expect(saved.ok).toBe(c.activates);
      expect(saved.message).toMatch(c.messageMust);
      if (c.messageMustNot) expect(saved.message).not.toMatch(c.messageMustNot);

      if (c.activates) {
        // Saved WITH its proof: the quota engine can tell proven from hopeful.
        expect(mocks.saveUserByokGeminiKey).toHaveBeenCalledWith(
          'u-1',
          KEY,
          expect.anything(),
          undefined,
          undefined,
          expect.objectContaining({ state: 'valid', model: 'gemini-3.7-flash' }),
        );
      } else {
        // A refused key must never overwrite the one that works.
        expect(mocks.saveUserByokGeminiKey).not.toHaveBeenCalled();
      }
    });
  }

  it('never calls a key "rejected" for a transient verdict (the reported screen)', async () => {
    mocks.loadUserSubscription.mockReturnValue({ byokGeminiKey: KEY, byokKeyStatus: { state: 'valid', version: 2 } });
    mocks.authorizedFetch.mockResolvedValue(
      json(200, { ok: false, verdict: 'network', message: 'Google tak nahi pahunch paye. Key galat nahi hai.', retryable: true }),
    );

    await retestSavedByokKey('u-1');

    // Proof cleared back to "not tested yet" — the key is NOT marked invalid.
    expect(mocks.setByokKeyStatus).toHaveBeenCalledWith('u-1', null);
    expect(mocks.setByokKeyStatus).not.toHaveBeenCalledWith('u-1', expect.objectContaining({ state: 'invalid' }));
    expect(describeSavedKeyStatus(null)?.label).toBe('Key saved — not tested yet');
  });

  it('records a rejection only when Google actually refused', async () => {
    mocks.loadUserSubscription.mockReturnValue({ byokGeminiKey: KEY, byokKeyStatus: { state: 'valid', version: 2 } });
    mocks.authorizedFetch.mockResolvedValue(json(200, { ok: false, verdict: 'invalid', message: 'Google ne ye key reject kar di.', retryable: false }));

    await retestSavedByokKey('u-1');

    expect(mocks.setByokKeyStatus).toHaveBeenCalledWith('u-1', expect.objectContaining({ state: 'invalid' }));
  });
});

// ───────────────────────────────────────────────────────────────────────────
// 3. HTTP-LEVEL FAILURES OF OUR OWN SERVER
// ───────────────────────────────────────────────────────────────────────────
describe('SCENARIO 3 — our server, not Google', () => {
  const cases: Array<{ name: string; status: number; must: RegExp }> = [
    { name: 'own rate limit', status: 429, must: /key galat nahi hai|Key galat nahi/i },
    { name: 'expired session', status: 401, must: /login|session/i },
    { name: 'forbidden', status: 403, must: /login|session/i },
    { name: 'server crash', status: 500, must: /Key galat nahi hai|temporary/i },
    { name: 'maintenance', status: 503, must: /Key galat nahi hai|temporary/i },
  ];

  for (const c of cases) {
    it(`explains HTTP ${c.status} (${c.name}) without blaming the key`, async () => {
      mocks.authorizedFetch.mockResolvedValue(json(c.status, { error: 'x' }));
      const result = await verifyAiKey(KEY);
      expect(result.ok).toBe(false);
      expect(result.retryable).toBe(true);
      expect(result.message).toMatch(c.must);
      expect(result.message).not.toMatch(/key rejected/i);
    });
  }

  it('explains a dead network in the browser', async () => {
    mocks.authorizedFetch.mockImplementation(throwNetwork);
    const result = await verifyAiKey(KEY);
    expect(result.verdict).toBe('network');
    expect(result.message).toMatch(/key galat nahi hai|Server tak/i);
  });

  it('handles a non-JSON body (proxy error page) without throwing', async () => {
    mocks.authorizedFetch.mockResolvedValue({ status: 200, json: async () => { throw new Error('not json'); } } as unknown as Response);
    const result = await verifyAiKey(KEY);
    expect(result.ok).toBe(false);
    expect(result.retryable).toBe(true);
  });
});

// ───────────────────────────────────────────────────────────────────────────
// 4. A NORMAL CONVERSATION MUST NEVER CONDEMN A KEY
// ───────────────────────────────────────────────────────────────────────────
describe('SCENARIO 4 — chat failures vs. the stored proof', () => {
  const transient = [
    'fetch failed',
    'timeout 20000ms',
    'gemini 429: RESOURCE_EXHAUSTED',
    'gemini 503: The model is overloaded',
    'socket hang up',
    'ENOTFOUND generativelanguage.googleapis.com',
    'gemini returned an empty completion',
    'gemini 404: model not found',
    '',
  ];
  const refused = ['gemini 400: API key not valid. Please pass a valid API key.', 'gemini 403: PERMISSION_DENIED'];

  for (const message of transient) {
    it(`keeps the key when the chat failed with "${message || '(no message)'}"`, () => {
      mocks.loadUserSubscription.mockReturnValue({ byokGeminiKey: KEY, byokKeyStatus: { state: 'valid', version: 2 } });
      const settled = settleAiReplyKeySource({ user, kind: 'aiChat', peeked: peekedOwn, actual: 'platform', keyError: message });

      expect(classifyByokChatFailure(message)).toBe('transient');
      expect(mocks.setByokKeyStatus).not.toHaveBeenCalled(); // proof untouched
      expect(settled.keyInvalidated).toBe(false);
      expect(settled.badge.source).toBe('platform'); // label still honest
      expect(settled.warning).toMatch(/key galat nahi hai|Key reject nahi hui/i);
    });
  }

  for (const message of refused) {
    it(`marks the key rejected when Google refused it ("${message.slice(0, 30)}…")`, () => {
      mocks.loadUserSubscription.mockReturnValue({ byokGeminiKey: KEY, byokKeyStatus: { state: 'valid', version: 2 } });
      const settled = settleAiReplyKeySource({ user, kind: 'aiChat', peeked: peekedOwn, actual: 'platform', keyError: message });

      expect(classifyByokChatFailure(message)).toBe('refused');
      expect(mocks.setByokKeyStatus).toHaveBeenCalledWith(
        'u-1',
        expect.objectContaining({ state: 'invalid', reason: expect.stringMatching(/accept nahi ki|restriction/) }),
      );
      expect(settled.keyInvalidated).toBe(true);
    });
  }

  it('does not retire a community key without evidence', () => {
    settleAiReplyKeySource({
      user,
      kind: 'aiChat',
      peeked: { usingByok: true, byokSource: 'community', byokKey: OTHER_KEY },
      actual: 'platform',
      keyError: 'fetch failed',
    });
    expect(mocks.retireCommunityKey).not.toHaveBeenCalled();
  });

  it('a key that really answered is recorded as proof, not assumed', () => {
    mocks.loadUserSubscription.mockReturnValue({ byokGeminiKey: KEY, byokKeyStatus: { state: 'invalid', version: 2 } });
    const settled = settleAiReplyKeySource({ user, kind: 'aiChat', peeked: peekedOwn, actual: 'byok' });
    expect(settled.keyInvalidated).toBe(false);
    expect(settled.badge.source).toBe('own');
    expect(settled.warning).toBeUndefined();
  });
});

// ───────────────────────────────────────────────────────────────────────────
// 5. THE BADGE ALWAYS MATCHES WHO ANSWERED
// ───────────────────────────────────────────────────────────────────────────
describe('SCENARIO 5 — the label the student reads', () => {
  it('"Your own key" appears only when the own key answered', () => {
    mocks.checkAndConsumeAiQuota.mockReturnValue({ allowed: true, usingByok: true, byokSource: 'user', dailyUsed: 2, dailyLimit: 200 });
    const own = settleAiReplyKeySource({ user, kind: 'aiChat', peeked: peekedOwn, actual: 'byok' });
    expect(own.badge.source).toBe('own');

    mocks.checkAndConsumeAiQuota.mockReturnValue({ allowed: true, usingByok: false, dailyUsed: 3, dailyLimit: 20 });
    const platform = settleAiReplyKeySource({ user, kind: 'aiChat', peeked: peekedOwn, actual: 'platform', keyError: 'API key not valid' });
    expect(platform.badge.source).toBe('platform');
    expect(platform.badge.label).not.toMatch(/own/i);
  });

  it('an untrusted (version 1) proof is never shown as a rejection', () => {
    expect(describeSavedKeyStatus({ state: 'invalid' })?.tone).toBe('unverified');
    expect(describeSavedKeyStatus({ state: 'invalid' })?.label).toBe('Key saved — not tested yet');
    // …while a version-2 rejection is.
    const rejected = describeSavedKeyStatus({ state: 'invalid', version: 2, reason: 'Google ne accept nahi ki' });
    expect(rejected?.tone).toBe('invalid');
    expect(rejected?.label).toBe('Key rejected');
  });
});

// ───────────────────────────────────────────────────────────────────────────
// 6. WHAT ACTUALLY GETS STORED AND SENT
// ───────────────────────────────────────────────────────────────────────────
describe('SCENARIO 6 — the key on its way to Google', () => {
  it('stores the CLEANED key, not the raw paste (a newline in an HTTP header throws)', async () => {
    const wrapped = `${KEY.slice(0, 20)}\n${KEY.slice(20)}`;
    mocks.authorizedFetch.mockResolvedValue(
      json(200, { ok: true, verdict: 'valid', model: 'gemini-3.7-flash', message: 'pass', question: 'q', answer: '42' }),
    );

    await verifyAndSaveByokKey({ userId: 'u-1', apiKey: wrapped });

    // What is verified and what is stored are the same string.
    expect(JSON.parse((mocks.authorizedFetch.mock.calls[0][1] as any).body).key).toBe(KEY);
    expect(mocks.saveUserByokGeminiKey).toHaveBeenCalledWith(
      'u-1',
      KEY,
      expect.anything(),
      undefined,
      undefined,
      expect.objectContaining({ state: 'valid' }),
    );
  });

  it('a legacy stored key with a newline is cleaned before it is sent', async () => {
    const { configForRequest } = await import('../../server/aiProvider');
    const cfg = configForRequest({ geminiKeyOverride: `  ${KEY.slice(0, 25)}\r\n${KEY.slice(25)}  ` });
    expect(cfg.gemini.key).toBe(KEY);
  });
});

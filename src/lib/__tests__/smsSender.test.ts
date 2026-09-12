import { describe, it, expect, vi } from 'vitest';
import {
  selectSmsProvider,
  sendSmsText,
  sendSmsVia2Factor,
  sendSmsViaTwilio,
  smsSendingAvailable,
  twofactorConfigured,
  twilioConfigured,
  verify2FactorCredentials,
  verifyTwilioCredentials,
  type SmsDispatchConfig,
  type TwoFactorConfig,
  type TwilioConfig,
} from '../../server/smsSender';

/**
 * The bug this pins down: `TWILIO_*` used to be *read* and never *used* —
 * /api/auth/send-login-otp answered "a 6-digit code was sent to …" while no
 * request to Twilio existed anywhere in the repo. These tests fail if the send
 * ever stops being a real request, if the number goes out un-normalised, or if a
 * provider rejection is reported as success.
 */

const CREDS = {
  accountSid: 'AC123',
  authToken: 'secret-token',
  from: '+15005550006',
};

type Call = { url: string; init: RequestInit };

/** fetch double that records every call so the request itself can be asserted. */
function twilioFetchDouble(
  rules: Array<{ match: string; status?: number; json?: unknown; text?: string }>,
  failAll = false
) {
  const calls: Call[] = [];
  const doFetch = vi.fn(async (input: unknown, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init: init || {} });
    if (failAll) throw new Error('ECONNREFUSED');
    const rule = rules.find((r) => url.includes(r.match));
    const status = rule?.status ?? 200;
    const body = rule?.text ?? JSON.stringify(rule?.json ?? {});
    return {
      ok: status < 400,
      status,
      url,
      text: async () => body,
    } as unknown as Response;
  });
  return { doFetch: doFetch as unknown as typeof fetch, calls };
}

const cfg = (overrides: Partial<TwilioConfig> = {}, fetchImpl?: typeof fetch): TwilioConfig => ({
  ...CREDS,
  timeoutMs: 500,
  ...overrides,
  ...(fetchImpl ? { fetchImpl } : {}),
});

describe('twilioConfigured', () => {
  it('needs all three values, not just one', () => {
    expect(twilioConfigured(CREDS)).toBe(true);
    expect(twilioConfigured({ accountSid: 'AC123', authToken: 'tok' })).toBe(false);
    expect(twilioConfigured({})).toBe(false);
  });
});

describe('sendSmsViaTwilio', () => {
  it('refuses to pretend when the credentials are missing', async () => {
    const res = await sendSmsViaTwilio('+919876543210', 'code', cfg({ authToken: '' }));

    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toBe('no-provider');
  });

  it('posts to the Twilio Messages API with Basic auth and an E.164 number', async () => {
    const { doFetch, calls } = twilioFetchDouble([
      { match: '/Messages.json', status: 201, json: { sid: 'SM999', status: 'queued' } },
    ]);

    const res = await sendSmsViaTwilio('9876543210', '123456 is your code', cfg({}, doFetch));

    expect(res).toEqual({ ok: true, sid: 'SM999' });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://api.twilio.com/2010-04-01/Accounts/AC123/Messages.json');
    expect(calls[0].init.method).toBe('POST');

    const body = new URLSearchParams(String(calls[0].init.body));
    // A bare 10-digit number would be rejected by Twilio with error 21211.
    expect(body.get('To')).toBe('+919876543210');
    expect(body.get('From')).toBe('+15005550006');
    expect(body.get('Body')).toBe('123456 is your code');

    const auth = String((calls[0].init.headers as Record<string, string>).Authorization || '');
    expect(auth.startsWith('Basic ')).toBe(true);
    expect(Buffer.from(auth.slice(6), 'base64').toString()).toBe('AC123:secret-token');
    // The token must never appear in the URL (it would land in access logs).
    expect(calls[0].url).not.toContain('secret-token');
  });

  it('honours a non-Indian default country code', async () => {
    const { doFetch, calls } = twilioFetchDouble([{ match: '/Messages.json', status: 201, json: { sid: 'SM1' } }]);

    await sendSmsViaTwilio('2071234567', 'code', cfg({ defaultCountryCode: '+44' }, doFetch));

    expect(new URLSearchParams(String(calls[0].init.body)).get('To')).toBe('+442071234567');
  });

  it('reports an unusable number instead of sending garbage', async () => {
    const { doFetch, calls } = twilioFetchDouble([{ match: '/Messages.json', status: 201, json: {} }]);

    const res = await sendSmsViaTwilio('12345', 'code', cfg({}, doFetch));

    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toBe('invalid-number');
    expect(calls).toHaveLength(0); // nothing was sent
  });

  it('surfaces Twilio’s own rejection reason', async () => {
    const { doFetch } = twilioFetchDouble([
      {
        match: '/Messages.json',
        status: 400,
        json: { code: 21211, message: "The 'To' number is not a valid mobile number", status: 400 },
      },
    ]);

    const res = await sendSmsViaTwilio('+919876543210', 'code', cfg({}, doFetch));

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.reason).toBe('failed');
      expect(res.detail).toContain('21211');
      expect(res.detail).toContain('not a valid mobile number');
    }
  });

  it('tells an offline Twilio apart from a rejected one', async () => {
    const { doFetch } = twilioFetchDouble([], true);

    const res = await sendSmsViaTwilio('+919876543210', 'code', cfg({}, doFetch));

    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.detail).toMatch(/reach Twilio/i);
  });
});

describe('verifyTwilioCredentials (read-only, sends nothing)', () => {
  const healthyRules = [
    { match: 'Accounts/AC123.json', json: { status: 'active', type: 'Full', friendly_name: 'school' } },
    {
      match: 'IncomingPhoneNumbers.json',
      json: { incoming_phone_numbers: [{ phone_number: '+15005550006', capabilities: { sms: true, voice: true } }] },
    },
  ];

  it('confirms working credentials and an owned, SMS-capable From number', async () => {
    const { doFetch, calls } = twilioFetchDouble(healthyRules);

    const res = await verifyTwilioCredentials(cfg({}, doFetch));

    expect(res.verdict).toBe('ok');
    expect(res.trial).toBe(false);
    // Two GETs only — no Messages.json POST, so no SMS and no quota used.
    expect(calls.every((c) => (c.init.method || 'GET') === 'GET')).toBe(true);
    expect(calls.some((c) => c.url.includes('/Messages.json'))).toBe(false);
  });

  it('flags a trial account: SMS only reaches verified numbers', async () => {
    const { doFetch } = twilioFetchDouble([
      { match: 'Accounts/AC123.json', json: { status: 'active', type: 'Trial' } },
      { match: 'IncomingPhoneNumbers.json', json: { incoming_phone_numbers: [{ phone_number: '+15005550006', capabilities: { sms: true } }] } },
    ]);

    const res = await verifyTwilioCredentials(cfg({}, doFetch));

    expect(res.verdict).toBe('ok');
    expect(res.trial).toBe(true);
    expect(res.detail).toMatch(/TRIAL/i);
  });

  it('rejects credentials Twilio itself refuses', async () => {
    const { doFetch } = twilioFetchDouble([
      { match: 'Accounts/AC123.json', status: 401, json: { code: 20003, message: 'Authenticate' } },
    ]);

    const res = await verifyTwilioCredentials(cfg({}, doFetch));

    expect(res.verdict).toBe('rejected');
    expect(res.detail).toMatch(/20003/);
  });

  it('rejects a suspended/closed account', async () => {
    const { doFetch } = twilioFetchDouble([{ match: 'Accounts/AC123.json', json: { status: 'suspended', type: 'Full' } }]);

    const res = await verifyTwilioCredentials(cfg({}, doFetch));

    expect(res.verdict).toBe('rejected');
    expect(res.detail).toMatch(/suspended/);
  });

  it('rejects a From number that does not belong to the account', async () => {
    const { doFetch } = twilioFetchDouble([
      { match: 'Accounts/AC123.json', json: { status: 'active', type: 'Full' } },
      { match: 'IncomingPhoneNumbers.json', json: { incoming_phone_numbers: [] } },
    ]);

    const res = await verifyTwilioCredentials(cfg({}, doFetch));

    expect(res.verdict).toBe('rejected');
    expect(res.detail).toMatch(/is account ka number nahi/i);
  });

  it('rejects a voice-only From number', async () => {
    const { doFetch } = twilioFetchDouble([
      { match: 'Accounts/AC123.json', json: { status: 'active', type: 'Full' } },
      { match: 'IncomingPhoneNumbers.json', json: { incoming_phone_numbers: [{ phone_number: '+15005550006', capabilities: { sms: false } }] } },
    ]);

    const res = await verifyTwilioCredentials(cfg({}, doFetch));

    expect(res.verdict).toBe('rejected');
    expect(res.detail).toMatch(/SMS capability nahi/i);
  });

  it('stays honest (unknown) when Twilio cannot be reached', async () => {
    const { doFetch } = twilioFetchDouble([], true);

    const res = await verifyTwilioCredentials(cfg({}, doFetch));

    expect(res.verdict).toBe('unknown');
  });
});

// ---------------------------------------------------------------------------
// 2Factor.in — Indian OTP gateway (UPI recharge, no card needed).
// ---------------------------------------------------------------------------

const TWO_KEY = 'KEY123';

function fetchDouble(
  rules: Array<{ match: string; status?: number; json?: unknown; text?: string }>,
  failAll = false
) {
  const calls: Call[] = [];
  const doFetch = vi.fn(async (input: unknown, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init: init || {} });
    if (failAll) throw new Error('ECONNREFUSED');
    const rule = rules.find((r) => url.includes(r.match));
    const status = rule?.status ?? 200;
    const body = rule?.text ?? JSON.stringify(rule?.json ?? {});
    return {
      ok: status < 400,
      status,
      url,
      text: async () => body,
    } as unknown as Response;
  });
  return { doFetch: doFetch as unknown as typeof fetch, calls };
}

const twoCfg = (overrides: Partial<TwoFactorConfig> = {}, fetchImpl?: typeof fetch): TwoFactorConfig => ({
  apiKey: TWO_KEY,
  timeoutMs: 500,
  ...overrides,
  ...(fetchImpl ? { fetchImpl } : {}),
});

const dispatchCfg = (overrides: Partial<SmsDispatchConfig> = {}, fetchImpl?: typeof fetch): SmsDispatchConfig => ({
  twilio: { ...CREDS },
  twofactor: { apiKey: TWO_KEY },
  ...(fetchImpl ? { fetchImpl } : {}),
  ...overrides,
});

describe('twofactorConfigured', () => {
  it('needs the API key and nothing else', () => {
    expect(twofactorConfigured({ apiKey: TWO_KEY })).toBe(true);
    expect(twofactorConfigured({ apiKey: '   ' })).toBe(false);
    expect(twofactorConfigured({})).toBe(false);
  });
});

describe('sendSmsVia2Factor', () => {
  it('refuses to pretend when the key is missing', async () => {
    const { doFetch, calls } = fetchDouble([]);

    const res = await sendSmsVia2Factor('+919876543210', '123456', twoCfg({ apiKey: '' }, doFetch));

    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toBe('no-provider');
    expect(calls).toHaveLength(0);
  });

  it('GETs the classic V1 URL with the 10-digit number and the minted code', async () => {
    const { doFetch, calls } = fetchDouble([
      { match: '/SMS/', json: { Status: 'Success', Details: 'session-1' } },
    ]);

    const res = await sendSmsVia2Factor('9876543210', '123456', twoCfg({}, doFetch));

    expect(res.ok).toBe(true);
    expect(calls).toHaveLength(1);
    // A bare 10-digit number is assumed Indian (+91), then stripped back to the
    // 10 digits 2Factor's India route takes.
    expect(calls[0].url).toBe(`https://2factor.in/API/V1/${TWO_KEY}/SMS/9876543210/123456`);
    expect(calls[0].init.method || 'GET').toBe('GET');
  });

  it('appends the DLT template when one is configured', async () => {
    const { doFetch, calls } = fetchDouble([{ match: '/SMS/', json: { Status: 'Success', Details: 'ok' } }]);

    await sendSmsVia2Factor('+919876543210', '654321', twoCfg({ template: 'LOGIN_OTP' }, doFetch));

    expect(calls[0].url).toBe(`https://2factor.in/API/V1/${TWO_KEY}/SMS/9876543210/654321/LOGIN_OTP`);
  });

  it('rejects a non-Indian number without calling the API', async () => {
    const { doFetch, calls } = fetchDouble([{ match: '/SMS/', json: { Status: 'Success' } }]);

    const res = await sendSmsVia2Factor('+12025550123', '123456', twoCfg({}, doFetch));

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.reason).toBe('invalid-number');
      expect(res.detail).toMatch(/Indian.*\+91/i);
    }
    expect(calls).toHaveLength(0); // nothing was sent
  });

  it('reports an unusable number instead of sending garbage', async () => {
    const { doFetch, calls } = fetchDouble([{ match: '/SMS/', json: { Status: 'Success' } }]);

    const res = await sendSmsVia2Factor('12345', '123456', twoCfg({}, doFetch));

    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toBe('invalid-number');
    expect(calls).toHaveLength(0);
  });

  it('surfaces 2Factor’s own rejection reason', async () => {
    const { doFetch } = fetchDouble([
      { match: '/SMS/', status: 400, json: { Status: 'Error', Details: 'Invalid API Key' } },
    ]);

    const res = await sendSmsVia2Factor('+919876543210', '123456', twoCfg({}, doFetch));

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.reason).toBe('failed');
      expect(res.detail).toMatch(/Invalid API Key/);
    }
  });

  it('tells an offline 2Factor apart from a rejected one', async () => {
    const { doFetch } = fetchDouble([], true);

    const res = await sendSmsVia2Factor('+919876543210', '123456', twoCfg({}, doFetch));

    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.detail).toMatch(/reach 2Factor/i);
  });
});

describe('selectSmsProvider / smsSendingAvailable', () => {
  it('defaults to Twilio when both senders are complete (historical behaviour)', () => {
    const cfgAll = dispatchCfg();
    expect(selectSmsProvider(cfgAll)).toBe('twilio');
    expect(smsSendingAvailable(cfgAll)).toBe(true);
  });

  it('honours an explicit SMS_PROVIDER choice', () => {
    expect(selectSmsProvider(dispatchCfg({ provider: 'twofactor' }))).toBe('twofactor');
    expect(selectSmsProvider(dispatchCfg({ provider: 'TWILIO' }))).toBe('twilio');
  });

  it('falls back to whichever sender IS complete', () => {
    // Picked 2Factor but no key → Twilio carries it.
    expect(selectSmsProvider(dispatchCfg({ provider: 'twofactor', twofactor: {} }))).toBe('twilio');
    // Picked Twilio but incomplete → 2Factor carries it.
    expect(selectSmsProvider(dispatchCfg({ provider: 'twilio', twilio: {} }))).toBe('twofactor');
    // Only a 2Factor key on the deployment → just works, no explicit pick needed.
    expect(selectSmsProvider(dispatchCfg({ twilio: {} }))).toBe('twofactor');
  });

  it('reports unavailable only when NEITHER sender is complete', () => {
    expect(selectSmsProvider(dispatchCfg({ twilio: {}, twofactor: {} }))).toBeNull();
    expect(smsSendingAvailable(dispatchCfg({ twilio: {}, twofactor: {} }))).toBe(false);
  });
});

describe('sendSmsText (dispatcher)', () => {
  it('sends through 2Factor when picked and reports the sender', async () => {
    const { doFetch, calls } = fetchDouble([{ match: '2factor.in', json: { Status: 'Success', Details: 'ok' } }]);

    const res = await sendSmsText(
      '+919876543210',
      '123456 is your School-Connect login code.',
      dispatchCfg({ provider: 'twofactor' }, doFetch),
      '123456'
    );

    expect(res.ok).toBe(true);
    expect(res.provider).toBe('twofactor');
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toContain('2factor.in/API/V1/');
    expect(calls[0].url).toContain('/SMS/9876543210/123456');
  });

  it('sends through Twilio by default and reports the sender', async () => {
    const { doFetch, calls } = fetchDouble([
      { match: '/Messages.json', status: 201, json: { sid: 'SM1' } },
    ]);

    const res = await sendSmsText('+919876543210', '123456 is your code', dispatchCfg({}, doFetch));

    expect(res.ok).toBe(true);
    expect(res.provider).toBe('twilio');
    expect(calls[0].url).toContain('api.twilio.com');
  });

  it('finds the code in the body when the caller did not pass it separately', async () => {
    const { doFetch, calls } = fetchDouble([{ match: '2factor.in', json: { Status: 'Success' } }]);

    await sendSmsText(
      '9876543210',
      '654321 is your School-Connect ACCOUNT DELETION code.',
      dispatchCfg({ provider: 'twofactor' }, doFetch)
    );

    expect(calls[0].url).toContain('/SMS/9876543210/654321');
  });

  it('answers no-provider (not a fake success) when nothing is configured', async () => {
    const { doFetch, calls } = fetchDouble([{ match: '2factor.in', json: { Status: 'Success' } }]);

    const res = await sendSmsText('+919876543210', 'code', dispatchCfg({ twilio: {}, twofactor: {} }, doFetch));

    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toBe('no-provider');
    expect(res.provider).toBeNull();
    expect(calls).toHaveLength(0);
  });
});

describe('verify2FactorCredentials (read-only, sends nothing)', () => {
  it('confirms a working key via the balance API', async () => {
    const { doFetch, calls } = fetchDouble([
      { match: '/BAL/SMS', json: { Status: 'Success', Details: 'SMS: 482' } },
    ]);

    const res = await verify2FactorCredentials(twoCfg({}, doFetch));

    expect(res.verdict).toBe('ok');
    expect(res.detail).toMatch(/valid/i);
    // Balance read only — no /SMS/ send call, so no credit used.
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toContain('/BAL/SMS');
  });

  it('rejects a key 2Factor itself refuses', async () => {
    const { doFetch } = fetchDouble([
      { match: '/BAL/SMS', status: 401, json: { Status: 'Error', Details: 'Invalid API Key' } },
    ]);

    const res = await verify2FactorCredentials(twoCfg({}, doFetch));

    expect(res.verdict).toBe('rejected');
    expect(res.detail).toMatch(/reject ki/i);
  });

  it('rejects a missing key without a network call', async () => {
    const { doFetch, calls } = fetchDouble([]);

    const res = await verify2FactorCredentials(twoCfg({ apiKey: '' }, doFetch));

    expect(res.verdict).toBe('rejected');
    expect(calls).toHaveLength(0);
  });

  it('stays honest (unknown) when 2Factor cannot be reached', async () => {
    const { doFetch } = fetchDouble([], true);

    const res = await verify2FactorCredentials(twoCfg({}, doFetch));

    expect(res.verdict).toBe('unknown');
  });
});

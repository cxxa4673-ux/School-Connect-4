import { describe, it, expect, vi } from 'vitest';
import {
  checkEmailChannel,
  checkSessionChannel,
  checkSmsChannel,
  googleRouteChannel,
  runAuthDiagnostics,
  type AuthDiagConfig,
} from '../../server/authDiagnostics';
import type { GoogleLoginCheckReport } from '../googleCheckTypes';

/**
 * "OTP ja raha hai ya nahi?" — answered by asking the provider that would
 * actually deliver, never by trusting an env var name.
 *
 * These tests pin the two probes that make that possible without side effects:
 * the email check calls the provider's OWN read-only API (no mail is sent), and
 * the SMS check calls Firebase with a deliberately invalid reCAPTCHA token (no
 * SMS is sent, but the error code still reveals whether Phone auth is enabled).
 */

const BREVO_KEY = 'xkeysib-test-key';

/** fetch double driven by URL rules; mirrors the real `Response` surface used. */
function fakeFetch(
  rules: Array<{ match: RegExp | string; status?: number; json?: unknown; text?: string; finalUrl?: string }>
) {
  return vi.fn(async (input: unknown, _init?: RequestInit) => {
    const url = String(typeof input === 'string' ? input : (input as { url?: string })?.url || '');
    const rule = rules.find((r) =>
      typeof r.match === 'string' ? url.includes(r.match) : r.match.test(url)
    );
    const status = rule?.status ?? 200;
    const body = rule?.text ?? JSON.stringify(rule?.json ?? {});
    return {
      ok: status < 400,
      status,
      // `finalUrl` simulates where a provider redirected us (Google's sign-in
      // page is only ever seen as a redirect target).
      url: rule?.finalUrl || url,
      text: async () => body,
      json: async () => JSON.parse(body),
      body: { cancel: async () => undefined },
      headers: new Headers(),
    } as unknown as Response;
  });
}

/** Flat config — the exact shape the endpoint builds from process.env. */
const cfg = (overrides: Partial<AuthDiagConfig> = {}): AuthDiagConfig => ({
  appOrigin: 'https://app.example.com',
  timeoutMs: 500,
  ...overrides,
});

const withFetch = (doFetch: ReturnType<typeof fakeFetch>): Partial<AuthDiagConfig> => ({
  fetchImpl: doFetch as unknown as typeof fetch,
});

describe('checkEmailChannel', () => {
  it('says plainly when no provider is configured', async () => {
    const res = await checkEmailChannel(cfg());

    expect(res.verdict).toBe('missing-config');
    expect(res.works).toBe(false);
    expect(res.provider).toBe('none');
    expect(res.fix.join('\n')).toMatch(/EMAIL_API_KEY/);
    // It must not promise delivery.
    expect(res.detail).toMatch(/ja hi nahi sakta/);
  });

  it('catches the SMTP trap: SMTP_* is documented but not implemented', async () => {
    const res = await checkEmailChannel(cfg({ smtpHost: 'smtp-relay.brevo.com' }));

    expect(res.verdict).toBe('rejected');
    expect(res.provider).toBe('smtp');
    expect(res.detail).toMatch(/SMTP transport implemented hi nahi/i);
  });

  it('accepts a valid Brevo key with a verified sender', async () => {
    const doFetch = fakeFetch([
      { match: '/v3/account', json: { email: 'owner@example.com', plan: [{ description: 'Free' }] } },
      { match: '/v3/senders', json: { senders: [{ email: 'owner@example.com', active: true }] } },
    ]);

    const res = await checkEmailChannel(
      cfg({ emailProvider: 'brevo', emailApiKey: BREVO_KEY, emailFrom: 'owner@example.com', ...withFetch(doFetch) })
    );

    expect(res.verdict).toBe('ok');
    expect(res.works).toBe(true);
    expect(res.detail).toContain('owner@example.com');
  });

  it('rejects a Brevo key that works but a sender that is not verified', async () => {
    const doFetch = fakeFetch([
      { match: '/v3/account', json: { email: 'owner@example.com' } },
      { match: '/v3/senders', json: { senders: [{ email: 'other@example.com', active: true }] } },
    ]);

    const res = await checkEmailChannel(
      cfg({ emailProvider: 'brevo', emailApiKey: BREVO_KEY, emailFrom: 'owner@example.com', ...withFetch(doFetch) })
    );

    // The #1 "key sahi hai, mail nahi aaya" cause.
    expect(res.verdict).toBe('rejected');
    expect(res.detail).toMatch(/verified senders me nahi/i);
    expect(res.detail).toContain('other@example.com');
    expect(res.fix.join('\n')).toMatch(/Add sender/i);
  });

  it('reports a rejected Brevo key with the HTTP status', async () => {
    const doFetch = fakeFetch([{ match: '/v3/account', status: 401, text: '{"code":"unauthorized"}' }]);

    const res = await checkEmailChannel(
      cfg({ emailProvider: 'brevo', emailApiKey: 'bad-key', ...withFetch(doFetch) })
    );

    expect(res.verdict).toBe('rejected');
    expect(res.detail).toContain('401');
  });

  it('stays honest (unknown) when Brevo cannot be reached', async () => {
    const doFetch = vi.fn(async () => {
      throw new Error('offline');
    });

    const res = await checkEmailChannel(
      cfg({ emailProvider: 'brevo', emailApiKey: BREVO_KEY, ...withFetch(doFetch) })
    );

    expect(res.verdict).toBe('unknown');
    expect(res.works).toBe(null);
  });

  it('verifies Resend and SendGrid keys', async () => {
    const resend = await checkEmailChannel(
      cfg({
        emailProvider: 'resend',
        emailApiKey: 're_123',
        fetchImpl: fakeFetch([{ match: 'api.resend.com/domains', json: { data: [] } }]) as unknown as typeof fetch,
      })
    );
    expect(resend.verdict).toBe('ok');

    const sendgrid = await checkEmailChannel(
      cfg({
        emailProvider: 'sendgrid',
        emailApiKey: 'SG.123',
        fetchImpl: fakeFetch([{ match: 'api.sendgrid.com/v3/scopes', status: 403, text: '{}' }]) as unknown as typeof fetch,
      })
    );
    expect(sendgrid.verdict).toBe('rejected');
  });

  it('flags a provider sendEmail() cannot actually use', async () => {
    const res = await checkEmailChannel(cfg({ emailProvider: 'mailgun', emailApiKey: 'key-123' }));

    expect(res.verdict).toBe('unknown');
    expect(res.detail).toMatch(/brevo \/ resend \/ sendgrid/i);
  });

  it('reminds that Supabase sends the signup/reset mail itself', async () => {
    const res = await checkEmailChannel(
      cfg({ supabaseUrl: 'https://proj.supabase.co', emailProvider: 'brevo', emailApiKey: BREVO_KEY, ...withFetch(fakeFetch([{ match: '/v3/account', status: 401, text: '{}' }])) })
    );

    expect(res.fix.join('\n')).toMatch(/Supabase Dashboard → Authentication → SMTP Settings/);
  });

  it('still reports the provider rejection itself (the fallback verdict is assembled in runAuthDiagnostics)', async () => {
    const res = await checkEmailChannel(
      cfg({
        supabaseUrl: 'https://proj.supabase.co',
        supabaseAnonKey: 'anon',
        emailProvider: 'brevo',
        emailApiKey: BREVO_KEY,
        ...withFetch(fakeFetch([{ match: '/v3/account', status: 401, text: '{}' }])),
      })
    );

    expect(res.verdict).toBe('rejected');
    expect(res.works).toBe(false);
  });
});

describe('email channel verdict with the Supabase fallback (runAuthDiagnostics)', () => {
  // The provider key can be dead while email OTP still WORKS: the server falls
  // back to Supabase Auth's own mailer for login / reset / delete codes. The
  // assembled report must say the channel works (via the fallback) instead of
  // telling the user email is blocked when it is not — that false BLOCKED is
  // exactly what sent the owner hunting for a Brevo key mid-outage.
  it('downgrades a provider rejection to OK-via-fallback when Supabase is configured', async () => {
    const report = await runAuthDiagnostics(
      cfg({
        supabaseUrl: 'https://proj.supabase.co',
        supabaseAnonKey: 'anon',
        emailProvider: 'brevo',
        emailApiKey: BREVO_KEY,
        ...withFetch(fakeFetch([{ match: '/v3/account', status: 401, text: '{}' }])),
      })
    );

    const email = report.channels.find((c) => c.channel === 'email');
    expect(email?.verdict).toBe('ok');
    expect(email?.works).toBe(true);
    expect(String(email?.provider)).toMatch(/supabase fallback/);
    expect(email?.fix.join('\n')).toMatch(/\{\{ \.Token \}\}/);
  });

  it('keeps the honest BLOCKED verdict when there is no Supabase fallback either', async () => {
    const report = await runAuthDiagnostics(
      cfg({
        emailProvider: 'brevo',
        emailApiKey: BREVO_KEY,
        ...withFetch(fakeFetch([{ match: '/v3/account', status: 401, text: '{}' }])),
      })
    );

    const email = report.channels.find((c) => c.channel === 'email');
    expect(email?.verdict).toBe('rejected');
    expect(email?.works).toBe(false);
  });
});

describe('checkSmsChannel', () => {
  it('verifies Twilio live when TWILIO_* is set (the old code only read the env vars)', async () => {
    const doFetch = fakeFetch([
      { match: 'Accounts/AC123.json', json: { status: 'active', type: 'Full' } },
      {
        match: 'IncomingPhoneNumbers.json',
        json: { incoming_phone_numbers: [{ phone_number: '+15005550006', capabilities: { sms: true } }] },
      },
    ]);

    const res = await checkSmsChannel(
      cfg({ twilioSid: 'AC123', twilioToken: 'tok', twilioFrom: '+15005550006', ...withFetch(doFetch) })
    );

    expect(res.provider).toBe('twilio');
    expect(res.verdict).toBe('ok');
    expect(res.works).toBe(true);
    // Read-only probes: the check itself must never text anyone.
    expect(doFetch.mock.calls.every((c) => !String(c[0]).includes('/Messages.json'))).toBe(true);
  });

  it('reports Twilio rejections instead of assuming the env vars mean SMS works', async () => {
    const doFetch = fakeFetch([
      { match: 'Accounts/AC123.json', status: 401, json: { code: 20003, message: 'Authenticate' } },
    ]);

    const res = await checkSmsChannel(
      cfg({ twilioSid: 'AC123', twilioToken: 'bad', twilioFrom: '+15005550006', ...withFetch(doFetch) })
    );

    expect(res.verdict).toBe('rejected');
    expect(res.works).toBe(false);
    expect(res.fix.join('\n')).toMatch(/TWILIO_FROM/);
  });

  it('verifies a 2Factor key live via the balance API (sends nothing)', async () => {
    const doFetch = fakeFetch([
      { match: '/BAL/SMS', json: { Status: 'Success', Details: 'SMS: 482' } },
    ]);

    const res = await checkSmsChannel(cfg({ twofactorApiKey: 'KEY123', ...withFetch(doFetch) }));

    expect(res.provider).toBe('twofactor');
    expect(res.verdict).toBe('ok');
    expect(res.works).toBe(true);
    // Read-only probe: the check itself must never text anyone.
    expect(doFetch.mock.calls.every((c) => !String(c[0]).includes('/SMS/'))).toBe(true);
  });

  it('reports a rejected 2Factor key with the dashboard fix', async () => {
    const doFetch = fakeFetch([
      { match: '/BAL/SMS', status: 401, json: { Status: 'Error', Details: 'Invalid API Key' } },
    ]);

    const res = await checkSmsChannel(cfg({ twofactorApiKey: 'WRONG', ...withFetch(doFetch) }));

    expect(res.provider).toBe('twofactor');
    expect(res.verdict).toBe('rejected');
    expect(res.works).toBe(false);
    expect(res.fix.join('\n')).toMatch(/TWOFACTOR_API_KEY/);
  });

  it('says which channel the phone form will USE, not just which one works', async () => {
    // "OTP call par aa raha hai" — the 2Factor key is healthy, yet nothing uses
    // it: with Firebase configured the default order picks Firebase, and Google
    // picks Google's channel. A row that only said "2Factor works" sent the
    // owner hunting for an SMS bug that was never in the SMS sender.
    const doFetch = fakeFetch([{ match: '/BAL/SMS', json: { Status: 'Success', Details: 'SMS: 482' } }]);

    const unpinned = await checkSmsChannel(
      cfg({ twofactorApiKey: 'KEY123', firebaseApiKey: 'AIzaTest', ...withFetch(doFetch) })
    );
    expect(unpinned.verdict).toBe('ok');
    expect(unpinned.fix.join('\n')).toMatch(/voice CALL/i);
    expect(unpinned.fix.join('\n')).toMatch(/PHONE_OTP_PROVIDER=sms/);

    const pinned = await checkSmsChannel(
      cfg({
        twofactorApiKey: 'KEY123',
        firebaseApiKey: 'AIzaTest',
        phoneOtpProvider: 'sms',
        ...withFetch(doFetch),
      })
    );
    expect(pinned.fix.join('\n')).toMatch(/PINNED/i);
    // Already pinned → no "go set it in Vercel" advice on top of it.
    expect(pinned.fix.join('\n')).not.toMatch(/Redeploy/);
  });

  it('does not advise pinning the SMS channel when there is no SMS sender to pin', async () => {
    const doFetch = fakeFetch([
      { match: 'accounts:sendVerificationCode', status: 400, json: { error: { message: 'INVALID_TEMPORARY_PROOF : Invalid token.' } } },
    ]);

    const res = await checkSmsChannel(cfg({ firebaseApiKey: 'AIzaTest', ...withFetch(doFetch) }));

    expect(res.verdict).toBe('ok');
    expect(res.fix.join('\n')).not.toMatch(/PHONE_OTP_PROVIDER/);
  });

  it('warns that a Twilio trial account only texts verified numbers', async () => {
    const doFetch = fakeFetch([
      { match: 'Accounts/AC123.json', json: { status: 'active', type: 'Trial' } },
      {
        match: 'IncomingPhoneNumbers.json',
        json: { incoming_phone_numbers: [{ phone_number: '+15005550006', capabilities: { sms: true } }] },
      },
    ]);

    const res = await checkSmsChannel(
      cfg({ twilioSid: 'AC123', twilioToken: 'tok', twilioFrom: '+15005550006', ...withFetch(doFetch) })
    );

    expect(res.verdict).toBe('ok');
    expect(res.fix.join('\n')).toMatch(/Verified Caller IDs/);
  });

  it('reports Supabase Phone when the project has it switched on', async () => {
    const doFetch = fakeFetch([
      { match: '/auth/v1/settings', json: { external: { phone: true, google: true } } },
    ]);

    const res = await checkSmsChannel(
      cfg({ supabaseUrl: 'https://proj.supabase.co', supabaseAnonKey: 'anon', ...withFetch(doFetch) })
    );

    expect(res.verdict).toBe('ok');
    expect(res.provider).toBe('supabase');
    expect(res.detail).toMatch(/SMS sender/i);
  });

  it('falls through to Firebase when Supabase Phone is off', async () => {
    const doFetch = fakeFetch([
      { match: '/auth/v1/settings', json: { external: { phone: false } } },
      {
        match: 'accounts:sendVerificationCode',
        status: 400,
        json: { error: { code: 400, message: 'INVALID_TEMPORARY_PROOF : Invalid token.', status: 'INVALID_ARGUMENT' } },
      },
    ]);

    const res = await checkSmsChannel(
      cfg({ supabaseUrl: 'https://proj.supabase.co', supabaseAnonKey: 'anon', firebaseApiKey: 'AIzaTest', ...withFetch(doFetch) })
    );

    expect(res.provider).toBe('firebase');
    expect(res.verdict).toBe('ok');
    // The probe must say so explicitly: nobody should think an SMS went out.
    expect(res.detail).toMatch(/koi SMS nahi gaya/i);
  });

  it('detects a Firebase project with the Phone provider switched off', async () => {
    const doFetch = fakeFetch([
      {
        match: 'accounts:sendVerificationCode',
        status: 400,
        json: {
          error: {
            code: 400,
            message: 'OPERATION_NOT_ALLOWED : The phone provider is not enabled. Please go to the Google Firebase Console to enable it.',
            status: 'FAILED_PRECONDITION',
          },
        },
      },
    ]);

    const res = await checkSmsChannel(cfg({ firebaseApiKey: 'AIzaTest', ...withFetch(doFetch) }));

    expect(res.verdict).toBe('missing-config');
    expect(res.works).toBe(false);
    expect(res.fix.join('\n')).toMatch(/Blaze/);
  });

  it('probes the region the users are actually in, with a number that cannot be texted', async () => {
    const doFetch = fakeFetch([
      { match: 'accounts:sendVerificationCode', status: 400, json: { error: { message: 'INVALID_TEMPORARY_PROOF : Invalid token.' } } },
    ]);

    const res = await checkSmsChannel(cfg({ firebaseApiKey: 'AIzaTest', ...withFetch(doFetch) }));

    const firstCall = doFetch.mock.calls[0] as [unknown, RequestInit | undefined];
    const body = JSON.parse(String(firstCall[1]?.body));
    // +91 (the app's default region) with an impossible national part.
    expect(body.phoneNumber).toBe('+910000000000');
    expect(body.recaptchaToken).toBe('diagnostics-invalid-token');
    expect(res.verdict).toBe('ok');
    expect(res.detail).toMatch(/\+91 region allowed/i);
  });

  it('honours SMS_DEFAULT_COUNTRY_CODE when the users are elsewhere', async () => {
    const doFetch = fakeFetch([
      { match: 'accounts:sendVerificationCode', status: 400, json: { error: { message: 'INVALID_TEMPORARY_PROOF : Invalid token.' } } },
    ]);

    await checkSmsChannel(cfg({ firebaseApiKey: 'AIzaTest', smsDefaultCountryCode: '+971', ...withFetch(doFetch) }));

    const call = doFetch.mock.calls[0] as [unknown, RequestInit | undefined];
    expect(JSON.parse(String(call[1]?.body)).phoneNumber).toBe('+9710000000000');
  });

  it('separates an SMS region-policy block from a disabled Phone provider', async () => {
    // Real production answer from this deployment (2026-09-06): the provider is
    // ON, but Firebase refuses the region. Telling the owner to "enable Phone"
    // here would send them to a toggle that is already on.
    const doFetch = fakeFetch([
      {
        match: 'accounts:sendVerificationCode',
        status: 400,
        json: {
          error: {
            code: 400,
            message: 'OPERATION_NOT_ALLOWED : SMS unable to be sent until this region enabled by the app developer.',
            status: 'PERMISSION_DENIED',
          },
        },
      },
    ]);

    const res = await checkSmsChannel(cfg({ firebaseApiKey: 'AIzaTest', ...withFetch(doFetch) }));

    expect(res.verdict).toBe('rejected');
    expect(res.works).toBe(false);
    expect(res.detail).toMatch(/SMS REGION POLICY/i);
    expect(res.fix.join('\n')).toMatch(/SMS region policy/);
    expect(res.fix.join('\n')).toMatch(/India \(IN\)/);
    expect(res.fix.join('\n')).toMatch(/Blaze/);
  });

  it('detects a quota / billing block', async () => {
    const doFetch = fakeFetch([
      { match: 'accounts:sendVerificationCode', status: 429, json: { error: { message: 'QUOTA_EXCEEDED : daily limit' } } },
    ]);

    const res = await checkSmsChannel(cfg({ firebaseApiKey: 'AIzaTest', ...withFetch(doFetch) }));

    expect(res.verdict).toBe('rejected');
    expect(res.fix.join('\n')).toMatch(/billing/i);
  });

  it('reports missing config when there is no way to text at all', async () => {
    const res = await checkSmsChannel(cfg());

    expect(res.verdict).toBe('missing-config');
    expect(res.provider).toBe('none');
  });

  it('stays honest when Firebase cannot be reached', async () => {
    const doFetch = vi.fn(async () => {
      throw new Error('offline');
    });

    const res = await checkSmsChannel(cfg({ firebaseApiKey: 'AIzaTest', ...withFetch(doFetch) }));

    expect(res.verdict).toBe('unknown');
    expect(res.works).toBe(null);
  });

  it('never invents a verdict from an unrecognised Firebase error', async () => {
    const doFetch = fakeFetch([
      { match: 'accounts:sendVerificationCode', status: 500, json: { error: { message: 'INTERNAL : something odd' } } },
    ]);

    const res = await checkSmsChannel(cfg({ firebaseApiKey: 'AIzaTest', ...withFetch(doFetch) }));

    expect(res.verdict).toBe('unknown');
    expect(res.detail).toContain('INTERNAL');
  });
});

describe('googleRouteChannel / summarize', () => {
  const report = (overrides: Partial<GoogleLoginCheckReport> = {}): GoogleLoginCheckReport => ({
    checkedAt: new Date().toISOString(),
    appOrigin: 'https://app.example.com',
    routes: [],
    prefer: null,
    addRedirectUris: [],
    addOrigins: [],
    steps: [],
    ...overrides,
  });

  it('collapses a working Google report into one row', () => {
    const row = googleRouteChannel(
      report({
        prefer: 'firebase',
        routes: [
          { route: 'supabase', configured: false, verdict: 'not_configured', clientId: '', redirectUri: '', detail: '' },
          { route: 'firebase', configured: true, verdict: 'ok', clientId: 'c', redirectUri: 'https://p/__/auth/handler', detail: 'ok' },
        ],
      })
    );

    expect(row.verdict).toBe('ok');
    expect(row.provider).toBe('firebase');
  });

  it('carries the exact fix steps when a route is rejected', () => {
    const row = googleRouteChannel(
      report({
        routes: [
          { route: 'firebase', configured: true, verdict: 'mismatch', clientId: 'c', redirectUri: 'https://p/__/auth/handler', detail: 'Error 400: redirect_uri_mismatch' },
        ],
        addRedirectUris: ['https://p/__/auth/handler'],
        steps: ['1) Open console'],
      })
    );

    expect(row.verdict).toBe('rejected');
    expect(row.works).toBe(false);
    expect(row.fix).toEqual(['1) Open console']);
  });

  it('handles a null report and an unconfigured build', () => {
    expect(googleRouteChannel(null).verdict).toBe('unknown');
    expect(
      googleRouteChannel(
        report({
          routes: [
            { route: 'supabase', configured: false, verdict: 'not_configured', clientId: '', redirectUri: '', detail: '' },
            { route: 'firebase', configured: false, verdict: 'not_configured', clientId: '', redirectUri: '', detail: '' },
          ],
        })
      ).verdict
    ).toBe('missing-config');
  });

  it('warns in the summary when the browser bundle reports LOCAL mode', async () => {
    const report = await runAuthDiagnostics(
      cfg({
        firebaseApiKey: 'AIzaTest',
        client: { storageMode: 'local', supabase: false, firebase: true },
        fetchImpl: fakeFetch([
          { match: 'accounts:sendVerificationCode', status: 400, json: { error: { message: 'INVALID_TEMPORARY_PROOF : Invalid token.' } } },
          { match: 'getProjectConfig', status: 500, text: 'boom' },
        ]) as unknown as typeof fetch,
      })
    );

    expect(report.summary.join('\n')).toMatch(/LOCAL mode/i);
    expect(report.summary.join('\n')).toMatch(/✅ Mobile OTP/i);
    expect(report.channels.find((c) => c.channel === 'google')?.verdict).toBe('missing-config');
  });
});

describe('runAuthDiagnostics', () => {
  it('assembles every channel plus the nested Google report', async () => {
    const doFetch = fakeFetch([
      { match: '/v3/account', json: { email: 'owner@example.com' } },
      { match: '/v3/senders', json: { senders: [{ email: 'owner@example.com', active: true }] } },
      {
        match: 'accounts:sendVerificationCode',
        status: 400,
        json: { error: { message: 'INVALID_TEMPORARY_PROOF : Invalid token.' } },
      },
      { match: 'getProjectConfig', json: { authorizedDomains: ['p.firebaseapp.com', 'app.example.com'] } },
      { match: '/__/auth/handler', status: 200, text: '<html>js app</html>' },
      {
        match: 'accounts.google.com',
        status: 200,
        finalUrl:
          'https://accounts.google.com/v3/signin/identifier?client_id=1234-abc.apps.googleusercontent.com' +
          '&redirect_uri=https%3A%2F%2Fp.firebaseapp.com%2F__%2Fauth%2Fhandler',
        text: '<html>signin</html>',
      },
    ]);

    const report = await runAuthDiagnostics(
      cfg({
        emailProvider: 'brevo',
        emailApiKey: BREVO_KEY,
        emailFrom: 'owner@example.com',
        firebaseApiKey: 'AIzaTest',
        firebaseAuthDomain: 'p.firebaseapp.com',
        googleClientId: '1234-abc.apps.googleusercontent.com',
        client: { storageMode: 'local', supabase: false, firebase: true },
        ...withFetch(doFetch),
      })
    );

    expect(report.channels.map((c) => c.channel)).toEqual(['google', 'email', 'sms', 'session']);
    expect(report.channels.find((c) => c.channel === 'email')?.verdict).toBe('ok');
    expect(report.channels.find((c) => c.channel === 'sms')?.verdict).toBe('ok');
    expect(report.google).not.toBe(null);
    expect(report.channels.find((c) => c.channel === 'google')?.verdict).toBe('ok');
    expect(report.channels.find((c) => c.channel === 'google')?.provider).toBe('firebase');
    expect(report.client.storageMode).toBe('local');
    expect(report.server.emailProvider).toBe('brevo');
    expect(report.summary.length).toBeGreaterThan(0);
    // Secrets never leave the server.
    expect(JSON.stringify(report)).not.toContain(BREVO_KEY);
    expect(JSON.stringify(report)).not.toContain('AIzaTest');
  });
});

// ---------------------------------------------------------------------------
// The session bridge: WHY a Google/phone/OTP sign-in ends up device-only.
//
// This is the channel that answers the "website apne aap logout ho jaata hai"
// report from the owner's side: without SUPABASE_SERVICE_ROLE_KEY the server
// cannot mint a Supabase session, so every such sign-in lands on a device-only
// session. The app no longer logs those users out, but the deployment still
// needs to say which key is missing.
// ---------------------------------------------------------------------------
const SERVICE_KEY = 'eyJhbGciOi.secret-service-role-key';
const SB_URL = 'https://school-connect.test.supabase.co';

describe('checkSessionChannel', () => {
  it('says plainly when the server has no Supabase at all', async () => {
    const doFetch = fakeFetch([]);
    const res = await checkSessionChannel(cfg(withFetch(doFetch)));

    expect(res.channel).toBe('session');
    expect(res.verdict).toBe('missing-config');
    expect(res.works).toBe(false);
    expect(res.provider).toBe('none');
    expect(res.fix.join('\n')).toMatch(/SUPABASE_URL/);
  });

  it('names SUPABASE_SERVICE_ROLE_KEY when it is the missing piece', async () => {
    const doFetch = fakeFetch([]);
    const res = await checkSessionChannel(
      cfg({ supabaseUrl: SB_URL, supabaseAnonKey: 'anon-key', ...withFetch(doFetch) })
    );

    expect(res.verdict).toBe('missing-config');
    expect(res.works).toBe(false);
    // The consequence must be stated, not implied.
    expect(res.detail).toMatch(/device-only session/);
    expect(res.fix.join('\n')).toMatch(/SUPABASE_SERVICE_ROLE_KEY/);
    // Nothing to probe without a key — and no request may leak one.
    expect(doFetch).not.toHaveBeenCalled();
  });

  it('verifies the key against Supabase admin API instead of trusting the env var', async () => {
    const doFetch = fakeFetch([
      { match: '/auth/v1/admin/users', status: 200, json: { users: [], aud: 'authenticated' } },
    ]);
    const res = await checkSessionChannel(
      cfg({
        supabaseUrl: SB_URL,
        supabaseAnonKey: 'anon-key',
        supabaseServiceRoleKey: SERVICE_KEY,
        ...withFetch(doFetch),
      })
    );

    expect(res.verdict).toBe('ok');
    expect(res.works).toBe(true);
    expect(res.fix).toEqual([]);
    const [calledUrl, calledInit] = doFetch.mock.calls[0];
    expect(String(calledUrl)).toContain(`${SB_URL}/auth/v1/admin/users`);
    // READ-ONLY probe.
    expect((calledInit as RequestInit).method).toBe('GET');
    // The secret goes to Supabase only — never into the report.
    expect(JSON.stringify(res)).not.toContain(SERVICE_KEY);
  });

  it('reports a present-but-rejected key with the HTTP status', async () => {
    const doFetch = fakeFetch([
      { match: '/auth/v1/admin/users', status: 401, json: { error: 'invalidJWT' } },
    ]);
    const res = await checkSessionChannel(
      cfg({
        supabaseUrl: SB_URL,
        supabaseAnonKey: 'anon-key',
        supabaseServiceRoleKey: SERVICE_KEY,
        ...withFetch(doFetch),
      })
    );

    expect(res.verdict).toBe('rejected');
    expect(res.works).toBe(false);
    expect(res.provider).toContain('401');
    expect(res.fix.join('\n')).toMatch(/SUPABASE_SERVICE_ROLE_KEY/);
    expect(JSON.stringify(res)).not.toContain(SERVICE_KEY);
  });

  it('stays honest (unknown) when Supabase cannot be reached', async () => {
    const doFetch = vi.fn(async () => {
      throw new Error('offline');
    });
    const res = await checkSessionChannel(
      cfg({
        supabaseUrl: SB_URL,
        supabaseAnonKey: 'anon-key',
        supabaseServiceRoleKey: SERVICE_KEY,
        fetchImpl: doFetch as unknown as typeof fetch,
      })
    );

    expect(res.verdict).toBe('unknown');
    expect(res.works).toBe(null);
  });

  it('is part of the report the login doctor renders', async () => {
    const doFetch = fakeFetch([
      { match: '/auth/v1/admin/users', status: 200, json: { users: [] } },
    ]);
    const report = await runAuthDiagnostics(
      cfg({
        supabaseUrl: SB_URL,
        supabaseAnonKey: 'anon-key',
        supabaseServiceRoleKey: SERVICE_KEY,
        ...withFetch(doFetch),
      })
    );

    const session = report.channels.find((c) => c.channel === 'session');
    expect(session?.verdict).toBe('ok');
    expect(report.summary.join('\n')).toMatch(/Supabase session bridge/);
    expect(JSON.stringify(report)).not.toContain(SERVICE_KEY);
  });
});

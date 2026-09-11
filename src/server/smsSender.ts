/**
 * @dev-text-gated-downstream
 * Twilio credential/sender errors do jagah jaate hain — developer-only diagnostics panel ka payload, aur API response jo UI tak `displayError()` se pahunchta hai.
 *
 * Contract: dev-facing string UI tak SIRF sanitizer se pahunchti hai —
 * `displayError()` / `userFacingMessage()` / `forViewer()`
 * (src/lib/userFacingError.ts). Bina sanitizer ke render karna nahi —
 * devTextHidden.test.tsx pakad lega.
 */
/**
 * SMS sending — Twilio.
 *
 * WHY THIS FILE EXISTS: `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` /
 * `TWILIO_FROM` were documented in .env.example and checked by
 * `smsProviderConfigured()`, but nothing in the server ever called Twilio.
 * `/api/auth/send-login-otp` therefore answered "A 6-digit code was sent to …"
 * while sending nothing at all — the UI moved on to the code-entry step and the
 * user waited forever. Reading env vars is not the same as being able to text.
 *
 * So this module does the actual send, and it reports WHY a send failed (bad
 * credentials, unverified trial number, insufficient funds, invalid `To`) using
 * Twilio's own error message, instead of collapsing every failure into silence.
 *
 * SECURITY: the auth token is used only in an Authorization header here; it is
 * never logged and never returned to a caller.
 */

import { normalizePhoneE164 } from '../lib/phoneE164';

export type SmsSendResult =
  | { ok: true; sid?: string }
  | { ok: false; reason: 'no-provider' | 'invalid-number' | 'failed'; detail?: string };

export interface TwilioConfig {
  accountSid?: string;
  authToken?: string;
  from?: string;
  /** Country code assumed for a bare 10-digit number (default +91, India). */
  defaultCountryCode?: string;
  /** Injectable for tests. */
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

const TWILIO_BASE = 'https://api.twilio.com/2010-04-01';

/** Basic auth from the account SID + token (never logged). */
function basicAuth(sid: string, token: string): string {
  return `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`;
}

/** Twilio's error body: `{ status, code, message, more_info }`. */
function twilioErrorText(text: string, status: number): string {
  try {
    const json = JSON.parse(text) as { message?: string; code?: number | string };
    if (json?.message) return `${json.code ? `[${json.code}] ` : ''}${json.message}`;
  } catch {
    /* not JSON — fall through to the raw body */
  }
  return text ? text.slice(0, 200) : `HTTP ${status}`;
}

/**
 * One Twilio REST call. `null` means "we never got an answer" (network blocked,
 * DNS, timeout) — which is NOT the same as Twilio refusing the credentials, and
 * the caller must not turn it into a verdict.
 */
async function twilioFetch(
  cfg: TwilioConfig,
  path: string,
  init: RequestInit = {}
): Promise<{ ok: boolean; status: number; json: any; text: string } | null> {
  const doFetch = cfg.fetchImpl || fetch;
  const timeoutMs = cfg.timeoutMs ?? 10000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await doFetch(`${TWILIO_BASE}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        Authorization: basicAuth(String(cfg.accountSid), String(cfg.authToken)),
        ...(init.headers || {}),
      },
    });
    const text = await res.text().catch(() => '');
    let json: any = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { ok: res.ok, status: res.status, json, text };
  } catch {
    return null; // offline / blocked / timed out
  } finally {
    clearTimeout(timer);
  }
}

/** Are all three Twilio values present? (Presence ≠ ability to send.) */
export function twilioConfigured(cfg: TwilioConfig): boolean {
  return Boolean(cfg.accountSid && cfg.authToken && cfg.from);
}

/**
 * Send one SMS. `to` is normalised to E.164 first: Twilio rejects a bare
 * 10-digit number with error 21211, and the number users type in the login form
 * is exactly that.
 */
export async function sendSmsViaTwilio(
  to: string,
  body: string,
  cfg: TwilioConfig
): Promise<SmsSendResult> {
  if (!twilioConfigured(cfg)) {
    return {
      ok: false,
      reason: 'no-provider',
      detail: 'TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN / TWILIO_FROM are not all set.',
    };
  }

  const normalized = normalizePhoneE164(to, cfg.defaultCountryCode || '+91');
  if (!normalized.ok) {
    return { ok: false, reason: 'invalid-number', detail: normalized.error };
  }

  const res = await twilioFetch(
    cfg,
    `/Accounts/${encodeURIComponent(String(cfg.accountSid))}/Messages.json`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        To: normalized.value,
        From: String(cfg.from),
        Body: body,
      }).toString(),
    }
  );

  if (!res) return { ok: false, reason: 'failed', detail: 'Could not reach Twilio.' };
  if (res.ok) {
    return { ok: true, sid: String(res.json?.sid || '') || undefined };
  }
  return { ok: false, reason: 'failed', detail: twilioErrorText(res.text, res.status) };
}

export interface TwilioCredentialCheck {
  /** 'ok' = credentials work and the From number can send SMS. */
  verdict: 'ok' | 'rejected' | 'unknown';
  detail: string;
  /** Trial accounts can only text verified numbers — a very common "code nahi aaya". */
  trial?: boolean;
}

/**
 * Live credential check used by /api/auth/diagnostics. Read-only: it fetches the
 * account and the `From` number, so it proves SMS *can* be sent without sending
 * anything (and without burning a message).
 */
export async function verifyTwilioCredentials(cfg: TwilioConfig): Promise<TwilioCredentialCheck> {
  if (!twilioConfigured(cfg)) {
    return { verdict: 'rejected', detail: 'TWILIO_* values incomplete.' };
  }

  const account = await twilioFetch(cfg, `/Accounts/${encodeURIComponent(String(cfg.accountSid))}.json`);
  if (!account) return { verdict: 'unknown', detail: 'Twilio tak pahunch nahi ho payi (network/timeout).' };
  if (!account.ok) {
    return {
      verdict: 'rejected',
      detail: `Twilio credentials reject hue (${twilioErrorText(account.text, account.status)}).`,
    };
  }

  const trial = String(account.json?.type || '').toLowerCase() === 'trial';
  const status = String(account.json?.status || '');
  if (status && status !== 'active') {
    return { verdict: 'rejected', detail: `Twilio account "${status}" hai (active nahi) — SMS nahi jayega.` };
  }

  const from = String(cfg.from || '').trim();
  const numbers = await twilioFetch(
    cfg,
    `/Accounts/${encodeURIComponent(String(cfg.accountSid))}/IncomingPhoneNumbers.json?PhoneNumber=${encodeURIComponent(from)}`
  );
  const list = (numbers?.json?.incoming_phone_numbers || []) as Array<{
    phone_number?: string;
    capabilities?: { sms?: boolean };
  }>;
  const owned = list.find((n) => String(n.phone_number || '') === from) || list[0];

  if (numbers?.ok && !owned) {
    return {
      verdict: 'rejected',
      trial,
      detail:
        `Twilio credentials sahi hain, lekin TWILIO_FROM "${from}" is account ka number nahi hai. ` +
        `Account ke numbers Twilio Console → Phone Numbers me dikhte hain.`,
    };
  }
  if (numbers?.ok && owned && owned.capabilities?.sms === false) {
    return {
      verdict: 'rejected',
      trial,
      detail: `TWILIO_FROM "${from}" par SMS capability nahi hai (sirf voice) — SMS-enabled number chahiye.`,
    };
  }

  return {
    verdict: 'ok',
    trial,
    detail:
      `Twilio credentials valid hain aur "${from}" is account ka SMS-capable number hai` +
      (trial
        ? ' — ACCOUNT TRIAL HAI: SMS sirf un numbers par jayega jo Twilio Console → Phone Numbers → Verified Caller IDs me verified hain.'
        : '.'),
  };
}

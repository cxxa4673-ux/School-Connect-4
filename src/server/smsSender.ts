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

// ---------------------------------------------------------------------------
// 2Factor.in — Indian OTP gateway (UPI/netbanking recharge, no card needed).
//
// WHY A SECOND SENDER: Firebase phone-SMS needs a Blaze plan + billing card
// (Spark/free projects are rejected), and Twilio bills in dollars with a card.
// 2Factor is built for Indian OTP: free trial credits, ~₹0.20/SMS afterwards,
// and the classic V1 API below takes the OTP the server ALREADY minted for its
// own loginOtpStore — so no second code, no second session id, no verify-API
// round-trip. The server keeps minting + checking the code; 2Factor only
// delivers the text.
//
// Classic V1 API (GET):
//   https://2factor.in/API/V1/{api_key}/SMS/{10-digit}/{otp}/{template?}
//   → {"Status": "Success", "Details": "..."}  (failure: Status "Error")
// ---------------------------------------------------------------------------

export interface TwoFactorConfig {
  apiKey?: string;
  /** DLT template name (optional — 2Factor's default OTP template otherwise). */
  template?: string;
  /** Country code assumed for a bare 10-digit number (default +91, India). */
  defaultCountryCode?: string;
  /** Injectable for tests. */
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

const TWOFACTOR_BASE = 'https://2factor.in/API/V1';

/** The single API key is the whole credential. */
export function twofactorConfigured(cfg: TwoFactorConfig): boolean {
  return Boolean((cfg.apiKey || '').trim());
}

/** GET helper mirroring twilioFetch: `null` = no answer (offline/timeout). */
async function twoFactorGet(
  cfg: TwoFactorConfig,
  path: string
): Promise<{ ok: boolean; status: number; json: any; text: string } | null> {
  const doFetch = cfg.fetchImpl || fetch;
  const timeoutMs = cfg.timeoutMs ?? 10000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await doFetch(`${TWOFACTOR_BASE}${path}`, { signal: controller.signal });
    const text = await res.text().catch(() => '');
    let json: any = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { ok: res.ok, status: res.status, json, text };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** 2Factor's status keys (the API answers `Status`/`Details`, capitalised). */
function twoFactorStatus(json: any): { status: string; details: string } {
  const status = String(json?.Status ?? json?.status ?? '');
  const details = String(json?.Details ?? json?.details ?? json?.message ?? '');
  return { status, details };
}

/**
 * E.164 → 10-digit national number, India only. 2Factor's classic endpoint is
 * an India route: it takes the bare 10-digit number, and a non-Indian number
 * is rejected here with an honest reason instead of a confusing API error.
 */
function toIndianNational10(e164: string): string | null {
  const m = /^\+91(\d{10})$/.exec(e164.trim());
  return m ? m[1] : null;
}

/**
 * Text one OTP through 2Factor. `otp` is the 6-digit code the caller minted —
 * 2Factor composes the message from its (or the DLT) template around it.
 */
export async function sendSmsVia2Factor(
  to: string,
  otp: string,
  cfg: TwoFactorConfig
): Promise<SmsSendResult> {
  const apiKey = (cfg.apiKey || '').trim();
  if (!apiKey) {
    return { ok: false, reason: 'no-provider', detail: 'TWOFACTOR_API_KEY is not set.' };
  }
  const code = String(otp || '').replace(/\D/g, '');
  if (!code) {
    return { ok: false, reason: 'failed', detail: 'No OTP code to send.' };
  }

  const normalized = normalizePhoneE164(to, cfg.defaultCountryCode || '+91');
  if (!normalized.ok) {
    return { ok: false, reason: 'invalid-number', detail: normalized.error };
  }
  const national = toIndianNational10(normalized.value);
  if (!national) {
    return {
      ok: false,
      reason: 'invalid-number',
      detail: `${normalized.value} is not an Indian (+91) number — the 2Factor route only texts Indian numbers.`,
    };
  }

  let path = `/${encodeURIComponent(apiKey)}/SMS/${national}/${encodeURIComponent(code)}`;
  const template = (cfg.template || '').trim();
  if (template) path += `/${encodeURIComponent(template)}`;

  const res = await twoFactorGet(cfg, path);
  if (!res) return { ok: false, reason: 'failed', detail: 'Could not reach 2Factor.' };
  const { status, details } = twoFactorStatus(res.json);
  if (res.ok && status.toLowerCase() === 'success') {
    return { ok: true };
  }
  return { ok: false, reason: 'failed', detail: (details || res.text || `HTTP ${res.status}`).slice(0, 200) };
}

export interface TwoFactorCredentialCheck {
  /** 'ok' = the key works (balance read without sending anything). */
  verdict: 'ok' | 'rejected' | 'unknown';
  detail: string;
  /** Remaining SMS credits, when the API reported them. */
  balance?: string;
}

/**
 * Live credential check used by /api/auth/diagnostics. Read-only: it reads the
 * SMS balance, so it proves the key works without sending anything (and without
 * burning a credit). Anything that is not a clear auth refusal stays 'unknown'
 * rather than condemning a key that might be fine.
 */
export async function verify2FactorCredentials(cfg: TwoFactorConfig): Promise<TwoFactorCredentialCheck> {
  const apiKey = (cfg.apiKey || '').trim();
  if (!apiKey) {
    return { verdict: 'rejected', detail: 'TWOFACTOR_API_KEY is not set.' };
  }

  const res = await twoFactorGet(cfg, `/${encodeURIComponent(apiKey)}/BAL/SMS`);
  if (!res) return { verdict: 'unknown', detail: '2Factor tak pahunch nahi ho payi (network/timeout).' };

  const { status, details } = twoFactorStatus(res.json);
  if (res.ok && status.toLowerCase() === 'success') {
    return {
      verdict: 'ok',
      detail: `2Factor API key valid hai${details ? ` (balance: ${details.slice(0, 60)})` : ''} — server is key se SMS bhej sakta hai.`,
      balance: details || undefined,
    };
  }
  const text = `${details} ${res.text}`.slice(0, 200);
  if (res.status === 401 || res.status === 403 || /invalid|unauthor|auth|api.?key|not.?found|forbidden/i.test(text)) {
    return {
      verdict: 'rejected',
      detail: `2Factor ne API key reject ki (${details || `HTTP ${res.status}`}). 2factor.in dashboard se sahi key copy karke TWOFACTOR_API_KEY me set karo.`,
    };
  }
  return {
    verdict: 'unknown',
    detail: `2Factor ka jawab samajh nahi aaya (HTTP ${res.status}: ${text || 'khali jawab'}). Key galat bhi ho sakti hai — dashboard se dobara copy karo.`,
  };
}

// ---------------------------------------------------------------------------
// Dispatcher — one call site for every server SMS (login OTP, delete-account).
//
// SMS_PROVIDER picks the sender: 'twilio' | 'twofactor' (default: twilio — the
// historical behaviour). When the picked sender is incomplete the dispatcher
// falls back to whichever IS complete instead of failing; with neither, the
// result is `no-provider` and the caller answers honestly (dev code in dev,
// 503 in production).
// ---------------------------------------------------------------------------

export type SmsProviderName = 'twilio' | 'twofactor';

export interface SmsDispatchConfig {
  /** Raw SMS_PROVIDER value (case-insensitive; anything else = auto). */
  provider?: string;
  defaultCountryCode?: string;
  twilio: TwilioConfig;
  twofactor: TwoFactorConfig;
  /** Injectable for tests (used by whichever sender runs). */
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export type SmsTextResult = SmsSendResult & {
  /** Which sender ran (null when none was usable). */
  provider: SmsProviderName | null;
};

/** Pick the sender: explicit choice first, then whichever is complete. */
export function selectSmsProvider(cfg: SmsDispatchConfig): SmsProviderName | null {
  const want = String(cfg.provider || '').trim().toLowerCase();
  const twilioOk = twilioConfigured({ ...cfg.twilio, defaultCountryCode: cfg.defaultCountryCode });
  const twoOk = twofactorConfigured(cfg.twofactor);
  if (want === 'twofactor' || want === '2factor') return twoOk ? 'twofactor' : twilioOk ? 'twilio' : null;
  if (want === 'twilio') return twilioOk ? 'twilio' : twoOk ? 'twofactor' : null;
  if (twilioOk) return 'twilio';
  if (twoOk) return 'twofactor';
  return null;
}

/** Can this server text a message through any sender? */
export function smsSendingAvailable(cfg: SmsDispatchConfig): boolean {
  return selectSmsProvider(cfg) !== null;
}

/**
 * Send one SMS through the selected sender. `otp` is the minted code (2Factor
 * needs the bare code — it builds the message from its template); when omitted
 * the first 6-digit run in `body` is used, since every server SMS starts with
 * the code. Twilio always sends `body` verbatim.
 */
export async function sendSmsText(
  to: string,
  body: string,
  cfg: SmsDispatchConfig,
  otp?: string
): Promise<SmsTextResult> {
  const provider = selectSmsProvider(cfg);
  if (!provider) {
    return {
      ok: false,
      reason: 'no-provider',
      provider: null,
      detail: 'No SMS sender is configured (TWILIO_* or TWOFACTOR_API_KEY).',
    };
  }
  if (provider === 'twofactor') {
    const code = String(otp ?? '').replace(/\D/g, '') || body.match(/(\d{4,8})/)?.[1] || '';
    const r = await sendSmsVia2Factor(to, code, {
      ...cfg.twofactor,
      defaultCountryCode: cfg.defaultCountryCode || cfg.twofactor.defaultCountryCode,
      fetchImpl: cfg.fetchImpl || cfg.twofactor.fetchImpl,
      timeoutMs: cfg.timeoutMs ?? cfg.twofactor.timeoutMs,
    });
    return { ...r, provider: 'twofactor' };
  }
  const r = await sendSmsViaTwilio(to, body, {
    ...cfg.twilio,
    defaultCountryCode: cfg.defaultCountryCode || cfg.twilio.defaultCountryCode,
    fetchImpl: cfg.fetchImpl || cfg.twilio.fetchImpl,
    timeoutMs: cfg.timeoutMs ?? cfg.twilio.timeoutMs,
  });
  return { ...r, provider: 'twilio' };
}

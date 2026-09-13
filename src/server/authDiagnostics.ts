/**
 * @dev-panel-only
 * ye module sirf developer-only `/api/auth/diagnostics` panel ka PAYLOAD banata hai (endpoint khud production me `devDiagnosticsGate` ke peeche 404 deta hai, aur client side `GoogleLoginDoctor` gate band hone par render/fetch hi nahi karta).
 *
 * Isliye andar ki saari copy (provider names, env-var naam, console steps,
 * sender address) intentionally dev-facing hai — visitor tak ye pahunchta hi
 * nahi. Static sweep (devTextHidden.test.tsx) is marker ko padh kar file ko
 * exempt karta hai; marker hataya to test fail hoga.
 */
/**
 * Login-channel diagnostics: does this deployment ACTUALLY deliver?
 *
 * "OTP aa raha hai ya nahi?" cannot be answered by reading env var names — a
 * deployment can have `EMAIL_API_KEY` set and still send nothing (key revoked,
 * sender not verified with the provider), and it can have `TWILIO_*` set and
 * send nothing at all (this server has no Twilio sender implemented). So each
 * channel is verified against the provider that would really do the work:
 *
 *   email → the provider's own API (Brevo account + verified senders, Resend
 *           domains, SendGrid scopes). No email is sent by the check.
 *   sms   → Twilio's own REST API (account + From number, read-only) when
 *           TWILIO_* is set; otherwise Firebase Identity Toolkit with a
 *           DELIBERATELY INVALID reCAPTCHA
 *           token, in the region the app's users are actually in. The error code
 *           answers "is the Phone provider enabled, and is that region allowed?"
 *           (`OPERATION_NOT_ALLOWED` = off, "until this region enabled" = SMS
 *           region policy block, `INVALID_TEMPORARY_PROOF` = on) without ever
 *           texting a device. Supabase's `/auth/v1/settings`
 *           answers the same question for the Supabase route.
 *   google→ src/server/googleLoginCheck.ts (asks Google which redirect URIs it
 *           accepts).
 *   session→ can this server mint a REAL Supabase session for those sign-ins?
 *           Verified against Supabase's admin API with the service-role key
 *           (read-only). Without it every Google/phone/OTP sign-in lands on a
 *           device-only session — the state behind the "apne aap logout" reports.
 *
 * SECURITY: nothing secret is returned — provider names, booleans and HTTP
 * statuses only. Keys stay on the server.
 */

import type {
  AuthDiagnostics,
  ChannelCheck,
  ChannelName,
  ChannelVerdict,
  ClientFlags,
} from '../lib/authCheckTypes';
import type { GoogleLoginCheckReport } from '../lib/googleCheckTypes';
import { runGoogleLoginCheck } from './googleLoginCheck';
import { verify2FactorCredentials, verifyTwilioCredentials } from './smsSender';
import { describePhoneOtpChannel, normalizePhoneOtpChannel } from '../lib/phoneOtpChannel';

export type { AuthDiagnostics, ChannelCheck, ChannelName, ChannelVerdict, ClientFlags };

export interface AuthDiagConfig {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  supabaseServiceRoleKey?: string;
  emailProvider?: string;
  emailApiKey?: string;
  emailFrom?: string;
  smtpHost?: string;
  firebaseApiKey?: string;
  firebaseAuthDomain?: string;
  firebaseProjectId?: string;
  twilioSid?: string;
  twilioToken?: string;
  twilioFrom?: string;
  /** 2Factor.in API key (Indian OTP gateway — server-side SMS sender). */
  twofactorApiKey?: string;
  /** Raw PHONE_OTP_PROVIDER value: which channel the phone form should prefer.
   *  Reported on the sms row, because "the sender works" and "the app uses it"
   *  are different facts (see phoneChannelSelectionNote). */
  phoneOtpProvider?: string;
  /** Region the app's users are in (default +91). Firebase's SMS region policy
   *  is per-region, so the probe must use the region that actually matters. */
  smsDefaultCountryCode?: string;
  redisUrl?: string;
  isProd?: boolean;
  googleClientId?: string;
  appOrigin?: string;
  client?: ClientFlags;
  /** Injectable for tests. */
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/** Small GET/POST helper with a deadline; never throws. */
async function request(
  doFetch: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<{ ok: boolean; status: number; json: unknown; text: string } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await doFetch(url, { ...init, signal: controller.signal, redirect: 'follow' });
    const text = await res.text().catch(() => '');
    let json: unknown = null;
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

// --------------------------------------------------------------------- email

/**
 * Verify the transactional-email provider WITHOUT sending mail.
 *
 * Login OTPs and password-reset codes go through `sendEmail()` in server.ts;
 * sign-up confirmation emails go through SUPABASE's own SMTP instead, so when
 * Supabase is wired up the fix list mentions both — a valid Brevo key does not
 * make Supabase's confirmation mail arrive.
 */
export async function checkEmailChannel(cfg: AuthDiagConfig): Promise<ChannelCheck> {
  const doFetch = cfg.fetchImpl || fetch;
  const timeoutMs = cfg.timeoutMs ?? 8000;
  const provider = String(cfg.emailProvider || (cfg.emailApiKey ? 'resend' : 'none')).toLowerCase();
  const from = String(cfg.emailFrom || '').trim();
  const base = { channel: 'email' as const, label: 'Email OTP (login / reset code)', provider };

  const supabaseNote = cfg.supabaseUrl
    ? [
        'Note: signup-confirmation aur password-reset emails SUPABASE bhejta hai (apne SMTP se), ye server nahi.',
        'Supabase Dashboard → Authentication → SMTP Settings me sender verify karo, warna confirmation mail nahi aayega.',
      ]
    : [];

  if (!cfg.emailApiKey) {
    // A very common trap: SMTP_* is documented in .env.example, but sendEmail()
    // has no SMTP transport (nodemailer is not even a dependency), so those
    // values silently deliver nothing.
    if (cfg.smtpHost) {
      return {
        ...base,
        provider: 'smtp',
        verdict: 'rejected',
        works: false,
        detail:
          'SMTP_HOST/SMTP_USER set hain, lekin is server me SMTP transport implemented hi nahi hai ' +
          '(sendEmail() sirf brevo / resend / sendgrid API use karta hai). Ye values set karne se email NAHI jayega.',
        fix: [
          'EMAIL_PROVIDER=brevo (ya resend/sendgrid) set karo aur uska EMAIL_API_KEY daalo — SMTP_* ki jagah.',
          'Ya Supabase use karo: Supabase Dashboard → Authentication → SMTP Settings (Brevo credentials wahan).',
          ...supabaseNote,
        ],
      };
    }
    return {
      ...base,
      provider: 'none',
      verdict: 'missing-config',
      works: false,
      detail:
        'EMAIL_API_KEY set nahi hai — isliye login OTP / reset code email par ja hi nahi sakta. ' +
        'Server jhoot nahi bolta: /api/auth/send-login-otp 503 deta hai ("no email provider configured").',
      fix: [
        'Brevo (free) → SMTP & API → API Keys → "Send email" permission wala key banao.',
        'Vercel → Environment Variables: EMAIL_PROVIDER=brevo, EMAIL_API_KEY=xkeysib-…, EMAIL_FROM_EMAIL=<verified sender>.',
        'Brevo → Senders me EMAIL_FROM_EMAIL ko VERIFY karo (warna Brevo send reject karta hai).',
        'Redeploy karo (env change ke bina bundle/function purana rehta hai).',
        ...supabaseNote,
      ],
    };
  }

  if (provider === 'brevo') {
    const account = await request(
      doFetch,
      'https://api.brevo.com/v3/account',
      { headers: { accept: 'application/json', 'api-key': cfg.emailApiKey } },
      timeoutMs
    );
    if (!account) {
      return {
        ...base,
        verdict: 'unknown',
        works: null,
        detail: 'Brevo tak pahunch nahi ho payi (network/timeout) — key verify nahi ho saki.',
        fix: ['Server logs dekho, ya thodi der baad Re-check dabao.', ...supabaseNote],
      };
    }
    if (!account.ok) {
      return {
        ...base,
        verdict: 'rejected',
        works: false,
        detail: `Brevo ne API key reject ki (HTTP ${account.status}). Email nahi jayega.`,
        fix: [
          'Brevo → SMTP & API → API Keys me naya key banao (permission: "Send email").',
          'Vercel me EMAIL_API_KEY update karke Redeploy karo.',
          ...supabaseNote,
        ],
      };
    }

    // Key works. Now the sender: Brevo refuses to send from an address that is
    // not a verified sender — the #1 cause of "key sahi hai, mail nahi aaya".
    const senders = await request(
      doFetch,
      'https://api.brevo.com/v3/senders',
      { headers: { accept: 'application/json', 'api-key': cfg.emailApiKey } },
      timeoutMs
    );
    const list = ((senders?.json as { senders?: Array<{ email?: string; active?: boolean }> })?.senders) || [];
    const match = from ? list.find((s) => String(s.email || '').toLowerCase() === from.toLowerCase()) : null;

    if (senders?.ok && from && !match) {
      return {
        ...base,
        verdict: 'rejected',
        works: false,
        detail:
          `Brevo API key sahi hai, lekin EMAIL_FROM_EMAIL "${from}" verified senders me nahi hai. ` +
          `Brevo aisa mail reject karta hai. Verified senders: ${list.map((s) => s.email).filter(Boolean).join(', ') || '(koi nahi)'}`,
        fix: [
          'Brevo → Senders, Domains & Dedicated IPs → Add sender → EMAIL_FROM_EMAIL verify karo.',
          'Ya Vercel me EMAIL_FROM_EMAIL ko ek already-verified sender par set karo.',
          'Redeploy karo.',
          ...supabaseNote,
        ],
      };
    }

    const accountInfo = account.json as { email?: string; plan?: Array<{ description?: string }> };
    return {
      ...base,
      verdict: 'ok',
      works: true,
      detail:
        `Brevo API key valid hai${accountInfo?.email ? ` (account: ${accountInfo.email})` : ''}` +
        `${match ? `, sender "${from}" verified hai` : from ? '' : ''}. Login OTP / reset code is server se ja sakta hai.` +
        (supabaseNote.length ? ' Signup-confirmation email Supabase ke SMTP se jaata hai — wo alag check karo.' : ''),
      fix: supabaseNote,
    };
  }

  if (provider === 'resend') {
    const res = await request(
      doFetch,
      'https://api.resend.com/domains',
      { headers: { Authorization: `Bearer ${cfg.emailApiKey}` } },
      timeoutMs
    );
    if (!res) return { ...base, verdict: 'unknown', works: null, detail: 'Resend tak pahunch nahi ho payi.', fix: supabaseNote };
    return res.ok
      ? { ...base, verdict: 'ok', works: true, detail: 'Resend API key valid hai — email bhej sakta hai.', fix: supabaseNote }
      : {
          ...base,
          verdict: 'rejected',
          works: false,
          detail: `Resend ne key reject ki (HTTP ${res.status}).`,
          fix: ['Resend → API Keys me naya key banao, Vercel me update karke Redeploy karo.', ...supabaseNote],
        };
  }

  if (provider === 'sendgrid') {
    const res = await request(
      doFetch,
      'https://api.sendgrid.com/v3/scopes',
      { headers: { Authorization: `Bearer ${cfg.emailApiKey}` } },
      timeoutMs
    );
    if (!res) return { ...base, verdict: 'unknown', works: null, detail: 'SendGrid tak pahunch nahi ho payi.', fix: supabaseNote };
    return res.ok
      ? { ...base, verdict: 'ok', works: true, detail: 'SendGrid API key valid hai — email bhej sakta hai.', fix: supabaseNote }
      : {
          ...base,
          verdict: 'rejected',
          works: false,
          detail: `SendGrid ne key reject ki (HTTP ${res.status}).`,
          fix: ['SendGrid → Settings → API Keys me "Mail Send" permission wala key banao.', ...supabaseNote],
        };
  }

  return {
    ...base,
    verdict: 'unknown',
    works: null,
    detail:
      `EMAIL_PROVIDER="${provider}" ke liye koi live check implemented nahi hai. ` +
      `sendEmail() sirf brevo / resend / sendgrid bhejta hai — is provider par mail NAHI jayega.`,
    fix: [
      'EMAIL_PROVIDER ko brevo, resend ya sendgrid par set karo (wahi implement hai).',
      ...supabaseNote,
    ],
  };
}

// ----------------------------------------------------------------------- sms

/**
 * Is the Phone provider actually switched on?
 *
 * Firebase is probed with an INVALID reCAPTCHA token on a reserved test number:
 * the request is rejected before any SMS is sent, but the error code still tells
 * us whether the provider exists (`OPERATION_NOT_ALLOWED` = off) or is on and
 * merely refused our fake token (`INVALID_TEMPORARY_PROOF` / captcha errors).
 *
 * WHAT THIS ROW ALSO HAS TO ANSWER (2026-09-13): "OTP call par aa raha hai, SMS
 * par nahi — code ki galti hai ya provider ki?" A sender that WORKS and an app
 * that USES it are two different facts, and this row used to report only the
 * first. A deployment with a healthy 2Factor key still texts nobody from it when
 * the login card defaults to Firebase, because on that path GOOGLE picks the
 * channel — SMS, an invisible reCAPTCHA challenge, or a voice call — and no
 * Firebase setting changes that. So every verdict here is followed by which
 * channel the phone form will actually take, and by the pin that fixes it
 * (`PHONE_OTP_PROVIDER=sms`). See src/lib/phoneOtpChannel.ts.
 */
export async function checkSmsChannel(cfg: AuthDiagConfig): Promise<ChannelCheck> {
  const res = await smsChannelVerdict(cfg);
  const note = phoneChannelSelectionNote(cfg);
  return note ? { ...res, fix: [...res.fix, note] } : res;
}

/**
 * One line for the sms row: which channel the login card will use, and what to
 * set if that is not the one the owner expects. `null` when the app is already
 * pinned to a channel that can deliver (nothing to explain).
 */
function phoneChannelSelectionNote(cfg: AuthDiagConfig): string | null {
  const pinned = normalizePhoneOtpChannel(cfg.phoneOtpProvider);
  const serverSenderReady = Boolean(
    cfg.twofactorApiKey || (cfg.twilioSid && cfg.twilioToken && cfg.twilioFrom)
  );
  if (pinned === 'server') {
    return serverSenderReady
      ? 'Phone form PINNED hai: ' +
          describePhoneOtpChannel('server') +
          ' — code SMS hi jayega (sender fail ho tabhi app doosre channel par jayega).'
      : 'PHONE_OTP_PROVIDER=sms pin set hai, lekin is server par koi SMS sender (TWOFACTOR_API_KEY / TWILIO_*) nahi mila — app Firebase/Supabase par wapas chala jayega. Pehle sender set karo.';
  }
  if (pinned) return 'Phone form is channel par PINNED hai: ' + describePhoneOtpChannel(pinned) + '.';
  if (!serverSenderReady) return null;
  return (
    'NOTE: sender kaam kar raha hai, par phone form default order me ' +
    describePhoneOtpChannel(cfg.firebaseApiKey ? 'firebase' : null) +
    ' use karega. Google channel khud chunta hai (SMS / reCAPTCHA / voice CALL) — ye "OTP call par aa gaya" ' +
    'ka standard reason hai, code ki galti nahi. SMS guaranteed chahiye: Vercel → Settings → Environment ' +
    'Variables → PHONE_OTP_PROVIDER=sms → Redeploy.'
  );
}

async function smsChannelVerdict(cfg: AuthDiagConfig): Promise<ChannelCheck> {
  const doFetch = cfg.fetchImpl || fetch;
  const timeoutMs = cfg.timeoutMs ?? 8000;
  const base = { channel: 'sms' as const, label: 'Mobile OTP (SMS code)' };

  // 2Factor (Indian OTP gateway, UPI recharge — no card needed): the key is
  // verified against the read-only balance API, so a wrong key is caught here
  // instead of failing silently at send time. No message is sent, no credit used.
  if (cfg.twofactorApiKey) {
    const two = await verify2FactorCredentials({
      apiKey: cfg.twofactorApiKey,
      fetchImpl: doFetch,
      timeoutMs,
    });
    if (two.verdict === 'ok') {
      return {
        ...base,
        provider: 'twofactor',
        verdict: 'ok',
        works: true,
        detail: two.detail,
        fix: [
          'Agar SMS phir bhi na aaye: number +91 ka 10-digit hona chahiye (2Factor sirf Indian numbers par bhejta hai), aur 2Factor dashboard → Logs me delivery status dikhta hai.',
        ],
      };
    }
    return {
      ...base,
      provider: 'twofactor',
      verdict: two.verdict === 'rejected' ? 'rejected' : 'unknown',
      works: two.verdict === 'rejected' ? false : null,
      detail: two.detail,
      fix:
        two.verdict === 'rejected'
          ? [
              '2factor.in dashboard se API key dobara copy karo (aage-peechhe space na aaye).',
              'Vercel → Settings → Environment Variables me TWOFACTOR_API_KEY update karke Redeploy karo.',
              'Production SMS ke liye DLT template approval zaroori hai — 2Factor dashboard → DLT se kara lo (trial key se pehle apne number par test karo).',
            ]
          : ['Thodi der baad Re-check dabao (2Factor tak pahunch nahi ho payi).'],
    };
  }

  // Twilio: the server really does send now (src/server/smsSender.ts), so ask
  // Twilio whether these credentials and this From number can — read-only, no
  // message is sent and no quota is used. Before that sender existed this branch
  // was a pure bug: TWILIO_* set → /api/auth/send-login-otp answered "a 6-digit
  // code was sent …" while nothing left the server.
  if (cfg.twilioSid && cfg.twilioToken && cfg.twilioFrom) {
    const twilio = await verifyTwilioCredentials({
      accountSid: cfg.twilioSid,
      authToken: cfg.twilioToken,
      from: cfg.twilioFrom,
      fetchImpl: doFetch,
      timeoutMs,
    });
    if (twilio.verdict === 'ok') {
      return {
        ...base,
        provider: 'twilio',
        verdict: 'ok',
        works: true,
        detail: twilio.detail,
        fix: twilio.trial
          ? [
              'Trial account: Twilio Console → Phone Numbers → Verified Caller IDs me recipient number verify karo, warna us number par SMS nahi jayega.',
              'Production ke liye Twilio account upgrade karo (trial limit hat jaati hai).',
            ]
          : ['Agar SMS phir bhi na aaye: recipient number E.164 me hona chahiye (+91…), aur Twilio Console → Messaging → Logs me delivery status dikhta hai.'],
      };
    }
    return {
      ...base,
      provider: 'twilio',
      verdict: twilio.verdict === 'rejected' ? 'rejected' : 'unknown',
      works: twilio.verdict === 'rejected' ? false : null,
      detail: twilio.detail,
      fix:
        twilio.verdict === 'rejected'
          ? [
              'Twilio Console → Account → API Keys & Tokens me credentials dobara check karo (Account SID + Auth Token).',
              'TWILIO_FROM wahi number hona chahiye jo is Twilio account ka SMS-capable number hai (Console → Phone Numbers).',
              'Vercel me values update karke Redeploy karo. Ya Firebase Phone auth use karo (neeche) — usme SMS seedha Firebase bhejta hai.',
            ]
          : ['Thodi der baad Re-check dabao (Twilio tak pahunch nahi ho payi).'],
    };
  }

  // Supabase route (only meaningful when the project is configured).
  if (cfg.supabaseUrl && cfg.supabaseAnonKey) {
    const settings = await request(
      doFetch,
      `${String(cfg.supabaseUrl).replace(/\/+$/, '')}/auth/v1/settings`,
      { headers: { apikey: cfg.supabaseAnonKey } },
      timeoutMs
    );
    const external = (settings?.json as { external?: Record<string, boolean> })?.external;
    if (settings?.ok && typeof external?.phone === 'boolean') {
      if (external.phone) {
        return {
          ...base,
          provider: 'supabase',
          verdict: 'ok',
          works: true,
          detail:
            'Supabase project me Phone provider ON hai. SMS Supabase bhejta hai — dashboard me SMS sender ' +
            '(Twilio/MessageBird) configured hona chahiye; wo yahan se verify nahi ho sakta.',
          fix: ['Supabase Dashboard → Authentication → Providers → Phone → SMS sender credentials check karo.'],
        };
      }
      // Phone off in Supabase → the app falls through to Firebase; keep checking.
    }
  }

  // Firebase route.
  if (!cfg.firebaseApiKey) {
    return {
      ...base,
      provider: 'none',
      verdict: 'missing-config',
      works: false,
      detail:
        'Na server SMS (2Factor/Twilio) configured hai, na Supabase Phone ON hai, na VITE_FIREBASE_API_KEY set hai — ' +
        'SMS bhejne ka koi rasta nahi. App is case me demo (on-screen) code dikha sakti hai, asli SMS nahi bhejti.',
      fix: [
        'Sabse sasta rasta (bina card): 2factor.in se free API key lekar Vercel → Environment Variables me TWOFACTOR_API_KEY set karo + SMS_PROVIDER=twofactor, phir Redeploy.',
        'Ya Firebase Console → Authentication → Sign-in method → Phone → ENABLE (project Blaze plan par hona chahiye — Spark par phone auth chalta hi nahi).',
        'Firebase wale raste par: Vercel me saare VITE_FIREBASE_* + FIREBASE_PROJECT_ID set karke Redeploy karo.',
      ],
    };
  }

  /**
   * Probe number: the app's OWN region with an impossible national part, plus a
   * bogus reCAPTCHA token — two independent reasons Firebase cannot text anyone.
   *
   * The region matters. Firebase checks provider → SMS region policy → token, so
   * probing a US number on a project that only allows India reports a block that
   * real users would never hit (and vice versa: it hides one they would).
   */
  const countryCode = (String(cfg.smsDefaultCountryCode || '+91').replace(/[^\d+]/g, '') || '+91').replace(/^0+/, '');
  const probeNumber = `${countryCode.startsWith('+') ? countryCode : `+${countryCode}`}0000000000`;

  const probe = await request(
    doFetch,
    `https://identitytoolkit.googleapis.com/v1/accounts:sendVerificationCode?key=${encodeURIComponent(cfg.firebaseApiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phoneNumber: probeNumber, recaptchaToken: 'diagnostics-invalid-token' }),
    },
    timeoutMs
  );

  if (!probe) {
    return {
      ...base,
      provider: 'firebase',
      verdict: 'unknown',
      works: null,
      detail: 'Firebase tak pahunch nahi ho payi (network/timeout) — Phone provider verify nahi ho saka.',
      fix: ['Thodi der baad Re-check dabao.'],
    };
  }

  const message = String(
    ((probe.json as { error?: { message?: string } })?.error?.message) || probe.text || ''
  );

  // SMS REGION POLICY — also reported as OPERATION_NOT_ALLOWED, so it has to be
  // matched first. This is a different switch from the Phone provider: the
  // provider can be ON and Firebase still refuses to text a region the project
  // has not allowed ("SMS unable to be sent until this region enabled by the app
  // developer"). Telling the owner to "enable Phone" here sends them to a toggle
  // that is already on.
  if (/until this region enabled|region enabled by the app developer|SMS region|not allowed in (this|your) region/i.test(message)) {
    return {
      ...base,
      provider: 'firebase',
      verdict: 'rejected',
      works: false,
      detail:
        `Firebase Phone provider ON hai, lekin SMS REGION POLICY ${countryCode} region ko block kar rahi hai ` +
        `(${message.slice(0, 130)}). Isliye code device par nahi jaata.`,
      fix: [
        'Firebase Console → Build → Authentication → Settings → "SMS region policy" → "Allow for specific regions only" → India (IN) add karo → Save.',
        'Project Blaze (pay-as-you-go) par hona chahiye — 1 Sep 2024 se Spark plan par phone-auth SMS bilkul nahi jaata.',
        'Fraud protection bhi zaroori hai: Firebase App Check enable karo (Safety → abuse prevention), warna region allow karne ke baad bhi block reh sakta hai.',
        'Save ke baad 2–5 minute lag sakte hain — phir Re-check dabao.',
      ],
    };
  }
  if (/OPERATION_NOT_ALLOWED|not enabled|PHONE_PROVIDER_IS_DISABLED/i.test(message)) {
    return {
      ...base,
      provider: 'firebase',
      verdict: 'missing-config',
      works: false,
      detail: `Firebase Phone provider OFF hai (${message.slice(0, 120)}).`,
      fix: [
        'Firebase Console → Build → Authentication → Sign-in method → Phone → ENABLE → Save.',
        'Project Blaze (pay-as-you-go) plan par hona chahiye — Spark par phone auth allow nahi hota.',
        'Enable karne ke baad "SMS region policy" me apna region (India) allow karna bhi zaroori hai.',
        'Authentication → Settings → Authorized domains me apna domain hona chahiye.',
      ],
    };
  }
  if (/QUOTA_EXCEEDED|billing|BILLING_NOT_ENABLED/i.test(message)) {
    return {
      ...base,
      provider: 'firebase',
      verdict: 'rejected',
      works: false,
      detail: `Firebase Phone ON hai, lekin quota/billing block kar raha hai (${message.slice(0, 120)}).`,
      fix: [
        'Firebase Console → Usage & billing → plan check karo (Blaze zaroori hai).',
        'Authentication → Phone → daily SMS quota badhao.',
      ],
    };
  }
  if (/INVALID_TEMPORARY_PROOF|CAPTCHA|RECAPTCHA|SESSION_EXPIRED|INVALID_PHONE|phone number/i.test(message)) {
    return {
      ...base,
      provider: 'firebase',
      verdict: 'ok',
      works: true,
      detail:
        `Firebase Phone provider ENABLED hai aur ${countryCode} region allowed hai — request sirf isliye reject hui ` +
        'kyunki diagnostics jaan-boojh kar invalid number + invalid reCAPTCHA token bhejta hai (koi SMS nahi gaya). ' +
        'Asli device par code jayega.',
      fix: [
        'Agar phone par code na aaye: Firebase → Authentication → Settings → Authorized domains me apna domain check karo.',
        'Aur daily SMS quota: Firebase → Authentication → Usage → phone auth limits.',
      ],
    };
  }
  if (probe.ok) {
    return {
      ...base,
      provider: 'firebase',
      verdict: 'unknown',
      works: null,
      detail: 'Firebase ne request accept kar li (unexpected) — verdict confirm nahi ho saka.',
      fix: [],
    };
  }
  return {
    ...base,
    provider: 'firebase',
    verdict: 'unknown',
    works: null,
    detail: `Firebase ka jawab samajh nahi aaya (HTTP ${probe.status}: ${message.slice(0, 140)}).`,
    fix: ['VITE_FIREBASE_API_KEY sahi project ka hai ya nahi, ye check karo.'],
  };
}

// ------------------------------------------------------------------- session

/**
 * Can this server mint a REAL Supabase session for a Google / phone / email-OTP
 * sign-in?
 *
 * WHY THIS CHANNEL EXISTS — it is the direct answer to "website apne aap logout
 * ho jaata hai": `mintSupabaseSession()` in server.ts needs the SERVICE-ROLE key
 * to call Supabase's admin API (`generateLink`). Without it, every Firebase-side
 * sign-in comes back with `supabaseTokenHash: null`, so the browser keeps only a
 * DEVICE session and every RLS-backed feature (chat, scoring, progress sync)
 * fails. The app no longer logs those users out (see `sessionBacking` in
 * AppContext + SessionNoticeBanner), but the owner still has to know WHICH env
 * var is missing — that is this row.
 *
 * A key that is merely PRESENT is not proof it works (revoked / rotated / from
 * another project all look identical in the dashboard), so it is verified with a
 * READ-ONLY admin call — the same one `mintSupabaseSession()` makes first. No
 * user is created, no mail is sent, and no secret is ever returned.
 */
export async function checkSessionChannel(cfg: AuthDiagConfig): Promise<ChannelCheck> {
  const base = { channel: 'session' as const, label: 'Supabase session bridge' };
  const url = String(cfg.supabaseUrl || '').replace(/\/+$/, '');
  const anon = String(cfg.supabaseAnonKey || '').trim();
  const serviceKey = String(cfg.supabaseServiceRoleKey || '').trim();
  const doFetch = cfg.fetchImpl || fetch;
  const timeout = cfg.timeoutMs || 8000;

  const FIX_ADD_KEY = [
    'Supabase Dashboard → Project Settings → API → "service_role" (secret) key copy karo.',
    'Vercel → Project → Settings → Environment Variables → SUPABASE_SERVICE_ROLE_KEY add karo (Production aur Preview dono me).',
    'Redeploy karo. Jo users pehle se "device-only session" par hain, unka session apne aap upgrade ho jayega — dobara login karne ki zaroorat nahi.',
  ];

  if (!url || !anon) {
    return {
      ...base,
      provider: 'none',
      verdict: 'missing-config',
      works: false,
      detail:
        'Server par Supabase hi configure nahi hai (SUPABASE_URL / SUPABASE_ANON_KEY), isliye koi bhi sign-in asli Supabase session nahi de sakta — accounts sirf isi browser me rehte hain.',
      fix: [
        'Vercel → Settings → Environment Variables me SUPABASE_URL aur SUPABASE_ANON_KEY daalo.',
        ...FIX_ADD_KEY,
      ],
    };
  }

  if (!serviceKey) {
    return {
      ...base,
      provider: 'supabase (service key missing)',
      verdict: 'missing-config',
      works: false,
      detail:
        'SUPABASE_SERVICE_ROLE_KEY set nahi hai: Google / Phone / Email-OTP sign-in par server Supabase session mint nahi kar sakta, isliye user "device-only session" par rehta hai (site par banner dikhta hai) aur chat / scoring / progress-sync jaise server features fail hote hain.',
      fix: FIX_ADD_KEY,
    };
  }

  const probe = await request(
    doFetch,
    `${url}/auth/v1/admin/users?page=1&per_page=1`,
    {
      method: 'GET',
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
    },
    timeout
  );

  if (!probe) {
    return {
      ...base,
      provider: 'supabase admin api (unreachable)',
      verdict: 'unknown',
      works: null,
      detail:
        'Supabase ke admin API tak pahunch nahi bani (network/timeout), isliye confirm nahi ho saka ki service-role key chalti hai ya nahi.',
      fix: [
        'Thodi der baad "Login check" dobara chalao.',
        'Baar-baar unknown aaye to SUPABASE_URL isi project ka hai ya nahi, verify karo.',
      ],
    };
  }

  if (probe.ok) {
    return {
      ...base,
      provider: 'supabase admin api',
      verdict: 'ok',
      works: true,
      detail:
        'Service-role key kaam kar rahi hai — Google / Phone / Email-OTP sign-in par server asli Supabase session (magic-link token) mint kar sakta hai.',
      fix: [],
    };
  }

  return {
    ...base,
    provider: `supabase admin api (HTTP ${probe.status})`,
    verdict: 'rejected',
    works: false,
    detail:
      `SUPABASE_SERVICE_ROLE_KEY set hai lekin Supabase ne use reject kiya (HTTP ${probe.status}) — ` +
      'key rotate/revoke ho chuki hai ya kisi doosre project ki hai. Isi wajah se sign-in "device-only session" par atakte hain.',
    fix: FIX_ADD_KEY,
  };
}

// --------------------------------------------------------------------- all

/** Run every channel check (in parallel) and assemble the report. */
export async function runAuthDiagnostics(cfg: AuthDiagConfig): Promise<AuthDiagnostics> {
  const [emailRaw, sms, session, google] = await Promise.all([
    checkEmailChannel(cfg),
    checkSmsChannel(cfg),
    checkSessionChannel(cfg),
    runGoogleLoginCheck({
      supabaseUrl: cfg.supabaseUrl,
      supabaseAnonKey: cfg.supabaseAnonKey,
      firebaseApiKey: cfg.firebaseApiKey,
      firebaseAuthDomain: cfg.firebaseAuthDomain,
      googleClientId: cfg.googleClientId,
      appOrigin: cfg.appOrigin,
      fetchImpl: cfg.fetchImpl,
      timeoutMs: cfg.timeoutMs,
    }),
  ]);

  // The transactional provider may be dead (revoked key — "Brevo ne API key
  // reject ki") while email OTP still WORKS, because the server now falls back
  // to Supabase Auth's own mailer for login / reset / delete codes. Report the
  // channel as working via the fallback instead of a dead-end BLOCKED: the fix
  // for the provider stays in the list, but the user is not told email is
  // broken when it is not.
  const supabaseFallbackReady = Boolean(cfg.supabaseUrl && cfg.supabaseAnonKey);
  const email: ChannelCheck =
    emailRaw.works === false && supabaseFallbackReady
      ? {
          ...emailRaw,
          provider: `${emailRaw.provider} → supabase fallback`,
          verdict: 'ok',
          works: true,
          detail:
            `${emailRaw.detail} — lekin EMAIL OTP ab phir bhi chalega: server Supabase Auth ke mailer se ` +
            'code deta hai (login / reset / delete-account). Custom branding chahiye to provider key theek karo.',
          fix: [
            ...emailRaw.fix,
            'Fallback note: Supabase → Authentication → Email Templates → "Magic Link" aur "Reset Password" me {{ .Token }} hona chahiye, tabhi 6-digit code email me dikhega.',
            'Supabase ka built-in SMTP free plan par limited hai (≈2 mail/hour) — zyada volume ke liye Supabase → Auth → SMTP Settings me apna sender configure karo.',
          ],
        }
      : emailRaw;

  const googleChannel: ChannelCheck = googleRouteChannel(google);
  // `session` last: it explains WHY the other channels' sign-ins end up
  // device-only, so it reads as the conclusion of the report.
  const channels = [googleChannel, email, sms, session];

  return {
    checkedAt: new Date().toISOString(),
    appOrigin: String(cfg.appOrigin || ''),
    server: {
      isProd: Boolean(cfg.isProd),
      supabaseUrl: Boolean(cfg.supabaseUrl),
      supabaseAnonKey: Boolean(cfg.supabaseAnonKey),
      supabaseServiceRoleKey: Boolean(cfg.supabaseServiceRoleKey),
      emailProvider: email.provider,
      // L9: the diagnostics endpoint is public (pre-login troubleshooting), so it
      // reports the sender DOMAIN only — the full address is need-to-know.
      emailFrom: String(cfg.emailFrom || '').includes('@')
        ? `***@${String(cfg.emailFrom || '').split('@').pop()}`
        : '',
      smtpConfigured: Boolean(cfg.smtpHost),
      twilioConfigured: Boolean(cfg.twilioSid && cfg.twilioToken && cfg.twilioFrom),
      redis: Boolean(cfg.redisUrl),
    },
    client: cfg.client || {},
    channels,
    google,
    summary: summarize(channels, cfg),
  };
}

/** Collapse the (verbose) Google report into one channel row. */
export function googleRouteChannel(google: GoogleLoginCheckReport | null): ChannelCheck {
  const base = { channel: 'google' as const, label: 'Google login' };
  if (!google) {
    return { ...base, provider: 'unknown', verdict: 'unknown', works: null, detail: 'Google check unavailable.', fix: [] };
  }
  const working = google.routes.filter((r) => r.verdict === 'ok');
  const broken = google.routes.filter((r) => r.verdict === 'mismatch' || r.verdict === 'provider_disabled');
  const provider = google.prefer || working[0]?.route || 'none';

  if (working.length) {
    return {
      ...base,
      provider,
      verdict: 'ok',
      works: true,
      detail: `Google "${provider}" route accept kar raha hai (redirect URI whitelisted hai).`,
      fix: broken.length
        ? [`Note: ${broken.map((r) => r.route).join(' + ')} route abhi block hai — ${google.addRedirectUris.join(', ') || 'see google report'}`]
        : [],
    };
  }
  if (broken.length) {
    return {
      ...base,
      provider,
      verdict: 'rejected',
      works: false,
      detail: broken.map((r) => r.detail).join(' | '),
      fix: google.steps,
    };
  }
  const configured = google.routes.some((r) => r.configured);
  return {
    ...base,
    provider: configured ? provider : 'none',
    verdict: configured ? 'unknown' : 'missing-config',
    works: configured ? null : false,
    detail: configured
      ? 'Google routes verify nahi ho paye (server Google tak nahi pahunch saka). Neeche wale URLs console me hone chahiye.'
      : 'Is build me Google login ka koi backend configured nahi hai (na Supabase, na Firebase).',
    fix: google.steps,
  };
}

const ICON: Record<ChannelVerdict, string> = {
  ok: '✅',
  'missing-config': '❌',
  rejected: '⛔',
  unknown: '❔',
};

/** The one-glance answer: "sab kaam kar raha hai ya nahi?" */
export function summarize(channels: ChannelCheck[], cfg: AuthDiagConfig): string[] {
  const lines = channels.map((c) => `${ICON[c.verdict]} ${c.label}: ${c.provider}`);
  const client = cfg.client || {};
  if (client.storageMode) {
    lines.push(
      client.storageMode === 'supabase'
        ? 'ℹ️ Browser bundle: Supabase mode (accounts DB me bante hain)'
        : '⚠️ Browser bundle: LOCAL mode — build me VITE_SUPABASE_* nahi the aur /api/public-config se bhi config nahi mila, isliye accounts sirf isi browser me rehte hain (Vercel me SUPABASE_URL + SUPABASE_ANON_KEY daalo)'
    );
  }
  return lines;
}

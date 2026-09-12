/**
 * Shared shape of the login-channel diagnostics report.
 *
 * The question this answers is the one env vars cannot: "OTP actually ja raha
 * hai ya nahi?" A deployment can hold a Brevo key that the provider rejects, a
 * verified-looking `EMAIL_FROM_EMAIL` that Brevo has never seen, `TWILIO_*`
 * values for a sender this server never implemented, or a Firebase project whose
 * Phone provider is switched off. Each of those looks configured and delivers
 * nothing.
 *
 * `GET /api/auth/diagnostics` (src/server/authDiagnostics.ts) verifies every
 * channel against the provider that would really do the work, and the browser
 * renders these rows. Types live here so the client never has to import a
 * server module.
 */

import type { GoogleLoginCheckReport } from './googleCheckTypes';

export type ChannelName = 'google' | 'email' | 'sms' | 'session';

/**
 *   'ok'             → verified working (the provider accepted our credentials)
 *   'missing-config' → not configured; nothing can be delivered
 *   'rejected'       → configured, but the provider/config refuses it
 *   'unknown'        → could not be verified from here (offline, no probe)
 */
export type ChannelVerdict = 'ok' | 'missing-config' | 'rejected' | 'unknown';

export interface ChannelCheck {
  channel: ChannelName;
  label: string;
  /** Who would actually deliver it: brevo / resend / sendgrid / supabase / firebase / none. */
  provider: string;
  verdict: ChannelVerdict;
  /** Convenience for the UI: true/false, or null when unknown. */
  works: boolean | null;
  detail: string;
  /** Exact, ordered steps to make this channel work. */
  fix: string[];
}

/** What the browser says about ITS OWN bundle (the server cannot see it). */
export interface ClientFlags {
  storageMode?: string;
  supabase?: boolean;
  firebase?: boolean;
}

export interface AuthDiagnostics {
  checkedAt: string;
  appOrigin: string;
  server: {
    isProd: boolean;
    supabaseUrl: boolean;
    supabaseAnonKey: boolean;
    supabaseServiceRoleKey: boolean;
    emailProvider: string;
    emailFrom: string;
    smtpConfigured: boolean;
    twilioConfigured: boolean;
    redis: boolean;
  };
  client: ClientFlags;
  channels: ChannelCheck[];
  google: GoogleLoginCheckReport | null;
  /** One line per channel — the answer to "sab kaam kar raha hai?". */
  summary: string[];
}

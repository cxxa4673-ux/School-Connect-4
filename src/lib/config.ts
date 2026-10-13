/**
 * Centralized runtime configuration.
 *
 * Why this file exists:
 *   - Keeps every environment variable read in ONE place (easy to audit/find).
 *   - The server uses `dotenv`; the browser only sees `VITE_`-prefixed vars,
 *     so this file normalizes both under the same names.
 *   - A future engineer just fills `.env` and everything reacts automatically.
 *
 * How to configure:
 *   Copy `.env.example` to `.env`, then set:
 *     VITE_SUPABASE_URL    = your Supabase project URL
 *     VITE_SUPABASE_ANON_KEY = your Supabase anon (public) key
 *
 * IMPORTANT (security):
 *   - NEVER put the Supabase `service_role` key here. That key bypasses all
 *     Row Level Security (RLS) and must live ONLY on the server (server.ts),
 *     and only for trusted server-side operations.
 *   - The anon key is safe to expose to the browser; all real access control
 *     is enforced by RLS policies on the server (see supabase/migrations).
 */

import { logger } from './logger';
import { configuredValue } from './envValue';
import {
  getPhoneOtpChannelPreference,
  normalizePhoneOtpChannel,
  resetPhoneOtpChannelPreference,
  setPhoneOtpChannelPreference,
  type PhoneOtpChannel,
} from './phoneOtpChannel';

// ---------------------------------------------------------------------------
// PHONE-OTP CHANNEL PREFERENCE (PHONE_OTP_PROVIDER on the server, optional
// VITE_PHONE_OTP_PROVIDER in the bundle)
//
// Read once at module load, and this is the ONLY place either name is touched.
// WHY it exists at all: with Firebase Phone Auth, Google — not this app — picks
// the delivery channel (SMS or an automated voice call), and in India the SMS
// leg is commonly filtered by operators, so users hear "OTP call par aa raha
// hai". Pinning `sms` routes the code through the server's own sender, which
// texts. `resolvePhoneProvider()` in phoneAuthService is the consumer;
// src/lib/phoneOtpChannel.ts holds the value (not this module) so tests and the
// server can share one rule.
// ---------------------------------------------------------------------------
const bakedPhoneOtpChannel: PhoneOtpChannel | null = normalizePhoneOtpChannel(
  configuredValue(import.meta.env?.VITE_PHONE_OTP_PROVIDER as string | undefined)
);
if (bakedPhoneOtpChannel) setPhoneOtpChannelPreference(bakedPhoneOtpChannel);

// ---------------------------------------------------------------------------
// RUNTIME PUBLIC CONFIG (fetched from the server at boot)
//
// Why: a deployment can be built WITHOUT the VITE_SUPABASE_* values (they are
// public, but they must be present at BUILD time to land in the bundle). The
// user's live site shipped exactly like that — the login doctor reported
// "LOCAL mode (Supabase bundle me nahi)", so accounts lived in localStorage,
// Google fell back to Firebase, the email OTP went through the server's (broken)
// Brevo key, and a deleted account only ever wiped this browser.
//
// The server, however, DID have SUPABASE_URL / SUPABASE_ANON_KEY (they are not
// secrets — the anon key is designed to be public and is already enforced by
// RLS). So the app now asks `GET /api/public-config` once at boot (see
// main.tsx) and fills in whatever the bundle is missing. Build-time VITE_
// values always WIN; runtime config only fills the gaps.
// ---------------------------------------------------------------------------
interface RuntimePublicConfig {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  firebase?: Partial<{
    apiKey: string;
    authDomain: string;
    projectId: string;
    storageBucket: string;
    messagingSenderId: string;
    appId: string;
  }>;
  /** True when the server can text an SMS (Twilio or 2Factor wired up). */
  smsAvailable?: boolean;
  /**
   * Which delivery channels the SERVER can use itself (booleans + a provider
   * name only). `email` decides whether a login code goes through this
   * deployment's own transactional mailer (Brevo/Resend/SendGrid, which also
   * falls back to Supabase server-side) or straight to Supabase's mailer.
   * See `isServerEmailAvailable()`.
   */
  channels?: {
    email?: boolean;
    sms?: boolean;
    smsSender?: string | null;
  };
  /**
   * Which phone-OTP channel the deployment pins (server's own SMS sender vs
   * Firebase). Comes from `PHONE_OTP_PROVIDER` server-side, so the browser does
   * not need a VITE_ var at build time. See src/lib/phoneOtpChannel.ts.
   */
  phoneOtpProvider?: string;
}

let runtimeConfig: RuntimePublicConfig = {};
let runtimeConfigLoaded = false;
/**
 * 404 (NOT a network error) on GET /api/public-config means the deployment
 * serving this page has NO backend at all — every /api/* 404s, so no OTP
 * email or SMS can ever be sent from it and no runtime config can arrive.
 *
 * Why this flag exists: the 2026-09-12 "Gmail/number par OTP band" incident.
 * The live URL was a STALE Vercel project (school-connect-4.vercel.app) while
 * the GitHub repo deployed to a DIFFERENT project (school-connect-4-bvtv).
 * The app booted into LOCAL mode silently — no backend, no mailer, no SMS —
 * and nothing on screen said why. A 404 from public-config is now reported
 * loudly (console + the dev-panel login doctor) instead of vanishing.
 */
let backendMissing = false;

/** Merge a server-provided public config into the runtime layer (empty values ignored). */
export function applyRuntimeConfig(cfg: Partial<RuntimePublicConfig> | null | undefined): void {
  if (!cfg || typeof cfg !== 'object') return;
  const next: RuntimePublicConfig = { ...runtimeConfig };
  if (cfg.supabaseUrl && typeof cfg.supabaseUrl === 'string') next.supabaseUrl = cfg.supabaseUrl.trim();
  if (cfg.supabaseAnonKey && typeof cfg.supabaseAnonKey === 'string') next.supabaseAnonKey = cfg.supabaseAnonKey.trim();
  if (typeof cfg.smsAvailable === 'boolean') next.smsAvailable = cfg.smsAvailable;
  if (cfg.channels && typeof cfg.channels === 'object') {
    // Same rule as every other field here: a value the bundle already carries
    // wins, the runtime layer only fills gaps — and an unparsable entry is
    // dropped rather than guessed at.
    const ch = cfg.channels as { email?: unknown; sms?: unknown; smsSender?: unknown };
    const merged: RuntimePublicConfig['channels'] = { ...(next.channels || {}) };
    if (typeof ch.email === 'boolean') merged.email = ch.email;
    if (typeof ch.sms === 'boolean') merged.sms = ch.sms;
    if (typeof ch.smsSender === 'string' && ch.smsSender.trim()) merged.smsSender = ch.smsSender.trim();
    next.channels = merged;
  }
  if (typeof cfg.phoneOtpProvider === 'string') {
    // Normalised before it is stored, so a typo in Vercel cannot put the client
    // and the server on different channels; an unusable value changes nothing.
    // Same rule as every other value here: a VITE_ value baked into the bundle
    // wins, the runtime layer only fills the gap.
    const pref = normalizePhoneOtpChannel(cfg.phoneOtpProvider);
    if (pref && getPhoneOtpChannelPreference() === null) setPhoneOtpChannelPreference(pref);
  }
  if (cfg.firebase && typeof cfg.firebase === 'object') {
    next.firebase = { ...(next.firebase || {}) };
    for (const [k, v] of Object.entries(cfg.firebase)) {
      if (typeof v === 'string' && v.trim()) (next.firebase as Record<string, string>)[k] = v.trim();
    }
  }
  runtimeConfig = next;
}

/** Mark the runtime layer as "boot finished" (used to avoid repeat fetches). */
export function markRuntimeConfigLoaded(): void {
  runtimeConfigLoaded = true;
}

/** True once the boot-time fetch has completed (successfully or not). */
export function isRuntimeConfigLoaded(): boolean {
  return runtimeConfigLoaded;
}

/** Test hook: forget everything the runtime layer learned. */
export function resetRuntimeConfig(): void {
  runtimeConfig = {};
  runtimeConfigLoaded = false;
  backendMissing = false;
  // The phone channel lives in src/lib/phoneOtpChannel, not in this module, so
  // a test that forgets the runtime config must forget the pin with it —
  // otherwise the next case silently inherits the previous one's channel.
  resetPhoneOtpChannelPreference();
}

/**
 * True when the boot-time probe answered 404: this deployment has no backend.
 * (A network failure is NOT this — offline is a different, recoverable state.)
 */
export function isBackendMissing(): boolean {
  return backendMissing;
}

/**
 * Fetch the public config from the server once. Never throws — a static-only
 * host, an offline dev box or a timeout must not block the app from booting;
 * it simply stays in whatever mode the bundle itself provides.
 */
export async function loadRuntimeConfig(timeoutMs = 3000): Promise<void> {
  if (runtimeConfigLoaded) return;
  try {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const res = await fetch('/api/public-config', {
        method: 'GET',
        headers: { accept: 'application/json' },
        signal: controller?.signal,
      });
      if (res.status === 404) {
        // A 404 is a VERDICT, not a hiccup: the platform serving this page
        // has no /api function at all. Every OTP send (email or SMS) that
        // needs this backend is dead on arrival, so say so where a deployer
        // will actually look (devtools console + the ?dev=1 login doctor).
        backendMissing = true;
        logger.warn(
          '[config] /api/public-config answered 404 — this deployment has NO backend. ' +
            'No OTP email or SMS can be sent from this site, and the app is running in LOCAL mode. ' +
            'Check that the Vercel project serving THIS URL is the one connected to this repository ' +
            '(it may be a stale project from an earlier import).'
        );
      } else if (res.ok) {
        const data = (await res.json().catch(() => null)) as Partial<RuntimePublicConfig> | null;
        applyRuntimeConfig(data);
      }
    } finally {
      if (timer) clearTimeout(timer);
    }
  } catch {
    /* offline / no backend — the build-time config stands */
  } finally {
    markRuntimeConfigLoaded();
  }
}

/** True when a real Supabase project has been wired up. */
export const isSupabaseConfigured = (): boolean =>
  Boolean(getSupabaseUrl() && getSupabaseAnonKey());

/**
 * True when the SERVER can text an SMS itself (Twilio or 2Factor wired up in
 * its env). Known after the boot-time `GET /api/public-config` fetch — the
 * phone flow's 'server' provider (see phoneAuthService) reads this to decide
 * whether the server OTP channel exists. A bare boolean by design: the key
 * itself never leaves the server.
 */
export const isServerSmsAvailable = (): boolean => runtimeConfig.smsAvailable === true;

/**
 * True when the SERVER can email a login/reset code itself — i.e. the
 * deployment has a transactional provider (Brevo / Resend / SendGrid) behind
 * `/api/auth/send-login-otp`.
 *
 * WHY THE LOGIN FLOW ASKS: on a Supabase-mode deployment the email OTP used to
 * go straight to `supabase.auth.signInWithOtp`, i.e. Supabase's own mailer —
 * even when this server had a working provider (and its own Supabase fallback)
 * sitting unused behind the API. Supabase's built-in mailer is the one with the
 * hard per-project rate limit and the spam-folder reputation, which is exactly
 * the "Gmail par OTP hi nahi aata" report. `requestLoginOtp` now tries the
 * server's mailer FIRST when this is true, and falls back to Supabase's.
 *
 * Known after the boot-time `GET /api/public-config` fetch. `false` also covers
 * an older server that predates this field — the caller treats it as "no
 * preference" and still has both routes available, so the flow cannot dead-end
 * on a missing flag.
 */
export const isServerEmailAvailable = (): boolean => runtimeConfig.channels?.email === true;

/** Supabase project URL, normalized without trailing slashes or /rest/v1 suffixes. */
export const getSupabaseUrl = (): string => {
  // Runtime layer first (fills builds that shipped without VITE_ values);
  // a value baked into the bundle always wins over the server's copy.
  const raw =
    configuredValue(import.meta.env?.VITE_SUPABASE_URL as string | undefined) ||
    runtimeConfig.supabaseUrl ||
    '';
  if (!raw) return '';
  return raw.replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
};

/** Supabase anon/publishable key. */
export const getSupabaseAnonKey = (): string =>
  // Same reason: no baked-in key, and no placeholder accepted as one.
  configuredValue(import.meta.env?.VITE_SUPABASE_ANON_KEY as string | undefined) ||
  runtimeConfig.supabaseAnonKey ||
  '';

/**
 * Browser-safe analytics key (PostHog / GA4 / Plausible), or ''.
 */
export const getAnalyticsKey = (): string => readEnv('VITE_ANALYTICS_KEY');

/** Analytics provider label ('posthog' | 'ga4' | 'plausible' | 'none'). */
export const getAnalyticsProvider = (): string =>
  configuredValue(import.meta.env?.VITE_ANALYTICS_PROVIDER as string | undefined) || 'none';

/** True if a browser-facing analytics key is configured. */
export const isAnalyticsConfigured = (): boolean => Boolean(getAnalyticsKey());

// ---------------------------------------------------------------------------
// Firebase (phone / SMS OTP provider)
//
// All six values below are PUBLIC browser config — the Firebase web API key is
// not a secret (it identifies the project; access control is Firebase's own
// security rules + App Check). They are read from VITE_ vars for exactly one
// reason: the same build must work with no Firebase project attached, and
// importing a hardcoded config would ship one tenant's project inside the JS
// bundle for every tenant.
// ---------------------------------------------------------------------------

export { configuredValue } from './envValue';

export interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

const readEnv = (key: string): string =>
  configuredValue(import.meta.env?.[key] as string | undefined);

/** The Firebase web config, or null when any required field is missing. */
export const getFirebaseConfig = (): FirebaseClientConfig | null => {
  // Build-time VITE_ values win; the runtime layer (GET /api/public-config)
  // fills in whatever the bundle is missing, so a deployment that forgot the
  // VITE_FIREBASE_* vars at build time still gets working phone/Google auth.
  const rt = runtimeConfig.firebase || {};
  const cfg: FirebaseClientConfig = {
    apiKey: readEnv('VITE_FIREBASE_API_KEY') || rt.apiKey || '',
    authDomain: readEnv('VITE_FIREBASE_AUTH_DOMAIN') || rt.authDomain || '',
    projectId: readEnv('VITE_FIREBASE_PROJECT_ID') || rt.projectId || '',
    storageBucket: readEnv('VITE_FIREBASE_STORAGE_BUCKET') || rt.storageBucket || '',
    messagingSenderId: readEnv('VITE_FIREBASE_MESSAGING_SENDER_ID') || rt.messagingSenderId || '',
    appId: readEnv('VITE_FIREBASE_APP_ID') || rt.appId || '',
  };
  const complete = Object.values(cfg).every((v) => Boolean(v));
  return complete ? cfg : null;
};

/** True when Firebase phone auth can be used from this build. */
export const isFirebaseConfigured = (): boolean => getFirebaseConfig() !== null;

/** Project id only — the server needs it to verify Firebase ID tokens. */
export const getFirebaseProjectId = (): string =>
  readEnv('VITE_FIREBASE_PROJECT_ID') || runtimeConfig.firebase?.projectId || '';

/**
 * Firebase Auth domain (e.g. `<project>.firebaseapp.com`).
 *
 * Exposed because it decides a URL Google must whitelist: the popup/redirect
 * flow always comes back to `https://<authDomain>/__/auth/handler`, and a
 * missing entry there is exactly `Error 400: redirect_uri_mismatch`.
 */
export const getFirebaseAuthDomain = (): string => readEnv('VITE_FIREBASE_AUTH_DOMAIN');

/** Supabase storage bucket name for uploads (default 'uploads'). */
export const getStorageBucket = (): string =>
  readEnv('VITE_SUPABASE_STORAGE_BUCKET') || 'uploads';

/**
 * Storage mode for the data layer.
 *   - 'supabase' : real backend is active (localStorage is only an offline cache).
 *   - 'local'    : no backend configured — fall back to localStorage (demo mode).
 */
export const getStorageMode = (): 'supabase' | 'local' =>
  isSupabaseConfigured() ? 'supabase' : 'local';

/**
 * Can the SERVER fulfil a data-plane call (scoring, answer-key checks, signed
 * uploads, cross-profile writes)?
 *
 * Those endpoints need a Supabase project on the server — the answer key, the
 * storage bucket and the `profiles` rows all live there. In a backend-less
 * deployment the browser holds everything itself, so calling them can only
 * produce an error the visitor cannot act on. That mismatch is what put
 * "Invalid or expired session token." behind the Submit button of every test:
 * the client asked a server that had no way to score anything.
 *
 * Callers use this to pick the path that actually works instead of the one that
 * merely exists:
 *   • CBT submit / PYQ check → score locally from the key this client holds;
 *   • uploads → local preview URL;
 *   • parent linking → the on-device account registry.
 */
export const serverDataPlaneAvailable = (): boolean => getStorageMode() === 'supabase';

/**
 * Demo mode is OFF — permanently, in every build.
 *
 * This used to return true for local/demo data mode, for any dev build, and for
 * a per-tab `sc_dev_demo` flag set by the "Preview the demo dashboards" button.
 * That is what put the site in demo mode: seeded demo dashboards, a role
 * switcher for anyone, and a "demo mode" note under the Google button.
 *
 * The demo entry points are gone (no ?demo=1 auto-login, no preview button), so
 * this reports false everywhere. It is kept as a function — rather than deleted
 * — because the role-switch UI and switchRole() both read it, and the honest
 * answer for every visitor now is "this is not a demo session".
 *
 * Role switching therefore remains only where it is a real feature: an
 * authenticated institution admin (see switchRole() in context/AppContext.tsx).
 *
 * NOTE: this says nothing about STORAGE. With no Supabase project configured
 * the data layer still falls back to localStorage (getStorageMode() === 'local')
 * — that is an unconfigured backend, not a demo session.
 */
export const isDemoSessionActive = (): boolean => false;

/**
 * Whether the signed-in user may preview the OTHER role portals (student /
 * parent / teacher / institution) via the role switcher.
 *
 * Rule: only in a development build with no real Supabase backend. In local mode every
 * account lives on this device, so previewing another role's portal swaps in a
 * local profile and costs nothing. In Supabase mode the role comes from the
 * authenticated JWT (and RLS enforces it), so impersonating another role would
 * either break every write or fake access the account must not have — there
 * the switcher is hidden entirely, so no button exists that does nothing.
 */
export const canSwitchRoles = (): boolean => import.meta.env.DEV && getStorageMode() !== 'supabase';

/**
 * Remove any demo session artefacts a previous build left in this browser.
 *
 * Visitors who tapped the old "Preview the demo dashboards" button still carry
 * `sc_dev_demo` in sessionStorage; without this they would keep booting into
 * demo behaviour after the demo was removed. Called once on app mount.
 */
export const clearDemoArtifacts = (): void => {
  try {
    if (typeof window === 'undefined') return;
    sessionStorage.removeItem('sc_dev_demo');
    // Strip ?demo=1 from the address bar so a bookmarked demo link is inert.
    const url = new URL(window.location.href);
    if (url.searchParams.has('demo')) {
      url.searchParams.delete('demo');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
  } catch {
    /* storage/history unavailable — nothing to clean up */
  }
};

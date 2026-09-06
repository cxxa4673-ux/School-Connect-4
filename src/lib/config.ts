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

import { configuredValue } from './envValue';

/** True when a real Supabase project has been wired up. */
export const isSupabaseConfigured = (): boolean =>
  Boolean(getSupabaseUrl() && getSupabaseAnonKey());

/** Supabase project URL, normalized without trailing slashes or /rest/v1 suffixes. */
export const getSupabaseUrl = (): string => {
  // No hardcoded fallback. One used to sit here, which made
  // isSupabaseConfigured() permanently true, so getStorageMode() could never
  // return 'local' and clearing .env still did not give you demo mode.
  const raw = configuredValue(import.meta.env?.VITE_SUPABASE_URL as string | undefined);
  if (!raw) return '';
  return raw.replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
};

/** Supabase anon/publishable key. */
export const getSupabaseAnonKey = (): string =>
  // Same reason: no baked-in key, and no placeholder accepted as one.
  configuredValue(import.meta.env?.VITE_SUPABASE_ANON_KEY as string | undefined);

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
  const cfg: FirebaseClientConfig = {
    apiKey: readEnv('VITE_FIREBASE_API_KEY'),
    authDomain: readEnv('VITE_FIREBASE_AUTH_DOMAIN'),
    projectId: readEnv('VITE_FIREBASE_PROJECT_ID'),
    storageBucket: readEnv('VITE_FIREBASE_STORAGE_BUCKET'),
    messagingSenderId: readEnv('VITE_FIREBASE_MESSAGING_SENDER_ID'),
    appId: readEnv('VITE_FIREBASE_APP_ID'),
  };
  const complete = Object.values(cfg).every((v) => Boolean(v));
  return complete ? cfg : null;
};

/** True when Firebase phone auth can be used from this build. */
export const isFirebaseConfigured = (): boolean => getFirebaseConfig() !== null;

/** Project id only — the server needs it to verify Firebase ID tokens. */
export const getFirebaseProjectId = (): string => readEnv('VITE_FIREBASE_PROJECT_ID');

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

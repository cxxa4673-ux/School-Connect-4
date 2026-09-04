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

/** True when a real Supabase project has been wired up. */
export const isSupabaseConfigured = (): boolean =>
  Boolean(getSupabaseUrl() && getSupabaseAnonKey());

/** Supabase project URL, normalized without trailing slashes or /rest/v1 suffixes. */
export const getSupabaseUrl = (): string => {
  // No hardcoded fallback. One used to sit here, which made
  // isSupabaseConfigured() permanently true, so getStorageMode() could never
  // return 'local' and clearing .env still did not give you demo mode.
  const raw = (import.meta.env?.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
  if (!raw) return '';
  return raw.replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
};

/** Supabase anon/publishable key. */
export const getSupabaseAnonKey = (): string =>
  // Same reason: no baked-in key.
  (import.meta.env?.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

/**
 * Browser-safe analytics key (PostHog / GA4 / Plausible), or ''.
 */
export const getAnalyticsKey = (): string =>
  (import.meta.env?.VITE_ANALYTICS_KEY as string | undefined)?.trim() || '';

/** Analytics provider label ('posthog' | 'ga4' | 'plausible' | 'none'). */
export const getAnalyticsProvider = (): string =>
  (import.meta.env?.VITE_ANALYTICS_PROVIDER as string | undefined)?.trim() || 'none';

/** True if a browser-facing analytics key is configured. */
export const isAnalyticsConfigured = (): boolean => Boolean(getAnalyticsKey());

/** Supabase storage bucket name for uploads (default 'uploads'). */
export const getStorageBucket = (): string =>
  (import.meta.env?.VITE_SUPABASE_STORAGE_BUCKET as string | undefined)?.trim() || 'uploads';

/**
 * Storage mode for the data layer.
 *   - 'supabase' : real backend is active (localStorage is only an offline cache).
 *   - 'local'    : no backend configured — fall back to localStorage (demo mode).
 */
export const getStorageMode = (): 'supabase' | 'local' =>
  isSupabaseConfigured() ? 'supabase' : 'local';

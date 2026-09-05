/// <reference types="vite/client" />

/**
 * The `VITE_*` variables this app reads. Declaring them here means a typo
 * (`VITE_FIREBASE_SENDER_ID`) is a compile error and every auth surface
 * autocompletes the same six names, instead of each file inventing its own
 * spelling of the same key.
 *
 * This is declaration *merging*, not a replacement: `vite/client` already declares
 * `ImportMetaEnv` (with its `[key: string]: any` index signature and `DEV`/`MODE`),
 * so unlisted vars — and anything a plugin injects — keep working, and `BASE_URL`
 * is not redeclared here on purpose.
 */
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_SUPABASE_STORAGE_BUCKET?: string;
  readonly VITE_FIREBASE_API_KEY?: string;
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string;
  readonly VITE_FIREBASE_PROJECT_ID?: string;
  readonly VITE_FIREBASE_STORAGE_BUCKET?: string;
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  readonly VITE_FIREBASE_APP_ID?: string;
  readonly VITE_SENTRY_DSN?: string;
  readonly VITE_ANALYTICS_KEY?: string;
  readonly VITE_ANALYTICS_PROVIDER?: string;
  /** Dev-only convenience for the local login form; never set in CI. */
  readonly VITE_GEMINI_API_KEY?: string;
}

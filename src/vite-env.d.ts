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
  /** Local visual-only Admin console preview; never a server authorization. */
  readonly VITE_PLATFORM_ADMIN_PREVIEW?: string;
  // NOTE: there is deliberately NO VITE_GEMINI_API_KEY here. The browser-side
  // Gemini fallback was removed because a VITE_ key ships inside the JS bundle
  // (see src/services/aiService.ts); declaring the name would invite setting it
  // again. Server-side AI uses GEMINI_API_KEY, which is not a VITE_ var.
}

/**
 * Supabase client — the single source of truth for components.
 *
 * WHY THIS FILE DOES NOT CALL `createClient` ITSELF
 * -------------------------------------------------
 * `src/lib/supabase.ts` already owns one lazily-created client. A second
 * `createClient(...)` in a second module means two GoTrue instances with two
 * separate in-memory sessions: `onAuthStateChange` fires on one, the data layer
 * reads the other, and the app shows a signed-out shell for a signed-in user.
 * It would also double the `?apikey=` refresh traffic.
 *
 * WHY THE CLIENT IS NOT A TOP-LEVEL `export const supabase`
 * ---------------------------------------------------------
 * This project ships a demo/offline mode where no Supabase URL or key exists.
 * `createClient('', '')` THROWS at import time, so a module-level constant
 * takes the whole bundle down with it — a blank white page for every user who
 * has not configured a backend yet. Returning `null` (and asking callers to
 * handle it) is what keeps `getStorageMode() === 'local'` honest, and it is the
 * behaviour the rest of the app is built on.
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabase } from './lib/supabase';
import { isSupabaseConfigured } from './lib/config';

export type SupabaseClientOrNull = SupabaseClient | null;

/** The shared client, or `null` when Supabase is not configured (demo mode). */
export function getSupabaseClient(): SupabaseClientOrNull {
  return getSupabase();
}

/** Convenience for `import { isSupabaseEnabled } from '../supabaseClient'`. */
export const isSupabaseEnabled = (): boolean => isSupabaseConfigured() && getSupabase() !== null;

/**
 * Import-shaped alias so call sites read like the Supabase docs. It is a
 * FUNCTION, not a const: a const would be evaluated during module init, which
 * is before `.env` is applied in tests and is exactly where the demo-mode crash
 * described above comes from.
 */
export const supabaseClient = getSupabaseClient;

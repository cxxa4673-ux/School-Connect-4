/**
 * Normalize a configured Supabase URL to the project root.
 *
 * The Supabase dashboard shows both a Project URL and a REST endpoint ending
 * in `/rest/v1`. Some deployments accidentally put the latter in
 * `SUPABASE_URL`; appending Auth or Storage routes to it creates invalid paths
 * such as `/rest/v1/storage/v1/...` (PGRST125). Keep this helper server-side
 * so every server API uses the same base URL.
 */
export function normalizeSupabaseProjectUrl(raw: string | null | undefined): string {
  return String(raw || '')
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/rest\/v1$/i, '')
    .replace(/\/+$/, '');
}

/**
 * Shared helper: attach the caller's Supabase session to same-origin API calls.
 *
 * Several server endpoints (AI, parent-link, purchase, scoring) require a
 * signed-in user so abuse is attributable. The SPA holds its session in
 * localStorage (supabase-js default); this reads the access token (if any) and
 * returns JSON headers carrying it. No session → plain JSON headers, and the
 * server answers 401 which each caller surfaces honestly.
 */

export async function authJsonHeaders(): Promise<Record<string, string>> {
  try {
    const { getSupabase } = await import('../lib/supabase');
    const token = (await getSupabase()?.auth.getSession())?.data.session?.access_token;
    return token
      ? { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
      : { 'Content-Type': 'application/json' };
  } catch {
    return { 'Content-Type': 'application/json' };
  }
}

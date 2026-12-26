import type { Express, Request } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';

const PROFILE_COLUMNS = 'id,name,email,role,account_type,school_connect_id,institution_name,created_at';
const MAX_RESULTS = 25;

function missingSchema(error: unknown): boolean {
  return /does not exist|schema cache|could not find.*column|PGRST20[045]/i.test(
    String((error as { message?: unknown } | null)?.message || error || ''),
  );
}

function cleanQuery(value: unknown): string {
  return String(value ?? '')
    .replace(/[^A-Za-z0-9@._ -]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

/** Minimal, search-only Platform Admin lookup. This never returns private profile fields. */
export function registerPlatformAdminDirectory(
  app: Express,
  auth: any,
  limiter: any,
  getDb: () => SupabaseClient | null,
  isPlatformAdminEmail: (email: unknown) => boolean,
) {
  app.get('/api/platform-admin/users/search', auth, limiter, async (req: Request, res: any) => {
    const user = (req as Request & { user?: { id?: string; email?: string } }).user;
    if (!user?.id || !isPlatformAdminEmail(user.email)) {
      return res.status(403).json({
        ok: false,
        code: 'NOT_PLATFORM_ADMIN',
        message: 'Only an explicitly configured Platform Admin can search the user directory.',
      });
    }

    const queryText = cleanQuery(req.query?.q);
    if (queryText.length < 3) {
      return res.status(400).json({
        ok: false,
        code: 'QUERY_TOO_SHORT',
        message: 'Enter at least 3 characters from a School-Connect ID or email.',
      });
    }
    const isEmail = /^[A-Za-z0-9._-]+@[A-Za-z0-9.-]+$/.test(queryText);
    const isId = /^[A-Za-z0-9_-]{3,80}$/.test(queryText);
    if (!isEmail && !isId) {
      return res.status(400).json({
        ok: false,
        code: 'BAD_QUERY',
        message: 'Use one complete School-Connect ID or email address; partial names are not searched.',
      });
    }

    const db = getDb();
    if (!db) {
      return res.status(503).json({
        ok: false,
        code: 'BACKEND_NOT_CONFIGURED',
        message: 'The protected user directory backend is not configured.',
      });
    }

    try {
      let query = db
        .from('profiles')
        .select(PROFILE_COLUMNS)
        .order('created_at', { ascending: false })
        .limit(MAX_RESULTS);
      query = isEmail
        ? query.eq('email', queryText.toLowerCase())
        : query.or(`id.eq.${queryText},school_connect_id.eq.${queryText}`);
      const { data, error } = await query;
      if (error) {
        if (missingSchema(error)) {
          return res.status(503).json({
            ok: false,
            code: 'MIGRATION_MISSING',
            message: 'The profile directory schema is unavailable; no user results were shown.',
          });
        }
        return res.status(500).json({ ok: false, code: 'DB_ERROR', message: 'User lookup failed. Retry the search.' });
      }
      const rows = Array.isArray(data) ? data : [];
      // Enrich with the REAL login status: banned_until on the auth user is
      // what actually blocks sign-in (see platformAccountStatus). Best-effort
      // per row — a row whose auth user cannot be read keeps suspended=null
      // (unknown) rather than being labelled active.
      const authAdmin = (db as any)?.auth?.admin;
      const enriched = await Promise.all(rows.map(async (row: any) => {
        if (!authAdmin || typeof authAdmin.getUserById !== 'function' || !row?.id) {
          return { ...row, suspended: null, banned_until: null };
        }
        try {
          // Bounded: a hung auth service must not hang the whole search —
          // on timeout the row simply reports suspended=null (unknown).
          const authData = await Promise.race([
            authAdmin.getUserById(row.id).then((r: any) => r?.data),
            new Promise<never>((_resolve, reject) => setTimeout(() => reject(new Error('auth lookup timeout')), 3000)),
          ]);
          const bannedUntil = String(authData?.user?.banned_until || '');
          const suspended = bannedUntil !== '' && bannedUntil !== 'none';
          return { ...row, suspended, banned_until: suspended ? bannedUntil : null };
        } catch {
          return { ...row, suspended: null, banned_until: null };
        }
      }));
      return res.json({ ok: true, rows: enriched, limit: MAX_RESULTS });
    } catch {
      return res.status(500).json({ ok: false, code: 'DB_ERROR', message: 'User lookup failed. Retry the search.' });
    }
  });
}

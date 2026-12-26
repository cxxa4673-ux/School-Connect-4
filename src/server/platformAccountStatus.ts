import type { Express, Request } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';

/**
 * Platform Admin suspend / restore — REAL login enforcement, not a flag.
 *
 * Suspending sets Supabase Auth `ban_duration` through the service-role admin
 * API (`auth.admin.updateUserById`). A banned user cannot sign in again
 * (password, OTP and OAuth sign-in are all refused by GoTrue) and cannot
 * refresh an existing session, so the ban is the enforcement. Restoring
 * clears it with `ban_duration: 'none'`.
 *
 * The `sc_suspended*` user_metadata keys are only a display hint for the
 * directory (user_metadata is user-editable, so it is never trusted for a
 * security decision) — `banned_until` on the auth user is the truth.
 *
 * Every change is audit-first: a `platform_safety_audit` row is written
 * before the ban is touched, and no change is made when the audit write
 * fails. Without the service-role backend the endpoints answer 503 — they
 * never pretend a suspension happened.
 */

/** ~100 years: "indefinite" for any real account lifetime. */
const INDEFINITE_BAN = '876000h';
const MAX_DURATION_HOURS = 87600; // 10 years

function messageOf(error: unknown): string {
  return String((error as { message?: unknown } | null)?.message || error || '');
}

function migrationMissing(error: unknown): boolean {
  return /does not exist|schema cache|could not find.*column|relation .* not found|PGRST20[045]/i.test(messageOf(error));
}

function cleanText(value: unknown, maxLength: number): string {
  return String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, maxLength);
}

function safeId(value: unknown): string {
  return String(value ?? '').trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 100);
}

function durationHoursOf(value: unknown): number | null | 'invalid' {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > MAX_DURATION_HOURS) return 'invalid';
  return n;
}

export function registerPlatformAccountStatus(
  app: Express,
  auth: any,
  limiter: any,
  getDb: () => SupabaseClient | null,
  isPlatformAdminEmail: (email: unknown) => boolean,
) {
  const platformAdmin = (req: Request) => {
    const user = (req as Request & { user?: { id?: string; email?: string } }).user;
    const id = String(user?.id || '').trim();
    return id && isPlatformAdminEmail(user?.email) ? { id, email: String(user?.email) } : null;
  };

  const handle = (mode: 'suspend' | 'restore') => async (req: Request, res: any) => {
    const admin = platformAdmin(req);
    if (!admin) {
      return res.status(403).json({
        ok: false,
        code: 'NOT_PLATFORM_ADMIN',
        message: 'Only an explicitly configured Platform Admin can change account status.',
      });
    }
    const db = getDb();
    const authAdmin = (db as any)?.auth?.admin;
    if (!db || !authAdmin || typeof authAdmin.updateUserById !== 'function') {
      return res.status(503).json({
        ok: false,
        code: 'BACKEND_NOT_CONFIGURED',
        message: 'Account suspension needs the protected Supabase backend (service-role key). No change was made.',
      });
    }

    const userId = safeId(req.body?.userId);
    const reason = cleanText(req.body?.reason, 500);
    const durationHours = mode === 'suspend' ? durationHoursOf(req.body?.durationHours) : null;
    if (!userId || reason.length < 3 || durationHours === 'invalid') {
      return res.status(400).json({
        ok: false,
        code: 'BAD_REQUEST',
        message: 'Give the user ID, a reason of at least 3 characters, and (for a timed suspension) a whole number of hours.',
      });
    }
    if (userId === admin.id) {
      return res.status(400).json({
        ok: false,
        code: 'CANNOT_SUSPEND_SELF',
        message: 'You cannot suspend your own Platform Admin account.',
      });
    }

    try {
      const { data: profile, error: readError } = await db
        .from('profiles')
        .select('id,email,role')
        .eq('id', userId)
        .maybeSingle();
      if (readError) {
        return res.status(migrationMissing(readError) ? 503 : 500).json({
          ok: false,
          code: migrationMissing(readError) ? 'MIGRATION_MISSING' : 'DB_ERROR',
          message: 'The account could not be read. No change was made.',
        });
      }
      if (!profile) {
        return res.status(404).json({ ok: false, code: 'USER_NOT_FOUND', message: 'That account does not exist.' });
      }

      const { data: authUserData, error: authReadError } = await authAdmin.getUserById(userId);
      const authUser = authUserData?.user;
      if (authReadError || !authUser) {
        return res.status(500).json({
          ok: false,
          code: 'AUTH_USER_NOT_FOUND',
          message: 'The login account could not be read, so its status was not changed.',
        });
      }
      if (isPlatformAdminEmail(authUser.email) || isPlatformAdminEmail((profile as any).email)) {
        return res.status(403).json({
          ok: false,
          code: 'CANNOT_SUSPEND_ADMIN',
          message: 'A Platform Admin account cannot be suspended from here.',
        });
      }

      const bannedUntil = String(authUser.banned_until || '');
      const isBanned = bannedUntil !== '' && bannedUntil !== 'none';
      if (mode === 'restore' && !isBanned) {
        return res.status(409).json({
          ok: false,
          code: 'NOT_SUSPENDED',
          message: 'This account is not currently suspended.',
        });
      }
      if (mode === 'suspend' && isBanned) {
        return res.status(409).json({
          ok: false,
          code: 'ALREADY_SUSPENDED',
          message: 'This account is already suspended. Restore it first, then suspend again if needed.',
        });
      }

      const auditId = `saf_${crypto.randomUUID().replace(/-/g, '')}`;
      const { error: auditError } = await db.from('platform_safety_audit').insert({
        id: auditId,
        actor_id: admin.id,
        actor_email: admin.email.toLowerCase(),
        action: mode === 'suspend' ? 'suspend_user' : 'restore_user',
        entity_id: userId,
        reason,
        previous_status: isBanned ? 'suspended' : 'active',
        new_status: mode === 'suspend' ? 'suspended' : 'active',
        outcome: 'started',
        details: { userId, durationHours: mode === 'suspend' ? durationHours : undefined },
      });
      if (auditError) {
        return res.status(migrationMissing(auditError) ? 503 : 500).json({
          ok: false,
          code: migrationMissing(auditError) ? 'MIGRATION_MISSING' : 'DB_ERROR',
          message: 'The action was not started because its audit record could not be written. No change was made.',
        });
      }

      const prevMetadata = (authUser.user_metadata && typeof authUser.user_metadata === 'object') ? authUser.user_metadata : {};
      const patch = mode === 'suspend'
        ? {
            ban_duration: durationHours ? `${durationHours}h` : INDEFINITE_BAN,
            user_metadata: {
              ...prevMetadata,
              sc_suspended: true,
              sc_suspended_reason: reason,
              sc_suspended_at: new Date().toISOString(),
            },
          }
        : {
            ban_duration: 'none',
            user_metadata: {
              ...prevMetadata,
              sc_suspended: false,
              // null (not undefined): GoTrue merges user_metadata, so a dropped
              // key would leave the stale suspend reason behind after restore.
              sc_suspended_reason: null,
              sc_suspended_at: null,
            },
          };
      const { error: updateError } = await authAdmin.updateUserById(userId, patch);

      const outcome = updateError ? 'failed' : 'succeeded';
      const { error: finishError } = await db
        .from('platform_safety_audit')
        .update({ outcome, details: { userId, durationHours: mode === 'suspend' ? durationHours : undefined, error: updateError ? messageOf(updateError).slice(0, 180) : undefined } })
        .eq('id', auditId);
      const auditRecorded = !finishError;

      if (updateError) {
        return res.status(500).json({ ok: false, code: 'AUTH_UPDATE_FAILED', auditRecorded, message: 'The account status could not be changed. Check Safety audit before retrying.' });
      }

      // NOTE: there is deliberately no session-kill call here.
      // `auth.admin.signOut(jwt, scope)` takes a JWT, not a user id, and
      // revoking another user's live sessions needs their token — the ban
      // above is the enforcement (sign-in and refresh are refused), and an
      // already-issued access token simply expires on its own schedule.

      return res.json({
        ok: true,
        auditRecorded,
        suspended: mode === 'suspend',
        message: mode === 'suspend'
          ? durationHours
            ? `Account suspended for ${durationHours} hour(s). The user cannot sign in until restored or the period ends.`
            : 'Account suspended indefinitely. The user cannot sign in until a Platform Admin restores it.'
          : 'Account restored. The user can sign in again.',
      });
    } catch {
      return res.status(500).json({ ok: false, code: 'DB_ERROR', message: 'The account status action could not be completed.' });
    }
  };

  app.post('/api/platform-admin/users/suspend', auth, limiter, handle('suspend'));
  app.post('/api/platform-admin/users/restore', auth, limiter, handle('restore'));
}

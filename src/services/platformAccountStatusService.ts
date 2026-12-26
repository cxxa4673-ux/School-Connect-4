import { authorizedFetch } from './serverAuth';

export type AccountStatusResult =
  | { ok: true; message: string; auditRecorded: boolean; suspended: boolean }
  | { ok: false; code?: string; message: string };

async function call(path: string, input: { userId: string; reason: string; durationHours?: number }): Promise<AccountStatusResult> {
  let response: Response;
  try {
    response = await authorizedFetch(
      path,
      {
        method: 'POST',
        headers: { accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      },
      {},
    );
  } catch {
    return { ok: false, code: 'NETWORK_ERROR', message: 'Could not reach the protected backend. No change was made.' };
  }
  let body: { ok?: boolean; message?: string; code?: string; auditRecorded?: boolean; suspended?: boolean } = {};
  try {
    body = await response.json();
  } catch {
    body = {};
  }
  if (response.ok && body.ok) {
    return { ok: true, message: body.message || 'Account status updated.', auditRecorded: body.auditRecorded !== false, suspended: body.suspended === true };
  }
  return { ok: false, code: body.code, message: body.message || 'The account status could not be changed.' };
}

/**
 * Suspend an account: Supabase Auth ban (service role) — the user cannot
 * sign in again until restored. Audit row is written first server-side.
 */
export function suspendPlatformUser(input: { userId: string; reason: string; durationHours?: number }): Promise<AccountStatusResult> {
  return call('/api/platform-admin/users/suspend', input);
}

/** Restore a suspended account (clears the Auth ban). */
export function restorePlatformUser(input: { userId: string; reason: string }): Promise<AccountStatusResult> {
  return call('/api/platform-admin/users/restore', input);
}

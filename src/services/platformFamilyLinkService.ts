import { authorizedFetch } from './serverAuth';

export type FamilyUnlinkResult =
  | { ok: true; message: string; auditRecorded: boolean }
  | { ok: false; code?: string; message: string };

/**
 * Protected Platform Admin action: unlink a child from a parent account.
 * The server writes a platform_safety_audit row first; a failed audit means no change.
 */
export async function unlinkFamilyChild(input: {
  parentId: string;
  childId: string;
  reason: string;
}): Promise<FamilyUnlinkResult> {
  let response: Response;
  try {
    response = await authorizedFetch(
      '/api/platform-admin/family/unlink',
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
  let body: { ok?: boolean; message?: string; code?: string; auditRecorded?: boolean } = {};
  try {
    body = await response.json();
  } catch {
    body = {};
  }
  if (response.ok && body.ok) {
    return { ok: true, message: body.message || 'Child unlinked.', auditRecorded: body.auditRecorded !== false };
  }
  return { ok: false, code: body.code, message: body.message || 'The unlink could not be completed.' };
}

import { authorizedFetch, explainAuthFailure } from './serverAuth';

export interface PlatformAdminDirectoryUser {
  id: string;
  name: string;
  email: string;
  role: string;
  accountType: string;
  schoolConnectId: string;
  institutionName: string;
  createdAt: string;
  /** Real login status from Supabase Auth banned_until; null = unknown. */
  suspended?: boolean | null;
  bannedUntil?: string | null;
}

export interface DirectoryResult {
  ok: boolean;
  rows?: PlatformAdminDirectoryUser[];
  code?: string;
  message?: string;
}

const text = (value: unknown) => typeof value === 'string' ? value : value == null ? '' : String(value);

export async function searchPlatformAdminUsers(
  query: string,
  profile?: Record<string, unknown> | null,
): Promise<DirectoryResult> {
  const params = new URLSearchParams({ q: query.trim() });
  let response: Response;
  try {
    response = await authorizedFetch(
      `/api/platform-admin/users/search?${params.toString()}`,
      { headers: { accept: 'application/json' } },
      { profile },
    );
  } catch {
    return { ok: false, code: 'NETWORK_ERROR', message: 'User directory service tak nahi pahunch paye. Connection check karke retry karein.' };
  }

  const body = await response.json().catch(() => null) as Record<string, unknown> | null;
  if (!response.ok || body?.ok !== true) {
    return {
      ok: false,
      code: text(body?.code) || 'FAILED',
      message: response.status === 401 || response.status === 403
        ? explainAuthFailure(response.status, body)
        : text(body?.message) || 'User lookup failed. Retry the search.',
    };
  }
  const rows = Array.isArray(body.rows) ? body.rows as Record<string, unknown>[] : [];
  return {
    ok: true,
    rows: rows.map((row) => ({
      id: text(row.id),
      name: text(row.name),
      email: text(row.email),
      role: text(row.role),
      accountType: text(row.account_type),
      schoolConnectId: text(row.school_connect_id),
      institutionName: text(row.institution_name),
      createdAt: text(row.created_at),
      suspended: row.suspended === true ? true : row.suspended === false ? false : null,
      bannedUntil: text(row.banned_until) || null,
    })),
  };
}

import { authorizedFetch, explainAuthFailure } from './serverAuth';

export type PlatformNotificationAudience = 'all' | 'student' | 'parent' | 'teacher' | 'institution_admin';

export interface PlatformNotification {
  id: string;
  title: string;
  body: string;
  target_role: PlatformNotificationAudience;
  click_url: string;
  created_at: string;
  expires_at: string;
  created_by?: string;
  created_by_email?: string | null;
  retracted_at?: string | null;
  retracted_by?: string | null;
  retracted_by_email?: string | null;
  retraction_reason?: string | null;
}

export interface PlatformNotificationDraft {
  title: string;
  body: string;
  targetRole: PlatformNotificationAudience;
  clickUrl: string;
  expiresInDays: 1 | 7 | 30;
}

export interface NotificationApiResult<T = undefined> {
  ok: boolean;
  code?: string;
  message?: string;
  data?: T;
}

async function request<T>(
  path: string,
  method: 'GET' | 'POST',
  payload?: unknown,
  profile?: Record<string, unknown> | null,
): Promise<NotificationApiResult<T>> {
  let response: Response;
  try {
    response = await authorizedFetch(
      path,
      {
        method,
        headers: { accept: 'application/json', ...(payload === undefined ? {} : { 'Content-Type': 'application/json' }) },
        body: payload === undefined ? undefined : JSON.stringify(payload),
      },
      { profile },
    );
  } catch {
    return { ok: false, code: 'NETWORK_ERROR', message: 'Server tak nahi pahunch paye. Connection check karein.' };
  }

  const body = await response.json().catch(() => null) as Record<string, unknown> | null;
  if (response.ok && body?.ok === true) {
    return { ok: true, message: typeof body.message === 'string' ? body.message : undefined, data: body as T };
  }
  return {
    ok: false,
    code: typeof body?.code === 'string' ? body.code : response.status === 401 ? 'SESSION_EXPIRED' : response.status === 403 ? 'NOT_PLATFORM_ADMIN' : 'FAILED',
    message: response.status === 401 || response.status === 403
      ? explainAuthFailure(response.status, body)
      : (typeof body?.message === 'string' ? body.message : typeof body?.error === 'string' ? body.error : 'Request poori nahi hui. Dobara try karein.'),
  };
}

export async function fetchAdminNotifications(
  profile?: Record<string, unknown> | null,
  offset = 0,
): Promise<NotificationApiResult<{ notifications: PlatformNotification[]; offset: number; limit: number; hasMore: boolean; truncated: boolean }>> {
  const safeOffset = Number.isFinite(offset) ? Math.max(0, Math.floor(offset)) : 0;
  const result = await request<{ notifications: PlatformNotification[]; offset: number; limit: number; hasMore: boolean; truncated: boolean }>(
    `/api/platform-admin/notifications?offset=${safeOffset}`, 'GET', undefined, profile,
  );
  if (!result.ok || !result.data) return result;
  return {
    ...result,
    data: {
      notifications: Array.isArray(result.data.notifications) ? result.data.notifications : [],
      offset: Number.isFinite(Number(result.data.offset)) ? Number(result.data.offset) : safeOffset,
      limit: Number.isFinite(Number(result.data.limit)) ? Number(result.data.limit) : 12,
      hasMore: result.data.hasMore === true,
      truncated: result.data.truncated === true,
    },
  };
}

export async function publishPlatformNotification(
  draft: PlatformNotificationDraft,
  profile?: Record<string, unknown> | null,
): Promise<NotificationApiResult<{ notification: PlatformNotification }>> {
  return request('/api/platform-admin/notifications', 'POST', draft, profile);
}

export function retractPlatformNotification(
  input: { notificationId: string; reason: string },
  profile?: Record<string, unknown> | null,
): Promise<NotificationApiResult<{ notification: PlatformNotification }>> {
  return request('/api/platform-admin/notifications/retract', 'POST', input, profile);
}

export async function fetchMyPlatformNotifications(
  since: string,
  profile?: Record<string, unknown> | null,
): Promise<NotificationApiResult<{ notifications: PlatformNotification[] }>> {
  const query = since ? `?since=${encodeURIComponent(since)}` : '';
  const result = await request<{ notifications: PlatformNotification[] }>(
    `/api/notifications/inbox${query}`, 'GET', undefined, profile,
  );
  if (!result.ok || !result.data) return result;
  return { ...result, data: { notifications: Array.isArray(result.data.notifications) ? result.data.notifications : [] } };
}

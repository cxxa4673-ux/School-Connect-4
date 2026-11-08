import { logger } from '../../../lib/logger';
import { safeApiCall } from '../../../shared/utils/httpClient';
import type { ApiCallResult } from '../../../types/resilience';
import type { ContactSupportInput } from '../validation';

// SECURITY: Never log `ticket.email` or `ticket.message` — contains student PII.
export async function submitSupportTicket(
  ticket: ContactSupportInput,
): Promise<ApiCallResult<{ ok: boolean }>> {
  logger.debug('[support] submitting support ticket', { category: ticket.category });
  return safeApiCall<{ ok: boolean }>('/api/support/contact', {
    method: 'POST',
    body: JSON.stringify(ticket),
  });
}

export async function postLocalSignout(refreshToken?: string): Promise<void> {
  logger.debug('[auth] revoking local server session');
  await safeApiCall<{ ok: boolean }>('/api/auth/local/signout', {
    method: 'POST',
    body: JSON.stringify(refreshToken ? { refreshToken } : {}),
  });
}

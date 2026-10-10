import { beforeEach, describe, expect, it, vi } from 'vitest';

const authMocks = vi.hoisted(() => ({
  authorizedFetch: vi.fn(),
  explainAuthFailure: vi.fn(() => 'Sign in again.'),
}));
vi.mock('../serverAuth', () => authMocks);

import { fetchPlatformAdminAudit } from '../platformAdminAuditService';

const profile = { id: 'owner-1', email: 'owner@example.test', role: 'student' };
const sources = {
  commerce: { status: 'ready' },
  safety: { status: 'ready' },
  notifications: { status: 'ready' },
};

beforeEach(() => authMocks.authorizedFetch.mockReset());

describe('Platform Admin audit service pagination', () => {
  it('requests the selected server offset and preserves page metadata', async () => {
    authMocks.authorizedFetch.mockResolvedValue(new Response(JSON.stringify({
      ok: true,
      rows: [{
        id: 'commerce:act-1', source: 'commerce', action: 'refund', entityType: 'store order',
        entityId: 'order-1', actorId: 'owner-1', actorEmail: 'owner@example.test', reason: 'Duplicate charge',
        outcome: 'succeeded', createdAt: '2026-10-10T10:00:00.000Z',
      }],
      offset: 40,
      limit: 20,
      hasMore: true,
      sources,
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));

    const result = await fetchPlatformAdminAudit(profile, 40);

    expect(authMocks.authorizedFetch).toHaveBeenCalledWith(
      '/api/platform-admin/audit?offset=40',
      { method: 'GET', headers: { accept: 'application/json' } },
      { profile },
    );
    expect(result).toMatchObject({
      ok: true,
      data: {
        offset: 40,
        limit: 20,
        hasMore: true,
        rows: [{ id: 'commerce:act-1', source: 'commerce', action: 'refund' }],
      },
    });
  });
});

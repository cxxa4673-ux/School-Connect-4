import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Affiliation state on `profiles` belongs to the service-role APIs, and the
 * database refuses browser writes to it:
 *
 *   sent_institution_request / incoming_institution_invites
 *       -> institution approval API, trigger `guard_institution_affiliation`
 *   linked_child_ids / sent_child_requests / incoming_child_requests
 *       -> parent-link API, trigger `guard_child_link_columns` (migration 039)
 *
 * The client posts the WHOLE profile on every change, so any column it still
 * claims is a column a stale tab can clobber — and `linked_child_ids` is the
 * parent's read gate on a child's attempts, so claiming it was an outright
 * privilege escalation (verified end-to-end in
 * scripts/check-parent-link-guard.mjs). These tests pin the payload.
 */
const mock = vi.hoisted(() => ({
  writes: [] as { verb: string; payload: Record<string, unknown> }[],
}));

vi.mock('../../lib/config', () => ({ getStorageMode: () => 'supabase' }));
vi.mock('../../lib/supabase', () => ({
  getSupabase: () => ({
    from: () => ({
      update: (payload: Record<string, unknown>) => ({
        eq: () => {
          mock.writes.push({ verb: 'update', payload });
          return Promise.resolve({ error: null, count: 1 });
        },
      }),
      insert: (payload: Record<string, unknown>) => {
        mock.writes.push({ verb: 'insert', payload });
        return Promise.resolve({ error: null });
      },
      upsert: (payload: Record<string, unknown>[]) => {
        mock.writes.push({ verb: 'upsert', payload: payload[0] });
        return Promise.resolve({ error: null });
      },
    }),
    auth: { getSession: async () => ({ data: { session: {} } }) },
  }),
}));

import { upsertCollection } from '../dataService';

beforeEach(() => {
  mock.writes = [];
});

describe('profile writes stay out of the approval API columns', () => {
  it('never sends the guarded affiliation columns', async () => {
    await upsertCollection('currentUser', [
      {
        id: 'stu-1',
        name: 'New Name',
        targetExam: 'NEET',
        // What the UI holds after "Dismiss" — the row still has the rejected
        // request, so sending this is exactly what the trigger refuses.
        sentInstitutionRequest: null,
        incomingInstitutionInvites: [],
      },
    ]);

    expect(mock.writes.length).toBeGreaterThan(0);
    for (const write of mock.writes) {
      expect(write.payload).not.toHaveProperty('sent_institution_request');
      expect(write.payload).not.toHaveProperty('incoming_institution_invites');
    }
  });

  /**
   * `linked_child_ids` is the ONLY gate between a parent account and a child's
   * scorecards (`attempt_select_parent` / `syllabus_select_parent`). The client
   * used to post it with every profile save, which meant the browser could
   * grant itself any student's SC-ID — verified as a live read of another
   * student's attempt on a real engine before migration 039 closed it.
   */
  it('never sends the parent-link columns either', async () => {
    await upsertCollection('currentUser', [
      {
        id: 'parent-1',
        name: 'Parent',
        linkedChildIds: ['SC-STU-2002'],
        sentChildRequests: [{ id: 'req_fake', childId: 'SC-STU-2002', status: 'pending' }],
        incomingChildRequests: [],
      },
    ]);

    expect(mock.writes.length).toBeGreaterThan(0);
    for (const write of mock.writes) {
      expect(write.payload).not.toHaveProperty('linked_child_ids');
      expect(write.payload).not.toHaveProperty('sent_child_requests');
      expect(write.payload).not.toHaveProperty('incoming_child_requests');
    }
  });

  it('still writes the fields the profile owns', async () => {
    await upsertCollection('currentUser', [
      { id: 'stu-1', name: 'New Name', targetExam: 'NEET', city: 'Kolkata' },
    ]);

    const payload = mock.writes[0]?.payload as Record<string, unknown>;
    expect(payload.name).toBe('New Name');
    expect(payload.target_exam).toBe('NEET');
    expect(payload.city).toBe('Kolkata');
  });
});

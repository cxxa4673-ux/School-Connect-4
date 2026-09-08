import { describe, it, expect } from 'vitest';
import {
  planLinkRequest,
  planLinkResponse,
  type LinkProfileRow,
} from '../../server/parentLink';

const parent = (over: Partial<LinkProfileRow> = {}): LinkProfileRow => ({
  id: 'parent-uid-1',
  name: 'Meera Sharma',
  role: 'parent',
  school_connect_id: 'SC-PAR-2201',
  sent_child_requests: [],
  incoming_child_requests: [],
  linked_child_ids: [],
  ...over,
});

const student = (over: Partial<LinkProfileRow> = {}): LinkProfileRow => ({
  id: 'student-uid-9',
  name: 'Aarav Sharma',
  role: 'student',
  school_connect_id: 'SC-STU-4821',
  sent_child_requests: [],
  incoming_child_requests: [],
  linked_child_ids: [],
  ...over,
});

describe('planLinkRequest', () => {
  it('creates matching sent + incoming entries with the same request id', () => {
    const res = planLinkRequest(parent(), student(), 'sc-stu-4821', '2026-09-08T00:00:00Z');
    expect(res.ok).toBe(true);
    const sent = (res.parentPatch?.sent_child_requests as { id: string; childId: string }[]) || [];
    const incoming = (res.childPatch?.incoming_child_requests as { id: string; parentId: string; parentSchoolConnectId?: string }[]) || [];
    expect(sent).toHaveLength(1);
    expect(incoming).toHaveLength(1);
    expect(sent[0].id).toBe(incoming[0].id);
    expect(sent[0].childId).toBe('SC-STU-4821');
    expect(incoming[0].parentId).toBe('parent-uid-1');
    expect(incoming[0].parentSchoolConnectId).toBe('SC-PAR-2201');
  });

  it('rejects an unknown child code', () => {
    const res = planLinkRequest(parent(), null, 'SC-STU-0000');
    expect(res.ok).toBe(false);
    expect(res.code).toBe('CHILD_NOT_FOUND');
  });

  it('rejects a non-student target', () => {
    const res = planLinkRequest(parent(), student({ role: 'teacher' }), 'SC-STU-4821');
    expect(res.ok).toBe(false);
    expect(res.code).toBe('NOT_A_STUDENT');
  });

  it('rejects self-linking', () => {
    const res = planLinkRequest(parent(), student(), 'SC-PAR-2201');
    expect(res.ok).toBe(false);
    expect(res.code).toBe('SELF_LINK');
  });

  it('rejects an already-linked child', () => {
    const res = planLinkRequest(parent({ linked_child_ids: ['SC-STU-4821'] }), student(), 'SC-STU-4821');
    expect(res.ok).toBe(false);
    expect(res.code).toBe('ALREADY_LINKED');
  });

  it('rejects a duplicate pending request', () => {
    const p = parent({ sent_child_requests: [{ id: 'req_old', childId: 'SC-STU-4821' }] });
    const res = planLinkRequest(p, student(), 'SC-STU-4821');
    expect(res.ok).toBe(false);
    expect(res.code).toBe('REQUEST_PENDING');
  });
});

describe('planLinkResponse', () => {
  const pending = {
    id: 'req_1',
    parentId: 'parent-uid-1',
    parentName: 'Meera Sharma',
    parentSchoolConnectId: 'SC-PAR-2201',
  };

  it('accept links BOTH directions and stamps the kept sent-entry', () => {
    const c = student({ incoming_child_requests: [pending] });
    const p = parent({ sent_child_requests: [{ id: 'req_1', childId: 'SC-STU-4821' }] });
    const res = planLinkResponse(c, p, 'req_1', true);
    expect(res.ok).toBe(true);
    expect(res.code).toBe('LINK_ACCEPTED');
    // Parent side: child code linked (this is what the mirror matches on).
    expect(res.parentPatch?.linked_child_ids).toEqual(['SC-STU-4821']);
    // The sent entry is KEPT as accepted + child name (code → name lookup).
    expect(res.parentPatch?.sent_child_requests).toEqual([
      {
        id: 'req_1',
        childId: 'SC-STU-4821',
        studentSchoolConnectId: 'SC-STU-4821',
        childName: 'Aarav Sharma',
        status: 'accepted',
      },
    ]);
    // Student side: parent code linked (typed as SC-IDs, never UIDs).
    expect(res.childPatch?.linked_child_ids).toEqual(['SC-PAR-2201']);
    expect(res.childPatch?.incoming_child_requests).toEqual([]);
  });

  it('accept is idempotent (no duplicate codes on re-accept)', () => {
    const c = student({ incoming_child_requests: [pending], linked_child_ids: ['SC-PAR-2201'] });
    const p = parent({ linked_child_ids: ['SC-STU-4821'] });
    const res = planLinkResponse(c, p, 'req_1', true);
    expect(res.parentPatch?.linked_child_ids).toEqual(['SC-STU-4821']);
    expect(res.childPatch?.linked_child_ids).toEqual(['SC-PAR-2201']);
  });

  it('reject clears the queues without linking', () => {
    const c = student({ incoming_child_requests: [pending] });
    const p = parent({ sent_child_requests: [{ id: 'req_1', childId: 'SC-STU-4821' }] });
    const res = planLinkResponse(c, p, 'req_1', false);
    expect(res.ok).toBe(true);
    expect(res.code).toBe('REQUEST_REJECTED');
    expect(res.childPatch?.incoming_child_requests).toEqual([]);
    expect(res.parentPatch?.sent_child_requests).toEqual([]);
    expect(res.parentPatch).not.toHaveProperty('linked_child_ids');
  });

  it('rejects an unknown request id', () => {
    const res = planLinkResponse(student(), parent(), 'req_missing', true);
    expect(res.ok).toBe(false);
    expect(res.code).toBe('REQUEST_NOT_FOUND');
  });
});

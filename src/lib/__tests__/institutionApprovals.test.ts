import { describe, expect, it } from 'vitest';
import { registerInstitutionLinks } from '../../server/institutionLinks';
import { DEFAULT_CLASS_CATALOG, DEFAULT_EXAM_CATALOG, mergeCatalogWithDefaults, deriveAvailableExams } from '../examCatalog';

function fixture() {
  const rows: Record<string, any[]> = {
    profiles: [
      { id: 'admin', name: 'Admin', role: 'institution_admin', institution_id: 'SC-INS-1234' },
      { id: 'admin2', name: 'Second admin', role: 'institution_admin', institution_id: 'SC-INS-1234' },
      { id: 'student', name: 'Kid', role: 'student', school_connect_id: 'SC-STU-1234', standard_class: 'Class 3', email: 'kid@example.com', incoming_institution_invites: [] },
      { id: 'outsider', role: 'institution_admin', institution_id: 'other' },
    ],
    institution_profile: [{ id: 'admin', school_connect_id: 'SC-INS-1234', name: 'School', batches: [{ id: 'b1', name: 'Class 3', studentCount: 0 }], enrolled_students: [], join_requests: [], pending_invites: [] }],
  };
  const db = {
    from(table: string) {
      let found = rows[table] || [];
      const q: any = { select: () => q, eq: (k: string, v: any) => { found = found.filter(r => r[k] === v); return q; }, limit: () => q,
        maybeSingle: async () => ({ data: structuredClone(found[0] || null) }),
        then: (resolve: any) => Promise.resolve({ data: structuredClone(found) }).then(resolve) };
      return q;
    },
    async rpc(_: string, { changes }: any) {
      for (const c of changes) Object.assign(rows[c.table].find(r => r.id === c.row.id), c.patch);
      return { error: null };
    },
  };
  const routes: Record<string, any> = {};
  registerInstitutionLinks({ post(path: string, ...handlers: any[]) { routes[path] = handlers.at(-1); } } as any, () => {}, () => {}, () => db as any);
  const call = async (action: string, uid: string, body: any = {}) => {
    let result: any;
    const res = { status() { return this; }, json(value: any) { result = value; return this; } };
    await routes[`/api/institution-link/${action}`]({ user: { id: uid }, body }, res);
    return result;
  };
  return { rows, call, student: rows.profiles[2], inst: rows.institution_profile[0] };
}
describe('approval-gated institution links', () => {
  it('validates existence before filing and returns the institution name', async () => {
    const f = fixture();
    expect((await f.call('lookup', 'student', { institutionCode: 'SC-INS-9999' })).ok).toBe(false);
    expect((await f.call('lookup', 'student', { institutionCode: 'SC-INS-1234' })).institutionName).toBe('School');
    expect(f.inst.join_requests).toHaveLength(0);
  });
  it('waits, masks email, hides missing exam and rejects a forged student snapshot', async () => {
    const f = fixture();
    const r = await f.call('request', 'student', { institutionCode: 'SC-INS-1234', snapshot: { studentName: 'Forgery', studentNote: 'x'.repeat(200) } });
    expect(r.ok).toBe(true); expect(f.student.institution_id).toBeUndefined();
    expect(r.request.studentName).toBe('Kid'); expect(r.request.studentMaskedEmail).toBe('k***@example.com');
    expect(r.request.studentTargetExam).toBeUndefined(); expect(r.request.studentNote).toHaveLength(140);
    expect((await f.call('respond', 'outsider', { requestId: r.request.id, accept: true })).ok).toBe(false);
  });
  it('allows another admin of the same institution to approve once', async () => {
    const f = fixture(); const r = await f.call('request', 'student', { institutionCode: 'SC-INS-1234' });
    expect((await f.call('respond', 'admin2', { requestId: r.request.id, accept: true, batchId: 'b1' })).ok).toBe(true);
    expect(f.student.institution_id).toBe('SC-INS-1234'); expect(f.inst.enrolled_students).toHaveLength(1);
    expect((await f.call('respond', 'admin', { requestId: r.request.id, accept: true })).ok).toBe(false);
  });
  it('cancel cleans both sides; rejection permits a fresh request', async () => {
    const f = fixture();
    await f.call('request', 'student', { institutionCode: 'SC-INS-1234' });
    expect((await f.call('cancel', 'student')).ok).toBe(true); expect(f.inst.join_requests).toHaveLength(0);
    const r = await f.call('request', 'student', { institutionCode: 'SC-INS-1234' });
    await f.call('respond', 'admin', { requestId: r.request.id, accept: false });
    expect(f.student.sent_institution_request.status).toBe('rejected');
    expect((await f.call('request', 'student', { institutionCode: 'SC-INS-1234' })).ok).toBe(true);
  });
  /**
   * `sent_institution_request` is a guarded column: the DB trigger
   * `guard_institution_affiliation` refuses ANY browser write that changes it.
   * So "Dismiss" on a declined request needed a server action — without one the
   * notice came back on the next reload, and the client profile (null) now
   * disagreed with the row (rejected request), which made every later profile
   * save fail with 'Use institution approval API'.
   */
  it('dismiss clears a declined notice, but never a pending request', async () => {
    const f = fixture();
    expect((await f.call('dismiss', 'student')).message).toBe('Nothing to dismiss.');

    const r = await f.call('request', 'student', { institutionCode: 'SC-INS-1234' });
    expect((await f.call('dismiss', 'student')).ok).toBe(false);
    expect(f.student.sent_institution_request.id).toBe(r.request.id);

    await f.call('respond', 'admin', { requestId: r.request.id, accept: false });
    expect(f.student.sent_institution_request.status).toBe('rejected');
    expect((await f.call('dismiss', 'admin')).ok).toBe(false);
    expect((await f.call('dismiss', 'student')).ok).toBe(true);
    expect(f.student.sent_institution_request).toBeNull();
  });

  it('invite waits for the student, and approval cancels a sent request', async () => {
    const f = fixture(); await f.call('request', 'student', { institutionCode: 'SC-INS-1234' });
    const r = await f.call('invite', 'admin', { studentCode: 'SC-STU-1234', invite: { batchId: 'b1' } });
    expect(f.inst.enrolled_students).toHaveLength(0); expect(f.student.institution_id).toBeUndefined();
    expect((await f.call('invite-respond', 'admin', { inviteId: r.request.id, accept: true })).ok).toBe(false);
    expect((await f.call('invite-respond', 'student', { inviteId: r.request.id, accept: true })).ok).toBe(true);
    expect(f.inst.join_requests).toHaveLength(0); expect(f.student.sent_institution_request).toBeNull();
    expect(f.inst.enrolled_students).toHaveLength(1);
  });
  it('withdraw and decline remove both invite copies; already linked blocks new requests', async () => {
    const f = fixture(); const payload = { studentCode: 'SC-STU-1234', invite: { batchId: 'b1' } };
    const a = await f.call('invite', 'admin', payload); await f.call('withdraw', 'admin', { inviteId: a.request.id });
    expect(f.student.incoming_institution_invites).toHaveLength(0);
    const b = await f.call('invite', 'admin', payload); await f.call('invite-respond', 'student', { inviteId: b.request.id, accept: false });
    expect(f.inst.pending_invites).toHaveLength(0);
    f.student.institution_id = 'another-school'; expect((await f.call('invite', 'admin', payload)).ok).toBe(false);
  });
});
describe('curated catalog compatibility', () => {
  it('has eight defaults including WBJEE, every class, and preserves custom and legacy exams', () => {
    expect(DEFAULT_EXAM_CATALOG).toHaveLength(16); expect(DEFAULT_EXAM_CATALOG).toContain('WBJEE'); expect(DEFAULT_CLASS_CATALOG).toContain('Class 1'); expect(DEFAULT_CLASS_CATALOG).toContain('Class 12');
    const merged = mergeCatalogWithDefaults(['CBSE Class 12', 'WBJEE', 'WBJEE'], DEFAULT_EXAM_CATALOG as string[]);
    expect(merged).toContain('CBSE Class 12'); expect(merged.filter(x => x === 'WBJEE')).toHaveLength(1);
    expect(deriveAvailableExams(merged, [{ examType: 'BITSAT' }], [])).toContain('BITSAT');
  });
});

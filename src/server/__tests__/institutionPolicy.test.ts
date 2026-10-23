import { describe, expect, it } from 'vitest';

import { decideDesignationChange, decideFacultyLink } from '../institutionPolicy';

const OWNER = 'owner-1';
const COORD = 'coord-1';
const FACULTY = 'faculty-1';
const STRANGER = 'stranger-1';
const CODE = 'SC-INS-1001';

const actor = (over: Partial<Parameters<typeof decideDesignationChange>[0]['actor']> = {}) => ({
  ownsInstitute: false,
  instituteCode: null,
  designation: null,
  ...over,
});

describe('changing a designation', () => {
  it('refuses a designation on a teacher or a student account', () => {
    const out = decideDesignationChange({
      callerId: OWNER,
      targetUid: FACULTY,
      targetRole: 'teacher',
      next: 'coordinator',
      actor: actor({ ownsInstitute: true, instituteCode: CODE }),
    });
    expect(out.ok).toBe(false);
    expect(out.ok === false && out.code).toBe('NOT_AN_INSTITUTE_ACCOUNT');
    expect(out.ok === false && out.status).toBe(400);
  });

  it('lets a principal take TEACHING power for themselves', () => {
    // A principal already runs the whole campus, so adding the teaching desk
    // is their own craft, not the institute's power.
    const out = decideDesignationChange({
      callerId: COORD,
      targetUid: COORD,
      targetRole: 'institution_admin',
      next: 'teacher',
      actor: actor({ designation: 'principal' }),
    });
    expect(out.ok).toBe(true);
  });

  it('never lets a coordinator take a teaching designation (it would also hand them the campus)', () => {
    // Every teaching designation (teacher / owner / director) also carries the
    // full campus C1-C6 — a coordinator holds C1-C3 — so this is refused.
    const out = decideDesignationChange({
      callerId: COORD,
      targetUid: COORD,
      targetRole: 'institution_admin',
      next: 'teacher',
      actor: actor({ designation: 'coordinator' }),
    });
    expect(out.ok).toBe(false);
    expect(out.ok === false && out.code).toBe('SELF_ESCALATION');
  });

  it('never lets a coordinator take CAMPUS power for themselves', () => {
    const out = decideDesignationChange({
      callerId: COORD,
      targetUid: COORD,
      targetRole: 'institution_admin',
      next: 'owner',
      actor: actor({ designation: 'coordinator' }),
    });
    expect(out.ok).toBe(false);
    expect(out.ok === false && out.code).toBe('SELF_ESCALATION');
  });

  it('never lets a coordinator reach the faculty roster (C4) for themselves', () => {
    // A coordinator holds C1-C3. A director holds C1-C6, so this would hand
    // them the faculty roster and the public listing.
    const out = decideDesignationChange({
      callerId: COORD,
      targetUid: COORD,
      targetRole: 'institution_admin',
      next: 'director',
      actor: actor({ designation: 'coordinator' }),
    });
    expect(out.ok).toBe(false);
    expect(out.ok === false && out.code).toBe('SELF_ESCALATION');
  });

  it('never lets an administrator reach the batches (C1) for themselves', () => {
    const out = decideDesignationChange({
      callerId: COORD,
      targetUid: COORD,
      targetRole: 'institution_admin',
      next: 'principal',
      actor: actor({ designation: 'administrator' }),
    });
    expect(out.ok).toBe(false);
    expect(out.ok === false && out.code).toBe('SELF_ESCALATION');
  });

  it('always allows a step down', () => {
    const out = decideDesignationChange({
      callerId: COORD,
      targetUid: COORD,
      targetRole: 'institution_admin',
      next: 'administrator',
      actor: actor({ designation: 'owner' }),
    });
    expect(out.ok).toBe(true);
  });

  it('reads a legacy row (no designation) as a principal, not as the owner', () => {
    // NULL = a principal (the pre-matrix behaviour). A principal already
    // holds every campus cap, so what it may NOT do is reach the teaching
    // desk for itself? No — teaching is the person's own craft and is free.
    // What matters here: the legacy row is NOT treated as the institute
    // owner, so somebody else may still not be re-designated by it.
    const out = decideDesignationChange({
      callerId: COORD,
      targetUid: FACULTY,
      targetRole: 'institution_admin',
      next: 'coordinator',
      actor: actor({ designation: null }),
    });
    expect(out.ok).toBe(false);
    expect(out.ok === false && out.code).toBe('NOT_INSTITUTION_OWNER');
  });

  it('lets the OWNER set any designation on themselves', () => {
    const out = decideDesignationChange({
      callerId: OWNER,
      targetUid: OWNER,
      targetRole: 'institution_admin',
      next: 'administrator',
      actor: actor({ ownsInstitute: true, instituteCode: CODE, designation: 'owner' }),
    });
    expect(out.ok).toBe(true);
  });

  it('stops somebody who does not run an institute from changing another person', () => {
    const out = decideDesignationChange({
      callerId: STRANGER,
      targetUid: FACULTY,
      targetRole: 'institution_admin',
      next: 'coordinator',
      actor: actor({ designation: 'principal' }),
    });
    expect(out.ok).toBe(false);
    expect(out.ok === false && out.code).toBe('NOT_INSTITUTION_OWNER');
  });

  it('stops the owner from touching somebody in ANOTHER institute', () => {
    const out = decideDesignationChange({
      callerId: OWNER,
      targetUid: FACULTY,
      targetRole: 'institution_admin',
      targetInstitutionCode: 'SC-INS-9999',
      next: 'coordinator',
      actor: actor({ ownsInstitute: true, instituteCode: CODE, designation: 'owner' }),
    });
    expect(out.ok).toBe(false);
    expect(out.ok === false && out.code).toBe('NOT_YOUR_INSTITUTE');
  });

  it('lets the owner set a designation for somebody inside their institute', () => {
    const out = decideDesignationChange({
      callerId: OWNER,
      targetUid: FACULTY,
      targetRole: 'institution_admin',
      targetInstitutionCode: CODE,
      next: 'coordinator',
      actor: actor({ ownsInstitute: true, instituteCode: CODE, designation: 'owner' }),
    });
    expect(out.ok).toBe(true);
  });
});

describe('adding a teacher to the faculty roster', () => {
  const base = {
    callerId: OWNER,
    ownsInstitute: true,
    instituteCode: CODE,
    teacherId: FACULTY,
    teacherRole: 'teacher',
    teacherInstitutionCode: null,
    teacherCode: 'SC-TCH-2002',
  };

  it('stops somebody who does not own an institute', () => {
    const out = decideFacultyLink({ ...base, ownsInstitute: false });
    expect(out.ok).toBe(false);
    expect(out.ok === false && out.code).toBe('NOT_INSTITUTION_OWNER');
  });

  it('says plainly when the ID belongs to nobody', () => {
    const out = decideFacultyLink({ ...base, teacherId: null });
    expect(out.ok).toBe(false);
    expect(out.ok === false && out.code).toBe('TEACHER_NOT_FOUND');
  });

  it('refuses a student account by name', () => {
    const out = decideFacultyLink({ ...base, teacherRole: 'student' });
    expect(out.ok).toBe(false);
    expect(out.ok === false && out.code).toBe('NOT_A_TEACHER');
    expect(out.ok === false && out.message).toContain('SC-TCH-2002');
  });

  it('refuses to add the owner to their own roster twice', () => {
    const out = decideFacultyLink({ ...base, teacherId: OWNER });
    expect(out.ok).toBe(false);
    expect(out.ok === false && out.code).toBe('IS_THE_OWNER');
  });

  it('refuses to steal a teacher from another institute', () => {
    const out = decideFacultyLink({ ...base, teacherInstitutionCode: 'SC-INS-9999' });
    expect(out.ok).toBe(false);
    expect(out.ok === false && out.code).toBe('ALREADY_LINKED');
  });

  it('lets the owner add a free teacher', () => {
    expect(decideFacultyLink(base).ok).toBe(true);
  });

  it('lets the owner re-add a teacher who is already on this roster', () => {
    expect(decideFacultyLink({ ...base, teacherInstitutionCode: CODE }).ok).toBe(true);
  });
});

/**
 * @vitest-environment jsdom
 *
 * DESIGNATIONS — the "one account, one place" model.
 *
 * WHAT THIS PINS
 * --------------
 * 1. THE MATRIX. A designation is the ONE answer to "what may this person do
 *    inside the institute". Every screen, action and profile field hangs off
 *    it, so a change here is a change everywhere.
 * 2. THE OWNER-TEACHER. The tuition owner is an institute admin whose
 *    designation makes them teach: campus AND teaching desk, one account.
 * 3. NO REGRESSION. An institute account with no designation (every legacy
 *    row) still runs the whole campus and still has NO teaching desk —
 *    exactly what it could do before this matrix existed.
 * 4. THE GATE. A designation that may not open a screen must not be offered
 *    that screen: a visible-but-dead entry is worse than an absent one.
 * 5. THE ESCALATION RULE. You may take teaching power for yourself; you may
 *    not take campus power you do not already hold.
 * 6. THE BATCH OWNERSHIP FIX. A batch records the teacher's School-Connect
 *    ID while the account is identified by its uid — comparing the two
 *    (the old code) made "My Batches" empty for everybody, owner included.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import type { UserProfile } from '../../types';

const state = vi.hoisted(() => ({
  isSidebarOpen: true,
  currentView: 'institution-portal' as string,
  currentUser: null as unknown as UserProfile,
  setCurrentView: vi.fn(),
  switchRole: vi.fn(),
  setIsSidebarOpen: vi.fn(),
  setIsProfileModalOpen: vi.fn(),
  bookmarks: [] as unknown[],
  dailyGoals: [] as unknown[],
  testAttempts: [] as unknown[],
  syllabus: [] as unknown[],
  marketplaceItems: [] as unknown[],
  channels: [] as unknown[],
  childMirror: {} as Record<string, unknown>,
  institution: {
    id: 'SC-INS-9001',
    name: 'Verma Classes',
    type: 'Tuition Center' as const,
    schoolConnectId: 'SC-INS-9001',
    logo: '',
    banner: '',
    city: 'Kota',
    contactEmail: 'office@vermaclasses.in',
    contactPhone: '',
    totalStudents: 12,
    totalTeachers: 1,
    establishedYear: 2021,
    batches: [],
    teachers: [],
  } as Record<string, unknown>,
  childDisplayName: 'Riya Verma',
  becomeInstituteFounder: vi.fn(async () => ({ ok: true, message: 'Verma Classes is set up.' })),
}));

vi.mock('../../context/AppContext', async (importActual) => {
  const actual = await importActual<typeof import('../../context/AppContext')>();
  return { ...actual, useApp: () => ({ ...state }) };
});

vi.mock('../../context/StudyContext', () => ({
  useStudy: () => ({
    dueCount: 0,
    mindMaps: [],
    incomingRequests: [],
    studyGroups: [],
    forumThreads: [],
  }),
}));

import { Sidebar } from '../../components/layout/Sidebar';
import {
  DESIGNATION_CAPS,
  DESIGNATION_LABELS,
  DESIGNATION_TITLES,
  DEFAULT_INSTITUTE_DESIGNATION,
  canSelfChangeDesignation,
  designationCaption,
  designationOf,
  designationTitle,
  hasCampusCap,
  hasTeachCap,
  isOwnerTeacher,
  profileFieldsFor,
  viewsForDesignation,
} from '../designations';
import { isViewAllowedForUser } from '../viewRoute';
import { batchBelongsToTeacher } from '../batchOwnership';

/* -------------------------------------------------------------------------- */
/* Fixtures                                                                    */
/* -------------------------------------------------------------------------- */

const admin = (designation?: string): UserProfile => ({
  id: 'u-admin',
  name: 'Ravi Verma',
  email: 'ravi@vermaclasses.in',
  role: 'institution_admin',
  accountType: 'institution',
  instituteDesignation: designation as UserProfile['instituteDesignation'],
  schoolConnectId: 'SC-INS-9001',
  institutionId: 'SC-INS-9001',
  institutionName: 'Verma Classes',
  avatar: '',
  createdAt: '2026-01-01T00:00:00.000Z',
});

const teacher: UserProfile = {
  id: 'u-teacher',
  name: 'Asha Menon',
  email: 'asha@example.com',
  role: 'teacher',
  accountType: 'independent',
  schoolConnectId: 'SC-TCH-4821',
  avatar: '',
  createdAt: '2026-01-01T00:00:00.000Z',
};

const student: UserProfile = { ...teacher, id: 'u-student', role: 'student' };

/* -------------------------------------------------------------------------- */
/* The matrix                                                                  */
/* -------------------------------------------------------------------------- */

describe('the designation matrix', () => {
  it('gives the owner-teacher the whole campus AND the teaching desk', () => {
    const owner = admin('teacher');
    expect(designationOf(owner)).toBe('teacher');
    expect(hasCampusCap(owner, 'C1')).toBe(true);
    expect(hasCampusCap(owner, 'C6')).toBe(true);
    expect(hasTeachCap(owner, 'T1')).toBe(true);
    expect(hasTeachCap(owner, 'T2')).toBe(true);
    expect(isOwnerTeacher(owner)).toBe(true);
  });

  it('gives a principal the campus but NO teaching desk', () => {
    const principal = admin('principal');
    expect(hasCampusCap(principal, 'C4')).toBe(true);
    expect(hasTeachCap(principal, 'T1')).toBe(false);
    expect(isOwnerTeacher(principal)).toBe(false);
  });

  it('narrower designations get narrower campus access', () => {
    const coordinator = admin('coordinator');
    expect(hasCampusCap(coordinator, 'C1')).toBe(true);
    expect(hasCampusCap(coordinator, 'C3')).toBe(true);
    expect(hasCampusCap(coordinator, 'C4')).toBe(false);
    expect(hasCampusCap(coordinator, 'C5')).toBe(false);

    const administrator = admin('administrator');
    expect(hasCampusCap(administrator, 'C1')).toBe(false);
    expect(hasCampusCap(administrator, 'C2')).toBe(true);
    expect(hasCampusCap(administrator, 'C3')).toBe(false);
  });

  it('never grants campus power to a teacher-role account', () => {
    expect(hasCampusCap(teacher, 'C1')).toBe(false);
    expect(hasTeachCap(teacher, 'T1')).toBe(false);
    expect(designationOf(teacher)).toBe('principal');
    expect(isOwnerTeacher(teacher)).toBe(false);
  });

  it('every designation in the matrix is a known key', () => {
    for (const d of Object.keys(DESIGNATION_CAPS)) {
      expect(DESIGNATION_LABELS[d as keyof typeof DESIGNATION_LABELS]).toBeTruthy();
      expect(designationOf(admin(d))).toBe(d);
    }
  });
});

describe('a legacy row with no designation', () => {
  it('keeps exactly what it could do before the matrix existed', () => {
    const legacy = admin(undefined);
    expect(designationOf(legacy)).toBe(DEFAULT_INSTITUTE_DESIGNATION);
    expect(designationOf(legacy)).toBe('principal');
    // The whole campus…
    for (const cap of ['C1', 'C2', 'C3', 'C4', 'C5', 'C6'] as const) {
      expect(hasCampusCap(legacy, cap)).toBe(true);
    }
    // …and no teaching desk, which is what an institute admin never had.
    for (const cap of ['T1', 'T2', 'T3', 'T4', 'T5'] as const) {
      expect(hasTeachCap(legacy, cap)).toBe(false);
    }
  });

  it('reads a junk designation as the default rather than crashing', () => {
    const junk = admin('supreme-leader');
    expect(designationOf(junk)).toBe('principal');
    expect(isOwnerTeacher(junk)).toBe(false);
  });
});

/* -------------------------------------------------------------------------- */
/* The gate                                                                    */
/* -------------------------------------------------------------------------- */

describe('the view gate follows the designation', () => {
  it('an owner-teacher opens BOTH portals', () => {
    const owner = admin('teacher');
    expect(isViewAllowedForUser(owner, 'institution-portal')).toBe(true);
    expect(isViewAllowedForUser(owner, 'institution-batches')).toBe(true);
    expect(isViewAllowedForUser(owner, 'institution-faculty')).toBe(true);
    expect(isViewAllowedForUser(owner, 'teacher-portal')).toBe(true);
    expect(isViewAllowedForUser(owner, 'teacher-create-test')).toBe(true);
  });

  it('a principal does NOT open the teaching desk', () => {
    const principal = admin('principal');
    expect(isViewAllowedForUser(principal, 'institution-portal')).toBe(true);
    expect(isViewAllowedForUser(principal, 'teacher-portal')).toBe(false);
    expect(isViewAllowedForUser(principal, 'teacher-create-test')).toBe(false);
  });

  it('a coordinator does not open the faculty roster or the public listing', () => {
    const coordinator = admin('coordinator');
    expect(isViewAllowedForUser(coordinator, 'institution-batches')).toBe(true);
    expect(isViewAllowedForUser(coordinator, 'institution-students')).toBe(true);
    expect(isViewAllowedForUser(coordinator, 'institution-faculty')).toBe(false);
    expect(isViewAllowedForUser(coordinator, 'institution-public-profile')).toBe(false);
    expect(isViewAllowedForUser(coordinator, 'institution-settings')).toBe(false);
  });

  it('a teacher reaches the teaching desk but never the campus console', () => {
    expect(isViewAllowedForUser(teacher, 'teacher-portal')).toBe(true);
    expect(isViewAllowedForUser(teacher, 'teacher-create-test')).toBe(true);
    expect(isViewAllowedForUser(teacher, 'institution-portal')).toBe(false);
    expect(isViewAllowedForUser(teacher, 'institution-batches')).toBe(false);
  });

  it('a student reaches neither', () => {
    expect(isViewAllowedForUser(student, 'teacher-portal')).toBe(false);
    expect(isViewAllowedForUser(student, 'institution-portal')).toBe(false);
  });

  it('the derived view list agrees with the gate', () => {
    for (const d of ['owner', 'teacher', 'director', 'principal', 'coordinator', 'administrator']) {
      const user = admin(d);
      for (const view of viewsForDesignation(user)) {
        expect(isViewAllowedForUser(user, view), `${d} must reach ${view}`).toBe(true);
      }
    }
  });
});

/* -------------------------------------------------------------------------- */
/* The escalation rule                                                         */
/* -------------------------------------------------------------------------- */

describe('the designation-change rule', () => {
  it('lets you take teaching power for yourself', () => {
    expect(canSelfChangeDesignation(admin('principal'), 'teacher')).toBe(true);
    expect(canSelfChangeDesignation(admin('principal'), 'owner')).toBe(true);
  });

  it('never lets you take campus power you do not hold', () => {
    expect(canSelfChangeDesignation(admin('coordinator'), 'owner')).toBe(false);
    expect(canSelfChangeDesignation(admin('coordinator'), 'teacher')).toBe(false);
    expect(canSelfChangeDesignation(admin('administrator'), 'coordinator')).toBe(false);
  });

  it('always allows a step down', () => {
    expect(canSelfChangeDesignation(admin('owner'), 'coordinator')).toBe(true);
    expect(canSelfChangeDesignation(admin('coordinator'), 'administrator')).toBe(true);
  });

  it('is closed to anybody who does not run an institute', () => {
    expect(canSelfChangeDesignation(teacher, 'owner')).toBe(false);
    expect(canSelfChangeDesignation(student, 'owner')).toBe(false);
    expect(canSelfChangeDesignation(null, 'owner')).toBe(false);
  });
});

/* -------------------------------------------------------------------------- */
/* The profile shape                                                           */
/* -------------------------------------------------------------------------- */

describe('the profile follows the designation', () => {
  it('asks a principal for no subject', () => {
    const fields = profileFieldsFor(admin('principal'));
    expect(fields).toContain('name');
    expect(fields).toContain('qualifications');
    expect(fields).not.toContain('subject');
    expect(fields).not.toContain('subjects');
  });

  it('asks an owner-teacher for their subject and experience', () => {
    const fields = profileFieldsFor(admin('teacher'));
    expect(fields).toContain('subject');
    expect(fields).toContain('subjects');
    expect(fields).toContain('experience');
    expect(fields).toContain('availability');
  });

  it('keeps a faculty member a teaching profile', () => {
    const fields = profileFieldsFor(teacher);
    expect(fields).toContain('subject');
    expect(fields).toContain('experience');
  });

  it('describes what the designation is in one line', () => {
    expect(designationCaption(admin('teacher'))).toMatch(/teach here/i);
    expect(designationCaption(admin('principal'))).toMatch(/run the campus/i);
    expect(designationCaption(teacher)).toBe('');
  });
});

/* -------------------------------------------------------------------------- */
/* The batch ownership fix                                                    */
/* -------------------------------------------------------------------------- */

describe('who teaches a batch', () => {
  it('matches the School-Connect ID the roster stores', () => {
    const owner = admin('teacher');
    expect(batchBelongsToTeacher({ teacherId: 'SC-INS-9001' }, owner)).toBe(true);
  });

  it('matches the account uid written by older rows', () => {
    const owner = admin('teacher');
    expect(batchBelongsToTeacher({ teacherId: 'u-admin' }, owner)).toBe(true);
  });

  it('does not match somebody else\'s batch', () => {
    expect(batchBelongsToTeacher({ teacherId: 'SC-TCH-4821' }, admin('teacher'))).toBe(false);
    expect(batchBelongsToTeacher({ teacherId: '' }, admin('teacher'))).toBe(false);
    expect(batchBelongsToTeacher(null, admin('teacher'))).toBe(false);
  });
});

/* -------------------------------------------------------------------------- */
/* The sidebar                                                                 */
/* -------------------------------------------------------------------------- */

describe('the sidebar offers only what the designation may open', () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
  });
  afterEach(cleanup);

  const requestedViews = (user: UserProfile): string[] => {
    state.currentUser = user;
    state.currentView = 'institution-portal';
    state.setCurrentView = vi.fn();
    const { container } = render(<Sidebar />);
    const aside = container.querySelector('aside#core-navigation-sidebar');
    if (!aside) throw new Error('sidebar did not render');
    for (const b of Array.from(aside.querySelectorAll('button'))) fireEvent.click(b);
    return Array.from(new Set(state.setCurrentView.mock.calls.map((c) => String(c[0]))));
  };

  it('never offers a view the account may not open', () => {
    for (const d of ['owner', 'teacher', 'director', 'principal', 'coordinator', 'administrator']) {
      const user = admin(d);
      const requested = requestedViews(user);
      expect(requested.length).toBeGreaterThan(0);
      const denied = requested.filter((v) => !isViewAllowedForUser(user, v as never));
      expect(denied, `${d} sidebar offers ${denied.join(', ')} but the gate denies them`).toEqual([]);
    }
  });

  it('gives an owner-teacher the teaching desk group', () => {
    state.currentUser = admin('teacher');
    const { container } = render(<Sidebar />);
    const headings = Array.from(container.querySelectorAll('h2')).map((h) => h.textContent || '');
    expect(headings.some((h) => h.includes('Teaching Desk'))).toBe(true);
  });

  it('does NOT give a principal a teaching desk group', () => {
    state.currentUser = admin('principal');
    const { container } = render(<Sidebar />);
    const headings = Array.from(container.querySelectorAll('h2')).map((h) => h.textContent || '');
    expect(headings.some((h) => h.includes('Teaching Desk'))).toBe(false);
  });

  it('does NOT offer a coordinator the faculty roster or the public listing', () => {
    const requested = requestedViews(admin('coordinator'));
    expect(requested).not.toContain('institution-faculty');
    expect(requested).not.toContain('institution-public-profile');
  });
});

describe('the title on a profile follows the designation', () => {
  /**
   * A designation says what a person may DO; the title is the word on their
   * profile. They are the same six things, so the title is DERIVED — a form
   * that offered both as free choices produced accounts that answered two
   * different questions at once ("Coordinator by role, Director by title"),
   * and only the role had any power behind it.
   */
  it('gives every designation exactly one title', () => {
    const titles = Object.values(DESIGNATION_TITLES);
    expect(new Set(titles).size).toBe(titles.length);
    expect(titles.length).toBe(Object.keys(DESIGNATION_CAPS).length);
  });

  it('maps each designation to its title', () => {
    expect(designationTitle('owner')).toBe('Owner');
    expect(designationTitle('teacher')).toBe('Teacher');
    expect(designationTitle('director')).toBe('Director');
    expect(designationTitle('principal')).toBe('Principal');
    expect(designationTitle('coordinator')).toBe('Coordinator');
    expect(designationTitle('administrator')).toBe('Administrator');
  });

  it('reads a missing designation as the legacy principal', () => {
    expect(designationTitle(null)).toBe('Principal');
    expect(designationTitle(undefined)).toBe('Principal');
    expect(designationTitle('nonsense' as never)).toBe('Principal');
  });
});

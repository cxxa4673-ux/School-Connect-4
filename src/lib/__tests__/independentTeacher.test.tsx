/**
 * @vitest-environment jsdom
 *
 * The "Independent Teacher" — the account that teaches AND runs the place.
 *
 * WHAT THIS PINS
 * --------------
 * 1. The founder flag is the ONLY thing that opens the teaching desk. A
 *    plain institution admin must NOT reach it, and a teacher must NOT reach
 *    the campus console: the role map is unchanged, and one capability adds
 *    the teaching screens for that one account.
 * 2. The sidebar a founder sees must not contain a single dead entry — every
 *    row it offers has to be a view that user may actually open (the guard
 *    silently bounces a denied view, which reads as a broken button).
 * 3. The "Start your own institute" card belongs to an INDEPENDENT teacher
 *    only — a founder already owns an institute, and an attached faculty
 *    member must not be offered the upgrade.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { UserProfile } from '../../types';

const state = vi.hoisted(() => ({
  isSidebarOpen: true,
  currentView: 'institution-portal' as string,
  currentUser: null as unknown as UserProfile,
  setCurrentView: vi.fn(),
  switchRole: vi.fn(),
  setIsSidebarOpen: vi.fn(),
  setIsProfileModalOpen: vi.fn(),
  bookmarks: [] as any[],
  dailyGoals: [] as any[],
  testAttempts: [] as any[],
  syllabus: [] as any[],
  marketplaceItems: [] as any[],
  channels: [] as any[],
  childMirror: {} as Record<string, any>,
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
  } as any,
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
import { BecomeFounderCard } from '../../components/dashboard/BecomeFounderCard';
import {
  isTeacherFounder,
  isIndependentTeacher,
  instituteRoleOf,
} from '../../lib/independentTeacher';
import { isViewAllowedForUser, TEACHER_OWNER_VIEWS } from '../../lib/viewRoute';

const founder: UserProfile = {
  id: 'u-founder',
  name: 'Ravi Verma',
  email: 'ravi@vermaclasses.in',
  role: 'institution_admin',
  accountType: 'institution',
  institutionRole: 'teacher',
  schoolConnectId: 'SC-INS-9001',
  institutionId: 'SC-INS-9001',
  institutionName: 'Verma Classes',
  avatar: '',
  createdAt: '2026-01-01T00:00:00.000Z',
};

const plainAdmin: UserProfile = { ...founder, id: 'u-admin', institutionRole: undefined };

const independentTeacher: UserProfile = {
  id: 'u-teacher',
  name: 'Asha Menon',
  email: 'asha@example.com',
  role: 'teacher',
  accountType: 'independent',
  schoolConnectId: 'SC-TCH-4821',
  avatar: '',
  createdAt: '2026-01-01T00:00:00.000Z',
};

describe('the founder flag — who is a founder', () => {
  it('is an institute account that also teaches', () => {
    expect(isTeacherFounder(founder)).toBe(true);
    // A plain admin (no flag — every legacy row) is NOT a founder.
    expect(isTeacherFounder(plainAdmin)).toBe(false);
    // A teacher is not a founder until they own an institute.
    expect(isTeacherFounder(independentTeacher)).toBe(false);
    expect(isTeacherFounder(null)).toBe(false);
  });

  it('a legacy row with no flag still reads as a plain admin', () => {
    expect(instituteRoleOf(plainAdmin)).toBe('admin');
    expect(instituteRoleOf(founder)).toBe('teacher');
  });

  it('an independent teacher is a teacher with no institute', () => {
    expect(isIndependentTeacher(independentTeacher)).toBe(true);
    expect(isIndependentTeacher(founder)).toBe(false);
    expect(isIndependentTeacher({ role: 'teacher', accountType: 'institution' })).toBe(false);
    expect(isIndependentTeacher({ role: 'teacher', accountType: 'independent', institutionId: 'SC-INS-9001' })).toBe(false);
  });
});

describe('the view gate — a founder opens both portals, a plain admin does not', () => {
  it('a founder may open the teaching desk', () => {
    for (const view of TEACHER_OWNER_VIEWS) {
      expect(isViewAllowedForUser(founder, view), `founder must reach ${view}`).toBe(true);
    }
    expect(isViewAllowedForUser(founder, 'teacher-portal')).toBe(true);
    expect(isViewAllowedForUser(founder, 'teacher-create-test')).toBe(true);
  });

  it('a plain institution admin may NOT open the teaching desk', () => {
    for (const view of TEACHER_OWNER_VIEWS) {
      expect(isViewAllowedForUser(plainAdmin, view), `plain admin must not reach ${view}`).toBe(false);
    }
  });

  it('a teacher may NOT open the campus console (the fence is unchanged)', () => {
    expect(isViewAllowedForUser(independentTeacher, 'institution-portal')).toBe(false);
    expect(isViewAllowedForUser(independentTeacher, 'institution-settings')).toBe(false);
    // …and a founder still may, because that IS their campus.
    expect(isViewAllowedForUser(founder, 'institution-portal')).toBe(true);
    expect(isViewAllowedForUser(founder, 'institution-settings')).toBe(true);
  });

  it('a student still cannot reach either portal', () => {
    const student: UserProfile = { ...independentTeacher, role: 'student', accountType: 'independent' };
    expect(isViewAllowedForUser(student, 'teacher-portal')).toBe(false);
    expect(isViewAllowedForUser(student, 'institution-portal')).toBe(false);
  });
});

describe('the founder sidebar — two groups, no dead entries', () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
  });
  afterEach(cleanup);

  const viewsRequested = (user: UserProfile): string[] => {
    state.currentUser = user;
    state.currentView = 'institution-portal';
    state.setCurrentView = vi.fn();
    const { container } = render(<Sidebar />);
    const aside = container.querySelector('aside#core-navigation-sidebar');
    if (!aside) throw new Error('sidebar did not render');
    for (const b of Array.from(aside.querySelectorAll('button'))) fireEvent.click(b);
    return Array.from(new Set(state.setCurrentView.mock.calls.map((c) => String(c[0]))));
  };

  it('shows the founder a Teaching Desk group next to the campus one', () => {
    state.currentUser = founder;
    const { container } = render(<Sidebar />);
    const headings = Array.from(container.querySelectorAll('h2')).map((h) => h.textContent || '');
    expect(headings.some((h) => h.includes('Institutional Command'))).toBe(true);
    expect(headings.some((h) => h.includes('Teaching Desk'))).toBe(true);
  });

  it('does NOT show a plain admin a Teaching Desk group', () => {
    state.currentUser = plainAdmin;
    const { container } = render(<Sidebar />);
    const headings = Array.from(container.querySelectorAll('h2')).map((h) => h.textContent || '');
    expect(headings.some((h) => h.includes('Teaching Desk'))).toBe(false);
  });

  it('every entry the founder sidebar offers is a view that user may open', () => {
    const requested = viewsRequested(founder);
    expect(requested.length).toBeGreaterThan(0);
    const denied = requested.filter((v) => !isViewAllowedForUser(founder, v as never));
    expect(
      denied,
      `the founder sidebar offers ${denied.join(', ')} but the guard denies them — clicking those bounces home and looks like a dead button`
    ).toEqual([]);
    // The teaching desk is genuinely reachable from the rail.
    expect(requested).toContain('teacher-portal');
  });
});

describe('the "Start your own institute" card', () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
  });
  afterEach(cleanup);

  it('is offered to an independent teacher', () => {
    state.currentUser = independentTeacher;
    render(<BecomeFounderCard />);
    expect(screen.getByText(/Aap apna institute khud chalate hain/)).toBeTruthy();
  });

  it('is NOT offered to a founder (they already run an institute)', () => {
    state.currentUser = founder;
    const { container } = render(<BecomeFounderCard />);
    expect(container.textContent || '').not.toContain('Aap apna institute khud chalate hain');
  });

  it('is NOT offered to a plain admin', () => {
    state.currentUser = plainAdmin;
    const { container } = render(<BecomeFounderCard />);
    expect(container.textContent || '').not.toContain('Aap apna institute khud chalate hain');
  });

  it('sends the institute basics when the teacher confirms', async () => {
    state.currentUser = independentTeacher;
    render(<BecomeFounderCard />);
    fireEvent.click(screen.getByRole('button', { name: /Set up my institute/ }));
    fireEvent.change(screen.getByLabelText('Institute name'), { target: { value: 'Verma Classes' } });
    fireEvent.change(screen.getByLabelText(/City/), { target: { value: 'Kota' } });
    fireEvent.click(screen.getByRole('button', { name: /Create my institute/ }));
    await waitFor(() =>
      expect(state.becomeInstituteFounder).toHaveBeenCalledWith({
        name: 'Verma Classes',
        type: 'Coaching Institute',
        city: 'Kota',
      })
    );
  });
});

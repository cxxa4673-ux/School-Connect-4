/**
 * @vitest-environment jsdom
 *
 * INVARIANT: every view the Sidebar offers a role must be a view that role is
 * allowed to open.
 *
 * Why this test exists
 * --------------------
 * `setCurrentView` is guarded: `VIEW_ROLES[role]` is an allowlist, and a denied
 * view is silently redirected to `ROLE_HOME[role]`. That guard is correct — it is
 * what stops `/?view=institution-settings` handing a teacher the admin portal.
 *
 * But the allowlist and the Sidebar's nav lists are maintained in two different
 * files, and nothing tied them together. When the allowlist was tightened to
 * per-role lists, `ai-tools` and `study-groups` were dropped for teacher, parent
 * and institution_admin even though `teacherMenuItems`, `parentMenuItems` and
 * `institutionMenuItems` still render those entries. The result was invisible to
 * every existing test and to TypeScript: a teacher saw "AI Tools" and "Study
 * Groups" in their sidebar, clicked, and **nothing happened at all** — the guard
 * bounced them straight back to the Faculty Portal with no message. A dead button
 * is worse than a hidden one, because the UI keeps promising a screen that can
 * never open.
 *
 * So this test drives the real Sidebar and the real allowlist together: for each
 * role it clicks every button the sidebar renders, records the views those clicks
 * request, and fails if the guard would deny any of them. Adding a nav entry
 * without widening the allowlist now breaks the build instead of shipping a dead
 * button.
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import type { UserProfile, UserRole } from '../../types';

const state = vi.hoisted(() => ({
  isSidebarOpen: true,
  currentView: 'dashboard' as string,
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
  // The parent branch reads Object.values(childMirror) to total the linked
  // children's attempts (Sidebar.tsx:50), so this must exist for the parent role.
  childMirror: {} as Record<string, any>,
  // Sidebar reads institution.totalStudents / totalTeachers, so this cannot be null.
  institution: {
    id: 'none',
    name: '',
    type: 'School' as const,
    schoolConnectId: '',
    logo: '',
    banner: '',
    city: '',
    contactEmail: '',
    contactPhone: '',
    totalStudents: 0,
    totalTeachers: 0,
    establishedYear: 2026,
    batches: [],
    teachers: [],
  } as any,
  childDisplayName: 'Riya Verma',
}));

// Only `useApp` is stubbed. `importActual` keeps VIEW_ROLES and
// isViewAllowedForRole REAL — the whole point is to test the genuine allowlist
// against the genuine navigation, not a copy of either.
vi.mock('../../context/AppContext', async (importActual) => {
  const actual = await importActual<typeof import('../../context/AppContext')>();
  return { ...actual, useApp: () => ({ ...state }) };
});

// Sidebar reads study-layer badges (due cards, maps, requests, groups, threads).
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
import { isViewAllowedForRole, ROLE_HOME } from '../../context/AppContext';

const ROLES: UserRole[] = ['student', 'parent', 'teacher', 'institution_admin'];

const baseUser: UserProfile = {
  id: 'u1',
  name: 'Riya Verma',
  email: 'riya@gmail.com',
  role: 'student',
  accountType: 'independent',
  schoolConnectId: 'SC-STU-4821',
  avatar: 'https://example.com/a.png',
  createdAt: '2026-01-01T00:00:00.000Z',
};

/**
 * Click every button the sidebar renders for `role` and return the distinct views
 * those clicks asked for. Non-nav buttons (profile, logout, close) simply never
 * call setCurrentView, so they contribute nothing.
 */
function viewsRequestedBySidebar(role: UserRole): string[] {
  state.currentUser = { ...baseUser, role } as UserProfile;
  state.currentView = ROLE_HOME[role];
  state.setCurrentView = vi.fn();

  const { container } = render(<Sidebar />);
  const aside = container.querySelector('aside#core-navigation-sidebar');
  if (!aside) throw new Error(`sidebar <aside> did not render for role "${role}"`);

  const buttons = Array.from(aside.querySelectorAll('button'));
  expect(buttons.length, `role "${role}" should have nav buttons`).toBeGreaterThan(0);
  for (const b of buttons) fireEvent.click(b);

  const requested = state.setCurrentView.mock.calls.map((c) => String(c[0]));
  return Array.from(new Set(requested));
}

describe('every sidebar entry is a view its role may actually open', () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it.each(ROLES)('%s: no sidebar entry is denied by the view allowlist', (role) => {
    const requested = viewsRequestedBySidebar(role);

    // A vacuous pass would be worse than no test: if nothing was requested the
    // sidebar rendered no working navigation at all.
    expect(requested.length, `${role} sidebar requested no views`).toBeGreaterThan(0);

    const denied = requested.filter((v) => !isViewAllowedForRole(v as never, role));
    expect(
      denied,
      `${role} sidebar offers ${denied.join(', ')} but VIEW_ROLES denies them — ` +
        `clicking those entries silently bounces to ${ROLE_HOME[role]} and looks like a dead button`
    ).toEqual([]);
  });

  it('the tools the sidebar shares across roles are allowed for all of them', () => {
    // ai-tools is offered by all four nav lists; study-groups by student, parent
    // and teacher. Pin them explicitly so a future edit to SHARED_TOOLS cannot
    // quietly re-break one role while the per-role test above still passes for
    // the others.
    for (const role of ROLES) {
      expect(isViewAllowedForRole('ai-tools' as never, role), `${role} must reach AI Tools`).toBe(true);
    }
    for (const role of ['student', 'parent', 'teacher'] as UserRole[]) {
      expect(
        isViewAllowedForRole('study-groups' as never, role),
        `${role} must reach Study Groups`
      ).toBe(true);
    }
  });

  it('the guard still fences every cross-role portal (the fix must not widen those)', () => {
    // Widening the allowlist to match the sidebar must not undo the reason the
    // allowlist exists: a role may never reach another role's portal.
    const portals: Record<UserRole, string[]> = {
      student: [],
      parent: ['parent-mirror', 'parent-reports', 'parent-link', 'parent-tests'],
      teacher: [
        'teacher-portal', 'teacher-batches', 'teacher-create-question',
        'teacher-create-test', 'teacher-doubts', 'teacher-marketplace',
      ],
      institution_admin: [
        'institution-portal', 'institution-batches', 'institution-students',
        'institution-faculty', 'institution-tests', 'institution-settings', 'institution-payments',
      ],
    };
    for (const owner of ROLES) {
      for (const view of portals[owner]) {
        for (const other of ROLES) {
          if (other === owner) continue;
          expect(
            isViewAllowedForRole(view as never, other),
            `${other} must NOT reach ${owner}'s ${view}`
          ).toBe(false);
        }
      }
    }
  });
});

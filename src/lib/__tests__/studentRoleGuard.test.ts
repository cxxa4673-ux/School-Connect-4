/**
 * QA-STU-01 (2026-09-14 student sweep) — regression guard.
 *
 * The bug: `?view=` was trusted as soon as it named a REAL view, so a student
 * typing `/?view=teacher-create-question` got the faculty question composer
 * (with an enabled "Publish to Question Bank") and `?view=institution-students`
 * got the admin roster panel. Nothing between the address bar and the render
 * switch ever compared the view to `currentUser.role`.
 *
 * The rule this pins: views are owned by roles, and the list must cover every
 * view — an unowned view is unreachable rather than public by accident.
 */
import { describe, it, expect } from 'vitest';
import {
  ALL_APP_VIEWS,
  VIEW_ROLES,
  VIEWS_WITH_AN_OWNER,
  canAccessView,
  canRoleView,
  homeViewForRole,
  isViewAllowedForRole,
} from '../viewRoute';

const FOREIGN_TO_STUDENT = [
  'teacher-portal',
  'teacher-batches',
  'teacher-create-question',
  'teacher-create-test',
  'teacher-doubts',
  'teacher-marketplace',
  'institution-portal',
  'institution-batches',
  'institution-students',
  'institution-faculty',
  'institution-tests',
  'institution-settings',
  'parent-mirror',
  'parent-reports',
  'parent-link',
  'parent-tests',
] as const;

describe('canRoleView — who may render what', () => {
  it('refuses every other role’s portal for a student', () => {
    for (const view of FOREIGN_TO_STUDENT) {
      expect(canRoleView('student', view), `student must not open ${view}`).toBe(false);
    }
  });

  it('still allows the views the student portal links to', () => {
    for (const view of ['dashboard', 'pyq', 'test-series', 'cbt-engine', 'doubt-chat', 'forum', 'ai-tools', 'tos', 'privacy'] as const) {
      expect(canRoleView('student', view), `student should open ${view}`).toBe(true);
    }
  });

  it('refuses the student practice views for a parent, and vice-versa lets parents their own mirror', () => {
    expect(canRoleView('parent', 'dashboard')).toBe(false);
    expect(canRoleView('parent', 'teacher-create-test')).toBe(false);
    expect(canRoleView('parent', 'parent-mirror')).toBe(true);
    // A parent keeps the mirror-linked screens: the child tracker, the shared
    // chat surfaces and their own test views. The student practice tools and the
    // live CBT engine stay student-side.
    for (const view of ['doubt-chat', 'chat', 'forum', 'syllabus', 'test-series', 'history', 'test-result'] as const) {
      expect(canRoleView('parent', view), `parent should open ${view}`).toBe(true);
    }
    expect(canRoleView('parent', 'cbt-live'), 'a parent must not sit in the live exam engine').toBe(false);
    // Study (merged repo) aur Book Store student-side hain — parent ko nahi.
    expect(canRoleView('parent', 'study')).toBe(false);
    expect(canRoleView('parent', 'book-store')).toBe(false);
  });

  it('keeps the links each portal actually renders reachable for its own role', () => {
    // Admins live on the independent side: PYQ + scorecards yes, the school's
    // Classroom Tests no (teachers author and schedule those now).
    expect(canRoleView('institution_admin', 'history')).toBe(true);
    expect(canRoleView('institution_admin', 'pyq')).toBe(true);
    expect(canRoleView('institution_admin', 'test-series')).toBe(false);
    expect(canRoleView('institution_admin', 'institution-settings')).toBe(true);
    expect(canRoleView('institution_admin', 'study')).toBe(false);
    expect(canRoleView('institution_admin', 'book-store')).toBe(true);
    // A teacher answering a doubt opens the test screens.
    expect(canRoleView('teacher', 'teacher-doubts')).toBe(true);
    expect(canRoleView('teacher', 'history')).toBe(true);
    expect(canRoleView('teacher', 'institution-students')).toBe(false);
  });

  it('refuses unknown roles and null views instead of defaulting open', () => {
    expect(canRoleView(undefined, 'teacher-create-test')).toBe(false);
    expect(canRoleView(null, 'dashboard')).toBe(false);
    expect(canRoleView('student', null)).toBe(false);
    expect(canRoleView('nonsense' as never, 'dashboard')).toBe(false);
  });
});

describe('VIEW_ROLES covers the runtime view list', () => {
  it('every AppView is owned by at least one role (add it, do not orphan it)', () => {
    const orphans = (ALL_APP_VIEWS as readonly string[]).filter((v) => !(VIEWS_WITH_AN_OWNER as readonly string[]).includes(v));
    expect(orphans, `views with no owner in VIEW_ROLES: ${orphans.join(', ')}`).toEqual([]);
  });

  it('no role is granted a view that does not exist', () => {
    const known = new Set<string>(ALL_APP_VIEWS);
    for (const [role, views] of Object.entries(VIEW_ROLES)) {
      for (const v of views as readonly string[]) expect(known.has(v), `${role} grants unknown view ${v}`).toBe(true);
    }
  });

  it('each role’s home view belongs to that role', () => {
    for (const role of ['student', 'parent', 'teacher', 'institution_admin'] as const) {
      expect(canRoleView(role, homeViewForRole(role)), `${role} must be able to open its own home`).toBe(true);
      // The three spellings in the tree must be ONE rule, or the drift that this
      // consolidation removed comes back.
      expect(canAccessView(role, homeViewForRole(role)), `${role} disagrees between predicates`).toBe(true);
      expect(isViewAllowedForRole(homeViewForRole(role), role)).toBe(true);
    }
  });
});

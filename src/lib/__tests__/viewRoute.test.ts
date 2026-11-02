/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach } from 'vitest';
import {
  ALL_APP_VIEWS,
  VIEW_PARAM,
  canUserAccessView,
  isAppView,
  viewFromUrl,
  syncViewToUrl,
} from '../viewRoute';

/** jsdom gives every test the same window, so reset the address bar by hand. */
function goto(url: string) {
  window.history.replaceState(null, '', url);
}

describe('isAppView', () => {
  it('accepts every view in the union', () => {
    for (const v of ALL_APP_VIEWS) expect(isAppView(v)).toBe(true);
  });

  it('rejects arbitrary user input rather than trusting it', () => {
    for (const bad of ['', 'nope', 'DASHBOARD', '__proto__', 'constructor', '../../etc']) {
      expect(isAppView(bad)).toBe(false);
    }
  });

  it('rejects null and undefined', () => {
    expect(isAppView(null)).toBe(false);
    expect(isAppView(undefined)).toBe(false);
  });
});

describe('viewFromUrl', () => {
  beforeEach(() => goto('/'));

  it('returns null when the param is absent', () => {
    goto('/');
    expect(viewFromUrl()).toBeNull();
  });

  it('returns null for an unknown view instead of setting garbage state', () => {
    goto(`/?${VIEW_PARAM}=not-a-real-view`);
    expect(viewFromUrl()).toBeNull();
  });

  it('reads a valid view', () => {
    goto(`/?${VIEW_PARAM}=syllabus`);
    expect(viewFromUrl()).toBe('syllabus');
  });

  it('survives other query params being present', () => {
    goto(`/?utm=abc&${VIEW_PARAM}=bookmarks&x=1`);
    expect(viewFromUrl()).toBe('bookmarks');
  });
});

describe('syncViewToUrl', () => {
  beforeEach(() => goto('/'));

  it('is a no-op when the URL already names that view', () => {
    goto(`/?${VIEW_PARAM}=study`);
    expect(syncViewToUrl('study', { replace: false })).toBe(false);
  });

  it('pushes a new history entry for user-driven navigation', () => {
    const before = window.history.length;
    expect(syncViewToUrl('study', { replace: false })).toBe(true);
    expect(window.location.search).toBe(`?${VIEW_PARAM}=study`);
    // A pushed entry is what makes the Back button step back a screen.
    expect(window.history.length).toBeGreaterThan(before);
  });

  it('replaces instead of pushing on the first sync', () => {
    const before = window.history.length;
    expect(syncViewToUrl('dashboard', { replace: true })).toBe(true);
    expect(window.history.length).toBe(before);
  });

  it('preserves unrelated query params and the hash', () => {
    goto('/?utm=abc#access_token=xyz');
    syncViewToUrl('revise', { replace: false });
    const url = new URL(window.location.href);
    expect(url.searchParams.get('utm')).toBe('abc');
    expect(url.searchParams.get(VIEW_PARAM)).toBe('revise');
    expect(url.hash).toBe('#access_token=xyz');
  });

  it('lets Back walk the screens in reverse', async () => {
    // The sequence a user actually performs: dashboard -> study -> bookmarks,
    // then two presses of Back.
    syncViewToUrl('dashboard', { replace: true }); // initial load, no entry added
    syncViewToUrl('study', { replace: false });
    syncViewToUrl('bookmarks', { replace: false });
    expect(viewFromUrl()).toBe('bookmarks');

    // Strict: reject rather than silently resolve if popstate never fires, so a
    // broken back-navigation cannot pass this test by timing out.
    const nextPop = () =>
      new Promise<void>((resolve, reject) => {
        const t = setTimeout(() => reject(new Error('popstate never fired')), 2000);
        window.addEventListener(
          'popstate',
          () => {
            clearTimeout(t);
            resolve();
          },
          { once: true }
        );
      });

    window.history.back();
    await nextPop();
    expect(viewFromUrl()).toBe('study');

    window.history.back();
    await nextPop();
    expect(viewFromUrl()).toBe('dashboard');
  });
});

describe('student payment ledger access', () => {
  it('checks every designation and role against the C6 payment capability', () => {
    for (const designation of ['owner', 'teacher', 'director', 'principal']) {
      expect(
        canUserAccessView({ role: 'institution_admin', instituteDesignation: designation } as never, 'institution-payments' as never),
        `${designation} should have C6 access`,
      ).toBe(true);
    }
    for (const designation of ['coordinator', 'administrator']) {
      expect(
        canUserAccessView({ role: 'institution_admin', instituteDesignation: designation } as never, 'institution-payments' as never),
        `${designation} should not have C6 access`,
      ).toBe(false);
    }
    for (const role of ['student', 'parent', 'teacher', 'admin']) {
      expect(canUserAccessView({ role } as never, 'institution-payments' as never), `${role} role must be blocked`).toBe(false);
    }
    // Legacy institution accounts resolve to principal and retain campus access.
    expect(canUserAccessView({ role: 'institution_admin' } as never, 'institution-payments' as never)).toBe(true);
  });
});

describe('teacher scope — a school teacher is not a JEE/NEET candidate', () => {
  const teacher = { role: 'teacher' } as never;

  it('refuses the learner PYQ bank (and with it the "attempt this paper" flow)', () => {
    expect(canUserAccessView(teacher, 'pyq' as never)).toBe(false);
  });

  it('keeps every screen the desk actually uses', () => {
    // Classroom tests + the syllabus tracker are the two the role exists for.
    for (const view of ['test-series', 'syllabus', 'cbt-engine', 'cbt-live'] as const) {
      expect(canUserAccessView(teacher, view as never), view).toBe(true);
    }
    // The desk's own screens.
    for (const view of [
      'teacher-portal',
      'teacher-batches',
      'teacher-create-question',
      'teacher-create-test',
      'teacher-doubts',
      'teacher-marketplace',
    ] as const) {
      expect(canUserAccessView(teacher, view as never), view).toBe(true);
    }
    // Publishing + community, which the desk's rail opens.
    for (const view of [
      'ncert', 'book-store', 'seller-panel',
      'study-groups', 'forum', 'ai-tools', 'institutes',
    ] as const) {
      expect(canUserAccessView(teacher, view as never), view).toBe(true);
    }
  });

  it('did not widen anyone else while narrowing the teacher', () => {
    expect(canUserAccessView({ role: 'student', enrolledExams: ['JEE Main'] } as never, 'pyq' as never)).toBe(true);
    expect(canUserAccessView({ role: 'institution_admin' } as never, 'pyq' as never)).toBe(true);
  });
});

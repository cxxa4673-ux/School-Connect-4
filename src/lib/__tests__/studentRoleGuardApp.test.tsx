/**
 * @vitest-environment jsdom
 *
 * QA-STU-01 end-to-end: the exact repro from the student sweep, against the
 * real App. A student forcing a foreign view through the address bar must land
 * on the "not your role" screen — and must NOT get the faculty composer, the
 * admin roster panel, or (the other half of the bug) a blank content area.
 *
 * The admin case is here for the opposite reason: the guard must not lock a
 * role out of its OWN portal, which is what the leak was falling back to before
 * (portal roots rendered an empty panel).
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, waitFor, cleanup, act } from '@testing-library/react';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import { signupConfirmed, boot, completeOnboarding, goToView, cleanPdfArtifacts, ROLE_MARKER } from './sweepUtils';

const text = () => (document.body.textContent || '').replace(/\s+/g, ' ');
const settle = async (ms = 900) => {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState({}, '', '/');
  cleanPdfArtifacts();
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  cleanPdfArtifacts();
});

describe('the URL cannot outrun the role', () => {
  it('a student forcing the teacher/institution/parent views is refused and told why', async () => {
    await signupConfirmed('student', 'guard.stu@local.test', 'Guard Student');
    await boot();
    await completeOnboarding('student');
    await waitFor(() => expect(text()).toMatch(/Guard Student|SC-STU-\d{4}/), { timeout: 30000 });
    // The wizard's finish handshake navigates on a trailing timeout — let it land
    // before driving views, or its allowed navigation retires the banner under us
    // (a notice is SUPPOSED to clear on the next legitimate navigation).
    await settle(1400);

    for (const view of ['teacher-create-question', 'institution-students', 'institution-portal', 'parent-mirror'] as const) {
      await goToView(view as never);
      await settle(400);

      // No other role’s UI, not even for a frame: the portal content must be
      // absent and the address bar must have been corrected to the student home.
      expect(text(), `${view} leaked its portal to a student`).not.toMatch(
        /Publish to Question Bank|Campus dashboard|Invite a student|Parent Mirror Portal|Child Live Overview|Curate New CBT Exam/
      );
      expect(window.location.search, `${view} stayed in the URL`).toBe('?view=dashboard');

      // And the refusal is explained rather than silent.
      const banner = document.querySelector('[data-blocked-view]');
      expect(banner, `${view} was refused without telling the student why`).toBeTruthy();
      expect(banner?.getAttribute('data-blocked-view')).toBe(view);
      expect(banner?.textContent).toMatch(/stayed locked for your student account/i);
    }

    // The banner is dismissible (a student who has read it gets the space back).
    await act(async () => {
      (document.querySelector('[data-blocked-view]')?.querySelector('button') as HTMLButtonElement).click();
    });
    await settle(200);
    expect(document.querySelector('[data-blocked-view]')).toBeNull();

    // Track rules, second half: their OWN views are never refused. This student
    // is an independent aspirant on JEE Main, so PYQ is theirs; and the Test
    // Series view now serves the PREP feed to an account with no school, which
    // is why it must not be locked any more (gating it bounced aspirants off
    // their own mock list and off every "back to tests" button). "Classroom
    // Tests" stays a NAVIGATION rule — see trackRules.seesClassroomTests.
    await goToView('pyq' as never);
    await settle(600);
    expect(document.body.textContent).not.toMatch(/stayed locked for your student account/i);
    await goToView('test-series' as never);
    await settle(600);
    expect(document.querySelector('[data-blocked-view]')).toBeNull();
    expect(text()).toMatch(/Mock Tests & Series/);

    // Their own portal still works afterwards.
    await goToView('history' as never);
    await settle(600);
    expect(document.body.textContent).not.toMatch(/stayed locked for your student account/i);
  }, 180000);

  it('an admin still opens its own portal (the guard is not a blanket lockout)', async () => {
    await signupConfirmed('institution_admin', 'guard.admin@local.test', 'Guard Admin', );
    await boot();
    await completeOnboarding('institution_admin');
    await waitFor(() => expect(text()).toMatch(ROLE_MARKER.institution_admin), { timeout: 30000 });

    await goToView('institution-students' as never);
    await settle(1500);
    // The Registrar console calls the action "Enrol a student"; "Invite" is the
    // older dashboard's label for the same flow and stays accepted here.
    expect(text()).toMatch(/Enrol a student|Invite a student/i);
    expect(screen.queryByText(/This screen is for/i)).toBeNull();
  }, 180000);
});

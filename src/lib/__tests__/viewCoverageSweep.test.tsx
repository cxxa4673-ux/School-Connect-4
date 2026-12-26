/**
 * @vitest-environment jsdom
 *
 * Har-role, HAR-VIEW coverage sweep. The dashboard click-through proves the
 * buttons on the screens it happens to reach; this suite forces the app to
 * render EVERY view in the runtime view list (?view=… + popstate, the same
 * path the browser Back/Forward button uses) for all four roles, then sweeps
 * every button inside that view. After every view and every click:
 *
 *   - no dead-end copy ("coming soon", "not available", "on the roadmap");
 *   - no raw session-token error ("Invalid or expired session", the old
 *     "Missing Authorization" text);
 *   - no error-boundary fallback ("Something went wrong");
 *   - every <a> has a real href.
 *
 * A view is only skipped when the app explicitly signs the user out (a few
 * screens legitimately end the session) — even then nothing may crash first.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { screen, cleanup, waitFor } from '@testing-library/react';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));

vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import {
  boot,
  signupConfirmed,
  signIn,
  completeOnboarding,
  clickEveryButton,
  goToView,
  assertCleanScreen,
  cleanPdfArtifacts,
  ROLE_MARKER,
  EVERY_VIEW,
} from './sweepUtils';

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

describe('every role — every view renders clean and every button works', () => {
  const roles = [
    { role: 'student', email: 'views.student@example.com', name: 'Vidya Student' },
    { role: 'parent', email: 'views.parent@example.com', name: 'Pooja Parent' },
    { role: 'teacher', email: 'views.teacher@example.com', name: 'Tanay Teacher' },
    { role: 'institution_admin', email: 'views.admin@example.com', name: 'Vikram Admin' },
  ];

  for (const { role, email, name } of roles) {
    it(`${role}: all ${EVERY_VIEW.length} views render without dead-ends or auth errors`, async () => {
      await signupConfirmed(role, email, name);
      await boot();
      await completeOnboarding(role);
      // The wizard's finish handshake is async — wait until the portal is up
      // before driving views, exactly like a real user would see it.
      await waitFor(() => expect(document.body.textContent).toMatch(ROLE_MARKER[role]), {
        timeout: 20000,
      });

      let visited = 0;
      for (const view of EVERY_VIEW) {
        await goToView(view);

        // The sweep clicks real buttons — including Sign Out when it reaches
        // the profile. That ends the session legitimately (nothing crashed),
        // so sign back in for the next view. Do NOT clear storage: the local
        // account registry lives there and sign-in needs it.
        if (screen.queryByRole('button', { name: /Create Account/i })) {
          cleanup();
          await signIn(email);
          await boot();
          await waitFor(
            () => {
              if (document.body.textContent?.match(ROLE_MARKER[role])) return true;
              if (screen.queryByLabelText('Your Name')) return true;
              return false;
            },
            { timeout: 20000 }
          );
          // Returning users who already finished onboarding go straight to the
          // portal; only a fresh wizard (if any) needs completing.
          if (screen.queryByLabelText('Your Name')) await completeOnboarding(role);
        }

        assertCleanScreen();
        await clickEveryButton();
        visited++;
      }
      expect(visited).toBe(EVERY_VIEW.length);
      // 600s was calibrated when a sidebar role switch swapped a thin mock
      // profile. It now does what it promises — builds and hydrates the demo
      // school — and this sweep deliberately cycles enter/exit/remove on
      // every one of the 52 views, so the honest budget is minutes, not
      // seconds. Each individual click is still asserted clean and working.
    }, 1500000);
  }
});

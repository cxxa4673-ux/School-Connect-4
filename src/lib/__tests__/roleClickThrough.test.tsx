/**
 * @vitest-environment jsdom
 *
 * Har-role click-through: boot the REAL app with a confirmed local session for
 * each of the four roles (student, parent, teacher, institution_admin), then
 * click every enabled button the role can reach. The helpers in sweepUtils
 * assert after every click that no dead-end copy, no raw session-token error,
 * no dead link and no error-boundary crash appears.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { screen, waitFor, cleanup } from '@testing-library/react';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));

vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import {
  boot,
  signupConfirmed,
  completeOnboarding,
  clickEveryButton,
  cleanPdfArtifacts,
  ROLE_MARKER,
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

describe('every role — every button clicks through to something real', () => {
  const roles = [
    { role: 'student', email: 'sweep.student@example.com', name: 'Aarav Student' },
    { role: 'parent', email: 'sweep.parent@example.com', name: 'Meera Parent' },
    { role: 'teacher', email: 'sweep.teacher@example.com', name: 'Rahul Teacher' },
    { role: 'institution_admin', email: 'sweep.admin@example.com', name: 'Anita Admin' },
  ];

  for (const { role, email, name } of roles) {
    it(`${role}: boots the real portal, no dead buttons, no session-token errors`, async () => {
      await signupConfirmed(role, email, name);
      await boot();

      // New accounts land on the 3-step onboarding wizard — drive it (it is
      // part of the real, wired journey) and land on the role's own portal.
      await completeOnboarding(role);

      // Auth gate passed → the role's own portal is on screen.
      await waitFor(() => expect(document.body.textContent).toMatch(ROLE_MARKER[role]), {
        timeout: 20000,
      });
      // Login card is gone.
      expect(screen.queryByRole('button', { name: /Create Account/i })).toBeNull();

      await clickEveryButton();
    }, 120000);
  }
});

/** @vitest-environment jsdom */
import React from 'react';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../../../context/ThemeContext';

/**
 * `?view=pyq` for a student with no exam track — the reported bug.
 *
 * "PYQ kholta hoon to dashboard khulta hai": `trackRules.seesPYQ` refuses the PYQ
 * view to a school-only account and to Class 1–8 (no entrance track), and the
 * route guard rewrote the URL to the role home. Nothing told the student why, so
 * the PYQ tab looked wired to the dashboard.
 *
 * On a phone the route now renders `PyqBankExamGate`: the phone frame, what the
 * bank needs, and the real route forward (the catalogue's exams from
 * `availableExams`, or the class's own study material). Desktop is unchanged.
 */

vi.mock('../../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

let phone = true;

function installMatchMedia() {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: /max-width/.test(query) ? phone : !phone,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
  });
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  phone = true;
  installMatchMedia();
  window.history.replaceState({}, '', '/');
});

afterEach(cleanup);

const bootAtPyq = async (over: Record<string, unknown>, id: string) => {
  const { createLocalDevSession } = await import('../../../services/authService');
  const { INITIAL_PROFILES } = await import('../../../data/mockData');
  const { markOnboardingComplete } = await import('../../../context/AppContext');
  const user = {
    id,
    name: 'Riya Nair',
    email: `${id}@example.com`,
    role: 'student' as const,
    accountType: 'independent' as const,
    ...over,
  };
  createLocalDevSession({ ...INITIAL_PROFILES.student, ...user });
  markOnboardingComplete(user.id);
  const App = (await import('../../../App')).default;
  await act(async () => {
    render(
      <ThemeProvider>
        <App />
      </ThemeProvider>,
    );
  });
  await act(async () => {
    window.history.pushState({}, '', '/?view=pyq');
    window.dispatchEvent(new PopStateEvent('popstate'));
    await new Promise((resolve) => setTimeout(resolve, 1200));
  });
};

describe('PYQ route without an exam track', () => {
  it('explains a junior account instead of bouncing it to the dashboard', async () => {
    await bootAtPyq({ standardClass: 'Class 8', targetExam: 'JEE Main' }, 'user_gate_junior');
    await waitFor(
      () => expect(document.body.textContent).toContain('PYQ Bank is for Class 9–12 & dropper exams'),
      { timeout: 20000 },
    );
    expect(window.location.search).toBe('?view=pyq');
    expect(document.body.textContent).not.toContain('Aaj ka kaam');
    expect(document.querySelector('[data-testid="student-mobile-portal"]')).toBeTruthy();
    // The way forward is real: the class's own study material.
    expect(document.body.textContent).toContain('Open Study material');
  }, 90000);

  it('offers the real exam list to a school-only Class 12 student', async () => {
    await bootAtPyq(
      { standardClass: 'Class 12', targetExam: 'JEE Main', enrolledExams: [], institutionId: 'inst_1' },
      'user_gate_school',
    );
    await waitFor(
      () => expect(document.body.textContent).toContain('Pick your exam to open the PYQ bank'),
      { timeout: 20000 },
    );
    expect(window.location.search).toBe('?view=pyq');
    // Catalogue exams are clickable, not decoration.
    const examButtons = Array.from(document.querySelectorAll('button')).filter((button) =>
      /^(JEE Main|NEET UG|CBSE Boards|WBJEE)/.test((button.textContent || '').trim()),
    );
    expect(examButtons.length).toBeGreaterThan(0);
  }, 90000);

  it('keeps the desktop redirect (no phone gate on a laptop)', async () => {
    phone = false;
    installMatchMedia();
    await bootAtPyq({ standardClass: 'Class 8', targetExam: 'JEE Main' }, 'user_gate_desktop');
    // Desktop keeps today's rule: refuse the view and land on the role home.
    await waitFor(() => expect(window.location.search).toBe('?view=dashboard'), { timeout: 20000 });
    expect(document.body.textContent).not.toContain('PYQ Bank is for Class 9–12');
  }, 90000);
});

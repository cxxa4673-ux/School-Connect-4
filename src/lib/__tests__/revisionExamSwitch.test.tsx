/**
 * @vitest-environment jsdom
 *
 * End-to-end proof of the reported bug (2026-10-11):
 *
 *   "When I change the exam, nothing in the Revision section changes — the other
 *    tabs don't change either."
 *
 * This boots the REAL app (real providers, real bundled chapter JSON, real
 * navbar exam switcher), signs a student in on JEE Main, opens Revise, then
 * switches to an exam the admin added (the catalog that lives in `sc_exams`) and
 * asserts the Revision Studio actually follows: the exam's own content when it
 * has any, and an honest notice + the general material behind an explicit opt-in
 * when it has none.
 */
import React from 'react';
import { ThemeProvider } from '../../context/ThemeContext';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, cleanup, act, fireEvent } from '@testing-library/react';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

/** An exam the admin added from "Exams & Classes" — nothing bundled for it. */
const CUSTOM_EXAM = 'IIT JAM';

const TEST_USER = {
  id: 'user_revision_exam_switch',
  name: 'Riya Nair',
  email: 'riya.switch@example.com',
  role: 'student' as const,
  accountType: 'independent' as const,
  standardClass: 'Class 12',
  targetExam: 'JEE Main',
};

const boot = async () => {
  window.history.replaceState({}, '', '/?view=revise');
  const { createLocalDevSession } = await import('../../services/authService');
  createLocalDevSession({ ...TEST_USER } as never);
  const { markOnboardingComplete } = await import('../../context/AppContext');
  markOnboardingComplete(TEST_USER.id);
  localStorage.setItem('sc_exams', JSON.stringify(['JEE Main', 'NEET UG', CUSTOM_EXAM]));
  const App = (await import('../../App')).default;
  await act(async () => {
    render(
      <ThemeProvider>
        <App />
      </ThemeProvider>,
    );
  });
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => cleanup());

const formulaTab = () => screen.getByText(/Formula Sheets \(\d+\)/);

describe('Revision Studio follows an exam switch (real app)', () => {
  it('JEE Main keeps its bundled decks; a custom exam stops showing them', async () => {
    await boot();
    fireEvent.click(await screen.findByRole('button', { name: /Open Revision Tools/ }));
    // The bundled 29-chapter JEE Main set (Physics/Chemistry/Mathematics).
    await waitFor(() => expect(formulaTab().textContent).toMatch(/Formula Sheets \([1-9]\d*\)/), { timeout: 20000 });
    expect(screen.queryByTestId('exam-scope-notice')).toBeNull();

    fireEvent.click(await screen.findByTitle('Change Target Exam'));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(CUSTOM_EXAM) }));
    });

    // Same screen, new exam: zero chapters of its own — and it says why instead
    // of re-serving the JEE Main deck list under an IIT JAM heading.
    const notice = await screen.findByTestId('exam-scope-notice', undefined, { timeout: 15000 });
    expect(notice.getAttribute('data-exam-source')).toBe('none');
    await waitFor(() => expect(formulaTab().textContent).toBe('Formula Sheets (0)'), { timeout: 15000 });
    expect(document.body.textContent).toMatch(/No IIT JAM revision content yet/);

    // The general JEE/NEET material is still reachable — as an explicit choice.
    fireEvent.click(screen.getByTestId('exam-scope-general'));
    await waitFor(() => expect(formulaTab().textContent).not.toBe('Formula Sheets (0)'), { timeout: 15000 });

    // …and the switch did not OVERWRITE the profile's prep track: an exam picked
    // from "Add another exam" JOINS the list (prep track, 2026-10-15), so the
    // switcher must now offer both — the new one first, because the head of the
    // list is the exam the app works in (trackRules.effectiveExamFor).
    fireEvent.click(screen.getByTitle('Change Target Exam'));
    const enrolledSection = await screen.findByText('Your exams');
    const dropdown = enrolledSection.parentElement as HTMLElement;
    expect(dropdown.textContent).toMatch(/Your exams.*IIT JAM.*JEE Main/s);
    expect(dropdown.textContent).toMatch(/Add another exam/);
    expect(dropdown.textContent).toMatch(/Add another exam.*NEET UG/s);
  }, 60000);
});

/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ThemeProvider } from '../../context/ThemeContext';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

const student = {
  id: 'user_pyq_navigation', name: 'Pyq Navigation Student', email: 'pyq.navigation@example.com',
  role: 'student' as const, accountType: 'independent' as const,
  standardClass: 'Class 12', targetExam: 'Boards' as const, enrolledExams: [] as string[],
};

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); window.history.replaceState({}, '', '/?view=revise'); });
afterEach(() => cleanup());

async function boot(exams: string[] = []) {
  const { createLocalDevSession } = await import('../../services/authService');
  const { markOnboardingComplete } = await import('../../context/AppContext');
  createLocalDevSession({ ...student, targetExam: exams.length ? 'JEE Main' : 'Boards', enrolledExams: exams } as never);
  markOnboardingComplete(student.id);
  const App = (await import('../../App')).default;
  await act(async () => { render(<ThemeProvider><App /></ThemeProvider>); });
  await waitFor(() => expect(document.querySelector('#core-navigation-sidebar')).toBeTruthy(), { timeout: 30000 });
  return document.querySelector('#core-navigation-sidebar') as HTMLElement;
}

describe('PYQ sidebar navigation', () => {
  it('shows PYQ without inventing an exam and offers profile setup when access is blocked', async () => {
    const sidebar = await boot();
    fireEvent.click(within(sidebar).getByRole('button', { name: 'Previous Year Questions (PYQs)' }));
    const banner = await screen.findByRole('status');
    expect(banner.getAttribute('data-blocked-view')).toBe('pyq');
    expect(banner.textContent).toMatch(/exam-prep track/i);
    fireEvent.click(within(banner).getByRole('button', { name: 'Open Profile' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Edit' })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    const exams = await screen.findByRole('group', { name: /Exam prep \(PYQ\)/ });
    fireEvent.click(within(exams).getByRole('button', { name: 'JEE Main' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    await waitFor(() => expect(JSON.parse(localStorage.getItem('sc_currentUser') || '{}').enrolledExams).toContain('JEE Main'));
    fireEvent.click(screen.getByRole('button', { name: 'Close profile' }));
    fireEvent.click(within(document.querySelector('#core-navigation-sidebar') as HTMLElement).getByRole('button', { name: 'Previous Year Questions (PYQs)' }));
    await screen.findByRole('heading', { name: 'Previous Year Questions' }, { timeout: 30000 });
    expect(window.location.search).toBe('?view=pyq');
  }, 60000);

  it('opens the PYQ explorer directly for an enrolled student', async () => {
    const sidebar = await boot(['JEE Main']);
    fireEvent.click(within(sidebar).getByRole('button', { name: 'Previous Year Questions (PYQs)' }));
    await waitFor(() => expect(window.location.search).toBe('?view=pyq'), { timeout: 30000 });
    await screen.findByRole('heading', { name: 'Previous Year Questions' }, { timeout: 30000 });
    expect(document.querySelector('[data-blocked-view="pyq"]')).toBeNull();
  }, 60000);
});

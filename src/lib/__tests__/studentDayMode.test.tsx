/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ThemeProvider } from '../../context/ThemeContext';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  document.documentElement.classList.remove('light', 'dark');
  window.history.replaceState({}, '', '/?view=dashboard');
});
afterEach(() => cleanup());

describe('student day mode', () => {
  it('uses the existing dashboard toggle, persists through navigation and can be switched back in Library', async () => {
    const user = {
      id: 'user_day_mode', name: 'Day Mode Student', email: 'daymode@example.com',
      role: 'student', accountType: 'independent', standardClass: 'Class 12',
      targetExam: 'JEE Main', enrolledExams: ['JEE Main'],
    };
    const { createLocalDevSession } = await import('../../services/authService');
    const { markOnboardingComplete } = await import('../../context/AppContext');
    createLocalDevSession(user as never);
    markOnboardingComplete(user.id);
    const App = (await import('../../App')).default;
    await act(async () => { render(<ThemeProvider><App /></ThemeProvider>); });
    fireEvent.click(await screen.findByRole('button', { name: 'Switch to light theme' }));
    await waitFor(() => expect(document.documentElement.classList.contains('light')).toBe(true));
    expect(localStorage.getItem('sc_theme_v2')).toBe('light');
    const sidebar = document.querySelector('#core-navigation-sidebar') as HTMLElement;
    fireEvent.click(within(sidebar).getByRole('button', { name: 'Revise' }));
    await screen.findByRole('heading', { name: 'Revise' });
    expect(document.documentElement.classList.contains('light')).toBe(true);
    expect(document.querySelectorAll('#core-navigation-sidebar')).toHaveLength(1);
    fireEvent.click(within(document.querySelector('#core-navigation-sidebar') as HTMLElement).getByRole('button', { name: 'Library' }));
    await screen.findByRole('heading', { name: 'Library' });
    fireEvent.click(screen.getByRole('button', { name: 'Switch to dark theme' }));
    await waitFor(() => expect(document.documentElement.classList.contains('dark')).toBe(true));
    expect(localStorage.getItem('sc_theme_v2')).toBe('dark');
  }, 60000);
  it('renders PYQ in the shared student frame in day mode', async () => {
    const user = {
      id: 'user_pyq_day', name: 'PYQ Student', email: 'pyq@example.com',
      role: 'student', accountType: 'independent', standardClass: 'Class 12',
      targetExam: 'JEE Main', enrolledExams: ['JEE Main'],
    };
    window.history.replaceState({}, '', '/?view=pyq');
    localStorage.setItem('sc_theme_v2', 'light');
    const { createLocalDevSession } = await import('../../services/authService');
    const { markOnboardingComplete } = await import('../../context/AppContext');
    createLocalDevSession(user as never);
    markOnboardingComplete(user.id);
    const App = (await import('../../App')).default;
    await act(async () => { render(<ThemeProvider><App /></ThemeProvider>); });
    expect(await screen.findByRole('heading', { name: 'Previous Year Questions' })).toBeTruthy();
    expect(document.documentElement.classList.contains('light')).toBe(true);
    expect(document.querySelectorAll('#core-navigation-sidebar')).toHaveLength(1);
    expect(document.querySelector('.pyq-workspace')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Open navigation' })).toBeTruthy();
  }, 60000);

});

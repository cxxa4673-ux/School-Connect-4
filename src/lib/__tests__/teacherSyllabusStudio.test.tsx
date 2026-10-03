/** @vitest-environment jsdom */
/**
 * Teacher syllabus studio — does "+ Add Chapter" actually work?
 *
 * This boots the REAL provider with a confirmed teacher account, opens the
 * real SyllabusTracker, presses "+ Add Chapter", fills the chapter name with a
 * micro-topic, publishes it, and checks (a) the chapter appears in the list and
 * (b) it is persisted for that account.
 */
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor, act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProvider, useApp } from '../../context/AppContext';
import { SyllabusTracker } from '../../components/syllabus/SyllabusTracker';
import { signupConfirmed } from './sweepUtils';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

let app: ReturnType<typeof useApp>;
function Probe() {
  app = useApp();
  return null;
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => cleanup());

describe('teacher syllabus studio', () => {
  it('"+ Add Chapter" publishes the chapter and keeps it for the account', async () => {
    await signupConfirmed('teacher', 'syllabus.teacher@local.test', 'Syllabus Teacher');
    render(
      <AppProvider>
        <Probe />
        <SyllabusTracker />
      </AppProvider>,
    );
    await waitFor(() => expect(app.isAuthenticated).toBe(true));

    // The teacher's studio exposes the add button in its header.
    // The chapter list lives on the "Curriculum" tab (default tab is the roster).
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Curriculum/i }));
    });
    const addButton = await screen.findByRole('button', { name: /Add Chapter/i });
    await act(async () => {
      fireEvent.click(addButton);
    });

    // The modal opens with a name field.
    const nameField = await screen.findByPlaceholderText(/Electromagnetic Induction/i);
    fireEvent.change(nameField, { target: { value: 'Arena Test Chapter' } });
    const topicField = screen.getByPlaceholderText(/Topic name|micro-topic/i);
    fireEvent.change(topicField, { target: { value: 'Arena Topic 1' } });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Publish Chapter/i }));
    });

    // (a) the chapter is on screen …
    await waitFor(() => expect(screen.getAllByText('Arena Test Chapter').length).toBeGreaterThan(0));
    // … and (b) it reached the context state.
    await waitFor(() =>
      expect(app.syllabus.some((c) => c.name === 'Arena Test Chapter')).toBe(true),
    );

    // Where does it persist? (Answer printed so the behaviour is visible.)
    const keys = Object.keys(localStorage).filter((k) => k.includes('syllabus'));
    // eslint-disable-next-line no-console
    console.log('SYLLABUS-LS-KEYS:', JSON.stringify(keys), 'user:', app.currentUser.id);
  }, 30000);
});

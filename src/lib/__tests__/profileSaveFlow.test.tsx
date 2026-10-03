/** @vitest-environment jsdom */
/**
 * Profile modal — does "Save Changes" actually save?
 *
 * The same report that flagged the Curriculum & Exams studio ("button lagta
 * hai kaam nahi kar raha") asked whether the profile editor was quietly broken
 * too. This boots the REAL provider with a confirmed local account, walks the
 * real modal (Edit → rename → Save Changes) and pins the outcome, so the
 * answer can never silently become "no".
 */
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor, act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../../context/ThemeContext';
import { AppProvider, useApp } from '../../context/AppContext';
import { ProfileModal } from '../../components/modals/ProfileModal';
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

describe('ProfileModal save', () => {
  it('saves an edited name for a real account (local mode)', async () => {
    await signupConfirmed('institution_admin', 'profile.save@local.test', 'Probe Admin');
    render(
      <ThemeProvider>
        <AppProvider>
          <Probe />
          <ProfileModal />
        </AppProvider>
      </ThemeProvider>,
    );
    await waitFor(() => expect(app.isAuthenticated).toBe(true));

    await act(async () => {
      app.setIsProfileModalOpen(true);
    });
    await screen.findByRole('dialog');

    fireEvent.click(await screen.findByRole('button', { name: /^edit$/i }));
    const nameInput = await screen.findByLabelText(/full name|^name/i);
    fireEvent.change(nameInput, { target: { value: 'Probe Admin Renamed' } });

    const save = screen.getByRole('button', { name: /save changes/i });
    expect((save as HTMLButtonElement).disabled).toBe(false);
    await act(async () => {
      fireEvent.click(save);
    });

    await waitFor(() => expect(app.currentUser.name).toBe('Probe Admin Renamed'));
    // Local mode is honest about where the change lives.
    expect(screen.getByText(/updated on this device/i)).toBeTruthy();
  });
});

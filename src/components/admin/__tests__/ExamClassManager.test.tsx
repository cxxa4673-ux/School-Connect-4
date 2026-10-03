/** @vitest-environment jsdom */
/**
 * Curriculum & Exams studio — "Add Exam / Add Class did nothing".
 *
 * The manager used to call `addExam()` / `addClass()` and then ALWAYS flash
 * "added and synced to database", while the context silently dropped the call
 * for every account that was not an `institution_admin`. The platform owner's
 * capability comes from PLATFORM_ADMIN_EMAILS, not from a profile role, so the
 * owner could press Add, read a success toast, and watch the exam never appear
 * — for them or for anyone else.
 *
 * These tests pin the three cases that must never regress:
 *   1. institution admin → the entry appears in the list;
 *   2. platform admin whose own profile is a student → still works;
 *   3. anybody else → an honest refusal, no fake success, no phantom row.
 */
import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fetchPlatformAdminStatus = vi.fn(async () => false);
vi.mock('../../../services/discoveryService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../services/discoveryService')>()),
  fetchPlatformAdminStatus: () => fetchPlatformAdminStatus(),
}));
vi.mock('../../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import { AppProvider } from '../../../context/AppContext';
import { ExamClassManager } from '../ExamClassManager';
import { signupConfirmed } from '../../../lib/__tests__/sweepUtils';

const renderManager = () =>
  render(
    <AppProvider>
      <ExamClassManager />
    </AppProvider>,
  );

/**
 * Type a name and press the real button. The handler is async (it awaits the
 * write), so the click and the state it settles are wrapped in one act() —
 * otherwise React logs "update … not wrapped in act".
 */
async function addEntry(kind: 'exam' | 'class', name: string) {
  const label = kind === 'exam' ? 'New exam name' : 'New class name';
  const input = await screen.findByLabelText(label);
  await act(async () => {
    fireEvent.change(input, { target: { value: name } });
    fireEvent.click(screen.getByRole('button', { name: new RegExp(`^Add ${kind}$`, 'i') }));
  });
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  fetchPlatformAdminStatus.mockResolvedValue(false);
});
afterEach(() => {
  cleanup();
});

describe('ExamClassManager — add exam', () => {
  it('institution admin: the new exam appears in the list right away', async () => {
    await signupConfirmed('institution_admin', 'mgr.inst@local.test', 'Inst Admin');
    renderManager();

    await addEntry('exam', 'IIT JAM');

    // The chip exists (input was cleared) …
    await waitFor(() => expect(screen.getByText('IIT JAM')).toBeTruthy());
    // … and it is announced as added.
    const toast = document.querySelector('[role="status"]');
    expect(toast?.textContent || '').toMatch(/added/i);
  });

  it('platform admin whose profile role is student: the add still works', async () => {
    await signupConfirmed('student', 'platform.owner@local.test', 'Platform Owner');
    fetchPlatformAdminStatus.mockResolvedValue(true);
    renderManager();

    await addEntry('exam', 'IIT JAM');

    await waitFor(() =>
      expect(document.querySelector('[role="status"]')?.textContent || '').toMatch(/added/i),
    );
    await waitFor(() => expect(screen.getByText('IIT JAM')).toBeTruthy());
  });

  it('a plain student is refused honestly — no success toast, no phantom row', async () => {
    await signupConfirmed('student', 'plain.student@local.test', 'Plain Student');
    renderManager();

    await addEntry('exam', 'IIT JAM');

    const toast = await screen.findByRole('status');
    expect(toast.textContent || '').toMatch(/institution admin or the platform admin/i);
    expect(screen.queryByText('IIT JAM')).toBeNull();
  });
});

describe('ExamClassManager — add class', () => {
  it('institution admin: the new class appears in the list right away', async () => {
    await signupConfirmed('institution_admin', 'mgr.class@local.test', 'Inst Admin');
    renderManager();

    await addEntry('class', 'Pre-University');

    await waitFor(() => expect(screen.getByText('Pre-University')).toBeTruthy());
  });
});

/** @vitest-environment jsdom */
/**
 * A demo paper must actually OPEN.
 *
 * The demo built its papers with `questions: []` and still published them, so
 * "Start CBT Test" reached the engine on an empty paper; the engine then told
 * the visitor to run migration 013. `demoPaperIntegrity` pins the data; this
 * test drives the real click path (demo student → Classroom Tests → Start) and
 * asserts that question 1 and the paper's question palette actually render.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent } from '@testing-library/react';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import { boot, goToView, waitForViewSettled } from './sweepUtils';
import { markOnboardingComplete } from '../../context/AppContext';
import { clearDemoStore, ensureDemoStore } from '../demoLocalStore';
import { writeDemoSession } from '../demoSession';
import { listLocalProfilesByRole } from '../../services/authService';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState({}, '', '/');
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  clearDemoStore();
});

describe('the demo student can sit a paper', () => {
  it('opens a real question paper instead of the “no questions” dead end', async () => {
    const auth = await import('../../services/authService');
    const email = 'demo.cbt.paper@example.com';
    const res = await auth.signup({
      email,
      password: 'Str0ng!passw0rd',
      name: 'CBT Demo',
      role: 'student',
      accountType: 'independent',
      targetExam: 'JEE Main',
    });
    await auth.verifyEmailOtp(email, res.devOtp as string);
    const ownerId = listLocalProfilesByRole('student')[0].id;
    markOnboardingComplete(ownerId);
    localStorage.setItem(`sc_demo_allowed_${ownerId}`, '1');
    clearDemoStore();
    const school = ensureDemoStore(ownerId);
    writeDemoSession({
      lens: 'student',
      ownerId,
      institutionCode: school.institutionCode,
      schoolName: school.schoolName,
      personaId: school.personas.student.id,
    });
    await boot();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 2500));
    });

    await goToView('test-series');
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 300));
    });

    const start = Array.from(document.querySelectorAll('button')).find((button) =>
      /Start CBT Test/i.test(button.textContent || ''),
    );
    expect(start, 'the demo catalogue offers no startable paper').toBeTruthy();

    await act(async () => {
      fireEvent.click(start as HTMLButtonElement);
      await new Promise((resolve) => setTimeout(resolve, 300));
    });
    await waitForViewSettled();

    const text = (document.body.textContent || '').replace(/\s+/g, ' ');
    expect(text).not.toMatch(/This test has no questions/);
    expect(text).toMatch(/Question No\.\s*1/);
    expect(text).toMatch(/Question Palette/);
    // Ten questions in every demo paper (`demoPaperIntegrity`).
    expect(text).toMatch(/10\s*Total/);
  }, 120000);
});

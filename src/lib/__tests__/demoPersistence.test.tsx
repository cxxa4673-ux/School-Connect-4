/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, screen, fireEvent, waitFor, within } from '@testing-library/react';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import { boot, goToView } from './sweepUtils';
import { markOnboardingComplete } from '../../context/AppContext';
import {
  clearDemoStore,
  currentDemoSchool,
  demoStoreOwner,
  ensureDemoStore,
} from '../demoLocalStore';
import { writeDemoSession, type DemoLens } from '../demoSession';
import { listLocalProfilesByRole } from '../../services/authService';

const text = () => (document.body.textContent || '').replace(/\s+/g, ' ');

/**
 * Entering a demo lens used to REBUILD the demo school.
 *
 * A persona is a lens on one school, but the restore path keyed its "have I
 * seeded yet?" flag on the signed-in id — and every persona has its own id — so
 * each switch looked like a fresh login. The school was regenerated from the
 * seed, the visitor's edits vanished, and (because the seeded school was then
 * mirrored back into the local journal) the pristine copy overwrote the edited
 * one. The user saw this as "data reset ho ja rha hai" on every role change.
 *
 * These tests drive the real console through a tab change and a full
 * Teacher → Principal round trip, then assert the edit AND the store survive.
 */
async function bootDemo(lens: DemoLens) {
  const auth = await import('../../services/authService');
  const role = lens === 'teacher' ? 'teacher' : 'student';
  const email = `persistence.${lens}@example.com`;
  const res = await auth.signup({
    email,
    password: 'Str0ng!passw0rd',
    name: 'Persistence',
    role,
    accountType: 'independent',
    targetExam: 'JEE Main',
  });
  await auth.verifyEmailOtp(email, res.devOtp as string);
  const ownerId = listLocalProfilesByRole(role)[0].id;
  markOnboardingComplete(ownerId);
  localStorage.setItem(`sc_demo_allowed_${ownerId}`, '1');
  clearDemoStore();
  const school = ensureDemoStore(ownerId);
  writeDemoSession({
    lens,
    ownerId,
    institutionCode: school.institutionCode,
    schoolName: school.schoolName,
    personaId: school.personas[lens].id,
  });
  await boot();
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 2000));
  });
  return { ownerId, school };
}

/** Create a batch through the console and wait for the paged table to grow. */
async function createBatch(name: string) {
  await goToView('institution-batches');
  await waitFor(() => expect(screen.getByRole('table', { name: 'Campus batches' })).toBeTruthy(), {
    timeout: 20_000,
  });
  fireEvent.click(screen.getByRole('button', { name: /New batch/i }));
  fireEvent.change(screen.getByLabelText('Batch name'), { target: { value: name } });
  fireEvent.click(screen.getByRole('button', { name: /Create batch/i }));
  await waitFor(() => expect(text()).toMatch(/1–9 of 14 batches/), { timeout: 10_000 });
  // Let the debounced journal flush happen before moving on.
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 400));
  });
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  clearDemoStore();
  window.history.replaceState({}, '', '/');
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('demo console edits persist', () => {
  it('survives a tab change', async () => {
    await bootDemo('admin');
    await createBatch('PERSIST TAB');
    expect(currentDemoSchool()?.appInstitution?.batches?.length).toBe(14);

    await goToView('institution-students');
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 500));
    });
    await goToView('institution-batches');
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 500));
    });

    expect(text()).toMatch(/1–9 of 14 batches/);
    expect(currentDemoSchool()?.appInstitution?.batches?.length).toBe(14);
  }, 60_000);

  it('survives a walk through every lens', async () => {
    const { ownerId } = await bootDemo('admin');
    await createBatch('PERSIST LENS');
    expect(currentDemoSchool()?.appInstitution?.batches?.length).toBe(14);

    /** Walk every persona the strip offers, checking the school each time. */
    const wear = async (lens: RegExp) => {
      const strip = within(document.querySelector('[aria-label="Demo role"]') as HTMLElement);
      fireEvent.click(strip.getByRole('button', { name: lens }));
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 1200));
      });
      expect(currentDemoSchool()?.appInstitution?.batches?.length).toBe(14);
    };
    await wear(/Teacher/i);
    await wear(/Student/i);
    await wear(/Parent/i);
    await wear(/Principal/i);

    // Same school, same owner: a lens is a view, not a second account.
    expect(demoStoreOwner()).toBe(ownerId);
    expect(currentDemoSchool()?.appInstitution?.batches?.length).toBe(14);

    await goToView('institution-batches');
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 500));
    });
    expect(text()).toMatch(/1–9 of 14 batches/);
    expect(currentDemoSchool()?.appInstitution?.batches?.length).toBe(14);
  }, 90_000);

  it('journals the edit, not the whole seeded school', async () => {
    await bootDemo('admin');
    await createBatch('PERSIST JOURNAL');
    const raw = window.sessionStorage.getItem('sc_demo_journal') || '';
    const journal = JSON.parse(raw) as { app?: Record<string, unknown> };
    // The seed is adopted once and never journalled; only real edits land here.
    // (A full copy of the school measured ~451 KB because every screen pushed
    // its whole table back through the write path.)
    expect(raw.length).toBeLessThan(200_000);
    expect(journal.app?.institution).toBeTruthy();
    const batches = (journal.app?.institution as { batches?: unknown[] })?.batches || [];
    expect(batches.length).toBe(14);
  }, 60_000);
});

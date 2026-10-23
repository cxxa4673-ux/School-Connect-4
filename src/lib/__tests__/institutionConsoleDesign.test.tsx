/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, screen, waitFor } from '@testing-library/react';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import { boot, goToView } from './sweepUtils';
import { markOnboardingComplete } from '../../context/AppContext';
import { clearDemoStore, ensureDemoStore } from '../demoLocalStore';
import { writeDemoSession } from '../demoSession';
import { listLocalProfilesByRole } from '../../services/authService';

/**
 * THE CONSOLE MUST LOOK LIKE THE TEMPLATE THE USER POINTED AT.
 *
 * The Registrar pack's four screens (dashboard, students, attendance,
 * timetable) have a specific shape: KPI tiles over a chart and a "today by
 * grade" card, a grade strip above the roster, four coloured counts over the
 * register with a Present/Absent/Late control per child, and a coloured grid
 * with homeroom and recess bands. Every one of those classes already shipped in
 * `institutionPortal.css` — the screens rendered hand-rolled tables instead, so
 * the demo looked like a different product.
 *
 * These assertions are about the wiring: if a screen drops the template
 * vocabulary again, this fails. They also pin the two DATA bugs behind the
 * empty screens — the Principal's campus register and the demo timetable.
 */
const text = () => (document.body.textContent || '').replace(/\s+/g, ' ');

async function bootDemoPrincipal() {
  const auth = await import('../../services/authService');
  const email = 'parity.admin@example.com';
  const res = await auth.signup({
    email,
    password: 'Str0ng!passw0rd',
    name: 'Parity',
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
    lens: 'admin',
    ownerId,
    institutionCode: school.institutionCode,
    schoolName: school.schoolName,
    personaId: school.personas.admin.id,
  });
  await boot();
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 2000));
  });
}

const nodes = (selector: string) => document.querySelectorAll(selector);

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

describe('the campus console wears the Registrar template', () => {
  it('dashboard: KPI tiles, the trend, and today by grade — with a real register', async () => {
    await bootDemoPrincipal();
    await waitFor(() => expect(nodes('.kpi-grid .kpi').length).toBe(4), { timeout: 20_000 });
    expect(text()).toMatch(/Today by grade/);
    await waitFor(() => expect(nodes('.bar-list').length).toBeGreaterThan(0), { timeout: 15_000 });
    // The Principal has no rows of their own, but the campus does: the office
    // must see the register the faculty wrote, not an empty state.
    await waitFor(() => expect(text()).not.toMatch(/No register recorded yet/), { timeout: 15_000 });
    expect(text()).toMatch(/Absent/);
  }, 90_000);

  it('students: grade strip, guardian column, meters and a numbered pager', async () => {
    await bootDemoPrincipal();
    await goToView('institution-students');
    await waitFor(() => expect(nodes('.grade-strip .grade-tile').length).toBeGreaterThan(1), {
      timeout: 20_000,
    });
    expect(text()).toMatch(/Primary guardian/);
    expect(nodes('.table-data .att .meter').length).toBeGreaterThan(0);
    // A roster of 195 cannot be one page: the footer offers page numbers.
    expect(nodes('.pager .pager-btn[aria-label="Page 2"]').length).toBe(1);
    expect(nodes('.pager .pager-btn.is-current').length).toBe(1);
    // The guardian is the enrolment's, not only a linked parent account.
    expect(text().match(/Primary guardian(?:.*?)—/)).toBeNull();
  }, 90_000);

  it('attendance: four counts over a register with a P/A/L control per child', async () => {
    await bootDemoPrincipal();
    await goToView('institution-attendance');
    await waitFor(() => expect(nodes('.roll-counts').length).toBe(1), { timeout: 20_000 });
    expect(nodes('.roll-counts li').length).toBe(4);
    expect(text()).toMatch(/Present/);
    expect(text()).toMatch(/Unmarked/);
    const rows = nodes('.roll-row');
    expect(rows.length).toBeGreaterThan(5);
    // Each row carries the template's segmented control, and it is disabled:
    // the office reads the teacher's marks, it does not rewrite them.
    expect(nodes('.roll-row .seg-att').length).toBe(rows.length);
    expect(nodes('.roll-row .seg-att[disabled]').length).toBe(rows.length);
    expect(nodes('.roll-row .seg-opt.seg-P').length).toBe(rows.length);
    expect(nodes('.week-bars .wk-bar').length).toBeGreaterThan(0);
  }, 90_000);

  it('timetable: a coloured grid with homeroom and break bands, and the demo week is filled', async () => {
    await bootDemoPrincipal();
    await goToView('institution-timetable');
    await waitFor(() => expect(nodes('.tt-table').length).toBe(1), { timeout: 20_000 });
    await waitFor(() => expect(nodes('.tt-lesson').length).toBeGreaterThan(10), { timeout: 15_000 });
    expect(nodes('.tt-homeroom').length).toBe(1);
    expect(nodes('.tt-break').length).toBe(2);
    expect(nodes('.tt-legend li').length).toBeGreaterThan(3);
    // Period 2 must not start when period 1 does.
    const times = [...nodes('.tt-table tbody th .tt-time')].map((node) => node.textContent || '');
    expect(new Set(times).size).toBe(times.length);
    await waitFor(() => expect(nodes('.bar-list').length).toBeGreaterThan(0), { timeout: 15_000 });
  }, 90_000);
});

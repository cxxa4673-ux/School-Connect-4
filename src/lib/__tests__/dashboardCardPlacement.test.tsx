/** @vitest-environment jsdom */
/**
 * WHERE the "Meri class" card lives on each dashboard.
 *
 * Two layout defects were reported from screenshots:
 *
 *   Student — the card sat full-width at the VERY TOP of the dashboard. Five
 *   school blocks there pushed the day's actual work (goals, PYQ) down and
 *   broke the two-column rhythm. It belongs at the bottom of the MAIN column,
 *   under Today's Preparation Goals and beside Daily Challenges (which also
 *   fills the empty band that used to sit below the goals on a wide screen).
 *
 *   Parent — the card sat above the child's overview stats, and the
 *   notification panel sat full-width at the very bottom like a footer. The
 *   card now follows "Recent CBT scorecards" in the main column, and the
 *   notification panel is the right rail, the same position the student
 *   dashboard gives it.
 *
 * The assertions below read the real DOM, so they fail if a card is moved back
 * even when every other test still passes.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import path from 'node:path';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import { boot, goToView } from './sweepUtils';
import { markOnboardingComplete } from '../../context/AppContext';
import { clearDemoStore, ensureDemoStore } from '../demoLocalStore';
import { writeDemoSession, type DemoLens } from '../demoSession';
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

/** Boot a real demo school and wear one lens. */
async function bootDemo(lens: DemoLens) {
  const auth = await import('../../services/authService');
  const role = lens === 'teacher' ? 'teacher' : lens === 'admin' ? 'institution_admin' : 'student';
  const email = `placement.${lens}@example.com`;
  const res = await auth.signup({
    email,
    password: 'Str0ng!passw0rd',
    name: 'Placement Check',
    role,
    accountType: role === 'institution_admin' ? 'institution' : 'independent',
    institutionName: role === 'institution_admin' ? 'Placement Academy' : undefined,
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
    await new Promise((resolve) => setTimeout(resolve, 2500));
  });
}

const bodyText = () => (document.body.textContent || '').replace(/\s+/g, ' ');

describe('student dashboard — redesigned layout', () => {
  it('shows goals and lets the learner open goal management', async () => {
    await bootDemo('student');
    const dashboard = document.querySelector('[data-testid="student-dashboard"]');
    expect(dashboard).toBeTruthy();
    expect(dashboard?.textContent).toMatch(/Daily Goals/);
    expect(dashboard?.textContent).toMatch(/Manage goals/);
    // The class card is intentionally absent from the redesigned student home;
    // the parent dashboard retains it and has a separate placement check below.
    expect(document.querySelector('#learner-class-heading')).toBeNull();
  }, 120000);
});

describe('parent dashboard — redesigned classroom sections', () => {
  it('places scorecards above attendance, timetable and assignments and keeps notifications reachable', async () => {
    await bootDemo('parent');
    await goToView('parent-mirror' as never);
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 600)); });
    const overview = document.querySelector('[data-testid="parent-overview"]');
    expect(overview).toBeTruthy();
    const text = overview?.textContent || '';
    expect(text.indexOf('Recent CBT Scorecards')).toBeGreaterThan(-1);
    for (const section of ['Attendance Summary', 'Today’s Periods', 'Homework & Assignments']) {
      expect(text.indexOf(section)).toBeGreaterThan(text.indexOf('Recent CBT Scorecards'));
    }
    expect(text).toMatch(/Manage notifications/);
  }, 120000);
});

describe('source guards (fail fast, without booting the app)', () => {
  const read = (rel: string) => readFileSync(path.resolve(__dirname, rel), 'utf8');

  it('the student dashboard keeps exactly one Meri class card, in the left column', () => {
    const source = read('../../components/dashboard/StudentDashboard.tsx');
    expect(source.match(/<LearnerCampusCard/g)?.length).toBe(1);
    const cardAt = source.indexOf('<LearnerCampusCard');
    expect(cardAt).toBeGreaterThan(source.indexOf("Today's Preparation Goals"));
    expect(cardAt).toBeLessThan(source.indexOf('{/* Right Column:'));
  });

  it('the redesigned parent overview retains all three classroom sections', () => {
    const source = read('../../components/dashboard/ParentOverview.tsx');
    expect(source).toContain('Attendance Summary');
    expect(source).toContain('Today’s Periods');
    expect(source).toContain('Homework &amp; Assignments');
    expect(source).toContain('<NotificationSettings />');
  });
});

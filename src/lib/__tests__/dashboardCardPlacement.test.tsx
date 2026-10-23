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

describe('student dashboard — Meri class closes the main column', () => {
  it('renders under Today’s Preparation Goals and beside Daily Challenges', async () => {
    await bootDemo('student');
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 300));
    });

    const heading = document.querySelector('#learner-class-heading');
    expect(heading, 'the Meri class card should be on the dashboard').toBeTruthy();

    const text = bodyText();
    const goalsAt = text.indexOf("Today's Preparation Goals");
    const cardAt = text.indexOf('Meri class');
    const challengesAt = text.indexOf('Daily Challenges');
    expect(goalsAt).toBeGreaterThan(-1);
    expect(cardAt).toBeGreaterThan(goalsAt); // below the goals…
    expect(challengesAt).toBeGreaterThan(-1);
    expect(cardAt).toBeLessThan(challengesAt); // …and before the right column

    // It is in the SCORE column (the 2-of-3 left column), not a full-width strip.
    expect(heading?.closest('div[class*="col-span-2"]')).toBeTruthy();

    // And it is no longer the first card on the page.
    const firstCard = document.querySelector('main, #root')?.textContent || text;
    expect(firstCard.trimStart().startsWith('Meri class')).toBe(false);
  }, 120000);
});

describe('parent dashboard — Meri class follows the scorecards', () => {
  it('places the card after Recent CBT scorecards and the notifications in the right rail', async () => {
    await bootDemo('parent');
    await goToView('parent-mirror' as never);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 600));
    });

    const text = bodyText();
    const scorecardsAt = text.indexOf('Recent CBT scorecards');
    expect(scorecardsAt, 'the parent overview should list Recent CBT scorecards').toBeGreaterThan(-1);

    const heading = document.querySelector('#learner-class-heading');
    expect(heading, 'the parent overview should show the child’s class card').toBeTruthy();
    const cardAt = text.indexOf('ki class');
    expect(cardAt).toBeGreaterThan(scorecardsAt); // card BELOW the scorecards

    const rail = document.querySelector('[aria-label="Notification settings"]');
    expect(rail, 'the notification panel should be its own right rail').toBeTruthy();
    const notificationsAt = text.indexOf('Notifications');
    expect(notificationsAt).toBeGreaterThan(cardAt); // rail is last in DOM order
    expect(rail?.textContent || '').toMatch(/Notifications/);

    // The card and the scorecards share the main column; the rail does not.
    const mainColumn = heading?.closest('div[class*="col-span-2"]');
    expect(mainColumn).toBeTruthy();
    expect(mainColumn?.contains(rail as Node)).toBe(false);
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

  it('the parent dashboard places the one card in the main column and notifications in a labelled rail', () => {
    const source = read('../../components/dashboard/ParentDashboard.tsx');
    expect(source.match(/<LearnerCampusCard/g)?.length).toBe(1);
    const cardAt = source.indexOf('<LearnerCampusCard');
    expect(cardAt).toBeGreaterThan(source.indexOf("'Recent CBT scorecards'"));
    expect(cardAt).toBeLessThan(source.indexOf('<NotificationSettings'));
    // The notifications are wrapped in a labelled aside, not a bare block.
    expect(source).toMatch(/<aside className="min-w-0" aria-label="Notification settings">/);
  });
});

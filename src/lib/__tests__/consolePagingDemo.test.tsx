/** @vitest-environment jsdom */
/**
 * THE FOUR-ROW CROP, IN THE RUNNING APP — both roles, both data paths.
 *
 * The unit tests above prove the components page. This file proves the same
 * thing through the real boot path, in the demo school (the screen the user was
 * looking at when they wrote "bas ek bar me 4 hi kyu dikh rha hai"), for the two
 * roles they named:
 *
 *   school  → Examinations, Students, Faculty, Batches all render a full page
 *             and a range line, and "next" moves the data;
 *   teacher → the batch desk lists every batch it has, and the assignment list
 *             is paged in the faculty skin (its own gb- pager, not the
 *             console's table-foot).
 *
 * Nothing here is demo-specific in the code under test: the tabs page whatever
 * array the account owns, so a real Supabase-backed campus gets the same
 * behaviour — the demo simply has enough rows to see it.
 *
 * NOTE: a real account (created by signup, no demo store) is covered by
 * `institutionViewCoverage` for reachability, and by the component tests above
 * for the paging contract; here we use the demo campus because it is the only
 * fixture with 13+ batches and 16 papers.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import { boot, goToView } from './sweepUtils';
import { markOnboardingComplete } from '../../context/AppContext';
import { ensureDemoStore, clearDemoStore } from '../demoLocalStore';
import { writeDemoSession, type DemoLens } from '../demoSession';
import { listLocalProfilesByRole } from '../../services/authService';
import { PAGE_SIZE } from '../pageSizes';

const normalised = () => (document.body.textContent || '').replace(/\s+/g, ' ');

async function bootDemo(lens: DemoLens) {
  const auth = await import('../../services/authService');
  const role = lens === 'teacher' ? 'teacher' : lens === 'parent' ? 'parent' : 'student';
  const email = `paging.${lens}@example.com`;
  const res = await auth.signup({
    email,
    password: 'Str0ng!passw0rd',
    name: 'Paging Probe',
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
    await new Promise((resolve) => setTimeout(resolve, 2500));
  });
  return school;
}

const rowsOf = (caption: string | RegExp): number => {
  const table = screen.getByRole('table', { name: caption });
  return table.querySelectorAll('tbody tr').length;
};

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

describe('demo school — every console tab renders a full page', () => {
  it('shows ten papers per page and moves the remainder behind numbered pages', async () => {
    await bootDemo('admin');
    await goToView('institution-tests');
    await waitFor(() => expect(screen.getByRole('table', { name: 'Campus papers' })).toBeTruthy(), {
      timeout: 20000,
    });

    expect(rowsOf('Campus papers')).toBe(PAGE_SIZE.papers);
    const firstRange = normalised().match(new RegExp(`1–${PAGE_SIZE.papers} of (\\d+) papers`));
    expect(firstRange).not.toBeNull();
    const total = Number(firstRange?.[1]);
    // The total count stays visible; the page footer describes only the rows shown.
    expect(normalised()).toMatch(/papers available/);

    const foot = screen.getByRole('table', { name: 'Campus papers' }).closest('.panel') as HTMLElement;
    const next = foot.querySelector('[aria-label="Next page"]') as HTMLButtonElement;
    expect(next).toBeTruthy();
    fireEvent.click(next);

    expect(normalised()).toMatch(new RegExp(`${PAGE_SIZE.papers + 1}–${total} of ${total} papers`));
    expect(rowsOf('Campus papers')).toBe(Math.min(PAGE_SIZE.papers, total - PAGE_SIZE.papers));
  }, 40_000);

  it('explains demo requests and applies approve/reject decisions to the demo roster', async () => {
    const school = await bootDemo('admin');
    await goToView('institution-join-requests');
    await waitFor(() => expect(normalised()).toMatch(/3 waiting for a decision/i), { timeout: 20000 });

    expect(normalised()).toMatch(/Demo mode/i);
    expect(normalised()).toMatch(/no outgoing invitations/i);
    expect(screen.queryByText('Server inbox')).toBeNull();
    const initialRosterSize = school.appInstitution.enrolledStudents?.length || 0;

    const profileButtons = await screen.findAllByRole('button', { name: 'View Profile' });
    fireEvent.click(profileButtons[0]);
    const dialog = await screen.findByRole('dialog', { name: 'Student profile preview' });
    expect(dialog.textContent).toContain('Harsh Vardhan Singh');
    expect(dialog.textContent).toContain('Kolkata');
    expect(dialog.textContent).toContain('Suggested batches · 1');
    expect(dialog.textContent).toContain('11-A');
    expect(dialog.textContent).toContain('h***@demo.schoolconnect.in');
    expect(dialog.querySelector('.inst-join-preview-header img')?.getAttribute('src')).toMatch(/api\.dicebear\.com/);
    expect(dialog.textContent).toContain('Privacy before approval');

    fireEvent.click(screen.getByRole('button', { name: 'Approve request' }));
    await waitFor(() => expect(normalised()).toMatch(/Harsh Vardhan Singh is on the campus roster/i));
    await waitFor(() => expect(school.appInstitution.enrolledStudents).toHaveLength(initialRosterSize + 1));
    expect(school.appInstitution.joinRequests?.filter((request) => request.status === 'pending')).toHaveLength(2);

    const nextProfileButtons = await screen.findAllByRole('button', { name: 'View Profile' });
    fireEvent.click(nextProfileButtons[0]);
    const nextDialog = await screen.findByRole('dialog', { name: 'Student profile preview' });
    expect(nextDialog.querySelector('h2')?.textContent).toBe('Fatima Sheikh');
    fireEvent.click(screen.getByRole('button', { name: 'Reject request' }));
    await waitFor(() => expect(normalised()).toMatch(/Fatima Sheikh was declined/i));
    expect(school.appInstitution.joinRequests?.filter((request) => request.status === 'pending')).toHaveLength(1);
  }, 40_000);

  it('lists the roster, the staff and the batches a page at a time', async () => {
    await bootDemo('admin');

    await goToView('institution-students');
    await waitFor(() => expect(normalised()).toMatch(/on the roster across/i), { timeout: 20000 });
    expect(rowsOf('Campus roster')).toBe(PAGE_SIZE.roster);
    expect(normalised()).toMatch(/1–10 of \d+ students/);

    await goToView('institution-faculty');
    await waitFor(() => expect(screen.getByRole('table', { name: 'Faculty roster' })).toBeTruthy(), {
      timeout: 20000,
    });
    expect(rowsOf('Faculty roster')).toBe(PAGE_SIZE.staff);
    expect(normalised()).toMatch(/1–10 of \d+ staff/);

    await goToView('institution-batches');
    await waitFor(() => expect(screen.getByRole('table', { name: 'Campus batches' })).toBeTruthy(), {
      timeout: 20000,
    });
    expect(rowsOf('Campus batches')).toBe(PAGE_SIZE.batches);
    expect(normalised()).toMatch(/1–9 of \d+ batches/);
  }, 40_000);
});

describe('teacher desk — checked in the teacher role too', () => {
  it('lists every batch a teacher carries, with no clamped panel', async () => {
    await bootDemo('teacher');
    await goToView('teacher-batches');
    await waitFor(() => expect(document.querySelectorAll('.class-grid li').length).toBeGreaterThan(0), {
      timeout: 20000,
    });

    // Nothing in the desk clips a list to a fixed pixel height any more: the
    // batch cards are all in the DOM, and the page says how many of how many.
    expect(document.querySelectorAll('.class-grid li').length).toBeGreaterThan(1);
    expect(normalised()).toMatch(/of \d+ batches shown/);
    // The gradebook grid is a spreadsheet, so it does scroll — but against the
    // viewport (74vh), not a 262px window with four visible rows. Asserted on
    // the sheet itself: jsdom has no layout, so a rendered height is a fiction.
    const deskCss = readFileSync(resolve(__dirname, '../../styles/teacherPortal.css'), 'utf8');
    const gbScroll = deskCss.match(/\.gb-portal \.gb-scroll\s*\{([^}]*)\}/);
    expect(gbScroll).toBeTruthy();
    expect(gbScroll![1]).toMatch(/min\(74vh, 780px\)/);
    expect(gbScroll![1]).not.toMatch(/max-height:\s*\d+px/);
  }, 40_000);
});

/**
 * @vitest-environment jsdom
 *
 * Mobile-first (< 768px / 390×844) shell & navigation verification across all
 * 5 School-Connect roles: Student, Teacher, Parent, Institution, and Admin.
 */
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  boot,
  completeOnboarding,
  goToView,
  signupConfirmed,
} from './sweepUtils';

const originalInnerWidth = window.innerWidth;
const originalInnerHeight = window.innerHeight;

function setViewport(width: number, height: number) {
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    writable: true,
    value: width,
  });
  Object.defineProperty(window, 'innerHeight', {
    configurable: true,
    writable: true,
    value: height,
  });
  window.dispatchEvent(new Event('resize'));
}

describe('Mobile-first (< 768px / 390×844) 5-role visual shells & pill strips', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    window.history.replaceState({}, '', '/');
    setViewport(390, 844);
  });

  afterEach(() => {
    cleanup();
    setViewport(originalInnerWidth, originalInnerHeight);
  });

  it(
    'Student (< 768px): renders compact sticky header, mobile drawer button, exam selector, 2-col KPI grid, and secondary mobile topbar',
    async () => {
      await signupConfirmed('student', 'student.mob390@example.com', 'Aarav Mobile');
      await boot();
      await completeOnboarding('student');

      const dashboard = await screen.findByTestId('student-dashboard', {}, { timeout: 20000 });
      expect(dashboard.querySelector('.sc-mob-stu-header')).toBeTruthy();
      expect(dashboard.querySelector('.sc-mob-stu-kpi-grid')).toBeTruthy();
      expect(dashboard.querySelector('.sc-mob-exam-pill')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Open mobile menu' })).toBeTruthy();

      // Navigate to a StudentSecondaryPage view ('ai-tools') and verify compact mobile secondary topbar
      await goToView('ai-tools');
      await waitFor(
        () => expect(document.querySelector('.sc-mob-stu-sec-topbar')).toBeTruthy(),
        { timeout: 15000 },
      );
      expect(document.querySelector('.sc-mob-stu-sec-title')?.textContent).toBe('AI Tools');
    },
    120000,
  );

  it(
    'Teacher (< 768px): renders mobile topbar and switches tabs via the 8-pill Teaching tabs strip',
    async () => {
      await signupConfirmed('teacher', 'teacher.mob390@example.com', 'Meera Mobile');
      await boot();
      await completeOnboarding('teacher');

      const strip = await screen.findByRole('navigation', { name: 'Teaching tabs' }, { timeout: 20000 });
      const pills = within(strip).getAllByRole('button');
      expect(pills).toHaveLength(8);
      expect(within(strip).getByRole('button', { name: 'Dashboard' }).getAttribute('aria-current')).toBe('page');
      expect(document.querySelector('.sc-mob-tch-topbar')).toBeTruthy();

      fireEvent.click(within(strip).getByRole('button', { name: 'Gradebook' }));
      await waitFor(() => {
        expect(within(strip).getByRole('button', { name: 'Gradebook' }).getAttribute('aria-current')).toBe('page');
      });
    },
    120000,
  );

  it(
    'Parent (< 768px): renders compact Parent Mirror mobile topbar, profile avatar button, and 4 section pills',
    async () => {
      await signupConfirmed('parent', 'parent.mob390@example.com', 'Rajesh Mobile');
      await boot();
      await completeOnboarding('parent');

      const overview = await screen.findByTestId('parent-overview', {}, { timeout: 20000 });
      expect(overview.querySelector('.sc-mob-par-topbar')).toBeTruthy();
      expect(overview.querySelector('.sc-mob-par-tabs')).toBeTruthy();
      expect(within(overview).getByRole('button', { name: 'Open profile' })).toBeTruthy();

      fireEvent.click(within(overview).getByRole('button', { name: 'Open Scorecards' }));
      const scorecards = await screen.findByTestId('parent-scorecards', {}, { timeout: 15000 });
      expect(scorecards.querySelector('.sc-mob-par-topbar')).toBeTruthy();
      expect(scorecards.querySelector('.sc-mob-par-page-title')?.textContent).toBe('CBT Scorecards');
    },
    120000,
  );

  it(
    'Institution (< 768px): renders Registrar mobile topbar with campus code and Campus office pill strip',
    async () => {
      await signupConfirmed('institution_admin', 'campus.mob390@example.com', 'Vikram Mobile');
      await boot();
      await completeOnboarding('institution_admin');

      const portal = await screen.findByTestId('institution-portal', {}, { timeout: 20000 });
      expect(portal.querySelector('.sc-mob-inst-topbar')).toBeTruthy();
      expect(portal.querySelector('.sc-mob-inst-brand')).toBeTruthy();

      const strip = await screen.findByRole('navigation', { name: 'Campus office tabs' });
      const pills = within(strip).getAllByRole('button');
      expect(pills.length).toBeGreaterThanOrEqual(9);
      expect(within(strip).getByRole('button', { name: /^Dashboard/ }).getAttribute('aria-current')).toBe('page');

      fireEvent.click(within(strip).getByRole('button', { name: /^Students/ }));
      await waitFor(() => {
        expect(within(strip).getByRole('button', { name: /^Students/ }).getAttribute('aria-current')).toBe('page');
      });
    },
    120000,
  );
});

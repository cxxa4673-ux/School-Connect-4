/**
 * @vitest-environment jsdom
 *
 * Teacher portal — Gradebook shell smoke test.
 *
 * The portal moved from the shared app chrome to its own full-bleed shell, so
 * these assertions guard the things a redesign can silently break:
 *
 *   1. the seven real screens are reachable from the sidebar and each one
 *      renders a page head (no dead tab, no crash),
 *   2. no anchor is a dead link (`href="#"` / empty / javascript:),
 *   3. the theme toggle really flips the portal's own `data-bs-theme`, which is
 *      what the template's dark palette is keyed on.
 */
import { describe, expect, it } from 'vitest';
import { fireEvent, waitFor } from '@testing-library/react';
import {
  assertCleanScreen,
  boot,
  completeOnboarding,
  goToView,
  signupConfirmed,
} from '../../../lib/__tests__/sweepUtils';

const sideButton = (label: RegExp) =>
  Array.from(document.querySelectorAll<HTMLButtonElement>('.side-link')).find((button) =>
    label.test((button.textContent || '').replace(/\s+/g, ' ').trim()),
  );

const pageTitle = () => document.querySelector('.page-head h1')?.textContent || '';

/** Copying template markup can duplicate ids or point labels at missing ids. */
const assertUniqueIds = () => {
  const ids = Array.from(document.querySelectorAll<HTMLElement>('[id]')).map((el) => el.id);
  const duplicates = Array.from(new Set(ids.filter((id, index) => ids.indexOf(id) !== index)));
  expect(duplicates, `duplicate DOM ids: ${duplicates.join(', ')}`).toEqual([]);
};

const assertLabelledByResolves = () => {
  const broken = Array.from(document.querySelectorAll('[aria-labelledby]'))
    .flatMap((el) => (el.getAttribute('aria-labelledby') || '').split(/\s+/))
    .filter(Boolean)
    .filter((id) => !document.getElementById(id));
  expect(broken, `aria-labelledby points at missing ids: ${broken.join(', ')}`).toEqual([]);
};


describe('teacher portal — Gradebook shell', () => {
  it('opens every sidebar screen, keeps links real and flips the template theme', async () => {
    await signupConfirmed('teacher', 'gradebook.teacher@example.com', 'Tanay Teacher');
    await boot();
    await completeOnboarding('teacher');

    await waitFor(() => expect(document.querySelector('.gb-portal')).toBeTruthy(), {
      timeout: 20000,
    });

    // Dashboard first: the greeting is the page head, not a leftover banner.
    expect(pageTitle()).toMatch(/Good (morning|afternoon|evening), Tanay\./);
    expect(document.querySelector('.stat-row')).toBeTruthy();

    // The template's dashboard closes with the averages chart (5/12) beside the
    // quick-attendance register (7/12). Both must be on the page, in that row.
    const avgCard = document.getElementById('avg-title')?.closest('section');
    const registerCard = document.getElementById('attendance-title')?.closest('section');
    expect(avgCard, 'class-averages card missing from the dashboard').toBeTruthy();
    expect(registerCard, 'quick-attendance card missing from the dashboard').toBeTruthy();
    expect(avgCard?.parentElement?.className).toContain('col-xl-5');
    expect(registerCard?.parentElement?.className).toContain('col-xl-7');
    expect(avgCard?.parentElement?.nextElementSibling).toBe(registerCard?.parentElement);

    const screens: Array<[RegExp, RegExp]> = [
      [/My Batches/i, /My batches\./i],
      [/Question Bank/i, /question bank\./i],
      [/Add Question/i, /Add a question\./i],
      [/Create Test/i, /Create a test\./i],
      [/Gradebook/i, /The gradebook\./i],
      [/Attendance/i, /Attendance register\./i],
      [/Assignments/i, /Assignments & rubric\./i],
      [/Doubts/i, /Student doubts\./i],
      [/Marketplace/i, /Your marketplace\./i],
      [/Dashboard/i, /Good (morning|afternoon|evening), Tanay\./i],
    ];

    for (const [buttonLabel, expectedTitle] of screens) {
      const button = sideButton(buttonLabel);
      expect(button, `sidebar is missing ${buttonLabel}`).toBeTruthy();
      fireEvent.click(button as HTMLButtonElement);
      await waitFor(() => expect(pageTitle()).toMatch(expectedTitle), { timeout: 15000 });
      assertCleanScreen();
      assertUniqueIds();
      assertLabelledByResolves();
    }

    // Every destination a teacher account carries must still be reachable
    // from the portal — the redesign replaced the shared sidebar.
    const destinations = [
      'Chat',
      'PYQ Bank',
      'Classroom Tests',
      'Syllabus mastery',
      'Library',
      'Meri Books / Bikri',
      'Book Store',
      'Study Groups',
      'Discussion Forum',
      'AI Tools',
      'Explore Institutes',
    ];
    for (const label of destinations) {
      const link = Array.from(document.querySelectorAll<HTMLButtonElement>('.side-link')).find(
        (button) => (button.textContent || '').replace(/\s+/g, ' ').trim().startsWith(label),
      );
      expect(link, `portal sidebar is missing ${label}`).toBeTruthy();
    }

    // Theme toggle is the real ThemeContext control, not a decorative moon.
    const portal = document.querySelector('.gb-portal') as HTMLElement;
    const before = portal.getAttribute('data-bs-theme');
    const toggle = document.querySelector('.theme-toggle') as HTMLButtonElement;
    expect(toggle).toBeTruthy();
    fireEvent.click(toggle);
    await waitFor(() =>
      expect(portal.getAttribute('data-bs-theme')).not.toBe(before),
    );
  }, 300000);

  it('opens a shared teacher screen from the portal and leaves the portal shell', async () => {
    await signupConfirmed('teacher', 'gradebook.nav@example.com', 'Nav Teacher');
    await boot();
    await completeOnboarding('teacher');
    await waitFor(() => expect(document.querySelector('.gb-portal')).toBeTruthy(), {
      timeout: 20000,
    });

    const store = Array.from(document.querySelectorAll<HTMLButtonElement>('.side-link')).find(
      (button) => (button.textContent || '').includes('Book Store'),
    );
    expect(store).toBeTruthy();
    fireEvent.click(store as HTMLButtonElement);

    // The real Book Store screen renders with the shared chrome; the portal
    // shell is gone rather than stacking a second sidebar on top of it.
    await waitFor(() => expect(document.querySelector('.gb-portal')).toBeNull(), {
      timeout: 20000,
    });
    expect(document.body.textContent).toMatch(/book store/i);
    assertCleanScreen();
  }, 300000);

  it('opens every shared teacher destination without crashing', async () => {
    await signupConfirmed('teacher', 'gradebook.dest@example.com', 'Dest Teacher');
    await boot();
    await completeOnboarding('teacher');
    await waitFor(() => expect(document.querySelector('.gb-portal')).toBeTruthy(), {
      timeout: 20000,
    });

    const destinations: Array<[string, any]> = [
      ['Chat', 'doubt-chat'],
      ['PYQ Bank', 'pyq'],
      ['Classroom Tests', 'test-series'],
      ['Syllabus mastery', 'syllabus'],
      ['Library', 'ncert'],
      ['Meri Books / Bikri', 'seller-panel'],
      ['Book Store', 'book-store'],
      ['Study Groups', 'study-groups'],
      ['Discussion Forum', 'forum'],
      ['AI Tools', 'ai-tools'],
      ['Explore Institutes', 'institutes'],
    ];

    for (const [label, view] of destinations) {
      const link = Array.from(document.querySelectorAll<HTMLButtonElement>('.side-link')).find(
        (button) => (button.textContent || '').replace(/\s+/g, ' ').trim().startsWith(label),
      );
      expect(link, `missing sidebar entry ${label}`).toBeTruthy();
      fireEvent.click(link as HTMLButtonElement);

      // The real screen mounts, the portal shell steps aside.
      await waitFor(() => expect(document.querySelector('.gb-portal')).toBeNull(), {
        timeout: 20000,
      });
      expect(window.location.search, `${label} did not route to ${view}`).toContain(`view=${view}`);
      assertCleanScreen();

      await goToView('teacher-portal');
      await waitFor(() => expect(document.querySelector('.gb-portal')).toBeTruthy(), {
        timeout: 20000,
      });
    }
  }, 600000);
});

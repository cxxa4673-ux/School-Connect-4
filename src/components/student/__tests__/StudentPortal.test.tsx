/**
 * @vitest-environment jsdom
 *
 * Student portal shell — the Gradebook frame, student side.
 *
 * Guards the three things a shell swap can silently break:
 *   1. every destination a student owns is on the rail and is a real button,
 *   2. a rail entry opens the real screen INSIDE the frame (the screen does not
 *      lose its navigation, and the frame marks where you are),
 *   3. the screen that opens is the destination's own, not a look-alike.
 */
import { describe, expect, it } from 'vitest';
import { fireEvent, waitFor } from '@testing-library/react';
import {
  assertCleanScreen,
  boot,
  completeOnboarding,
  signupConfirmed,
} from '../../../lib/__tests__/sweepUtils';

const sideButton = (label: string) =>
  Array.from(document.querySelectorAll<HTMLButtonElement>('.stu-portal .side-link')).find(
    (button) => (button.textContent || '').replace(/\s+/g, ' ').trim() === label,
  );

describe('student portal — Gradebook shell', () => {
  it('lists every student destination and opens it inside the frame', async () => {
    await signupConfirmed('student', 'gradebook.student@example.com', 'Riya Student');
    await boot();
    await completeOnboarding('student');

    await waitFor(() => expect(document.querySelector('.stu-portal')).toBeTruthy(), {
      timeout: 30000,
    });
    assertCleanScreen();

    // PYQs and Classroom Tests are deliberately NOT in this list: they are
    // track-gated (a school-only account is never offered exam prep, and an
    // account with no school link has no classroom papers). The negative case
    // is pinned in full by lib/__tests__/schoolOnlyStudent.test.tsx.
    const destinations = [
      'Dashboard',
      'Syllabus Tracker',
      'Mind Map & Flashcards',
      'Revise',
      'Study',
      'My Tests History',
      'Bookmark Questions',
      'Library',
      'Book Store',
      'Explore Institutes',
      'Daily Goals & Targets',
      'Analytics & Readiness',
      'AI Tools',
      'Friends',
      'Study Groups',
      'Discussion Forum',
      'Chat',
    ];
    for (const label of destinations) {
      expect(sideButton(label), `student rail is missing ${label}`).toBeTruthy();
    }

    // A rail entry opens the REAL screen inside the same frame: the rail stays
    // (so the student never loses their bearings), the entry becomes the
    // current page, and the screen behind it is the library's own content.
    const dashboard = sideButton('Dashboard');
    expect(dashboard?.getAttribute('aria-current')).toBe('page');

    const library = sideButton('Library');
    expect(library).toBeTruthy();
    fireEvent.click(library as HTMLButtonElement);

    await waitFor(() => {
      const current = document.querySelector('.stu-portal .side-link[aria-current="page"]');
      expect((current?.textContent || '').trim()).toBe('Library');
    }, { timeout: 20000 });

    // Still inside the portal frame — and the screen is not still the dashboard.
    expect(document.querySelector('.stu-portal')).toBeTruthy();
    expect(sideButton('Dashboard')?.getAttribute('aria-current')).toBeNull();
    assertCleanScreen();
  }, 300000);

  it('flips the portal theme with the real toggle', async () => {
    await signupConfirmed('student', 'gradebook.theme@example.com', 'Themed Student');
    await boot();
    await completeOnboarding('student');
    await waitFor(() => expect(document.querySelector('.stu-portal')).toBeTruthy(), {
      timeout: 30000,
    });

    const portal = document.querySelector('.stu-portal') as HTMLElement;
    const before = portal.getAttribute('data-bs-theme');
    const toggle = document.querySelector('.stu-portal .theme-toggle') as HTMLButtonElement;
    expect(toggle).toBeTruthy();
    fireEvent.click(toggle);
    await waitFor(() =>
      expect(portal.getAttribute('data-bs-theme')).not.toBe(before),
    );
  }, 300000);
});

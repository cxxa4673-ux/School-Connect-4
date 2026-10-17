/**
 * @vitest-environment jsdom
 *
 * Student portal shell — the Gradebook frame, student side.
 *
 * Guards the two things a shell swap can silently break:
 *   1. every destination a student owns is on the rail and is a real button,
 *   2. leaving the dashboard through a rail entry lands on the real view
 *      (the portal frame is gone, the shared chrome is back).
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
  it('lists every student destination and leaves the portal on navigation', async () => {
    await signupConfirmed('student', 'gradebook.student@example.com', 'Riya Student');
    await boot();
    await completeOnboarding('student');

    await waitFor(() => expect(document.querySelector('.stu-portal')).toBeTruthy(), {
      timeout: 30000,
    });
    assertCleanScreen();

    const destinations = [
      'Dashboard',
      'Syllabus Tracker',
      'Mind Map & Flashcards',
      'Revise',
      'Study',
      'Previous Year Questions (PYQs)',
      'Classroom Tests',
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

    // A rail entry opens the REAL screen: the portal frame goes away and the
    // shared chrome takes over, exactly like the teacher portal's shortcuts.
    const library = sideButton('Library');
    expect(library).toBeTruthy();
    fireEvent.click(library as HTMLButtonElement);
    await waitFor(() => expect(document.querySelector('.stu-portal')).toBeNull(), {
      timeout: 20000,
    });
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

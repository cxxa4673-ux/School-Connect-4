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
import { canUserAccessView } from '../../../lib/viewRoute';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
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
    expect(document.querySelector('[data-testid="plan-entitlement-banner"]')).toBeTruthy();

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
      [/CBT Studio/i, /CBT Studio\./i],
      [/Gradebook/i, /The gradebook\./i],
      [/Attendance/i, /Attendance register\./i],
      [/Assignments/i, /Assignments & rubric\./i],
      /* The sandbox question bank and the standalone authoring form are admin
         surfaces now; the desk's report page sits where they used to. */
      [/Class performance/i, /Class performance\./i],
      [/Dashboard/i, /Good (morning|afternoon|evening), Tanay\./i],
    ];

    for (const [buttonLabel, expectedTitle] of screens) {
      const button = sideButton(buttonLabel);
      expect(button, `sidebar is missing ${buttonLabel}`).toBeTruthy();
      fireEvent.click(button as HTMLButtonElement);
      await waitFor(() => expect(pageTitle()).toMatch(expectedTitle), { timeout: 15000 });
      const isDashboardTab = /Dashboard/i.test(buttonLabel.source);
      if (isDashboardTab) {
        expect(document.querySelector('[data-testid="plan-entitlement-banner"]')).toBeTruthy();
      } else {
        expect(document.querySelector('[data-testid="plan-entitlement-banner"]')).toBeNull();
      }
      assertCleanScreen();
      assertUniqueIds();
      assertLabelledByResolves();
    }

    // Doubts and the marketplace used to be desk tabs. Both are gone on
    // purpose: a doubt is answered in Chat, and selling happens in the Book
    // Store. The rail must not offer either as a dead destination.
    expect(sideButton(/^Doubts/i)).toBeUndefined();
    expect(sideButton(/^Marketplace/i)).toBeUndefined();

    // Every destination a school teacher actually carries must still be
    // reachable from the portal — the redesign replaced the shared sidebar.
    // The learner surfaces (PYQ bank, the student mock catalogue) are gone on
    // purpose: a teacher's audience is their own batches, not an independent
    // JEE/NEET candidate. CBT papers open from the desk, and the syllabus
    // tracker stays.
    const destinations = [
      'Chat',
      'Syllabus tracker',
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

    const sideLabels = Array.from(document.querySelectorAll('.side-link')).map((el) =>
      (el.textContent || '').replace(/\s+/g, ' ').trim(),
    );
    expect(sideLabels.some((label) => label.startsWith('PYQ Bank'))).toBe(false);
    // And the deep link is closed too — hiding a nav item alone would leave a
    // working /?view=pyq address for a teacher.
    expect(canUserAccessView({ role: 'teacher' } as never, 'pyq' as never)).toBe(false);

    // Theme toggle is the real ThemeContext control, not a decorative moon.
    const portal = document.querySelector('.gb-portal') as HTMLElement;
    const before = portal.getAttribute('data-bs-theme');
    const toggle = document.querySelector('.theme-toggle') as HTMLButtonElement;
    expect(toggle).toBeTruthy();
    fireEvent.click(toggle);
    await waitFor(() =>
      expect(portal.getAttribute('data-bs-theme')).not.toBe(before),
    );
    expect(document.querySelector('[data-testid="plan-entitlement-banner"]')).toBeTruthy();
    expect(document.querySelector('.plan-entitlement-banner')).toBeTruthy();
  }, 300000);

  it('opens the redesigned teacher profile with real teaching fields and section shortcuts', async () => {
    await signupConfirmed('teacher', 'gradebook.profile@example.com', 'Asha Teacher');
    await boot();
    await completeOnboarding('teacher');
    await waitFor(() => expect(document.querySelector('.gb-portal')).toBeTruthy(), {
      timeout: 20000,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Edit profile' }));
    await waitFor(() => expect(screen.getByTestId('teacher-profile-overview')).toBeTruthy(), {
      timeout: 15000,
    });
    const profileOverview = screen.getByTestId('teacher-profile-overview');
    expect(profileOverview.querySelector('h3')?.textContent).toBe('Asha Teacher');
    expect(profileOverview.textContent).toContain('PROFESSIONAL PROFILE');
    expect(document.getElementById('teacher-profile-details')).toBeTruthy();
    expect(document.getElementById('teacher-profile-contact')).toBeTruthy();
    expect(document.getElementById('teacher-profile-security')).toBeTruthy();
    assertCleanScreen();
  }, 300000);

  it('opens the store inside the desk, keeping the portal frame', async () => {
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

    // The store opens INSIDE the desk: the rail stays, and the screen mounts in
    // the desk's own page slot in the template's paper scope. Dropping back to
    // the shared dark chrome here is the regression this pins.
    await waitFor(() => expect(document.querySelector('[data-embedded-view="book-store"]')).toBeTruthy(), {
      timeout: 20000,
    });
    expect(document.querySelector('[data-testid="plan-entitlement-banner"]')).toBeNull();
    expect(document.querySelector('.gb-portal')).toBeTruthy();
    expect(document.body.textContent).toMatch(/book store/i);
    assertCleanScreen();
  }, 300000);

  it('leaves an embedded screen when the rail asks for a tab', async () => {
    await signupConfirmed('teacher', 'gradebook.escape@example.com', 'Escape Teacher');
    await boot();
    await completeOnboarding('teacher');
    await waitFor(() => expect(document.querySelector('.gb-portal')).toBeTruthy(), {
      timeout: 20000,
    });

    const railButton = (label: string) =>
      Array.from(document.querySelectorAll<HTMLButtonElement>('.side-link')).find((button) =>
        (button.textContent || '').replace(/\s+/g, ' ').trim().startsWith(label),
      );

    fireEvent.click(railButton('Book Store') as HTMLButtonElement);
    await waitFor(
      () => expect(document.querySelector('[data-embedded-view="book-store"]')).toBeTruthy(),
      { timeout: 20000 },
    );

    // The rail must stay usable while an embedded screen is up. Before this,
    // `go(tab)` changed the hidden tab and left the store on screen, so the
    // whole sidebar read as dead.
    fireEvent.click(railButton('My Batches') as HTMLButtonElement);
    await waitFor(() => expect(pageTitle()).toMatch(/My batches\./i), { timeout: 20000 });
    expect(document.querySelector('[data-embedded-view="book-store"]')).toBeNull();
    expect(document.querySelector('.gb-embedded')).toBeNull();
    assertCleanScreen();
  }, 300000);

  it('opens Chat inside the desk, keeping the portal frame', async () => {
    await signupConfirmed('teacher', 'gradebook.chat@example.com', 'Chat Teacher');
    await boot();
    await completeOnboarding('teacher');
    await waitFor(() => expect(document.querySelector('.gb-portal')).toBeTruthy(), {
      timeout: 20000,
    });

    const chat = Array.from(document.querySelectorAll<HTMLButtonElement>('.side-link')).find(
      (button) => (button.textContent || '').replace(/\s+/g, ' ').trim().startsWith('Chat'),
    );
    expect(chat, 'the rail must offer Chat').toBeTruthy();
    fireEvent.click(chat as HTMLButtonElement);

    // The messenger mounts in the desk's page slot. Before this, the click
    // dropped the teacher out of the portal into the shared dark chrome —
    // which read as "chat didn't open at all".
    await waitFor(
      () => expect(document.querySelector('#doubt-chat-system-container')).toBeTruthy(),
      { timeout: 20000 },
    );
    expect(document.querySelector('.gb-portal')).toBeTruthy();
    expect(document.querySelector('.gb-embedded.is-chat')).toBeTruthy();
    expect(document.querySelector('[data-embedded-view="doubt-chat"]')).toBeTruthy();
    expect(document.body.textContent).toMatch(/Chat — messages, doubts and class groups/i);
    assertCleanScreen();
  }, 300000);

  it('opens every shared teacher destination without crashing', async () => {
    await signupConfirmed('teacher', 'gradebook.dest@example.com', 'Dest Teacher');
    await boot();
    await completeOnboarding('teacher');
    await waitFor(() => expect(document.querySelector('.gb-portal')).toBeTruthy(), {
      timeout: 20000,
    });

    // Shared screens the desk keeps its frame around. The view id is what the
    // embedded slot carries; the rail must survive the click either way.
    const destinations: Array<[string, any]> = [
      ['Syllabus tracker', 'syllabus'],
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

      // The screen mounts in the desk's page slot — the desk frame (and its
      // cream paper scope) is never replaced by the legacy chrome.
      await waitFor(
        () => expect(document.querySelector(`[data-embedded-view="${view}"]`)).toBeTruthy(),
        { timeout: 20000 },
      );
      expect(document.querySelector('.gb-portal')).toBeTruthy();
      // Not an empty frame: the screen itself is mounted inside the slot.
      expect(
        (document.querySelector('[data-embedded-view]')?.textContent || '').trim().length,
        `${label} rendered an empty desk slot`,
      ).toBeGreaterThan(40);
      expect(window.location.search, `${label} did not route to ${view}`).toContain(`view=${view}`);
      assertCleanScreen();

      await goToView('teacher-portal');
      await waitFor(() => expect(document.querySelector('.gb-portal')).toBeTruthy(), {
        timeout: 20000,
      });
    }

    // Chat is the newest embedded destination (see the dedicated spec above);
    // it keeps the desk frame and gets a definite-height box for its composer.
    const chat = Array.from(document.querySelectorAll<HTMLButtonElement>('.side-link')).find(
      (button) => (button.textContent || '').replace(/\s+/g, ' ').trim().startsWith('Chat'),
    );
    expect(chat, 'missing sidebar entry Chat').toBeTruthy();
    fireEvent.click(chat as HTMLButtonElement);
    await waitFor(
      () => expect(document.querySelector('[data-embedded-view="doubt-chat"]')).toBeTruthy(),
      { timeout: 20000 },
    );
    expect(window.location.search).toContain('view=doubt-chat');
    assertCleanScreen();
  }, 600000);
});

describe('teacher portal — chrome, and the chat owns the window', () => {
  it('keeps the top bar on the dashboard only and lets Chat fill the desk', async () => {
    await signupConfirmed('teacher', 'chrome.teacher@example.com', 'Chrome Teacher');
    await boot();
    await completeOnboarding('teacher');
    await waitFor(() => expect(document.querySelector('.gb-portal')).toBeTruthy(), {
      timeout: 20000,
    });

    // Dashboard: the page-context bar is there (search, batch filter, account).
    expect(document.querySelector('.topbar-search')).toBeTruthy();

    const batches = sideButton(/^My Batches/i);
    expect(batches).toBeTruthy();
    fireEvent.click(batches as HTMLButtonElement);
    await waitFor(() => expect(pageTitle()).toMatch(/My batches\./i), { timeout: 15000 });

    // Every other tab drops it — the content starts at the top of the column.
    expect(document.querySelector('.topbar-search')).toBeNull();
    expect(document.querySelector('.gb-portal')?.className).toContain('no-topbar');

    const chat = sideButton(/^Chat/i);
    expect(chat).toBeTruthy();
    fireEvent.click(chat as HTMLButtonElement);
    await waitFor(
      () => expect(document.querySelector('[data-embedded-view="doubt-chat"]')).toBeTruthy(),
      { timeout: 20000 },
    );

    const portal = document.querySelector('.gb-portal') as HTMLElement;
    // No page gutter, no card frame: the messenger is the screen.
    expect(portal.className).toContain('is-chat-view');
    expect(document.querySelector('.topbar-search')).toBeNull();

    // The messenger paints with the desk's `.gb-portal` tokens, so its scope must know
    // which theme is on — otherwise it stayed cream in dark mode.
    const container = document.querySelector('#doubt-chat-system-container') as HTMLElement;
    expect(container).toBeTruthy();
    expect(container.closest('.gb-portal')).toBe(portal);
    expect(['light', 'dark']).toContain(portal.getAttribute('data-bs-theme')); // shared chat inherits the teacher shell's theme
  }, 300000);

  it('mobile bottom bar resets internal desk tabs back to overview when Faculty is tapped', async () => {
    await signupConfirmed('teacher', 'gradebook.mobilenav@example.com', 'Mobile Teacher');
    await boot();
    await completeOnboarding('teacher');
    await waitFor(() => expect(document.querySelector('.gb-portal')).toBeTruthy(), {
      timeout: 20000,
    });

    // Switch to an internal tab (Gradebook) where currentView stays 'teacher-portal'
    const gradebookBtn = sideButton(/^Gradebook/i);
    expect(gradebookBtn).toBeTruthy();
    fireEvent.click(gradebookBtn as HTMLButtonElement);
    await waitFor(() => expect(pageTitle()).toMatch(/The gradebook\./i), { timeout: 30000 });

    // Tap Faculty (Home) on MobileBottomNavigation -> must return to Dashboard overview
    const mobileHome = document.getElementById('mobile-nav-home-tab');
    expect(mobileHome).toBeTruthy();
    fireEvent.click(mobileHome as HTMLButtonElement);
    await waitFor(() => expect(pageTitle()).toMatch(/Good (morning|afternoon|evening), Mobile\./i), {
      timeout: 30000,
    });

    // Tap Library on MobileBottomNavigation -> opens embedded Library inside desk
    const mobileLib = document.getElementById('mobile-nav-library-tab');
    expect(mobileLib).toBeTruthy();
    fireEvent.click(mobileLib as HTMLButtonElement);
    await waitFor(() => expect(document.querySelector('[data-embedded-view="ncert"]')).toBeTruthy(), {
      timeout: 30000,
    });

    // Switch to CBT Studio first, then embedded Library, then Faculty -> must land on overview, not stuck on CBT Studio
    const cbtBtn = Array.from(document.querySelectorAll<HTMLButtonElement>('.side-link')).find((b) =>
      /^CBT Studio/i.test((b.textContent || '').replace(/\s+/g, ' ').trim()),
    );
    expect(cbtBtn).toBeTruthy();
    fireEvent.click(cbtBtn as HTMLButtonElement);
    await waitFor(() => expect(pageTitle()).toMatch(/CBT Studio\./i), { timeout: 30000 });
    fireEvent.click(document.getElementById('mobile-nav-library-tab') as HTMLButtonElement);
    await waitFor(() => expect(document.querySelector('[data-embedded-view="ncert"]')).toBeTruthy(), {
      timeout: 30000,
    });
    fireEvent.click(document.getElementById('mobile-nav-home-tab') as HTMLButtonElement);
    await waitFor(() => expect(pageTitle()).toMatch(/Good (morning|afternoon|evening), Mobile\./i), {
      timeout: 30000,
    });
  }, 300000);

  it('institution mobile bottom bar resets internal Registrar tabs back to Campus overview', async () => {
    await signupConfirmed('institution_admin', 'campus.mobilenav@example.com', 'Vikram Registrar');
    await boot();
    await completeOnboarding('institution_admin');
    await waitFor(() => expect(document.querySelector('[data-testid="institution-portal"]')).toBeTruthy(), {
      timeout: 20000,
    });

    // Click an internal Registrar rail tab (Attendance) where currentView remains 'institution-portal'
    const attendanceLink = Array.from(document.querySelectorAll<HTMLAnchorElement>('.inst-portal .sidebar a')).find(
      (a) => (a.textContent || '').trim() === 'Attendance',
    );
    expect(attendanceLink).toBeTruthy();
    fireEvent.click(attendanceLink as HTMLAnchorElement);
    await waitFor(() => {
      const current = document.querySelector('.inst-portal .sidebar [aria-current="page"]');
      expect((current?.textContent || '').trim()).toBe('Attendance');
    });

    // Tap Campus (Home) on MobileBottomNavigation -> must reset Registrar console back to Dashboard overview
    const mobileCampus = document.getElementById('mobile-nav-home-tab');
    expect(mobileCampus).toBeTruthy();
    fireEvent.click(mobileCampus as HTMLButtonElement);
    await waitFor(() => {
      const current = document.querySelector('.inst-portal .sidebar [aria-current="page"]');
      expect((current?.textContent || '').trim()).toBe('Dashboard');
    });

    // Tap Tests (2nd tab), Library (5th tab), AI Mentor (header sparkle), and Chat (4th tab)
    fireEvent.click(document.getElementById('mobile-nav-study-tab') as HTMLButtonElement);
    await waitFor(() => {
      const current = document.querySelector('.inst-portal .sidebar [aria-current="page"]');
      expect((current?.textContent || '').trim()).toBe('Examinations');
    });

    fireEvent.click(document.getElementById('mobile-nav-library-tab') as HTMLButtonElement);
    await waitFor(() => expect(document.querySelector('[data-testid="institution-embedded"]')).toBeTruthy(), {
      timeout: 15000,
    });

    // Campus staff have no AI slot in the bottom bar: Ask Connect AI lives in
    // Quick Search in the phone header, which only mounts below 768px — so switch to a phone width
    // for this step, then restore the desktop width.
    const desktopWidth = window.innerWidth;
    const setViewportWidth = (w: number) => {
      Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: w });
      act(() => {
        window.dispatchEvent(new Event('resize'));
      });
    };
    setViewportWidth(390);
    try {
      await waitFor(() => expect(document.querySelector('button[aria-label="Quick search"]')).toBeTruthy(), {
        timeout: 15000,
      });
      fireEvent.click(document.querySelector('button[aria-label="Quick search"]') as HTMLButtonElement);
      await waitFor(() => expect(document.getElementById('mobile-header-ai-mentor')).toBeTruthy(), {
        timeout: 15000,
      });
      fireEvent.click(document.getElementById('mobile-header-ai-mentor') as HTMLButtonElement);
      await waitFor(() => expect(document.getElementById('ai-mentor-sheet')).toBeTruthy(), {
        timeout: 15000,
      });
    } finally {
      setViewportWidth(desktopWidth);
    }

    // Tapping Chat closes the AI Mentor sheet and opens DoubtChatSystem INSIDE the Registrar console
    fireEvent.click(document.getElementById('mobile-nav-chat-tab') as HTMLButtonElement);
    await waitFor(() => expect(document.getElementById('doubt-chat-system-container')).toBeTruthy(), {
      timeout: 15000,
    });
    expect(document.getElementById('ai-mentor-sheet')).toBeNull();
    expect(document.querySelector('[data-testid="institution-portal"]')).toBeTruthy();
    expect(document.querySelector('[data-testid="institution-embedded"][data-embedded-view="doubt-chat"]')).toBeTruthy();
    expect(document.getElementById('core-navigation-sidebar')).toBeNull();

    // Tapping Campus from Chat brings back the Registrar console on Dashboard overview
    fireEvent.click(document.getElementById('mobile-nav-home-tab') as HTMLButtonElement);
    await waitFor(() => expect(document.querySelector('[data-testid="institution-portal"]')).toBeTruthy(), {
      timeout: 15000,
    });
    const finalCurrent = document.querySelector('.inst-portal .sidebar [aria-current="page"]');
    expect((finalCurrent?.textContent || '').trim()).toBe('Dashboard');
  }, 300000);
});

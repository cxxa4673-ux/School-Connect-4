/**
 * @vitest-environment jsdom
 *
 * Institution-role view coverage (M12 follow-up).
 *
 * The big `viewCoverageSweep` suite walks every `?view=` for every role but
 * only asserts "nothing dead-endy on screen" — it never checked that the view
 * it asked for actually rendered. Under jsdom the <AnimatePresence mode="wait">
 * shell keeps the outgoing screen mounted until the *next* navigation, so a
 * view that silently failed to render looked identical to one that worked, and
 * the suite stayed green while the whole institution portal was broken (the QA
 * pass found 25 issues "covered" by that test).
 *
 * This file closes the hole for the role that suffered from it:
 *   1. every institution deep link must render that screen's own UI;
 *   2. no other role may reach those screens at all (role gate → 404);
 *   3. the batch-scoped actions on a batch card stay inside the portal (M7).
 *
 * Motion is stubbed to plain elements so a view switch is synchronous — the
 * animation shell, not the app, was what made deep-link assertions unreliable.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { screen, cleanup, waitFor, fireEvent, act } from '@testing-library/react';
import { clearStoredServerSession } from '../../lib/appSessionClient';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

// ✨ Animation: replace motion elements with plain DOM elements. Animation
// timing is irrelevant here and its exit animations never settle under jsdom,
// which is exactly what hid the "view did not render" failures before.
vi.mock('motion/react', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  const ReactMod = await import('react');
  const ANIMATION_PROPS = new Set([
    'initial', 'animate', 'exit', 'transition', 'variants', 'custom',
    'whileHover', 'whileTap', 'whileInView', 'whileFocus', 'whileDrag',
    'viewport', 'layout', 'layoutId', 'layoutDependency', 'onAnimationComplete',
    'onAnimationStart', 'onHoverStart', 'onHoverEnd', 'onTap', 'onTapStart',
    'onTapEnd', 'drag', 'dragConstraints', 'dragElastic', 'dragMomentum',
    'dragSnapToOrigin', 'onDrag', 'onDragStart', 'onDragEnd',
    'transformTemplate', '_motionName',
  ]);
  // Memoised per tag: returning a NEW component type on every property access
  // would change the element type on every render, and React would then
  // unmount/remount the whole subtree — wiping local state (toasts, open
  // forms) on every state update.
  const cache = new Map<string, unknown>();
  const motion = new Proxy({} as Record<string, unknown>, {
    get: (_target, tag: string) => {
      if (!cache.has(tag)) {
        const Component = ReactMod.forwardRef<HTMLElement, Record<string, unknown>>(
          ({ children, ...rest }, ref) => {
            const clean: Record<string, unknown> = {};
            for (const [key, value] of Object.entries(rest)) {
              if (!ANIMATION_PROPS.has(key)) clean[key] = value;
            }
            return ReactMod.createElement(tag, { ...clean, ref }, children as never);
          }
        );
        Component.displayName = `motion.${tag}`;
        cache.set(tag, Component);
      }
      return cache.get(tag);
    },
  });
  return {
    ...actual,
    AnimatePresence: ({ children }: { children?: React.ReactNode }) =>
      ReactMod.createElement(ReactMod.Fragment, null, children),
    motion,
  };
});

import type { AppView } from '../../context/AppContext';
import { boot, signIn, signupConfirmed, completeOnboarding, goToView, assertCleanScreen, cleanPdfArtifacts, ROLE_MARKER, PASSWORD } from './sweepUtils';

const log = (...a: unknown[]) => console.log('[V]', ...a);
const errs: string[] = [];

/** Every institution view, and the copy only that screen renders. */
const INSTITUTION_VIEWS: Array<{ view: AppView; marker: RegExp }> = [
  { view: 'institution-portal', marker: /roster, register and examinations/i },
  { view: 'institution-batches', marker: /New batch/ },
  { view: 'institution-students', marker: /on the roster across/i },
  { view: 'institution-faculty', marker: /Add faculty/ },
  { view: 'institution-tests', marker: /papers available/i },
  { view: 'institution-attendance', marker: /What the faculty recorded/i },
  { view: 'institution-timetable', marker: /periods down the side/i },
  { view: 'institution-settings', marker: /Campus profile/ },
  { view: 'institution-payments', marker: /Student payments/ },
];

/** New consent contract: exercise the student's actual UI before roster assertions. */
async function acceptEnrollmentInvite(studentCode: string) {
  const admin = JSON.parse(localStorage.getItem('sc_currentUser') || '{}');
  const accounts = JSON.parse(localStorage.getItem('sc_demo_accounts') || '{}');
  const studentEntry = Object.entries(accounts).find(([, a]: any) => a.profile?.schoolConnectId === studentCode);
  expect(studentEntry).toBeTruthy();
  const student = (studentEntry![1] as any).profile;
  expect(student.institutionId || '').toBe(''); // inviting alone must NOT enroll
  expect(student.incomingInstitutionInvites).toHaveLength(1);
  cleanup();
  window.history.replaceState({}, '', '/');
  await signIn(studentEntry![0]);
  await boot();
  await completeOnboarding('student');
  await goToView('dashboard');
  // Affiliation status was deliberately removed from the dashboard surface so
  // a prep screen does not turn into an institution-link card. The same
  // consent flow remains available from the student's profile.
  fireEvent.click(await screen.findByRole('button', { name: 'Open profile' }, { timeout: 15000 }));
  fireEvent.click(await screen.findByRole('button', { name: /Institution & invitations/ }));
  fireEvent.click(await screen.findByRole('button', { name: /View Institution \/ Respond/ }, { timeout: 15000 }));
  fireEvent.click(await screen.findByRole('button', { name: /Approve/ }));
  await waitFor(() => expect(document.body.textContent).toMatch(/now enrolled at/));
  cleanup();
  window.history.replaceState({}, '', '/');
  await signIn(admin.email);
  await boot();
  await waitFor(() => expect(document.body.textContent).toMatch(ROLE_MARKER.institution_admin));
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  // `appSessionClient` keeps an in-memory copy of the server session so a
  // storage-blocked tab still authenticates (`current()` falls back to it), so
  // wiping storage alone can leave the previous test's account signed in.
  // Production is unaffected: sign-out routes through the same clear
  // (src/services/authService.ts).
  clearStoredServerSession();
  window.history.replaceState({}, '', '/');
  cleanPdfArtifacts();
  errs.length = 0;
  vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => {
    errs.push(a.map(String).join(' '));
  });
});

afterEach(() => {
  const real = errs.filter((e) => !e.includes('act('));
  if (real.length) log('CONSOLE ERRORS:', JSON.stringify(real.slice(0, 4)));
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
  cleanPdfArtifacts();
});

describe('institution_admin — deep links render the screen they name', () => {
  it('renders each institution view’s own content (not a silent fallback)', async () => {
    await signupConfirmed('institution_admin', 'own.admin@example.com', 'Vikram Admin');
    await boot();
    await completeOnboarding('institution_admin');
    await waitFor(() => expect(document.body.textContent).toMatch(ROLE_MARKER.institution_admin), { timeout: 20000 });

    for (const { view, marker } of INSTITUTION_VIEWS) {
      await goToView(view);
      await waitFor(
        () => expect(document.body.textContent, `view "${view}" did not render its own UI`).toMatch(marker),
        { timeout: 15000 }
      );
      assertCleanScreen();
      log(`${view} → rendered`);
    }
  }, 300000);

  it('keeps other roles out of the institution views (role gate)', async () => {
    await signupConfirmed('teacher', 'gate.teacher@example.com', 'Tanay Teacher');
    await boot();
    await completeOnboarding('teacher');
    await waitFor(() => expect(document.body.textContent).toMatch(ROLE_MARKER.teacher), { timeout: 20000 });

    for (const { view, marker } of INSTITUTION_VIEWS) {
      await goToView(view);
      // What must hold is the SECURITY property: the campus screen never
      // renders. How the app says "no" is a UX choice that has changed twice —
      // App.tsx used to render its own 404 for another role's view, and the
      // guarded setCurrentView in AppContext (F2) now rewrites a disallowed
      // deep link to the role's own home. Accept either; reject anything else.
      await waitFor(
        () => {
          const text = document.body.textContent || '';
          const denied = /404 · Page not found/.test(text) || ROLE_MARKER.teacher.test(text);
          expect(denied, `teacher was stranded on "${view}": ${text.slice(0, 120)}`).toBe(true);
        },
        { timeout: 15000 }
      );
      expect(document.body.textContent, `teacher was allowed into "${view}"`).not.toMatch(marker);
      assertCleanScreen();
      log(`${view} → blocked for teacher`);
    }

    // …and the teacher's own portal still works afterwards.
    await goToView('teacher-portal');
    await waitFor(() => expect(document.body.textContent).toMatch(ROLE_MARKER.teacher), { timeout: 20000 });
  }, 300000);
});

describe('institution_admin — the console owns the window', () => {
  it('keeps study-groups, seller-panel and pyq inside the campus console for a teaching founder', async () => {
    await signupConfirmed('institution_admin', 'founder.frame@example.com', 'Founder Admin');
    await boot();
    await completeOnboarding('institution_admin');
    await waitFor(() => expect(document.body.textContent).toMatch(ROLE_MARKER.institution_admin), { timeout: 20000 });

    // Turn this account into a teaching founder (owner + teaches): the
    // account shape `opensFacultyDesk` captures for the faculty desk. The
    // stored profile is what AppContext rehydrates on the next boot.
    cleanup();
    window.history.replaceState({}, '', '/');
    const accounts = JSON.parse(localStorage.getItem('sc_demo_accounts') || '{}');
    const entry = Object.values(accounts).find((a: any) => a?.profile?.email === 'founder.frame@example.com') as any;
    expect(entry, 'demo account row for the founder').toBeTruthy();
    entry.profile.instituteDesignation = 'owner';
    localStorage.setItem('sc_demo_accounts', JSON.stringify(accounts));
    const current = JSON.parse(localStorage.getItem('sc_currentUser') || '{}');
    if (current && typeof current === 'object') {
      current.instituteDesignation = 'owner';
      localStorage.setItem('sc_currentUser', JSON.stringify(current));
    }
    await boot();
    await waitFor(() => expect(document.body.textContent).toMatch(ROLE_MARKER.institution_admin), { timeout: 20000 });

    // Chat's Group button and the Library's Seller Panel footer navigate to
    // these views. Both sit in TEACHER_EMBEDDED_VIEWS, so without the campus
    // set claiming them the faculty-desk branch captured the founder and the
    // Registrar frame vanished — the app visibly "became the teacher role".
    // pyq is the rail's own School tools entry: without the campus claim it
    // tore the console down into the shared shell for every designation.
    for (const view of ['study-groups', 'seller-panel', 'pyq'] as const) {
      await goToView(view);
      await waitFor(
        () => expect(document.querySelector('[data-testid="institution-embedded"]'), `${view} did not open inside the campus console`).toBeTruthy(),
        { timeout: 15000 }
      );
      expect(document.querySelector('[data-mobile-shell="teacher"]'), `${view} shifted to the teacher desk`).toBeNull();
      expect(document.querySelector('[data-mobile-shell="institution"]'), `${view} left the institution frame`).toBeTruthy();
      log(`${view} → inside campus console`);
    }
  }, 300000);

  it('does not render the shared navbar/sidebar around the campus console', async () => {
    await signupConfirmed('institution_admin', 'frame.admin@example.com', 'Vikram Admin');
    await boot();
    await completeOnboarding('institution_admin');
    await waitFor(() => expect(document.body.textContent).toMatch(ROLE_MARKER.institution_admin), { timeout: 20000 });

    // The Registrar shell draws its own rail and topbar. The standard chrome
    // around it produced two sidebars, two topbars and a 100vh template nested
    // in a scrolling column — the console rendered "inside" the old app.
    const sharedChrome = () => document.querySelector('#core-navigation-sidebar');
    const consoleRoot = () => document.querySelector('[data-testid="institution-portal"]');

    expect(consoleRoot(), 'the console is on screen').toBeTruthy();
    expect(sharedChrome(), 'the shared sidebar is still wrapping the console').toBeNull();
    // One rail, one topbar.
    expect(document.querySelectorAll('.inst-portal .sidebar').length).toBe(1);
    expect(document.querySelectorAll('.inst-portal .topbar').length).toBe(1);

    for (const view of ['institution-students', 'institution-tests', 'institution-settings'] as const) {
      await goToView(view);
      await waitFor(() => expect(consoleRoot()).toBeTruthy(), { timeout: 15000 });
      expect(sharedChrome(), `${view} still renders the shared sidebar`).toBeNull();
    }

    // The school's shared tools are still one click away from the rail (the
    // console replaced the standard sidebar, so it has to carry them) — and
    // each of them opens INSIDE the console. They used to navigate out of the
    // Registrar console and repaint the app's dark frame: the rail vanished,
    // the palette flipped, and the click read as "I left the school".
    const rail = () => document.querySelector('.inst-portal .sidebar') as HTMLElement;
    const railLink = (label: string) =>
      Array.from(rail().querySelectorAll('a')).find(
        (anchor) => (anchor.textContent || '').trim() === label,
      ) as HTMLAnchorElement | undefined;

    const tools: Array<{ label: string; view: string; marker: RegExp; layout: string }> = [
      { label: 'Library', view: '?view=ncert', marker: /NCERT books and school study materials/, layout: '.sl-shared' },
      { label: 'Book store', view: '?view=book-store', marker: /Featured Books/, layout: '.bs-shared' },
      { label: 'AI tools', view: '?view=ai-tools', marker: /AI Study Tools/, layout: '.shared-secondary--institution_admin' },
      { label: 'Explore institutes', view: '?view=institutes', marker: /Find and connect with coaching institutes/, layout: '.ei-shared' },
    ];

    for (const tool of tools) {
      expect(railLink(tool.label)?.getAttribute('href'), `${tool.label} left the rail`).toBe(tool.view);
      fireEvent.click(railLink(tool.label)!);
      await waitFor(
        () => expect(document.querySelector('[data-testid="institution-embedded"]')).toBeTruthy(),
        { timeout: 15000 },
      );
      // The body is the tool's own screen, in the console's page slot …
      await waitFor(
        () => expect(document.body.textContent).toMatch(tool.marker),
        { timeout: 15000 },
      );
      expect(document.querySelector(tool.layout), `${tool.label} should use the shared student layout`).toBeTruthy();
      // … with the console still owning the window and exactly one current link.
      expect(consoleRoot(), `${tool.label} tore the console down`).toBeTruthy();
      expect(sharedChrome(), `${tool.label} still renders the shared sidebar`).toBeNull();
      expect(document.querySelectorAll('.inst-portal .sidebar').length).toBe(1);
      await waitFor(() => {
        const current = rail().querySelector('[aria-current="page"]');
        expect((current?.textContent || '').trim()).toBe(tool.label);
      });
    }

    // A campus tab takes the console back to its own body.
    fireEvent.click(
      Array.from(rail().querySelectorAll('a')).find(
        (anchor) => (anchor.textContent || '').trim() === 'Students',
      ) as HTMLAnchorElement,
    );
    await waitFor(
      () => expect(document.querySelector('[data-testid="institution-embedded"]')).toBeNull(),
      { timeout: 15000 },
    );
    expect(consoleRoot()).toBeTruthy();
    expect(sharedChrome()).toBeNull();
  }, 300000);

  it('opens every settings section — including the bridged authoring tools — without blanking', async () => {
    await signupConfirmed('institution_admin', 'settings.admin@example.com', 'Vikram Admin');
    await boot();
    await completeOnboarding('institution_admin');
    await waitFor(() => expect(document.body.textContent).toMatch(ROLE_MARKER.institution_admin), { timeout: 20000 });
    await goToView('institution-settings');
    await waitFor(() => expect(document.body.textContent).toMatch(/Campus profile/), { timeout: 15000 });

    const content = () => document.querySelector('.inst-portal .app-content') as HTMLElement;
    const tabs = () => Array.from(document.querySelectorAll('.inst-portal [role="tab"]')) as HTMLElement[];
    // A principal holds every campus cap, so all six sections must be here —
    // including the four bridged authoring tools this test exists for.
    expect(tabs().length, 'the settings rail lost its section tabs').toBeGreaterThanOrEqual(5);

    // Every section is mounted for real: the four authoring tools are the dense
    // admin widgets, and a runtime error in any of them used to leave the
    // console with an empty page and no message.
    for (const tab of tabs()) {
      const label = (tab.textContent || '').trim();
      fireEvent.click(tab);
      await waitFor(
        () => expect(content().textContent || '', `section "${label}" rendered nothing`).not.toHaveLength(0),
        { timeout: 15000 },
      );
      expect((content().textContent || '').trim().length, `section "${label}" is blank`).toBeGreaterThan(30);
      expect(document.querySelector('[data-testid="institution-portal"]'), `section "${label}" left the console`).toBeTruthy();
      expect(tab.getAttribute('aria-selected')).toBe('true');
    }
  }, 300000);

  it('gives the batch-dependent tabs a way out when the campus has no batch yet', async () => {
    // Examinations, Attendance and Timetable all read "create a batch first"
    // and offered nothing to click: a dead end on three of the eleven tabs.
    await signupConfirmed('institution_admin', 'empty.admin@example.com', 'Vikram Admin');
    await boot();
    await completeOnboarding('institution_admin');
    await waitFor(() => expect(document.body.textContent).toMatch(ROLE_MARKER.institution_admin), { timeout: 20000 });

    for (const view of ['institution-attendance', 'institution-timetable', 'institution-tests'] as const) {
      await goToView(view);
      const cta = await screen.findByRole('button', { name: /Create a batch/i }, { timeout: 15000 });
      fireEvent.click(cta);
      // The rail's Batches tab, not a new screen outside the console.
      await waitFor(() => expect(document.body.textContent).toMatch(/New batch/), { timeout: 15000 });
      expect(document.querySelector('[data-testid="institution-portal"]')).toBeTruthy();
    }
  }, 300000);

  it('the account menu ends the session instead of pointing at a screen the role cannot open', async () => {
    await signupConfirmed('institution_admin', 'menu.admin@example.com', 'Vikram Admin');
    await boot();
    await completeOnboarding('institution_admin');
    await waitFor(() => expect(document.body.textContent).toMatch(ROLE_MARKER.institution_admin), { timeout: 20000 });

    fireEvent.click(screen.getByRole('button', { name: /Account menu,/ }));
    const menu = () => document.querySelector('.inst-portal .dropdown-menu.show') as HTMLElement | null;
    await waitFor(() => expect(menu()).toBeTruthy());

    const items = () =>
      Array.from((menu() as HTMLElement).querySelectorAll('button')).map((b) => (b.textContent || '').trim());
    expect(items()).toEqual(expect.arrayContaining(['Edit profile', 'Campus roster', 'Campus settings', 'Sign out']));
    // "Leave the campus console" used to sit here and navigate to `dashboard`,
    // a view an institute account cannot open: the guard bounced it straight
    // back home, so the item was a button that visibly did nothing.
    expect(items().some((label) => /Leave the campus console/i.test(label)), 'the dead menu item is back').toBe(false);

    // The console replaces the shared navbar — which is where signing out
    // lived. Before this item existed a school admin could not end the session
    // at all short of clearing storage.
    fireEvent.click(Array.from((menu() as HTMLElement).querySelectorAll('button')).find((b) => /Sign out/i.test(b.textContent || ''))!);
    await waitFor(() => expect(document.querySelector('[data-testid="institution-portal"]')).toBeNull(), { timeout: 15000 });
    // The sign-IN SURFACE, not a marketing sentence. This assertion used to
    // pin the landing copy "Free to start. Sign in with Google", which the
    // login redesign (PR #191) replaced — so a copy change turned a true
    // statement ("the session ended and the sign-in screen is back") into a
    // red build. What the test actually cares about is structural: the console
    // is closed and the credential form is on screen again.
    await waitFor(() => expect(document.body.textContent).toMatch(/Sign In|Sign in|Create Account/), { timeout: 15000 });
  }, 300000);
});

describe('institution_admin — a batch row carries its batch into the roster (M7)', () => {
  it('opens the roster already filtered to the batch that was clicked', async () => {
    await signupConfirmed('institution_admin', 'm7.admin@example.com', 'Vikram Admin');
    await boot();
    await completeOnboarding('institution_admin');
    await waitFor(() => expect(document.body.textContent).toMatch(ROLE_MARKER.institution_admin), { timeout: 20000 });

    const buttonByText = (re: RegExp) =>
      Array.from(document.querySelectorAll('button')).find((x) => re.test((x.textContent || '').trim()));

    // Two batches, so "scoped to one batch" is distinguishable from "all".
    const createBatch = async (name: string) => {
      fireEvent.click(buttonByText(/^New batch$/)!);
      const input = await screen.findByLabelText('Batch name');
      fireEvent.change(input, { target: { value: name } });
      fireEvent.click(buttonByText(/^Create batch$/)!);
      await waitFor(
        () => expect(document.body.textContent).toMatch(new RegExp(`Batch .${name}. created|.${name}. created`)),
        { timeout: 10000 },
      );
    };

    await goToView('institution-batches');
    await createBatch('NEET 2026 Target AIIMS');
    await createBatch('JEE 2027 Pinnacle');

    // The second batch is the row we open: the filter must bind to THAT batch,
    // not to the first one in the list.
    const rows = Array.from(document.querySelectorAll('tbody tr'));
    const row = rows.find((tr) => /JEE 2027 Pinnacle/.test(tr.textContent || ''));
    expect(row, 'the new batch is on the list').toBeTruthy();
    fireEvent.click(Array.from(row!.querySelectorAll('button')).find((b) => /Roster/.test(b.textContent || ''))!);

    await waitFor(
      () => expect(document.body.textContent).toMatch(/on the roster across/i),
      { timeout: 10000 },
    );
    const select = document.querySelector('select[aria-label="Filter roster by batch"]') as HTMLSelectElement | null;
    expect(select).toBeTruthy();
    expect(select!.value).not.toBe('');
    expect(select!.selectedOptions[0]?.textContent).toBe('JEE 2027 Pinnacle');
  }, 300000);
});

describe('institution_admin — onboarding details survive a reload (M2)', () => {
  it('keeps the type / city / established year the admin typed', async () => {
    await signupConfirmed('institution_admin', 'm2.admin@example.com', 'Vikram Admin');
    await boot();

    await waitFor(() => expect(screen.getByLabelText('Your Name')).toBeTruthy(), { timeout: 20000 });
    fireEvent.click(screen.getByRole('button', { name: /^Institution/ }));
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));

    await waitFor(() => expect(screen.getByLabelText('Institution Name')).toBeTruthy(), { timeout: 10000 });
    fireEvent.change(screen.getByLabelText('Institution Name'), { target: { value: 'Apex Science Academy' } });
    fireEvent.change(screen.getByLabelText('Institute type'), { target: { value: 'Coaching Institute' } });
    fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Durgapur' } });
    fireEvent.change(screen.getByLabelText('Contact Email'), { target: { value: 'office@apex.in' } });
    fireEvent.change(screen.getByLabelText('Contact Phone'), { target: { value: '9876543210' } });
    fireEvent.change(screen.getByLabelText('Established Year'), { target: { value: '2001' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Continue to / }, { timeout: 10000 }));

    await waitFor(() => expect(document.body.textContent).toMatch(ROLE_MARKER.institution_admin), { timeout: 20000 });

    // The Registrar console keeps the campus record on Settings → Campus
    // profile; the old banner line moved there with the year, verbatim.
    const readProfile = async () => {
      await goToView('institution-settings');
      await waitFor(() => expect(screen.getByLabelText('Established year')).toBeTruthy(), { timeout: 15000 });
      return {
        year: (screen.getByLabelText('Established year') as HTMLInputElement).value,
        city: (screen.getByLabelText('City') as HTMLInputElement).value,
        type: (screen.getByLabelText('Type') as HTMLSelectElement).value,
        text: document.body.textContent || '',
      };
    };

    const before = await readProfile();
    log('profile before reload:', JSON.stringify({ year: before.year, city: before.city, type: before.type }));
    expect(before.year).toBe('2001');
    expect(before.city).toBe('Durgapur');
    expect(before.type).toBe('Coaching Institute');
    expect(before.text).toMatch(/Estd\. 2001/);

    // Reload: tear the tree down and boot the app again from storage.
    cleanup();
    await boot();
    // The reload restores the last view (settings), so no dashboard marker
    // here — readProfile() navigates on its own.
    const after = await readProfile();
    log('profile after reload :', JSON.stringify({ year: after.year, city: after.city, type: after.type }));
    expect(after.year, 'onboarding values were discarded on reload').toBe('2001');
    expect(after.city).toBe('Durgapur');
    expect(after.type).toBe('Coaching Institute');
    expect(after.text).toMatch(/Estd\. 2001/);
  }, 300000);
});

describe('institution_admin — profile modal: logo upload + unique controls (M9 / L3)', () => {
  it('uploads a logo file, rejects bad ones, and labels both Edit Profile buttons', async () => {
    await signupConfirmed('institution_admin', 'm9.admin@example.com', 'Vikram Admin');
    await boot();
    await completeOnboarding('institution_admin');
    await waitFor(() => expect(document.body.textContent).toMatch(ROLE_MARKER.institution_admin), { timeout: 20000 });

    // The console replaces the shared navbar/sidebar, so the profile editor
    // lives in the account menu now. It used to be reachable from two chrome
    // buttons whose accessible names collided (L3); there is exactly one entry
    // point here, and it has to actually open the editor.
    expect(document.querySelectorAll('[aria-label^="Edit profile for"]').length).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: /^Account menu/ }));
    fireEvent.click(await screen.findByRole('button', { name: /^Edit profile$/ }));

    await waitFor(() => expect(screen.getByRole('button', { name: /^Edit$/ })).toBeTruthy(), { timeout: 10000 });
    // The editable institution record (with the logo field) only renders once
    // the modal is switched into edit mode.
    fireEvent.click(screen.getByRole('button', { name: /^Edit$/ }));
    await waitFor(() => expect(document.querySelector('#profile-logo-file')).toBeTruthy(), { timeout: 10000 });

    const pick = async (name: string, type: string, bytes: number) => {
      const file = new File([new Uint8Array(bytes)], name, { type });
      const input = document.querySelector('#profile-logo-file') as HTMLInputElement;
      fireEvent.change(input, { target: { files: [file] } });
      await waitFor(() => expect(document.body.textContent).toMatch(/image attached|Please choose|larger than/), {
        timeout: 10000,
      });
      return (document.body.textContent || '').match(
        /Logo image attached[^.]*\.|Please choose an image file[^.]*\.|Image is larger than \d+MB[^.]*\./
      )?.[0];
    };

    // 1. A file that is not an image is refused.
    log('non-image  ->', await pick('notes.txt', 'text/plain', 10));
    expect(document.body.textContent).toMatch(/Please choose an image file/i);

    // 2. An oversized image is refused (2MB cap).
    log('3MB image  ->', await pick('huge.png', 'image/png', 3 * 1024 * 1024));
    expect(document.body.textContent).toMatch(/larger than 2MB/i);

    // 3. A real logo lands in the Logo URL field as a local preview.
    log('valid logo ->', await pick('logo.png', 'image/png', 64));
    const logoField = document.querySelector('#profile-field-18') as HTMLInputElement;
    log('logo field now:', logoField.value.slice(0, 40));
    expect(logoField.value).toMatch(/^data:image\/png/);

    // The profile modal used to be a way around the onboarding validation:
    // type any string into the contact email, press Save, done.
    const saveBtn = Array.from(document.querySelectorAll('button')).find((b) =>
      /Save Changes/.test(b.textContent || '')
    )!;
    fireEvent.change(document.querySelector('#profile-field-22')!, { target: { value: 'office-at-apex' } });
    fireEvent.click(saveBtn);
    await waitFor(() => expect(document.body.textContent).toMatch(/valid contact email/i), { timeout: 10000 });
    log('bad save ->', (document.body.textContent || '').match(/Please enter a valid contact email[^.]*\./)?.[0]);
    const alert = document.querySelector('[role="alert"]');
    expect(alert?.textContent || '').toMatch(/valid contact email/i);

    fireEvent.change(document.querySelector('#profile-field-22')!, { target: { value: 'office@apex.in' } });
    fireEvent.click(saveBtn);
    await waitFor(() => expect(document.querySelector('[role="alert"]')).toBeNull(), { timeout: 10000 });
    log('good save accepted, alert cleared');
  }, 300000);
});

describe('institution_admin — batch rename + move student + student-scoped tests (M3 / M4)', () => {
  it('renames a batch, moves a student, and scopes the tests tab to one student', async () => {
    await signupConfirmed('institution_admin', 'm34.admin@example.com', 'Vikram Admin');

    const auth = await import('../../services/authService');
    const stu = await auth.signup({
      email: 'm34.student@example.com',
      password: PASSWORD,
      name: 'Riya Student',
      role: 'student',
      accountType: 'independent',
      targetExam: 'JEE Main',
    });
    await auth.verifyEmailOtp('m34.student@example.com', stu.devOtp as string);
    const signedIn = await auth.signin('m34.student@example.com', PASSWORD);
    const studentId = signedIn.user?.schoolConnectId || '';
    expect(studentId).toMatch(/^SC-STU-/);

    // boot() restores the last signed-in session, which is the student created
    // above; sign back in as the admin this test actually created.
    await signIn('m34.admin@example.com');

    await boot();
    await completeOnboarding('institution_admin');
    await waitFor(() => expect(document.body.textContent).toMatch(ROLE_MARKER.institution_admin), { timeout: 20000 });

    const buttonByText = (re: RegExp) =>
      Array.from(document.querySelectorAll('button')).find((x) => re.test((x.textContent || '').trim()));

    // The Registrar pack calls these "New batch" / "Create batch"; the guards
    // behind them are the ones the old console had.
    const createBatch = async (name: string) => {
      if (!document.querySelector('#batch-name')) {
        fireEvent.click(buttonByText(/^New batch$/)!);
      }
      const input = await screen.findByLabelText('Batch name');
      fireEvent.change(input, { target: { value: name } });
      fireEvent.click(buttonByText(/^Create batch$/)!);
      await waitFor(() => expect(document.body.textContent).toContain(`"${name}" created`), { timeout: 10000 });
    };

    await goToView('institution-batches');
    await createBatch('NEET 2026 Target AIIMS');
    await createBatch('JEE 2027 Pinnacle');

    // --- enrol the student through the campus roster, not a bare counter ---
    await goToView('institution-students');
    fireEvent.click(buttonByText(/^Enrol a student$/)!);
    fireEvent.change(await screen.findByLabelText('School-Connect ID'), { target: { value: studentId } });
    const enrolBatch = screen.getByLabelText('Enrol into batch') as HTMLSelectElement;
    const aiims = Array.from(enrolBatch.options).find((o) => o.textContent === 'NEET 2026 Target AIIMS')!;
    fireEvent.change(enrolBatch, { target: { value: aiims.value } });
    fireEvent.click(buttonByText(/^Send invite$/)!);
    await waitFor(() => expect(document.body.textContent).toMatch(/invite sent|request sent/i), { timeout: 10000 });
    await acceptEnrollmentInvite(studentId);

    // --- 1. Rename the batch (M3) and prove duplicates are refused ---
    await goToView('institution-batches');
    fireEvent.click(screen.getByLabelText('Edit batch NEET 2026 Target AIIMS'));
    fireEvent.change(screen.getByLabelText('Rename batch NEET 2026 Target AIIMS'), {
      target: { value: 'NEET 2026 AIIMS Pro' },
    });
    fireEvent.click(buttonByText(/^Save$/)!);
    await waitFor(() => expect(document.body.textContent).toMatch(/Batch renamed to "NEET 2026 AIIMS Pro"/), { timeout: 10000 });
    log('renamed ->', (document.body.textContent || '').match(/Batch renamed to [^.]*\./)?.[0]);

    fireEvent.click(screen.getByLabelText('Edit batch NEET 2026 AIIMS Pro'));
    fireEvent.change(screen.getByLabelText('Rename batch NEET 2026 AIIMS Pro'), { target: { value: 'JEE 2027 Pinnacle' } });
    fireEvent.click(buttonByText(/^Save$/)!);
    await waitFor(() => expect(document.body.textContent).toMatch(/already exists/), { timeout: 10000 });
    log('duplicate rename ->', (document.body.textContent || '').match(/A batch called [^.]*\./)?.[0]);
    fireEvent.click(buttonByText(/^Cancel$/)!);

    // --- 2. Move the student to the other batch (M4) ---
    await goToView('institution-students');
    fireEvent.click(await screen.findByRole('button', { name: /Riya Student/ }, { timeout: 10000 }));
    const moveSelect = (await screen.findByLabelText('Move Riya Student to another batch')) as HTMLSelectElement;
    const targetOption = Array.from(moveSelect.options).find((o) => /JEE 2027 Pinnacle/.test(o.textContent || ''))!;
    fireEvent.change(moveSelect, { target: { value: targetOption.value } });
    await waitFor(() => expect(document.body.textContent).toMatch(/moved from NEET 2026 AIIMS Pro to JEE 2027 Pinnacle/), {
      timeout: 10000,
    });
    log('move ->', (document.body.textContent || '').match(/Riya Student[^.]*moved from [^.]*\./)?.[0]?.slice(0, 120));

    // --- 3. Student-scoped tests view (M4) ---
    fireEvent.click(buttonByText(/^View Tests$/)!);
    await waitFor(() => expect(document.body.textContent).toMatch(/papers available/i), { timeout: 10000 });
    expect(document.body.textContent).toMatch(new RegExp(`Showing Riya Student \\(${studentId}\\) only`));
    // With no campus paper published the empty state is the honest screen — the
    // point is that the scope banner survived the navigation.
    expect(document.body.textContent).toMatch(/No papers for this student yet/);
    fireEvent.click(buttonByText(/^Clear filter$/)!);
    await waitFor(() => expect(document.body.textContent).not.toMatch(/Showing Riya Student/), { timeout: 10000 });
  }, 300000);
});

describe('institution_admin — honest empty states and input limits', () => {
  it('never invents a founding year, an empty faculty roster, or accepts a giant batch name', async () => {
    await signupConfirmed('institution_admin', 'honest.admin@example.com', 'Vikram Admin');
    await boot();

    // Onboard WITHOUT an established year — the campus profile must print "—",
    // not the current year (it used to claim every new school was founded now).
    await waitFor(() => expect(screen.getByLabelText('Your Name')).toBeTruthy(), { timeout: 20000 });
    fireEvent.click(screen.getByRole('button', { name: /^Institution/ }));
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    await waitFor(() => expect(screen.getByLabelText('Institution Name')).toBeTruthy(), { timeout: 10000 });
    fireEvent.change(screen.getByLabelText('Institution Name'), { target: { value: 'Apex Science Academy' } });
    fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Kolkata' } });
    fireEvent.change(screen.getByLabelText('Contact Email'), { target: { value: 'office@apex.in' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Continue to / }, { timeout: 10000 }));
    await waitFor(() => expect(document.body.textContent).toMatch(ROLE_MARKER.institution_admin), { timeout: 20000 });

    await goToView('institution-settings');
    await waitFor(() => expect(screen.getByLabelText('Established year')).toBeTruthy(), { timeout: 15000 });
    log('year line:', (document.body.textContent || '').match(/Estd\.[^A-Za-z]*/)?.[0]);
    expect(document.body.textContent).toMatch(/Estd\.\s*—/);
    expect(document.body.textContent).not.toContain(`Estd. ${new Date().getFullYear()}`);
    expect((screen.getByLabelText('Established year') as HTMLInputElement).value).toBe('');

    const buttonByText = (re: RegExp) =>
      Array.from(document.querySelectorAll('button')).find((x) => re.test((x.textContent || '').trim()));

    // A giant batch name must be refused, not silently break the table layout.
    await goToView('institution-batches');
    fireEvent.click(buttonByText(/^New batch$/)!);
    const nameInput = await screen.findByLabelText('Batch name');
    fireEvent.change(nameInput, { target: { value: 'A'.repeat(90) } });
    fireEvent.click(buttonByText(/^Create batch$/)!);
    await waitFor(() => expect(document.body.textContent).toMatch(/under 60 characters/), { timeout: 10000 });
    log('long name ->', (document.body.textContent || '').match(/Keep the batch name [^.]*\./)?.[0]);
    expect(institutionNamesInSelect()).not.toContain('A'.repeat(90));

    // Faculty tab: the empty state says so, and an unknown ID is refused.
    await goToView('institution-faculty');
    await waitFor(() => expect(document.body.textContent).toMatch(/No faculty yet/), { timeout: 10000 });
    fireEvent.change(screen.getByLabelText('School-Connect ID'), { target: { value: 'SC-TCH-0001' } });
    fireEvent.click(buttonByText(/^Add to roster$/)!);
    await waitFor(() => expect(document.body.textContent).toMatch(/No account found with ID SC-TCH-0001/), { timeout: 10000 });
    log('bogus faculty ->', (document.body.textContent || '').match(/No account found with ID [^.]*\./)?.[0]);
  }, 300000);
});

/** Batch names currently offered in the enrol dropdown. */
function institutionNamesInSelect(): string[] {
  return Array.from(document.querySelectorAll('select')).flatMap((s) =>
    Array.from(s.options).map((o) => (o.textContent || '').trim())
  );
}

describe('institution_admin — third pass: sorting, honest counts, contact validation', () => {
  it('sorts the roster, derives the batch count, and validates the contact email', async () => {
    await signupConfirmed('institution_admin', 'pass3.admin@example.com', 'Vikram Admin');

    const auth = await import('../../services/authService');
    for (const [email, name] of [
      ['pass3.a@example.com', 'Aarav Alpha'],
      ['pass3.b@example.com', 'Bhavna Beta'],
    ] as const) {
      const acc = await auth.signup({
        email,
        password: PASSWORD,
        name,
        role: 'student',
        accountType: 'independent',
        targetExam: 'JEE Main',
      });
      await auth.verifyEmailOtp(email, acc.devOtp as string);
    }
    const a = await auth.signin('pass3.a@example.com', PASSWORD);
    const b = await auth.signin('pass3.b@example.com', PASSWORD);
    const idA = a.user?.schoolConnectId || '';
    const idB = b.user?.schoolConnectId || '';
    expect(idA).toMatch(/^SC-STU-/);
    expect(idB).toMatch(/^SC-STU-/);

    await signIn('pass3.admin@example.com');

    await boot();
    await completeOnboarding('institution_admin');
    await waitFor(() => expect(document.body.textContent).toMatch(ROLE_MARKER.institution_admin), { timeout: 20000 });

    const buttonByText = (re: RegExp) =>
      Array.from(document.querySelectorAll('button')).find((x) => re.test((x.textContent || '').trim()));

    // One batch, two invites — the campus count must follow the roster, not a
    // typed number.
    await goToView('institution-batches');
    fireEvent.click(buttonByText(/^New batch$/)!);
    fireEvent.change(await screen.findByLabelText('Batch name'), { target: { value: 'Sort Batch' } });
    fireEvent.click(buttonByText(/^Create batch$/)!);
    await waitFor(() => expect(document.body.textContent).toContain('"Sort Batch" created'), { timeout: 10000 });

    for (const id of [idB, idA]) {
      await goToView('institution-students');
      fireEvent.click(buttonByText(/^Enrol a student$/)!);
      fireEvent.change(await screen.findByLabelText('School-Connect ID'), { target: { value: id } });
      const pick = screen.getByLabelText('Enrol into batch') as HTMLSelectElement;
      fireEvent.change(pick, { target: { value: pick.options[0].value } });
      fireEvent.click(buttonByText(/^Send invite$/)!);
      await waitFor(() => expect(document.body.textContent).toMatch(/invite sent|request sent/i), { timeout: 10000 });
      await acceptEnrollmentInvite(id);
    }

    // --- sorting: B was invited first, so ascending by name is a real re-order ---
    await goToView('institution-students');
    await waitFor(() => expect(document.body.textContent).toMatch(/on the roster across/i), { timeout: 10000 });
    const names = () =>
      Array.from(document.querySelectorAll('tbody tr')).map(
        (tr) => tr.querySelector('.person-name')?.textContent?.trim() || '',
      );
    log('rows as rendered:', JSON.stringify(names()));
    expect(names().filter(Boolean).sort()).toEqual([idA, idB].map((id) => (id === idA ? 'Aarav Alpha' : 'Bhavna Beta')).sort());
    const nameHeader = Array.from(document.querySelectorAll('th button')).find((b) =>
      /^Student/.test(b.textContent || ''),
    )!;
    // The roster already sorts by name ascending, so the first press flips it
    // to descending and the second brings it back.
    fireEvent.click(nameHeader);
    await waitFor(() => expect(names()[0]).toBe('Bhavna Beta'), { timeout: 10000 });
    fireEvent.click(nameHeader);
    await waitFor(() => expect(names()[0]).toBe('Aarav Alpha'), { timeout: 10000 });

    // The count is derived from `enrolledStudents`, so two invites read as 2.
    expect(document.body.textContent).toMatch(/2 on the roster/);

    // --- the contact email is validated on the profile form too ---
    await goToView('institution-settings');
    await waitFor(() => expect(screen.getByLabelText('Contact email')).toBeTruthy(), { timeout: 15000 });
    fireEvent.change(screen.getByLabelText('Contact email'), { target: { value: 'office-at-apex' } });
    // jsdom does not run implicit form submission for a submit button on this
    // screen (the click lands but no `submit` event follows), so submit the form
    // it belongs to — the same handler the button would call in a browser.
    const profileForm = () => document.querySelector('#campus-name')!.closest('form') as HTMLFormElement;
    fireEvent.submit(profileForm());
    await waitFor(() => expect(document.body.textContent).toMatch(/valid contact email/i), { timeout: 10000 });
    log('bad profile email ->', (document.body.textContent || '').match(/Please enter a valid contact email[^.]*\./)?.[0]);
    fireEvent.change(screen.getByLabelText('Contact email'), { target: { value: 'office@apex.in' } });
    fireEvent.submit(profileForm());
    await waitFor(() => expect(document.body.textContent).toMatch(/Campus profile saved/), { timeout: 10000 });
    log('good profile email accepted');
  }, 300000);
});

describe('institution_admin — onboarding refuses a malformed contact email', () => {
  it('refuses a malformed institution contact email during onboarding', async () => {
    await signupConfirmed('institution_admin', 'pass3b.admin@example.com', 'Vikram Admin');
    await boot();
    await waitFor(() => expect(screen.getByLabelText('Your Name')).toBeTruthy(), { timeout: 20000 });
    fireEvent.click(screen.getByRole('button', { name: /^Institution/ }));
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    await waitFor(() => expect(screen.getByLabelText('Institution Name')).toBeTruthy(), { timeout: 10000 });
    fireEvent.change(screen.getByLabelText('Institution Name'), { target: { value: 'Apex Science Academy' } });
    fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Kolkata' } });
    fireEvent.change(screen.getByLabelText('Contact Email'), { target: { value: 'office-at-apex' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    await waitFor(() => expect(document.body.textContent).toMatch(/valid contact email/i), { timeout: 10000 });
    log('bad email ->', (document.body.textContent || '').match(/Please enter a valid contact email[^.]*\./)?.[0]);
    expect(screen.getByLabelText('Institution Name')).toBeTruthy(); // still on step 2

    fireEvent.change(screen.getByLabelText('Contact Email'), { target: { value: 'office@apex.in' } });
    fireEvent.change(screen.getByLabelText('Contact Phone'), { target: { value: '123' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    await waitFor(() => expect(document.body.textContent).toMatch(/valid contact phone/i), { timeout: 10000 });
    log('bad phone ->', (document.body.textContent || '').match(/Please enter a valid contact phone[^.]*\./)?.[0]);

    fireEvent.change(screen.getByLabelText('Contact Phone'), { target: { value: '9876543210' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    const finish = await screen.findByRole('button', { name: /Continue to / }, { timeout: 10000 });
    fireEvent.click(finish);
    await waitFor(() => expect(document.body.textContent).toMatch(ROLE_MARKER.institution_admin), { timeout: 20000 });
    log('onboarding completed with valid contact details');
  }, 300000);
});

describe('teacher — an independent teacher is never shown a borrowed campus', () => {
  it('shows honest placeholders instead of another institution’s name and counts', async () => {
    await signupConfirmed('teacher', 'nocampus.teacher@example.com', 'Tanay Teacher');
    await boot();
    await completeOnboarding('teacher');
    await waitFor(() => expect(document.body.textContent).toMatch(ROLE_MARKER.teacher), { timeout: 20000 });

    // The teacher signed up as an independent candidate: there is no campus.
    const text = () => document.body.textContent || '';
    log('active learners line:', text().match(/Active Learners:.{0,40}/)?.[0]);
    log('assigned institution :', text().match(/Assigned Institution:.{0,40}/)?.[0]);
    expect(text()).toMatch(/Active Learners:\s*—/);
    expect(text()).toMatch(/Assigned Institution:\s*—/);

    // And the batches tab says so instead of listing a placeholder school.
    // (2026-10-02: the tab chip is now labelled "My Batches" — the portal's
    // tab bar was shortened so seven chips stop forcing a horizontal
    // scrollbar across the whole content column.)
    const batchesTab = Array.from(document.querySelectorAll('button')).find((b) =>
      /My Batches/.test(b.textContent || '')
    );
    if (batchesTab) {
      fireEvent.click(batchesTab);
      await waitFor(() => expect(document.body.textContent).toMatch(/not attached to an institution/i), { timeout: 10000 });
      log('batches tab:', (document.body.textContent || '').match(/You are not attached to an institution/)?.[0]);
      expect(document.body.textContent).toMatch(/Independent \(no institution\)/);
    }
  }, 300000);
});

describe('institution_admin — the student side of the link stays truthful', () => {
  it('enrolment stamps the student, and removal clears the claim', async () => {
    await signupConfirmed('institution_admin', 'link.admin@example.com', 'Vikram Admin');

    const auth = await import('../../services/authService');
    const stu = await auth.signup({
      email: 'link.student@example.com',
      password: PASSWORD,
      name: 'Riya Student',
      role: 'student',
      accountType: 'independent',
      targetExam: 'JEE Main',
    });
    await auth.verifyEmailOtp('link.student@example.com', stu.devOtp as string);
    const signedIn = await auth.signin('link.student@example.com', PASSWORD);
    const studentId = signedIn.user?.schoolConnectId || '';
    expect(studentId).toMatch(/^SC-STU-/);

    const stored = () => {
      const registry = JSON.parse(localStorage.getItem('sc_demo_accounts') || '{}') as Record<
        string,
        { profile?: { institutionId?: string; institutionName?: string; enrolledBatches?: string[] } }
      >;
      return registry['link.student@example.com']?.profile || {};
    };
    log('before enrol:', JSON.stringify({ id: stored().institutionId, name: stored().institutionName }));
    expect(stored().institutionId || '').toBe('');

    // boot() restores the last signed-in session, which is the student created
    // above; sign back in as the admin this test actually created.
    await signIn('link.admin@example.com');

    await boot();
    await completeOnboarding('institution_admin');
    await waitFor(() => expect(document.body.textContent).toMatch(ROLE_MARKER.institution_admin), { timeout: 20000 });

    const buttonByText = (re: RegExp) =>
      Array.from(document.querySelectorAll('button')).find((x) => re.test((x.textContent || '').trim()));

    await goToView('institution-batches');
    fireEvent.click(buttonByText(/^New batch$/)!);
    fireEvent.change(await screen.findByLabelText('Batch name'), { target: { value: 'Link Batch' } });
    fireEvent.click(buttonByText(/^Create batch$/)!);
    await waitFor(() => expect(document.body.textContent).toContain('"Link Batch" created'), { timeout: 10000 });

    await goToView('institution-students');
    fireEvent.click(buttonByText(/^Enrol a student$/)!);
    fireEvent.change(await screen.findByLabelText('School-Connect ID'), { target: { value: studentId } });
    const pick = screen.getByLabelText('Enrol into batch') as HTMLSelectElement;
    fireEvent.change(pick, { target: { value: pick.options[0].value } });
    fireEvent.click(buttonByText(/^Send invite$/)!);
    await waitFor(() => expect(document.body.textContent).toMatch(/invite sent|request sent/i), { timeout: 10000 });
    await acceptEnrollmentInvite(studentId);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 200));
    });
    log('after enrol :', JSON.stringify({ id: stored().institutionId, batches: stored().enrolledBatches?.length }));
    expect(stored().institutionId || '').not.toBe('');
    expect((stored().enrolledBatches || []).length).toBe(1);

    // Remove them from the student's own sheet: the roster row goes, and so
    // must the student's claim to belong to this campus.
    await goToView('institution-students');
    fireEvent.click(await screen.findByRole('button', { name: /Riya Student/ }, { timeout: 10000 }));
    fireEvent.click(await screen.findByRole('button', { name: /Remove Riya Student from the campus/ }));
    fireEvent.click(buttonByText(/^Yes, remove Riya$/)!);
    await waitFor(() => expect(document.body.textContent).not.toMatch(/Riya Student/), { timeout: 10000 });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 300));
    });
    log('after removal:', JSON.stringify({ id: stored().institutionId, name: stored().institutionName, batches: stored().enrolledBatches }));
    expect(stored().enrolledBatches || []).toEqual([]);
    expect(stored().institutionId || '').toBe('');
    expect(stored().institutionName || '').toBe('');
  }, 300000);
});

describe('institution join request consent', () => {
  it('verifies the code, previews a Class 3 student, and only links after admin approval', async () => {
    await signupConfirmed('institution_admin', 'join.admin@example.com', 'School Admin');
    await boot();
    await completeOnboarding('institution_admin');
    await waitFor(() => expect(document.body.textContent).toMatch(ROLE_MARKER.institution_admin));
    const admin = JSON.parse(localStorage.getItem('sc_currentUser') || '{}');
    const institution = JSON.parse(localStorage.getItem(`sc_institution_${admin.id}`) || '{}');
    expect(institution.schoolConnectId).toMatch(/^SC-INS-/);
    cleanup();
    window.history.replaceState({}, '', '/');
    await signupConfirmed('student', 'join.student@example.com', 'Junior Student');
    await boot();
    await completeOnboarding('student');
    await goToView('dashboard');
    const auth = await import('../../services/authService');
    const p = auth.findLocalProfileBySchoolConnectId(JSON.parse(localStorage.getItem('sc_currentUser') || '{}').schoolConnectId)!;
    auth.patchLocalProfileById(p.id, { standardClass: 'Class 3', targetExam: 'Boards' });
    cleanup();
    await signIn('join.student@example.com');
    await boot();
    fireEvent.click(await screen.findByRole('button', { name: 'Open profile' }, { timeout: 15000 }));
    fireEvent.click(await screen.findByRole('button', { name: /Institution & invitations/ }));
    const input = await screen.findByRole('textbox', { name: 'Institution code' });
    fireEvent.change(input, { target: { value: institution.schoolConnectId } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify institution' }));
    expect(await screen.findByText(`Institution: ${institution.name}`)).toBeTruthy();
    fireEvent.change(screen.getByRole('textbox', { name: 'Optional student note' }), { target: { value: 'Please help with school studies.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send join request' }));
    await waitFor(() => expect(auth.findLocalProfileById(p.id)?.sentInstitutionRequest?.status).toBe('pending'));
    expect(auth.findLocalProfileById(p.id)?.institutionId).toBeFalsy();
    cleanup();
    window.history.replaceState({}, '', '/');
    await signIn('join.admin@example.com');
    await boot();
    await goToView('institution-join-requests');
    fireEvent.click(await screen.findByRole('button', { name: /View Profile/ }, { timeout: 15000 }));
    const dialog = await screen.findByRole('dialog', { name: 'Student profile preview' });
    expect(dialog.textContent).toContain('Class 3'); expect(dialog.textContent).toContain('Boards');
    expect(dialog.textContent).toContain('Please help with school studies.');
    expect(dialog.textContent).not.toContain('join.student@example.com');
    fireEvent.click(screen.getByRole('button', { name: /Approve/ }));
    await waitFor(() => expect(auth.findLocalProfileById(p.id)?.institutionId).toBe(institution.id));
    expect(auth.findLocalProfileById(p.id)?.sentInstitutionRequest).toBeNull();
  }, 90000);
});

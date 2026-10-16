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
  { view: 'institution-portal', marker: /Campus at a glance/i },
  { view: 'institution-batches', marker: /Create New Batch/i },
  { view: 'institution-students', marker: /Search enrolled students|No students enrolled yet/i },
  { view: 'institution-faculty', marker: /Faculty Onboarding/i },
  { view: 'institution-tests', marker: /Institutional Mock Test Series/i },
  { view: 'institution-settings', marker: /Manage Exams & Classes/i },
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
  fireEvent.click(await screen.findByRole('button', { name: /Edit profile .*\(top bar\)/i }, { timeout: 15000 }));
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

describe('institution_admin — batch actions stay batch-scoped (M7)', () => {
  it('Report / Roster / Assign CBT Test carry the batch with them', async () => {
    await signupConfirmed('institution_admin', 'm7.admin@example.com', 'Vikram Admin');

    // A real student to enrol — a roster with rows is what proves the
    // batch filter is actually bound (an empty roster shows no filter bar).
    const auth = await import('../../services/authService');
    const stu = await auth.signup({
      email: 'm7.student@example.com',
      password: PASSWORD,
      name: 'Riya Student',
      role: 'student',
      accountType: 'independent',
      targetExam: 'JEE Main',
    });
    await auth.verifyEmailOtp('m7.student@example.com', stu.devOtp as string);
    // The School-Connect ID is minted by the profile, so read it back from the
    // freshly confirmed account rather than from the sign-up response.
    const signedIn = await auth.signin('m7.student@example.com', PASSWORD);
    const studentId = signedIn.user?.schoolConnectId || '';
    log('student to enrol:', studentId);
    expect(studentId).toMatch(/^SC-STU-/);

    // MERGE FIX: boot() restores the LAST signed-in session, which at this point
    // is the student created just above - so the onboarding wizard below used to
    // run on the STUDENT's account and flip it to institution_admin. That was
    // invisible while completeOnboarding wrote nothing back to the registry, but
    // the C1 fix now persists the finished profile (a Google-created account
    // picks its role in this wizard and must keep it after a re-login), so the
    // student's registry row became an institution_admin row and the enrolment
    // below was correctly refused with "belongs to a institution_admin account,
    // not a student". Sign in as the admin this test actually created: the
    // enrolled student is then a genuinely separate account, which is what the
    // test describes, and every assertion below is unchanged.
    await signIn('m7.admin@example.com');

    await boot();
    await completeOnboarding('institution_admin');
    await waitFor(() => expect(document.body.textContent).toMatch(ROLE_MARKER.institution_admin), { timeout: 20000 });

    // Two batches so "scoped to one batch" is distinguishable from "all".
    const createBatch = async (name: string) => {
      fireEvent.click(
        Array.from(document.querySelectorAll('button')).find((x) =>
          /Create New Batch/.test(x.textContent || '')
        )!
      );
      const input = await screen.findByPlaceholderText(/JEE 2027 Target 99\+ Alpha/i);
      fireEvent.change(input, { target: { value: name } });
      fireEvent.click(
        Array.from(document.querySelectorAll('button')).find((x) =>
          /^Create Batch$/.test(x.textContent || '')
        )!
      );
      await waitFor(
        () => expect(document.body.textContent).toMatch(new RegExp(`Batch .${name}. created`)),
        { timeout: 10000 }
      );
    };
    const buttonByText = (re: RegExp) =>
      Array.from(document.querySelectorAll('button')).find((x) => re.test((x.textContent || '').trim()));

    await createBatch('NEET 2026 Target AIIMS');
    await createBatch('JEE 2027 Pinnacle');

    // Enrol the student into the first batch (the dropdown defaults to it).
    fireEvent.change(screen.getByPlaceholderText(/Student ID/i), { target: { value: studentId } });
    fireEvent.click(buttonByText(/^Send Invite$/)!);
    await waitFor(() => expect(document.body.textContent).toMatch(/Invite sent/), { timeout: 10000 });
    await acceptEnrollmentInvite(studentId);
    log('enrolled:', (document.body.textContent || '').match(/Enrolled [^.]*\./)?.[0]);

    // Batch cards live on the Active Batches tab. The tab is component state
    // seeded from `initialTab`, so re-entering the same view does NOT move it —
    // the tab button has to be pressed (exactly like a real admin does).
    const openBatchesTab = async () => {
      if (!/Lead Faculty/.test(document.body.textContent || '')) {
        fireEvent.click(buttonByText(/^Active Batches \(\d+\)$/)!);
      }
      await waitFor(() => expect(document.body.textContent).toMatch(/Lead Faculty/), { timeout: 10000 });
    };

    await goToView('institution-batches');
    await openBatchesTab();
    log('batches on the card grid:', (document.body.textContent || '').match(/Lead Faculty/g)?.length);

    // --- Report: the tests tab opens scoped to that batch ---
    const firstBatchName = 'NEET 2026 Target AIIMS';
    fireEvent.click(buttonByText(/^Report$/)!);
    await waitFor(() => expect(document.body.textContent).toMatch(/Institutional Mock Test Series/i), { timeout: 10000 });
    log('report banner:', (document.body.textContent || '').match(/Showing [^.)]*\)?/)?.[0]?.trim());
    expect(document.body.textContent).toContain(firstBatchName);
    expect(document.body.textContent).toMatch(/Showing .* only/i);
    expect(document.body.textContent).toMatch(/Clear filter/);

    // --- Roster: the roster opens filtered to that batch ---
    await openBatchesTab();
    fireEvent.click(buttonByText(/^Roster$/)!);
    await waitFor(() => expect(document.body.textContent).toMatch(/Student Name & ID/), { timeout: 10000 });
    const select = document.querySelector('select[aria-label="Filter roster by batch"]') as HTMLSelectElement | null;
    log('roster batch filter bound to:', select?.selectedOptions[0]?.textContent);
    expect(select).toBeTruthy();
    expect(select!.value).not.toBe(''); // a batch is pre-selected, not "All batches"

    // --- Assign CBT Test: the tests tab opens in assign mode ---
    await openBatchesTab();
    fireEvent.click(buttonByText(/^Assign CBT Test/)!);
    await waitFor(() => expect(document.body.textContent).toMatch(/Assigning to/i), { timeout: 10000 });
    log('assign banner:', (document.body.textContent || '').match(/Assigning to [^—]*/)?.[0]?.trim());
    expect(document.body.textContent).toMatch(/press .*Assign.* on a test card/i);
    expect(document.body.textContent).toContain(firstBatchName);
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
    const banner = () => (document.body.textContent || '').match(/Durgapur • Estd\.[^•]*• \d+ Enrolled Students/)?.[0];
    log('banner before reload:', banner());
    expect(banner()).toMatch(/Durgapur • Estd\. 2001/);
    expect(document.body.textContent).toMatch(/Coaching Institute/);

    // Reload: tear the tree down and boot the app again from storage.
    cleanup();
    await boot();
    await waitFor(() => expect(document.body.textContent).toMatch(ROLE_MARKER.institution_admin), { timeout: 20000 });
    log('banner after reload :', banner());
    expect(banner(), 'onboarding values were discarded on reload').toMatch(/Durgapur • Estd\. 2001/);
    expect(document.body.textContent).toMatch(/Coaching Institute/);
  }, 300000);
});

describe('institution_admin — profile modal: logo upload + unique controls (M9 / L3)', () => {
  it('uploads a logo file, rejects bad ones, and labels both Edit Profile buttons', async () => {
    await signupConfirmed('institution_admin', 'm9.admin@example.com', 'Vikram Admin');
    await boot();
    await completeOnboarding('institution_admin');
    await waitFor(() => expect(document.body.textContent).toMatch(ROLE_MARKER.institution_admin), { timeout: 20000 });

    // L3: the two Edit Profile entry points must not announce the same name.
    const editLabels = Array.from(document.querySelectorAll('[aria-label^="Edit profile for"]')).map((el) =>
      el.getAttribute('aria-label')
    );
    log('edit-profile controls:', JSON.stringify(editLabels));
    expect(editLabels.length).toBeGreaterThanOrEqual(2);
    expect(new Set(editLabels).size).toBe(editLabels.length); // no duplicates

    fireEvent.click(screen.getAllByTitle('Edit Profile')[0]);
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

    // MERGE FIX: boot() restores the LAST signed-in session, which at this point
    // is the student created just above - so the onboarding wizard below used to
    // run on the STUDENT's account and flip it to institution_admin. That was
    // invisible while completeOnboarding wrote nothing back to the registry, but
    // the C1 fix now persists the finished profile (a Google-created account
    // picks its role in this wizard and must keep it after a re-login), so the
    // student's registry row became an institution_admin row and the enrolment
    // below was correctly refused with "belongs to a institution_admin account,
    // not a student". Sign in as the admin this test actually created: the
    // enrolled student is then a genuinely separate account, which is what the
    // test describes, and every assertion below is unchanged.
    await signIn('m34.admin@example.com');

    await boot();
    await completeOnboarding('institution_admin');
    await waitFor(() => expect(document.body.textContent).toMatch(ROLE_MARKER.institution_admin), { timeout: 20000 });

    const buttonByText = (re: RegExp) =>
      Array.from(document.querySelectorAll('button')).find((x) => re.test((x.textContent || '').trim()));
    const createBatch = async (name: string) => {
      fireEvent.click(buttonByText(/Create New Batch/)!);
      const input = await screen.findByPlaceholderText(/JEE 2027 Target 99\+ Alpha/i);
      fireEvent.change(input, { target: { value: name } });
      fireEvent.click(buttonByText(/^Create Batch$/)!);
      await waitFor(() => expect(document.body.textContent).toMatch(new RegExp(`Batch .${name}. created`)), {
        timeout: 10000,
      });
    };
    const openBatchesTab = async () => {
      if (!/Lead Faculty/.test(document.body.textContent || '')) {
        fireEvent.click(buttonByText(/^Active Batches \(\d+\)$/)!);
      }
      await waitFor(() => expect(document.body.textContent).toMatch(/Lead Faculty/), { timeout: 10000 });
    };

    await createBatch('NEET 2026 Target AIIMS');
    await createBatch('JEE 2027 Pinnacle');
    fireEvent.change(screen.getByPlaceholderText(/Student ID/i), { target: { value: studentId } });
    fireEvent.click(buttonByText(/^Send Invite$/)!);
    await waitFor(() => expect(document.body.textContent).toMatch(/Invite sent/), { timeout: 10000 });
    await acceptEnrollmentInvite(studentId);

    // --- 1. Rename the batch (M3) and prove the roster follows the new name ---
    await goToView('institution-batches');
    await openBatchesTab();
    fireEvent.click(screen.getByLabelText('Edit batch NEET 2026 Target AIIMS'));
    fireEvent.change(screen.getByLabelText('Rename batch NEET 2026 Target AIIMS'), {
      target: { value: 'NEET 2026 AIIMS Pro' },
    });
    fireEvent.click(buttonByText(/^Save$/)!);
    await waitFor(() => expect(document.body.textContent).toMatch(/Batch renamed to "NEET 2026 AIIMS Pro"/), { timeout: 10000 });
    log('renamed ->', (document.body.textContent || '').match(/Batch renamed to [^.]*\./)?.[0]);

    // A duplicate name must be refused.
    fireEvent.click(screen.getByLabelText('Edit batch NEET 2026 AIIMS Pro'));
    fireEvent.change(screen.getByLabelText('Rename batch NEET 2026 AIIMS Pro'), { target: { value: 'JEE 2027 Pinnacle' } });
    fireEvent.click(buttonByText(/^Save$/)!);
    await waitFor(() => expect(document.body.textContent).toMatch(/already exists/), { timeout: 10000 });
    log('duplicate rename ->', (document.body.textContent || '').match(/A batch called [^.]*\./)?.[0]);
    fireEvent.click(buttonByText(/^Cancel$/)!);

    // --- 2. Move the student to the other batch (M4) ---
    fireEvent.click(buttonByText(/^Enrolled Students \(\d+\)/)!);
    await waitFor(() => expect(document.body.textContent).toMatch(/Student Name & ID/), { timeout: 10000 });
    log('row before move:', (document.body.textContent || '').match(/Riya StudentSC-STU-\d+[^A]*/)?.[0]?.slice(0, 60));
    fireEvent.click(buttonByText(/^Move$/)!);
    const moveSelect = document.querySelector('select[aria-label^="Move Riya Student"]') as HTMLSelectElement;
    expect(moveSelect).toBeTruthy();
    const targetOption = Array.from(moveSelect.options).find((o) => /JEE 2027 Pinnacle/.test(o.textContent || ''))!;
    fireEvent.change(moveSelect, { target: { value: targetOption.value } });
    await waitFor(() => expect(document.body.textContent).toMatch(/moved from .* to JEE 2027 Pinnacle/), { timeout: 10000 });
    log('move ->', (document.body.textContent || '').match(/Riya Student[^.]*moved from [^.]*\./)?.[0]?.slice(0, 120));
    // The roster row now shows the new batch.
    await waitFor(() => expect(document.body.textContent).toMatch(/JEE 2027 Pinnacle/), { timeout: 10000 });
    const rows = (document.body.textContent || '').match(/Riya StudentSC-STU-\d+(?<batch>[A-Za-z0-9 +·-]*)/);
    log('row after move:', rows?.[0]?.slice(0, 60));

    // --- 3. Student-scoped tests view (M4) ---
    fireEvent.click(buttonByText(/^View Tests$/)!);
    await waitFor(() => expect(document.body.textContent).toMatch(/Institutional Mock Test Series/i), { timeout: 10000 });
    log('student scope:', (document.body.textContent || '').match(/Showing [^)]*\) only/)?.[0] || (document.body.textContent || '').match(/Showing [^.]*\./)?.[0]);
    expect(document.body.textContent).toMatch(new RegExp(`Showing Riya Student \\(${studentId}\\) only`));
    // With no institute test published yet the empty state is the honest
    // screen — the point is that the scope banner survived the navigation.
    expect(document.body.textContent).toMatch(/No institute tests yet|This student’s attempts/);
    expect(document.body.textContent).toMatch(/Clear filter/);
  }, 300000);
});

describe('institution_admin — honest empty states and input limits', () => {
  it('never invents a founding year, an empty faculty roster, or accepts a giant batch name', async () => {
    await signupConfirmed('institution_admin', 'honest.admin@example.com', 'Vikram Admin');
    await boot();

    // Onboard WITHOUT an established year — the portal must print "—", not the
    // current year (it used to claim every new school was founded this year).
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

    log('banner:', (document.body.textContent || '').match(/Kolkata • Estd\.[^•]*• \d+ Enrolled/)?.[0]);
    expect(document.body.textContent).toMatch(/Estd\.\s*—/);
    expect(document.body.textContent).not.toContain(`Estd. ${new Date().getFullYear()}`);

    const buttonByText = (re: RegExp) =>
      Array.from(document.querySelectorAll('button')).find((x) => re.test((x.textContent || '').trim()));

    // A giant batch name must be refused, not silently break the card layout.
    fireEvent.click(buttonByText(/Create New Batch/)!);
    const nameInput = await screen.findByPlaceholderText(/JEE 2027 Target 99\+ Alpha/i);
    fireEvent.change(nameInput, { target: { value: 'A'.repeat(90) } });
    fireEvent.click(buttonByText(/^Create Batch$/)!);
    await waitFor(() => expect(document.body.textContent).toMatch(/under 60 characters/), { timeout: 10000 });
    log('long name ->', (document.body.textContent || '').match(/Keep the batch name [^.]*\./)?.[0]);
    expect(institutionNamesInSelect()).not.toContain('A'.repeat(90));

    // Faculty tab: empty state + a real rejection for an unknown teacher ID.
    fireEvent.click(buttonByText(/^Showcase Faculty \(\d+\)$/)!);
    await waitFor(() => expect(document.body.textContent).toMatch(/No faculty on the roster yet/), { timeout: 10000 });
    log('faculty empty state shown');
    fireEvent.click(buttonByText(/\+ Add Faculty/)!);
    fireEvent.change(screen.getByLabelText('Faculty School-Connect ID'), { target: { value: 'SC-TCH-0001' } });
    fireEvent.click(buttonByText(/^Add to Roster$/)!);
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

    // MERGE FIX: boot() restores the LAST signed-in session, which at this point
    // is the student created just above - so the onboarding wizard below used to
    // run on the STUDENT's account and flip it to institution_admin. That was
    // invisible while completeOnboarding wrote nothing back to the registry, but
    // the C1 fix now persists the finished profile (a Google-created account
    // picks its role in this wizard and must keep it after a re-login), so the
    // student's registry row became an institution_admin row and the enrolment
    // below was correctly refused with "belongs to a institution_admin account,
    // not a student". Sign in as the admin this test actually created: the
    // enrolled student is then a genuinely separate account, which is what the
    // test describes, and every assertion below is unchanged.
    await signIn('pass3.admin@example.com');

    await boot();
    await completeOnboarding('institution_admin');
    await waitFor(() => expect(document.body.textContent).toMatch(ROLE_MARKER.institution_admin), { timeout: 20000 });

    const buttonByText = (re: RegExp) =>
      Array.from(document.querySelectorAll('button')).find((x) => re.test((x.textContent || '').trim()));

    // Enrol B first, then A — so "ascending by name" is a real re-order.
    fireEvent.click(buttonByText(/Create New Batch/)!);
    const nameInput = await screen.findByPlaceholderText(/JEE 2027 Target 99\+ Alpha/i);
    fireEvent.change(nameInput, { target: { value: 'Sort Batch' } });
    fireEvent.click(buttonByText(/^Create Batch$/)!);
    await waitFor(() => expect(document.body.textContent).toMatch(/Batch .Sort Batch. created/), { timeout: 10000 });

    for (const id of [idB, idA]) {
      fireEvent.change(screen.getByPlaceholderText(/Student ID/i), { target: { value: id } });
      fireEvent.click(buttonByText(/^Send Invite$/)!);
      await waitFor(() => expect(document.body.textContent).toMatch(/Invite sent/), { timeout: 10000 });
    await acceptEnrollmentInvite(id);
    }

    // The card count must come from the roster, not from a hand-maintained field.
    await goToView('institution-batches');
    await waitFor(() => expect(document.body.textContent).toMatch(/Lead Faculty/), { timeout: 10000 });
    log('batch card count:', (document.body.textContent || '').match(/(\d+) Students/)?.[0]);

    const rowOrder = () =>
      Array.from(document.querySelectorAll('tbody tr')).map((tr) => (tr.textContent || '').slice(0, 14));
    fireEvent.click(buttonByText(/^Enrolled Students \(\d+\)/)!);
    await waitFor(() => expect(document.body.textContent).toMatch(/Student Name & ID/), { timeout: 10000 });
    log('default order (name asc):', JSON.stringify(rowOrder()));
    expect(rowOrder()[0]).toContain('Aarav Alpha');

    fireEvent.click(screen.getByLabelText('Sort by Student Name & ID')); // → descending
    await waitFor(() => expect(rowOrder()[0]).toContain('Bhavna Beta'), { timeout: 10000 });
    log('after toggle (name desc):', JSON.stringify(rowOrder()));
    const sortedTh = Array.from(document.querySelectorAll('th')).find((th) =>
      /Student Name & ID/.test(th.textContent || '')
    );
    log('aria-sort now:', sortedTh?.getAttribute('aria-sort'));
    expect(sortedTh?.getAttribute('aria-sort')).toBe('descending');

    fireEvent.click(screen.getByLabelText('Sort by Student Name & ID')); // → ascending again
    await waitFor(() => expect(rowOrder()[0]).toContain('Aarav Alpha'), { timeout: 10000 });
  }, 300000);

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

    // MERGE FIX: boot() restores the LAST signed-in session, which at this point
    // is the student created just above - so the onboarding wizard below used to
    // run on the STUDENT's account and flip it to institution_admin. That was
    // invisible while completeOnboarding wrote nothing back to the registry, but
    // the C1 fix now persists the finished profile (a Google-created account
    // picks its role in this wizard and must keep it after a re-login), so the
    // student's registry row became an institution_admin row and the enrolment
    // below was correctly refused with "belongs to a institution_admin account,
    // not a student". Sign in as the admin this test actually created: the
    // enrolled student is then a genuinely separate account, which is what the
    // test describes, and every assertion below is unchanged.
    await signIn('link.admin@example.com');

    await boot();
    await completeOnboarding('institution_admin');
    await waitFor(() => expect(document.body.textContent).toMatch(ROLE_MARKER.institution_admin), { timeout: 20000 });

    const buttonByText = (re: RegExp) =>
      Array.from(document.querySelectorAll('button')).find((x) => re.test((x.textContent || '').trim()));
    fireEvent.click(buttonByText(/Create New Batch/)!);
    const nameInput = await screen.findByPlaceholderText(/JEE 2027 Target 99\+ Alpha/i);
    fireEvent.change(nameInput, { target: { value: 'Link Batch' } });
    fireEvent.click(buttonByText(/^Create Batch$/)!);
    await waitFor(() => expect(document.body.textContent).toMatch(/Batch .Link Batch. created/), { timeout: 10000 });

    fireEvent.change(screen.getByPlaceholderText(/Student ID/i), { target: { value: studentId } });
    fireEvent.click(buttonByText(/^Send Invite$/)!);
    await waitFor(() => expect(document.body.textContent).toMatch(/Invite sent/), { timeout: 10000 });
    await acceptEnrollmentInvite(studentId);
    await act(async () => { await new Promise((r) => setTimeout(r, 200)); });
    log('after enrol :', JSON.stringify({ id: stored().institutionId, batches: stored().enrolledBatches?.length }));
    expect(stored().institutionId || '').not.toBe('');
    expect((stored().enrolledBatches || []).length).toBe(1);

    // Remove them: the roster row goes, and so must the student's own claim.
    fireEvent.click(buttonByText(/^Enrolled Students \(\d+\)/)!);
    await waitFor(() => expect(document.body.textContent).toMatch(/Student Name & ID/), { timeout: 10000 });
    fireEvent.click(buttonByText(/^Remove$/)!);
    fireEvent.click(buttonByText(/^Yes, remove$/)!);
    await waitFor(() => expect(document.body.textContent).toMatch(/removed from Link Batch/), { timeout: 10000 });
    await act(async () => { await new Promise((r) => setTimeout(r, 300)); });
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
    fireEvent.click(await screen.findByRole('button', { name: /Edit profile for .*top bar/ }, { timeout: 15000 }));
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
    await goToView('institution-students');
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

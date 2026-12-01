/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor, act } from '@testing-library/react';
import type { UserProfile } from '../../types';
import { ThemeProvider } from '../../context/ThemeContext';

// The modal pulls everything from AppContext. We stub the hook rather than
// booting the whole provider so the test targets ProfileModal itself.
const state = vi.hoisted(() => ({
  isOpen: false,
  storageMode: 'local',
  currentUser: null as unknown as UserProfile,
  setIsProfileModalOpen: vi.fn(),
  setCurrentUser: vi.fn(),
  updateUserProfile: vi.fn(),
  updateInstitution: vi.fn(),
  deleteCurrentUserData: vi.fn(),
  institution: {
    id: 'none',
    name: '',
    type: 'School' as const,
    schoolConnectId: '',
    logo: '',
    city: '',
    contactEmail: '',
    contactPhone: '',
    totalStudents: 0,
    totalTeachers: 0,
    establishedYear: 2026,
    batches: [],
    teachers: [],
  },
  exams: ['JEE Main' as const, 'NEET UG' as const],
  classes: ['Class 11', 'Class 12'],
  // Read-only data the derived summary cards are computed from.
  testAttempts: [] as any[],
  dailyGoals: [] as any[],
  marketplaceItems: [] as any[],
  setCurrentView: vi.fn(),
  // Extra fields the real Navbar pulls from the same context. They exist so the
  // trigger test below can mount Navbar itself rather than a stand-in button.
  isAuthenticated: true,
  isSidebarOpen: true,
  isAIAssistantOpen: false,
  currentExam: 'JEE Main' as const,
  childDisplayName: 'Riya Verma',
  switchRole: vi.fn(),
  setCurrentExam: vi.fn(),
  enrollExam: vi.fn(),
  setIsSidebarOpen: vi.fn(),
  toggleSidebar: vi.fn(),
  setIsAIAssistantOpen: vi.fn(),
  setIsAuthModalOpen: vi.fn(),
  setIsRoleSheetOpen: vi.fn(),
  logoutAccount: vi.fn(async () => {}),
}));

vi.mock('../../context/AppContext', () => ({
  useApp: () => ({
    refreshInstitutionLinks: async () => ({ ok: true, message: 'Refreshed' }),
    lookupInstitutionByCode: async (code: string) => /^SC-INS-\d{3,6}$/.test(code) ? { ok: true, institutionName: 'Verified School', message: 'Found' } : { ok: false, message: 'That does not look like a School-Connect institution ID.' },
    requestInstitutionLink: async () => ({ ok: true, message: 'Request sent. Waiting for approval.' }),
    isProfileModalOpen: state.isOpen,
    setIsProfileModalOpen: state.setIsProfileModalOpen,
    currentUser: state.currentUser,
    setCurrentUser: state.setCurrentUser,
    updateUserProfile: state.updateUserProfile,
    updateStudentTrack: state.updateUserProfile,
    updateInstitution: state.updateInstitution,
    institution: state.institution,
    deleteCurrentUserData: state.deleteCurrentUserData,
    exams: state.exams,
    availableExams: state.exams,
    classes: state.classes,
    testAttempts: state.testAttempts,
    dailyGoals: state.dailyGoals,
    marketplaceItems: state.marketplaceItems,
    setCurrentView: state.setCurrentView,
    isAuthenticated: state.isAuthenticated,
    isSidebarOpen: state.isSidebarOpen,
    isAIAssistantOpen: state.isAIAssistantOpen,
    currentExam: state.currentExam,
    childDisplayName: state.childDisplayName,
    switchRole: state.switchRole,
    setCurrentExam: state.setCurrentExam,
    setIsSidebarOpen: state.setIsSidebarOpen,
    toggleSidebar: state.toggleSidebar,
    setIsAIAssistantOpen: state.setIsAIAssistantOpen,
    setIsAuthModalOpen: state.setIsAuthModalOpen,
    setIsRoleSheetOpen: state.setIsRoleSheetOpen,
    logoutAccount: state.logoutAccount,
  }),
}));

// Navbar + ProfileModal read the storage mode to decide what to render;
// keep it deterministic — the role-switch gate follows storageMode directly.
vi.mock('../../lib/config', () => ({
  getStorageMode: () => state.storageMode,
  isSupabaseConfigured: () => false,
  getSupabaseUrl: () => '',
  getSupabaseAnonKey: () => '',
  canSwitchRoles: () => state.storageMode !== 'supabase',
}));

vi.mock('../../services/authService', () => ({
  updatePassword: vi.fn(async () => ({ ok: true })),
  confirmContactLink: vi.fn(async () => ({ ok: true })),
  sendContactLinkCode: vi.fn(async () => ({ ok: true })),
  localAccountHasPassword: () => false,
  sendDeleteAccountCode: vi.fn(async () => ({ ok: true })),
}));

vi.mock('../../components/layout/StudentNavigationFrame', () => ({ StudentNavigationFrame: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));

import { ProfileModal } from '../../components/modals/ProfileModal';
import { Navbar } from '../../components/layout/Navbar';
import { beginWrite } from '../writeStatus';

const makeUser = (over: Partial<UserProfile> = {}): UserProfile => ({
  id: 'u_real_1',
  name: 'Riya Verma',
  email: 'riya.verma@gmail.com',
  role: 'student',
  accountType: 'independent',
  schoolConnectId: 'SC-STU-4821',
  avatar: 'https://example.com/a.png',
  createdAt: '2026-01-01T00:00:00.000Z',
  ...over,
});

describe('ProfileModal', () => {
  beforeEach(() => {
    cleanup();
    state.isOpen = false;
    state.storageMode = 'local';
    state.currentUser = makeUser();
    state.setIsProfileModalOpen = vi.fn();
    state.setCurrentUser = vi.fn();
    state.updateUserProfile = vi.fn();
    state.updateInstitution = vi.fn();
    state.deleteCurrentUserData = vi.fn(async () => ({ ok: true }));
    vi.clearAllMocks();
  });

  it('renders nothing while closed', () => {
    const { container } = render(<ProfileModal />);
    expect(container.firstChild).toBeNull();
  });

  it('opens without crashing when isProfileModalOpen flips to true', () => {
    // This is the regression: hooks declared after the `if (!open) return null`
    // guard meant the closed render called fewer hooks than the open one, and
    // React aborted with "Rendered more hooks than during the previous render".
    const { rerender } = render(<ProfileModal />);
    state.isOpen = true;
    expect(() => rerender(<ProfileModal />)).not.toThrow();
    expect(screen.getByText('My School-Connect Profile')).toBeTruthy();
  });

  it('shows the signed-in user identity, not a seeded demo user', () => {
    state.isOpen = true;
    render(<ProfileModal />);
    expect(screen.getByText('Riya Verma')).toBeTruthy();
    // The email renders in the header AND in the new Contact details section.
    expect(screen.getAllByText('riya.verma@gmail.com').length).toBeGreaterThan(0);
    expect(screen.getByText('SC-STU-4821')).toBeTruthy();
  });

  it('uses the teacher-themed professional overview for a teacher account', () => {
    state.isOpen = true;
    state.currentUser = makeUser({
      role: 'teacher',
      name: 'Dr. Asha Sen',
      designation: 'Senior Faculty',
      subjects: ['Physics', 'Mathematics'],
      experience: '8 years',
      qualifications: 'M.Sc. Physics',
      availability: 'Weekdays, 4–7 pm',
      institutionName: 'Riverbend Academy',
    });
    render(<ProfileModal />);

    expect(screen.getByTestId('teacher-profile-overview')).toBeTruthy();
    expect(screen.queryByLabelText('Student profile overview')).toBeNull();
    expect(screen.getByText('Senior Faculty')).toBeTruthy();
    expect(screen.getByTestId('teacher-profile-overview').textContent).toContain('Physics, Mathematics');
    expect(screen.getByTestId('teacher-profile-overview').textContent).toContain('8 years');
    expect(document.getElementById('teacher-profile-details')).toBeTruthy();
  });

  it('rejects a malformed institution code instead of linking it', async () => {
    state.isOpen = true;
    render(<ProfileModal />);
    const input = screen.getByPlaceholderText(/SC-INS/i);
    fireEvent.change(input, { target: { value: 'garbage' } });
    fireEvent.submit(input.closest('form')!);
    expect(state.updateUserProfile).not.toHaveBeenCalled();
    expect(await screen.findByText(/does not look like a School-Connect institution ID/i)).toBeTruthy();
  });

  it('previews a verified institution and requests approval without direct linking', async () => {
    // `handleLinkInstitution` used to stamp "Apex Science Academy Kota" onto
    // whoever typed any code at all.
    state.isOpen = true;
    render(<ProfileModal />);
    const input = screen.getByPlaceholderText(/SC-INS/i);
    fireEvent.change(input, { target: { value: 'SC-INS-7777' } });
    fireEvent.submit(input.closest('form')!);
    expect(await screen.findByText('Institution: Verified School')).toBeTruthy();
    expect(state.updateUserProfile).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Send join request' }));
    expect(await screen.findByText(/Request sent. Waiting for approval/)).toBeTruthy();
    expect(state.updateUserProfile).not.toHaveBeenCalled();
  });

  // Regression for "the profile button does nothing when I click it".
  //
  // The old tests mounted ProfileModal on its own and flipped the flag by hand,
  // so they never proved the *wiring* — that the Navbar trigger's
  // setIsProfileModalOpen and the modal's isProfileModalOpen read the same
  // state. These mount the real Navbar next to the real modal and click the
  // actual avatar button.
  describe('Navbar trigger opens the modal', () => {
    /** Lets the mocked setter drive real React state so a click re-renders. */
    let pushOpen: (v: boolean) => void = () => {};

    function Harness() {
      const [open, setOpen] = React.useState(false);
      pushOpen = setOpen;
      state.isOpen = open; // both components read this during the same render
      return (
        <>
          <ThemeProvider>
            <Navbar />
          </ThemeProvider>
          <ProfileModal />
        </>
      );
    }

    const roles: Array<UserProfile['role']> = ['student', 'parent', 'teacher', 'institution_admin'];

    beforeEach(() => {
      // A spy that also drives real state, so we can assert the call *and* the
      // resulting render.
      state.setIsProfileModalOpen = vi.fn((v: boolean) => pushOpen(v)) as any;
    });

    it.each(roles)('opens for role: %s', (role) => {
      state.currentUser = makeUser({ role });
      render(<Harness />);

      /**
       * A teacher's sheet deliberately draws its own hero instead of the shared
       * header (`TeacherProfileOverview`), so the visible heading is not the
       * proof for that role. The dialog's accessible name is — it is set on the
       * sheet for every role.
       */
      const sheet = () => screen.queryByRole('dialog', { name: 'My School-Connect Profile' });

      // Closed first — proves the assertion below is not trivially true.
      expect(sheet()).toBeNull();

      fireEvent.click(screen.getByTitle('Edit Profile'));

      expect(sheet()).toBeTruthy();
      if (role !== 'teacher') expect(screen.getByText(role === 'parent' ? 'Parent Account & Preferences' : 'My School-Connect Profile')).toBeTruthy();
      expect(state.setIsProfileModalOpen).toHaveBeenCalledWith(true);
    });

    it('shows the clicked user identity, not a leftover demo profile', () => {
      state.currentUser = makeUser({ role: 'teacher', name: 'Dr. Meera Iyer' });
      render(<Harness />);
      fireEvent.click(screen.getByTitle('Edit Profile'));
      expect(screen.getByText('Dr. Meera Iyer')).toBeTruthy();
      expect(screen.queryByText('Aarav Sharma')).toBeNull();
    });
  });

  // ---- Prep track: exam prep is OPTIONAL and PLURAL (2026-10-15) -----------
  //
  // The modal used to hold ONE exam in a <select>: a student who was not
  // preparing for any entrance exam could not say so (they stayed parked on the
  // sign-up default), and picking a second exam replaced the first. The chips
  // are the only place a signed-in student can change that, so the write path
  // is pinned here: an explicit empty list for "no exam", and a UNION when a
  // second exam is added.
  describe('prep-track chips (UserProfile.enrolledExams)', () => {
    const openEditor = (over: Partial<UserProfile> = {}) => {
      state.currentUser = makeUser({ role: 'student', standardClass: 'Class 12', ...over });
      state.isOpen = true;
      render(<ProfileModal />);
      fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    };
    const patch = () => state.updateUserProfile.mock.calls[0]?.[0] as Record<string, unknown>;

    it('a legacy profile shows the exam it implies; "No exam" saves an empty list', () => {
      openEditor({ targetExam: 'JEE Main' }); // no enrolledExams → legacy fallback
      expect(screen.getByRole('button', { name: 'JEE Main' }).getAttribute('aria-pressed')).toBe('true');
      fireEvent.click(screen.getByRole('button', { name: 'No exam — school / class only' }));
      fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
      expect(state.updateUserProfile).toHaveBeenCalledTimes(1);
      expect(patch()).toMatchObject({ enrolledExams: [], targetExam: 'Boards' });
    });

    it('adding a second exam keeps the first one', () => {
      openEditor({ targetExam: 'JEE Main', enrolledExams: ['JEE Main'] });
      fireEvent.click(screen.getByRole('button', { name: 'NEET UG' }));
      fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
      expect(state.updateUserProfile).toHaveBeenCalledTimes(1);
      expect(patch()).toMatchObject({ enrolledExams: ['JEE Main', 'NEET UG'] });
    });
  });

  // ---- Account deletion: OTP/password proof before any wipe ----
  describe('delete account verification', () => {
    const openDeleteWizard = (over: Partial<UserProfile> = {}) => {
      state.currentUser = makeUser(over);
      state.isOpen = true;
      render(<ProfileModal />);
      fireEvent.click(screen.getByText('Delete My Account'));
    };

    it('offers email OTP when the account has an email', () => {
      openDeleteWizard();
      expect(screen.getByText(/Email OTP code/i)).toBeTruthy();
      // Local mode + no password digest → no password option is offered.
      expect(screen.queryByText('My current password')).toBeNull();
      // No phone on the account → no SMS option either.
      expect(screen.queryByText(/SMS OTP code/i)).toBeNull();
    });

    it('offers SMS OTP when the account has a phone number', () => {
      openDeleteWizard({ phone: '+919876543210' });
      expect(screen.getByText(/SMS OTP code/i)).toBeTruthy();
    });

    it('sends the code and wipes only after a 6-digit OTP proof', async () => {
      openDeleteWizard();
      fireEvent.click(screen.getByText(/Email OTP code/i));
      fireEvent.click(screen.getByText('Send the code'));

      const codeInput = (await screen.findByPlaceholderText('6-digit code')) as HTMLInputElement;
      fireEvent.change(codeInput, { target: { value: '123456' } });
      fireEvent.click(screen.getByText('Verify & Delete My Account'));

      await waitFor(() =>
        expect(state.deleteCurrentUserData).toHaveBeenCalledWith({
          kind: 'otp',
          channel: 'email',
          contact: 'riya.verma@gmail.com',
          code: '123456',
        })
      );
    });

    it('refuses to wipe without the 6-digit code', async () => {
      openDeleteWizard();
      fireEvent.click(screen.getByText(/Email OTP code/i));
      fireEvent.click(screen.getByText('Send the code'));
      await screen.findByPlaceholderText('6-digit code');

      // The button stays disabled until 6 digits are typed…
      expect((screen.getByText('Verify & Delete My Account') as HTMLButtonElement).disabled).toBe(true);
      expect(state.deleteCurrentUserData).not.toHaveBeenCalled();
    });
  });

  // ---- Newly added per-role fields (item 2) ----
  describe('role-specific fields', () => {
    const openFor = (role: UserProfile['role'], over: Partial<UserProfile> = {}) => {
      state.currentUser = makeUser({ role, ...over });
      state.isOpen = true;
      return render(<ProfileModal />);
    };

    beforeEach(() => {
      state.testAttempts = [];
      state.dailyGoals = [];
      state.marketplaceItems = [];
    });

    it('student: academic snapshot is computed from real attempts', () => {
      // 10 attempted / 7 correct = 70%; second attempt raises best percentile.
      state.testAttempts = [
        { totalQuestions: 10, attemptedQuestions: 10, correctAnswers: 7, percentile: 81 },
        { totalQuestions: 10, attemptedQuestions: 10, correctAnswers: 9, percentile: 94 },
      ] as any[];
      openFor('student');
      expect(screen.getByText('Academic Snapshot')).toBeTruthy();
      // accuracy is over ALL attempted questions: (7+9)/(10+10) = 80%
      expect(screen.getByText('80%')).toBeTruthy();
      expect(screen.getByText('94')).toBeTruthy();
      expect(screen.getByText('2')).toBeTruthy(); // tests taken
    });

    it('student: shows an empty state rather than invented numbers', () => {
      state.testAttempts = [];
      openFor('student');
      expect(screen.getByText('No goals set for today.')).toBeTruthy();
      expect(screen.getAllByText('—').length).toBeGreaterThan(0);
    });

    it('student: progress and section shortcuts use current profile data', () => {
      state.testAttempts = [
        { totalQuestions: 10, attemptedQuestions: 10, correctAnswers: 8, percentile: 91 },
      ] as any[];
      state.dailyGoals = [
        { id: 'goal-1', title: 'Revise Newton laws', isDone: true },
        { id: 'goal-2', title: 'Practice five questions', isDone: false },
      ] as any[];
      openFor('student', { standardClass: 'Class 11', targetExam: 'JEE Main' });

      expect(screen.getByText('1 of 2 completed')).toBeTruthy();
      expect(screen.getByText('Revise Newton laws')).toBeTruthy();
      expect(screen.getByRole('progressbar', { name: "Today's study goals completed" }).getAttribute('aria-valuenow')).toBe('1');
      expect(screen.getAllByText('Class 11').length).toBeGreaterThan(0);
      expect(screen.getAllByText('JEE Main').length).toBeGreaterThan(0);

      const contact = document.getElementById('student-profile-contact') as HTMLElement;
      contact.scrollIntoView = vi.fn();
      fireEvent.click(screen.getByRole('button', { name: 'Contact' }));
      expect(contact.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    });

    it('student: light theme applies the readable profile palette', () => {
      localStorage.setItem('sc_theme_v2', 'light');
      state.isOpen = true;
      state.testAttempts = [];
      render(
        <ThemeProvider>
          <ProfileModal />
        </ThemeProvider>,
      );
      const dialog = screen.getByRole('dialog', { name: 'My School-Connect Profile' });
      expect(dialog.getAttribute('data-profile-theme')).toBe('light');
      expect(dialog.classList.contains('student-profile-dialog')).toBe(true);
      expect(screen.getByRole('region', { name: 'Student profile overview' }).getAttribute('data-profile-theme')).toBe('light');
      localStorage.setItem('sc_theme_v2', 'dark');
    });

    it('parent: notification prefs default to ON and toggle into the saved draft', () => {
      openFor('parent');
      fireEvent.click(screen.getByText('Edit'));
      // NH2: the attendance placeholder is honestly disabled (the campus
      // console records attendance, but no parent alert reads it yet), so only
      // the real pref toggles count here.
      const boxes = screen.getAllByRole('checkbox').filter((b) => !(b as HTMLInputElement).disabled);
      // Absent prefs must read as enabled, not disabled.
      expect(boxes.length).toBe(3);
      boxes.forEach((b) => expect((b as HTMLInputElement).checked).toBe(true));
      // NH2: linkUpdates toggle exists; attendance renders disabled, never a placebo.
      expect(screen.getAllByText('Link requests accepted / declined').length).toBeGreaterThan(0);
      const comingSoon = screen.getByLabelText(/unavailable — attendance alerts are not wired yet/);
      expect((comingSoon as HTMLInputElement).disabled).toBe(true);
      expect((comingSoon as HTMLInputElement).checked).toBe(false);

      fireEvent.click(boxes[0]);
      fireEvent.click(screen.getByText('Save Changes'));

      const saved = state.updateUserProfile.mock.calls.at(-1)?.[0];
      expect(saved?.notificationPrefs).toMatchObject({ testScore: false });
    });

    it('parent: preferences are real draft edits, theme changes globally, and shortcuts focus their sections', () => {
      localStorage.setItem('sc_theme_v2', 'light');
      state.isOpen = true;
      state.currentUser = makeUser({ role: 'parent', name: 'Mira Parent', linkedChildIds: ['SC-STU-1234'], notificationPrefs: { testScore: true } });
      render(<ThemeProvider><ProfileModal /></ThemeProvider>);
      expect(screen.getByRole('heading', { name: 'Parent Profile Card' })).toBeTruthy();
      expect(screen.getAllByText(/SC-STU-1234/).length).toBeGreaterThan(0);
      const score = screen.getByRole('switch', { name: 'Test score published' });
      expect(score.getAttribute('aria-checked')).toBe('true');
      fireEvent.click(score);
      expect(score.getAttribute('aria-checked')).toBe('false');
      expect(state.updateUserProfile).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: 'Save preferences & profile' }));
      expect(state.updateUserProfile).toHaveBeenCalledWith(expect.objectContaining({ notificationPrefs: expect.objectContaining({ testScore: false }) }));
      fireEvent.click(screen.getByRole('button', { name: /Night Mode — Obsidian/ }));
      expect(document.documentElement.classList.contains('dark')).toBe(true);
      const contact = document.getElementById('parent-profile-contact') as HTMLElement;
      contact.scrollIntoView = vi.fn();
      fireEvent.click(screen.getByRole('button', { name: 'Contact' }));
      expect(contact.scrollIntoView).toHaveBeenCalled();
      localStorage.removeItem('sc_theme_v2');
    });

    it('teacher: availability is editable and saved', () => {
      openFor('teacher');
      fireEvent.click(screen.getByText('Edit'));
      const input = screen.getByPlaceholderText(/Mon–Fri, 5:00–7:00 PM/);
      fireEvent.change(input, { target: { value: 'Sat–Sun, 10 AM–1 PM' } });
      fireEvent.click(screen.getByText('Save Changes'));
      expect(state.updateUserProfile.mock.calls.at(-1)?.[0]?.availability).toBe('Sat–Sun, 10 AM–1 PM');
    });

    it('teacher: no institution reads as "Independent", not blank', () => {
      openFor('teacher');
      expect(screen.getByText('Independent')).toBeTruthy();
    });

    it('admin: banner is editable and written through updateInstitution', () => {
      openFor('institution_admin');
      fireEvent.click(screen.getByText('Edit'));
      const banner = screen.getAllByPlaceholderText('https://…');
      // [0] logo, [1] banner
      fireEvent.change(banner[1], { target: { value: 'https://cdn.example.com/banner.jpg' } });
      fireEvent.click(screen.getByText('Save Changes'));
      const inst = state.updateInstitution.mock.calls.at(-1)?.[0];
      expect(inst?.banner).toBe('https://cdn.example.com/banner.jpg');
    });
  });

  // ---- Account actions: Sign Out for everyone; the role PREVIEW control only
  // where it
  //      actually works — local mode (no Supabase backend). In Supabase mode
  //      the control is hidden, so no dead button exists. ----
  describe('account actions', () => {
    beforeEach(() => {
      state.testAttempts = [];
      state.dailyGoals = [];
      state.marketplaceItems = [];
    });

    const openFor = (role: UserProfile['role']) => {
      state.currentUser = makeUser({ role });
      state.isOpen = true;
      return render(<ProfileModal />);
    };

    it('shows Sign Out to a regular student and calls logoutAccount', () => {
      openFor('student');
      fireEvent.click(screen.getByText('Sign Out'));
      expect(state.logoutAccount).toHaveBeenCalledTimes(1);
    });

    it('shows the role-preview control to any signed-in user in local mode', () => {
      state.storageMode = 'local';
      openFor('student');
      expect(screen.getByText('Preview another persona')).toBeTruthy();
    });

    it('hides the role-preview control from every user in Supabase mode (role is bound to the account)', () => {
      state.storageMode = 'supabase';
      openFor('student');
      expect(screen.queryByText('Preview another persona')).toBeNull();
      // Sign Out stays available either way.
      expect(screen.getByText('Sign Out')).toBeTruthy();
    });

    it('shows the role-preview control to an admin in local mode', () => {
      state.storageMode = 'local';
      openFor('institution_admin');
      expect(screen.getByText('Preview another persona')).toBeTruthy();
    });

    it('the role-preview control closes the profile and opens the role sheet', () => {
      state.storageMode = 'local';
      openFor('institution_admin');
      fireEvent.click(screen.getByText('Preview another persona'));
      expect(state.setIsProfileModalOpen).toHaveBeenCalledWith(false);
      expect(state.setIsRoleSheetOpen).toHaveBeenCalledWith(true);
    });

    it('shows direct persona switcher cards in demo mode and switches role on click', () => {
      state.storageMode = 'local';
      state.currentUser = makeUser({ id: 'user_stu_1', email: 'aarav.sharma@gmail.com', role: 'student' });
      state.isOpen = true;
      render(<ProfileModal />);
      expect(screen.getByText('Switch Role / Preview Persona')).toBeTruthy();
      const teacherBtn = screen.getByRole('button', { name: 'Switch to Teacher persona' });
      expect(teacherBtn).toBeTruthy();
      fireEvent.click(teacherBtn);
      expect(state.switchRole).toHaveBeenCalledWith('teacher');
    });

    it('hides direct persona switcher cards for real users and in supabase mode', () => {
      state.storageMode = 'local';
      state.currentUser = makeUser({ id: 'u_real_99', email: 'student.real@myschool.org', role: 'student' });
      state.isOpen = true;
      render(<ProfileModal />);
      expect(screen.queryByText('Switch Role / Preview Persona')).toBeNull();
    });
  });

  // A profile field that is missing from this allow-list updates local state
  // only — it looks saved, then disappears on reload for Supabase accounts.
  describe('profile fields are actually persistable', () => {
    it('every field the modal edits is in WRITABLE_COLUMNS.currentUser', async () => {
      const { WRITABLE_COLUMNS } = await import('../../services/dataService');
      const allowed = new Set(WRITABLE_COLUMNS.currentUser);
      for (const field of [
        'attemptYear', 'relationship', 'designation', 'subjects', 'bio',
        'availability', 'notificationPrefs', 'phone', 'city',
      ]) {
        expect(allowed.has(field), `${field} is not persistable`).toBe(true);
      }
    });

    /**
     * The mirror image of the rule above: affiliation state is owned by the
     * service-role APIs (parent-link + institution approval) and guarded in
     * the database. The modal only DISPLAYS it. Sending it from here was a
     * privilege escalation (`linked_child_ids` is the parent's read gate on a
     * child's attempts), and a stale tab could also wipe a pending link
     * request or an accepted link with its old copy of the arrays.
     */
    it('never claims the API-owned affiliation columns', async () => {
      const { WRITABLE_COLUMNS } = await import('../../services/dataService');
      const allowed = new Set(WRITABLE_COLUMNS.currentUser);
      for (const field of [
        'linkedChildIds', 'sentChildRequests', 'incomingChildRequests',
        'sentInstitutionRequest', 'incomingInstitutionInvites',
      ]) {
        expect(allowed.has(field), `${field} must not be client-written`).toBe(false);
      }
    });
  });
  it('collects optional attempt status separately from exam year and saves real student details', () => {
    state.isOpen = true;
    render(<ProfileModal />);
    fireEvent.click(screen.getByText('Edit'));
    fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Kolkata' } });
    fireEvent.change(screen.getByLabelText('Class'), { target: { value: 'Class 11' } });
    fireEvent.change(screen.getByLabelText('Attempt status (optional)'), { target: { value: 'First attempt' } });
    const year = String(new Date().getFullYear() + 1);
    fireEvent.change(screen.getByLabelText('Attempt Year'), { target: { value: year } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    expect(state.updateUserProfile).toHaveBeenCalledWith(expect.objectContaining({ city: 'Kolkata', standardClass: 'Class 11', attemptStatus: 'First attempt', attemptYear: year }));
  });

  it('shows member-since from the real account creation date', () => {
    state.isOpen = true;
    render(<ProfileModal />);
    expect(screen.getByText('Member since')).toBeTruthy();
    expect(screen.getByText(new Date(state.currentUser.createdAt).toLocaleDateString())).toBeTruthy();
  });

  it('associates edit fields and disables unchanged saves', () => {
    state.isOpen = true; render(<ProfileModal />);
    fireEvent.click(screen.getByText('Edit'));
    expect((screen.getByRole('button', {name:'Save Changes'}) as HTMLButtonElement).disabled).toBe(true);
    const name = screen.getByLabelText('Full Name');
    fireEvent.change(name, {target:{value:'Updated name'}});
    expect((screen.getByRole('button', {name:'Save Changes'}) as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(screen.getByRole('button', {name:'Save Changes'}));
    expect(state.updateUserProfile).toHaveBeenCalledWith({name:'Updated name'});
    expect(screen.getByRole('status').textContent).toContain('Cloud sync is not enabled');
  });
  it('keeps a draft during background updates without overwriting unrelated fields', () => {
    state.isOpen = true; const {rerender} = render(<ProfileModal />);
    fireEvent.click(screen.getByText('Edit'));
    fireEvent.change(screen.getByLabelText('Full Name'), {target:{value:'Updated name'}});
    state.currentUser = {...state.currentUser, phone:'+919800001234'};
    rerender(<ProfileModal />);
    expect((screen.getByLabelText('Full Name') as HTMLInputElement).value).toBe('Updated name');
    fireEvent.click(screen.getByRole('button', {name:'Save Changes'}));
    expect(state.updateUserProfile).toHaveBeenCalledWith({name:'Updated name'});
  });
  it('supports Escape dismissal without changing account data', () => {
    state.isOpen = true; render(<ProfileModal />);
    fireEvent.keyDown(screen.getByRole('dialog', {name:'My School-Connect Profile'}), {key:'Escape'});
    expect(state.setIsProfileModalOpen).toHaveBeenCalledWith(false);
    expect(state.updateUserProfile).not.toHaveBeenCalled();
  });

  it('shows cloud pending/failure/retry/success from the actual write acknowledgement', () => {
    state.storageMode = 'supabase'; state.isOpen = true;
    let finish!: ReturnType<typeof beginWrite>;
    state.updateUserProfile = vi.fn(() => { finish = beginWrite(`currentUser:${state.currentUser.id}`); });
    render(<ProfileModal />);
    fireEvent.click(screen.getByText('Edit'));
    fireEvent.change(screen.getByLabelText('Full Name'), {target:{value:'Cloud draft'}});
    fireEvent.click(screen.getByRole('button', {name:'Save Changes'}));
    expect(screen.getByRole('status').textContent).toContain('Syncing to cloud');
    act(() => finish('error'));
    expect(screen.getByRole('status').textContent).toContain('cloud sync failed');
    fireEvent.click(screen.getByRole('button', {name:'Retry cloud sync'}));
    expect(screen.getByRole('status').textContent).toContain('Syncing to cloud');
    act(() => finish('synced'));
    expect(screen.getByRole('status').textContent).toContain('Changes saved to cloud.');
  });
  it('does not reuse an earlier cloud success for an unacknowledged edit', () => {
    state.storageMode = 'supabase'; state.isOpen = true;
    const finish = beginWrite(`currentUser:${state.currentUser.id}`); finish('synced');
    render(<ProfileModal />);
    fireEvent.click(screen.getByText('Edit'));
    fireEvent.change(screen.getByLabelText('Full Name'), {target:{value:'New unconfirmed edit'}});
    fireEvent.click(screen.getByRole('button', {name:'Save Changes'}));
    expect(screen.getByRole('status').textContent).toContain('Cloud sync is not confirmed yet');
  });

});

describe('student profile settings workspace', () => {
  beforeEach(() => {
    cleanup();
    localStorage.clear();
    state.isOpen = true;
    state.storageMode = 'local';
    state.currentUser = makeUser({ standardClass: 'Class 12', targetExam: 'JEE Main', enrolledExams: ['JEE Main'] });
    state.updateUserProfile = vi.fn();
    state.setIsProfileModalOpen = vi.fn();
    state.setCurrentView = vi.fn();
  });
  it('edits real profile and exam tracks through the existing guarded save path', () => {
    render(<ThemeProvider><ProfileModal studentSettings /></ThemeProvider>);
    expect((screen.getByLabelText('Email') as HTMLInputElement).readOnly).toBe(true);
    fireEvent.change(screen.getByLabelText('Full Name'), { target: { value: 'New Name' } });
    fireEvent.click(screen.getByRole('button', {name: 'NEET UG'}));
    fireEvent.click(screen.getByRole('button', {name: 'Save Changes'}));
    expect(state.updateUserProfile).toHaveBeenCalledWith(expect.objectContaining({ name: 'New Name', enrolledExams: ['JEE Main', 'NEET UG'] }));
    expect(screen.getByText(/updated on this device/i)).toBeTruthy();
  });
  it('makes institution requests and pending invitations discoverable from the new settings', async () => {
    state.currentUser = makeUser({ standardClass: 'Class 12', incomingInstitutionInvites: [{id:'invite', status:'pending', institutionName:'Verified School'}] as any });
    render(<ThemeProvider><ProfileModal studentSettings /></ThemeProvider>);
    fireEvent.click(screen.getByRole('button', { name: /Institution & invitations · Action needed/ }));
    expect(await screen.findByLabelText('Institution code')).toBeTruthy();
    expect(screen.getByRole('button', { name: /View Institution \/ Respond/ })).toBeTruthy();
    expect(document.activeElement?.id).toBe('student-profile-affiliation');
  });
  it('clears entrance exam tracks when a younger class is selected', () => {
    state.classes = ['Class 8', 'Class 11', 'Class 12'];
    render(<ThemeProvider><ProfileModal studentSettings /></ThemeProvider>);
    fireEvent.change(screen.getByLabelText('Current Class'), {target:{value:'Class 8'}});
    expect(screen.getByText(/Class 1–8 uses the school/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', {name:'Save Changes'}));
    expect(state.updateUserProfile).toHaveBeenCalledWith(expect.objectContaining({standardClass:'Class 8', enrolledExams:[], targetExam:'Boards'}));
    state.classes = ['Class 11', 'Class 12'];
  });
  it('reports cloud sync failure and offers retry in the workspace', () => {
    state.storageMode = 'supabase';
    let finish!: ReturnType<typeof beginWrite>;
    state.updateUserProfile = vi.fn(() => { finish = beginWrite(`currentUser:${state.currentUser.id}`); });
    render(<ThemeProvider><ProfileModal studentSettings /></ThemeProvider>);
    fireEvent.change(screen.getByLabelText('Full Name'), {target:{value:'Cloud draft'}});
    fireEvent.click(screen.getByRole('button', {name:'Save Changes'}));
    act(() => finish('error'));
    expect(screen.getByRole('status').textContent).toContain('cloud sync failed');
    fireEvent.click(screen.getByRole('button', {name:'Retry cloud sync'}));
    expect(state.updateUserProfile).toHaveBeenLastCalledWith({});
  });
  it('uses persisted scheduler preferences and the real theme controls', () => {
    render(<ThemeProvider><ProfileModal studentSettings /></ThemeProvider>);
    fireEvent.click(screen.getByRole('button', {name:'Notifications'}));
    const toggle=screen.getByRole('switch', {name:'Daily study reminder'});
    expect(toggle.getAttribute('aria-checked')).toBe('true'); expect(toggle.textContent).toBe('On');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-checked')).toBe('false'); expect(toggle.textContent).toBe('Off');
    expect(JSON.parse(localStorage.getItem('sc_notification_prefs') || '{}').daily_reminder).toBe(false);
    fireEvent.change(screen.getByLabelText('Start'), {target:{value:'21:30'}});
    expect(JSON.parse(localStorage.getItem('sc_notification_prefs') || '{}').quiet_hours_start).toBe('21:30');
    fireEvent.click(screen.getByRole('button', {name:'Appearance & Theme'}));
    fireEvent.click(screen.getByRole('button', {name:/Day Mode/}));
    expect(document.documentElement.classList.contains('light')).toBe(true);
    expect(screen.queryByText('System Default')).toBeNull();
  });
  it('opens account security inside the new settings and supports the existing password form', () => {
    render(<ThemeProvider><ProfileModal studentSettings /></ThemeProvider>);
    fireEvent.click(screen.getByRole('button', {name:'Account'}));
    expect(screen.getByText('riya.verma@gmail.com')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', {name:'Open account security'}));
    expect(screen.queryByRole('dialog', {name:'My School-Connect Profile'})).toBeNull();
    expect(screen.getByText('Account Security & Password')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', {name:'Change Password'}));
    expect(screen.getByLabelText('Current password')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', {name:'Close account security'}));
    expect(screen.queryByLabelText('Current password')).toBeNull();
  });
  it('lets accounts without a verification method cancel the deletion flow', () => {
    state.currentUser = makeUser({email:'',phone:''});
    render(<ThemeProvider><ProfileModal studentSettings /></ThemeProvider>);
    fireEvent.click(screen.getByRole('button',{name:'Account'}));
    fireEvent.click(screen.getByRole('button',{name:'Delete My Account'}));
    expect(screen.getByText(/no email, phone number or password/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Cancel'}));
    expect(screen.getByRole('button',{name:'Delete My Account'})).toBeTruthy();
    expect(state.deleteCurrentUserData).not.toHaveBeenCalled();
  });
  it('offers verified account deletion directly from settings, never before proof', async () => {
    state.deleteCurrentUserData = vi.fn(async () => ({ok:true}));
    render(<ThemeProvider><ProfileModal studentSettings /></ThemeProvider>);
    fireEvent.click(screen.getByRole('button', {name:'Account'}));
    fireEvent.click(screen.getByRole('button', {name:'Delete My Account'}));
    expect(state.deleteCurrentUserData).not.toHaveBeenCalled();
    expect(screen.getByText(/permanently deletes your account/i)).toBeTruthy();
    fireEvent.click(screen.getByText(/Email OTP code/i));
    fireEvent.click(screen.getByRole('button', {name:'Send the code'}));
    const input=await screen.findByLabelText('6-digit deletion code');
    expect((screen.getByRole('button', {name:'Verify & Delete My Account'}) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(input,{target:{value:'123456'}});
    fireEvent.click(screen.getByRole('button', {name:'Verify & Delete My Account'}));
    await waitFor(()=>expect(state.deleteCurrentUserData).toHaveBeenCalledWith({kind:'otp',channel:'email',contact:'riya.verma@gmail.com',code:'123456'}));
  });
});

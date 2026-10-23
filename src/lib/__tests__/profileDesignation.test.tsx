/**
 * @vitest-environment jsdom
 *
 * THE PROFILE FOLLOWS THE DESIGNATION.
 *
 * WHAT THIS PINS
 * --------------
 * Changing the institute designation changes the PROFILE — each designation
 * is only asked for the fields it actually needs:
 *
 *   owner / owner-teacher → name, phone, city, bio, subject, subjects,
 *                            qualifications, experience, availability
 *   director / principal   → name, phone, city, bio, qualifications,
 *                            experience (NO subject — they do not teach)
 *   coordinator            → name, phone, city, bio, availability
 *   administrator          → name, phone, city
 *
 * A field that a designation does not list is HIDDEN, never deleted: the
 * value stays on the profile, so switching back does not lose it.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { UserProfile } from '../../types';

const state = vi.hoisted(() => ({
  isOpen: false,
  storageMode: 'local',
  currentUser: null as unknown as UserProfile,
  setIsProfileModalOpen: vi.fn(),
  setCurrentUser: vi.fn(),
  updateUserProfile: vi.fn(),
  updateInstitution: vi.fn(),
  changeInstituteDesignation: vi.fn(async () => ({ ok: true, message: 'Designation updated.' })),
  deleteCurrentUserData: vi.fn(async () => ({ ok: true })),
  institution: {
    id: 'SC-INS-9001',
    name: 'Verma Classes',
    type: 'Tuition Center' as const,
    schoolConnectId: 'SC-INS-9001',
    logo: '',
    city: 'Kota',
    contactEmail: 'office@vermaclasses.in',
    contactPhone: '',
    totalStudents: 0,
    totalTeachers: 1,
    establishedYear: 2026,
    batches: [],
    teachers: [],
  },
  exams: ['JEE Main' as const],
  classes: ['Class 12'],
  testAttempts: [] as unknown[],
  dailyGoals: [] as unknown[],
  marketplaceItems: [] as unknown[],
  setCurrentView: vi.fn(),
  isAuthenticated: true,
  isSidebarOpen: true,
  isAIAssistantOpen: false,
  currentExam: 'JEE Main' as const,
  childDisplayName: 'Riya Verma',
  switchRole: vi.fn(),
  setCurrentExam: vi.fn(),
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
    lookupInstitutionByCode: async () => ({ ok: false, message: 'nope' }),
    requestInstitutionLink: async () => ({ ok: true, message: 'sent' }),
    isProfileModalOpen: state.isOpen,
    setIsProfileModalOpen: state.setIsProfileModalOpen,
    currentUser: state.currentUser,
    setCurrentUser: state.setCurrentUser,
    updateUserProfile: state.updateUserProfile,
    updateStudentTrack: state.updateUserProfile,
    updateInstitution: state.updateInstitution,
    changeInstituteDesignation: state.changeInstituteDesignation,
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

vi.mock('../../lib/config', () => ({
  getStorageMode: () => state.storageMode,
  isSupabaseConfigured: () => false,
  getSupabaseUrl: () => '',
  getSupabaseAnonKey: () => '',
  canSwitchRoles: () => true,
}));

vi.mock('../../services/authService', () => ({
  updatePassword: vi.fn(async () => ({ ok: true })),
  confirmContactLink: vi.fn(async () => ({ ok: true })),
  sendContactLinkCode: vi.fn(async () => ({ ok: true })),
  localAccountHasPassword: () => false,
  sendDeleteAccountCode: vi.fn(async () => ({ ok: true })),
}));

import { ProfileModal } from '../../components/modals/ProfileModal';

const admin = (designation?: string): UserProfile => ({
  id: 'u-owner',
  name: 'Ravi Verma',
  email: 'ravi@vermaclasses.in',
  role: 'institution_admin',
  accountType: 'institution',
  instituteDesignation: designation as UserProfile['instituteDesignation'],
  schoolConnectId: 'SC-INS-9001',
  institutionId: 'SC-INS-9001',
  institutionName: 'Verma Classes',
  avatar: '',
  createdAt: '2026-01-01T00:00:00.000Z',
});

const openEditor = () => {
  fireEvent.click(screen.getByRole('button', { name: /Edit/ }));
};

describe('the profile form follows the designation', () => {
  beforeEach(() => {
    cleanup();
    state.isOpen = true;
    state.storageMode = 'local';
    state.currentUser = admin('teacher');
    state.changeInstituteDesignation = vi.fn(async () => ({ ok: true, message: 'Designation updated.' }));
    vi.clearAllMocks();
  });
  afterEach(cleanup);

  it('asks an owner-teacher for the teaching fields', () => {
    render(<ProfileModal />);
    openEditor();
    expect(screen.getByText('Subjects You Teach')).toBeTruthy();
    expect(screen.getByLabelText('Qualifications')).toBeTruthy();
    expect(screen.getByLabelText('Availability / Office Hours')).toBeTruthy();
    expect(screen.getByLabelText('Bio')).toBeTruthy();
  });

  it('does NOT ask a principal for a subject', () => {
    state.currentUser = admin('principal');
    render(<ProfileModal />);
    openEditor();
    expect(screen.queryByText('Subjects You Teach')).toBeNull();
    expect(screen.queryByLabelText('Availability / Office Hours')).toBeNull();
    // The campus fields are still there — a principal runs the campus.
    expect(screen.getByLabelText('Qualifications')).toBeTruthy();
    expect(screen.getByLabelText('Bio')).toBeTruthy();
  });

  it('asks a coordinator for the availability and nothing teaching-related', () => {
    state.currentUser = admin('coordinator');
    render(<ProfileModal />);
    openEditor();
    expect(screen.queryByText('Subjects You Teach')).toBeNull();
    expect(screen.queryByLabelText('Qualifications')).toBeNull();
    expect(screen.getByLabelText('Availability / Office Hours')).toBeTruthy();
  });

  it('asks an administrator for the bare minimum', () => {
    state.currentUser = admin('administrator');
    render(<ProfileModal />);
    openEditor();
    expect(screen.queryByText('Subjects You Teach')).toBeNull();
    expect(screen.queryByLabelText('Qualifications')).toBeNull();
    expect(screen.queryByLabelText('Availability / Office Hours')).toBeNull();
    expect(screen.queryByLabelText('Bio')).toBeNull();
    // Name, phone and city are always there.
    expect(screen.getByLabelText('Full Name')).toBeTruthy();
  });

  it('keeps a legacy row (no designation) on the principal profile', () => {
    state.currentUser = admin(undefined);
    render(<ProfileModal />);
    openEditor();
    expect(screen.queryByText('Subjects You Teach')).toBeNull();
    expect(screen.getByLabelText('Qualifications')).toBeTruthy();
  });

  it('changes the designation through the guarded route, not a profile write', async () => {
    render(<ProfileModal />);
    openEditor();
    const select = screen.getByLabelText('Your Role In This Institute') as HTMLSelectElement;
    await act(async () => {
      fireEvent.change(select, { target: { value: 'principal' } });
    });
    await vi.waitFor(() =>
      expect(state.changeInstituteDesignation).toHaveBeenCalledWith('principal')
    );
    // The designation must never be written as an ordinary profile field.
    expect(state.updateUserProfile).not.toHaveBeenCalledWith(
      expect.objectContaining({ instituteDesignation: 'principal' })
    );
  });
});

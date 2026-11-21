// @vitest-environment jsdom
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { INITIAL_INSTITUTION, INITIAL_PROFILES } from '../../data/mockData';

const mockDeleteCurrentUserData = vi.fn(async () => ({ ok: true }));
const mockExitDemoLens = vi.fn();
const mockSendDeleteAccountCode = vi.fn(async () => ({
  ok: true,
  deliveredVia: 'supabase' as const,
}));

const stableUser = {
  ...INITIAL_PROFILES.student,
  id: 'u-del-1',
  name: 'Aarav Sharma',
  email: 'aarav@school.in',
};
const stableInstitution = { ...INITIAL_INSTITUTION };
const stableExams = ['JEE Main'];
const stableClasses = ['Class 12'];
const stableEmpty: never[] = [];
const modalState = {
  activeLens: null as string | null,
};

vi.mock('../../context/AppContext', () => ({
  useApp: () => ({
    refreshInstitutionLinks: async () => ({ ok: true, message: 'Refreshed' }),
    lookupInstitutionByCode: async () => ({ ok: false, message: 'Not found' }),
    requestInstitutionLink: async () => ({ ok: true, message: 'Requested' }),
    isProfileModalOpen: true,
    setIsProfileModalOpen: vi.fn(),
    currentUser: stableUser,
    setCurrentUser: vi.fn(),
    switchRole: vi.fn(),
    updateUserProfile: vi.fn(),
    updateStudentTrack: vi.fn(),
    changeInstituteDesignation: vi.fn(),
    institution: stableInstitution,
    updateInstitution: vi.fn(),
    deleteCurrentUserData: mockDeleteCurrentUserData,
    exams: stableExams,
    availableExams: stableExams,
    classes: stableClasses,
    testAttempts: stableEmpty,
    dailyGoals: stableEmpty,
    marketplaceItems: stableEmpty,
    setCurrentView: vi.fn(),
    setIsRoleSheetOpen: vi.fn(),
    logoutAccount: vi.fn(),
    demo: { activeLens: modalState.activeLens },
    exitDemoLens: mockExitDemoLens,
  }),
}));

vi.mock('../../lib/config', async () => {
  const actual = await vi.importActual<typeof import('../../lib/config')>('../../lib/config');
  return {
    ...actual,
    getStorageMode: () => 'supabase',
    canSwitchRoles: () => false,
  };
});

vi.mock('../../services/authService', async () => {
  const actual = await vi.importActual<typeof import('../../services/authService')>(
    '../../services/authService'
  );
  return {
    ...actual,
    sendDeleteAccountCode: (...args: Parameters<typeof mockSendDeleteAccountCode>) =>
      mockSendDeleteAccountCode(...args),
  };
});

import { ProfileModal } from '../../components/modals/ProfileModal';

describe('ProfileModal delete-account OTP input & Demo School guard', () => {
  beforeEach(() => {
    cleanup();
    modalState.activeLens = null;
    mockDeleteCurrentUserData.mockClear();
    mockExitDemoLens.mockClear();
    mockSendDeleteAccountCode.mockClear();
  });

  it('normalizes pasted spaces and Devanagari digits in the 6-digit OTP box and shows the 2-minute GoTrue hint', async () => {
    render(<ProfileModal />);

    fireEvent.click(screen.getByRole('button', { name: /delete my account/i }));
    fireEvent.click(screen.getByRole('button', { name: /email otp code/i }));
    fireEvent.click(screen.getByRole('button', { name: /send the code/i }));

    const otpInput = await screen.findByLabelText('6-digit deletion code');
    expect(screen.getByText(/within 2 minutes/i)).toBeTruthy();

    fireEvent.change(otpInput, { target: { value: ' १२३-456 ' } });
    expect((otpInput as HTMLInputElement).value).toBe('123456');

    const confirmBtn = screen.getByRole('button', { name: /verify & delete my account/i });
    expect((confirmBtn as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(mockDeleteCurrentUserData).toHaveBeenCalledWith({
        kind: 'otp',
        channel: 'email',
        contact: 'aarav@school.in',
        code: '123456',
      });
    });
  });

  it('prompts exiting Demo School instead of attempting to send a deletion OTP to a demo persona', async () => {
    modalState.activeLens = 'admin';
    render(<ProfileModal />);

    fireEvent.click(screen.getByRole('button', { name: /delete my account/i }));
    const exitBtn = await screen.findByRole('button', { name: /exit demo school first/i });
    fireEvent.click(exitBtn);

    expect(mockExitDemoLens).toHaveBeenCalledTimes(1);
    expect(mockSendDeleteAccountCode).not.toHaveBeenCalled();
  });
});

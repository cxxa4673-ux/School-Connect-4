/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { cleanup, render, screen, waitFor, act, fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  return {
    authCallback: null as null | ((session: any, event: string) => Promise<void> | void),
    getSession: vi.fn(),
    ensureProfile: vi.fn(),
    buildProfileHydrationFallback: vi.fn(),
    signout: vi.fn(async () => {}),
    clearDemoArtifacts: vi.fn(),
    unsubscribeAuth: vi.fn(),
    upsertCollection: vi.fn(async (_collection: string, _rows?: unknown[]) => {}),
    upsertCollectionResult: vi.fn(async () => ({ ok: true })),
    fetchCollection: vi.fn(async () => []),
    fetchQuestionsSafe: vi.fn(async () => []),
    revalidateSession: vi.fn(async () => ({ valid: true })),
    subscribeToChatMessages: vi.fn(() => () => {}),
    subscribeToNewChannels: vi.fn(() => () => {}),
  };
});

vi.mock('../../lib/config', () => ({
  getStorageMode: () => 'supabase',
  isDemoSessionActive: () => false,
  clearDemoArtifacts: mocks.clearDemoArtifacts,
  isSupabaseConfigured: () => true,
  getSupabaseUrl: () => 'https://school-connect.test.supabase.co',
  getSupabaseAnonKey: () => 'anon-key',
  isFirebaseConfigured: () => false,
}));

vi.mock('../../lib/supabase', () => ({
  getSupabase: () => ({ auth: { getSession: mocks.getSession } }),
  subscribeAuth: (cb: (session: any, event: string) => Promise<void> | void) => {
    mocks.authCallback = cb;
    return mocks.unsubscribeAuth;
  },
  subscribeToChatMessages: mocks.subscribeToChatMessages,
  subscribeToNewChannels: mocks.subscribeToNewChannels,
  createTypingPresence: () => null,
  createOnlinePresence: () => null,
}));

vi.mock('../../services/authService', () => ({
  signup: vi.fn(),
  signin: vi.fn(),
  signout: mocks.signout,
  signInWithGoogle: vi.fn(),
  restoreLocalSession: vi.fn(() => null),
  hasLocalFallbackSession: vi.fn(() => false),
  markSessionSupabaseBacked: vi.fn(),
  upgradeLocalSessionToSupabase: vi.fn(async () => ({
    ok: false,
    reason: 'no-persisted-firebase-user',
  })),
  clearSession: vi.fn(),
  ensureProfile: mocks.ensureProfile,
  buildProfileHydrationFallback: mocks.buildProfileHydrationFallback,
  revalidateSession: mocks.revalidateSession,
  completeFirebaseGoogleRedirect: vi.fn(async () => ({ ok: false })),
  verifyDeleteAccountCode: vi.fn(),
  verifyDeleteAccountPassword: vi.fn(),
  deleteAccountOnServer: vi.fn(),
  purgeLocalAccountRecords: vi.fn(),
  clearPendingSignup: vi.fn(),
  findLocalProfileBySchoolConnectId: vi.fn(() => null),
  findLocalProfileById: vi.fn(() => null),
  patchLocalProfileById: vi.fn(() => false),
}));

vi.mock('../../services/dataService', () => ({
  fetchCollection: mocks.fetchCollection,
  fetchQuestionsSafe: mocks.fetchQuestionsSafe,
  subscribeToCollectionErrors: vi.fn(() => () => {}),
  getCollectionErrors: vi.fn(() => ({})),
  clearAllCollectionErrors: vi.fn(),
  upsertCollection: mocks.upsertCollection,
  upsertCollectionResult: mocks.upsertCollectionResult,
  logAdminAction: vi.fn(),
  softDeleteRow: vi.fn(),
  supportsSoftDelete: vi.fn(() => false),
  deleteOwnedRows: vi.fn(async () => {}),
  fetchMyChannels: vi.fn(async () => []),
  fetchChannelById: vi.fn(async () => null),
  fetchRecentChannelMessages: vi.fn(async () => []),
  findProfileBySchoolConnectId: vi.fn(async () => null),
  toggleChatReaction: vi.fn(async () => {}),
}));

vi.mock('../../services/parentLinkService', () => ({
  requestParentLink: vi.fn(async () => ({ ok: false, message: 'mocked' })),
  respondParentLink: vi.fn(async () => ({ ok: false, message: 'mocked' })),
}));

vi.mock('../../services/aiService', () => ({
  sendAIChatMessage: vi.fn(async () => 'mocked AI reply'),
}));

vi.mock('../../firebaseClient', () => ({
  preloadFirebaseAuth: vi.fn(() => null),
}));

vi.mock('../../lib/analytics', () => ({
  trackEvent: vi.fn(),
}));

const TEST_PROFILE = {
  id: 'auth_user_1',
  name: 'Riya Nair',
  email: 'riya.auth@example.com',
  role: 'student' as const,
  accountType: 'independent' as const,
  schoolConnectId: 'SC-STU-1234',
  avatar: '',
  targetExam: 'JEE Main' as const,
  createdAt: '2026-09-09T00:00:00.000Z',
};

const TEST_SESSION = {
  access_token: 'access-token',
  refresh_token: 'refresh-token',
  token_type: 'bearer',
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: {
    id: TEST_PROFILE.id,
    email: TEST_PROFILE.email,
    user_metadata: { name: TEST_PROFILE.name },
  },
};

function resetMocks() {
  mocks.authCallback = null;
  mocks.getSession.mockReset();
  mocks.ensureProfile.mockReset();
  mocks.buildProfileHydrationFallback.mockReset();
  mocks.signout.mockClear();
  mocks.clearDemoArtifacts.mockClear();
  mocks.unsubscribeAuth.mockClear();
  mocks.upsertCollection.mockClear();
  mocks.fetchCollection.mockClear();
  mocks.fetchQuestionsSafe.mockClear();
  mocks.revalidateSession.mockClear();
  mocks.subscribeToChatMessages.mockClear();
  mocks.subscribeToNewChannels.mockClear();
  mocks.ensureProfile.mockResolvedValue(TEST_PROFILE);
  mocks.buildProfileHydrationFallback.mockImplementation((id: string, email: string) => ({
    ...TEST_PROFILE,
    id,
    email,
    profileHydrationPending: true,
  }));
}

async function renderProbe({ strict = false }: { strict?: boolean } = {}) {
  const { AppProvider, useApp, markOnboardingComplete } = await import('../../context/AppContext');
  markOnboardingComplete(TEST_PROFILE.id);

  const Probe = () => {
    const { isAuthLoading, isAuthenticated, currentUser } = useApp();
    return (
      <div data-testid="auth-state">
        {isAuthLoading ? 'loading' : 'ready'}|{isAuthenticated ? 'auth' : 'guest'}|{currentUser.id}
      </div>
    );
  };

  await act(async () => {
    render(
      strict ? (
        <React.StrictMode>
          <AppProvider>
            <Probe />
          </AppProvider>
        </React.StrictMode>
      ) : (
        <AppProvider>
          <Probe />
        </AppProvider>
      )
    );
  });
}

async function renderAuthenticatedStudyFlows() {
  const { AppProvider, useApp, markOnboardingComplete } = await import('../../context/AppContext');
  const { NCERTHub } = await import('../../components/study/NCERTHub');
  const { SyllabusTracker } = await import('../../components/syllabus/SyllabusTracker');
  markOnboardingComplete(TEST_PROFILE.id);

  const AuthState = () => {
    const { isAuthLoading, isAuthenticated, currentUser } = useApp();
    return (
      <div data-testid="auth-state">
        {isAuthLoading ? 'loading' : 'ready'}|{isAuthenticated ? 'auth' : 'guest'}|{currentUser.id}
      </div>
    );
  };

  await act(async () => {
    render(
      <AppProvider>
        <AuthState />
        <NCERTHub />
        <SyllabusTracker />
      </AppProvider>
    );
  });
}

beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
  sessionStorage.clear();
  resetMocks();
});

afterEach(() => {
  cleanup();
});

describe('Supabase auth persistence', () => {
  it('does not open Realtime websockets while the visitor is logged out', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: null } });

    await renderProbe();
    await act(async () => {
      await mocks.authCallback?.(null, 'INITIAL_SESSION');
    });

    await waitFor(() => expect(screen.getByTestId('auth-state').textContent).toMatch(/^ready\|guest\|/));
    expect(mocks.subscribeToChatMessages).not.toHaveBeenCalled();
    expect(mocks.subscribeToNewChannels).not.toHaveBeenCalled();
    expect(mocks.fetchCollection).not.toHaveBeenCalled();
    expect(mocks.fetchQuestionsSafe).not.toHaveBeenCalled();
  });

  it('recovers a persisted session when INITIAL_SESSION arrives as null', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: TEST_SESSION } });

    await renderProbe();
    await waitFor(() => expect(screen.getByTestId('auth-state').textContent).toBe(`ready|auth|${TEST_PROFILE.id}`));

    mocks.ensureProfile.mockClear();
    mocks.getSession.mockClear();

    await act(async () => {
      await mocks.authCallback?.(null, 'INITIAL_SESSION');
    });

    expect(mocks.getSession).toHaveBeenCalledTimes(1);
    expect(mocks.ensureProfile).toHaveBeenCalledWith(
      TEST_PROFILE.id,
      TEST_PROFILE.email,
      { name: TEST_PROFILE.name }
    );
    expect(screen.getByTestId('auth-state').textContent).toBe(`ready|auth|${TEST_PROFILE.id}`);
  });

  it('keeps the authenticated uid when profile hydration is temporarily unavailable', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: TEST_SESSION } });
    mocks.ensureProfile.mockResolvedValue(null);

    await renderProbe();

    await waitFor(() =>
      expect(screen.getByTestId('auth-state').textContent).toBe(`ready|auth|${TEST_PROFILE.id}`)
    );
    expect(mocks.buildProfileHydrationFallback).toHaveBeenCalledWith(
      TEST_PROFILE.id,
      TEST_PROFILE.email,
      { name: TEST_PROFILE.name }
    );
    // The marked shell is for routing and user-scoped on-device progress only;
    // it must never overwrite the real profile while that row is unreadable.
    expect(
      mocks.upsertCollection.mock.calls.some(([collection]) => collection === 'currentUser')
    ).toBe(false);
  });

  it('keeps NCERT theory and personal topic progress usable under the authenticated uid', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: TEST_SESSION } });
    mocks.ensureProfile.mockResolvedValue(null);

    await renderAuthenticatedStudyFlows();
    await waitFor(() =>
      expect(screen.getByTestId('auth-state').textContent).toBe(`ready|auth|${TEST_PROFILE.id}`)
    );

    // Chapter theory is bundled curriculum content and must not be blocked by a
    // transient private-profile read failure after valid authentication.
    fireEvent.click(screen.getAllByRole('button', { name: 'Read Theory' })[0]);
    expect(screen.getByText('Line-by-Line Key Highlights & Formulae')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    // Personal progress must be scoped to the auth uid rather than the seeded
    // guest id. NCERT reading progress ("Chapter N padh liya") is the hub's own
    // personal marker, and it lives in the preparation store — so it has to land
    // under the authenticated uid's key.
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, headers: { get: () => 'application/pdf' } }))
    );
    fireEvent.click(screen.getAllByRole('button', { name: /^NCERT · Class 11/ })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Chapter 1' }));
    expect((screen.getByLabelText('Chapter 1 read') as HTMLInputElement).checked).toBe(false);
    fireEvent.click(screen.getByLabelText('Chapter 1 read'));
    expect((screen.getByLabelText('Chapter 1 read') as HTMLInputElement).checked).toBe(true);

    await waitFor(() => {
      const saved = JSON.parse(
        localStorage.getItem(`sc_preparation_v1_${TEST_PROFILE.id}`) || '{}'
      ) as {
        rows?: Array<{
          userId?: string;
          kind?: string;
          data?: { completed?: boolean };
        }>;
      };
      expect(
        saved.rows?.some(
          (row) =>
            row.userId === TEST_PROFILE.id &&
            row.kind === 'reading' &&
            row.data?.completed === true
        )
      ).toBe(true);
    });
    // The seeded guest bucket must stay untouched — that is the whole point of
    // the uid-scoped cache.
    expect(
      Object.keys(localStorage).some(
        (key) => key.startsWith('sc_preparation_v1_') && key !== `sc_preparation_v1_${TEST_PROFILE.id}`
      )
    ).toBe(false);
    vi.unstubAllGlobals();
  });

  it('re-runs boot restore after React StrictMode cancels the first mount', async () => {
    mocks.getSession
      .mockImplementationOnce(() => new Promise(() => {}))
      .mockResolvedValue({ data: { session: TEST_SESSION } });

    await renderProbe({ strict: true });

    await waitFor(() => expect(screen.getByTestId('auth-state').textContent).toBe(`ready|auth|${TEST_PROFILE.id}`));
    expect(mocks.getSession.mock.calls.length).toBeGreaterThanOrEqual(2);
  });
});

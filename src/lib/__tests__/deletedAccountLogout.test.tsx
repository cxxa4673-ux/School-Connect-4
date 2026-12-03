/**
 * @vitest-environment jsdom
 *
 * "Supabase dashboard mein user delete kar diya, site refresh ki, phir bhi
 * logged in dikha" — this file pins the behaviour that fixes that.
 *
 * Why the bug exists (all verified against the installed SDK):
 *   1. `supabase.auth.getSession()` is a **localStorage read**. In
 *      @supabase/auth-js 2.112.4, `GoTrueClient.__loadSession()` returns the
 *      stored session as-is whenever `expires_at` is still in the future —
 *      NO network call. Deleting the user in the dashboard does not touch the
 *      browser, so the cached JWT re-authenticates on every refresh.
 *   2. `onAuthStateChange` therefore never fires: supabase-js only emits
 *      SIGNED_OUT when *it* removes the session.
 *   3. The JWT stays cryptographically valid until it expires, so PostgREST
 *      still accepts it — `profile_insert_own` (migration 017,
 *      `WITH CHECK (id = auth.uid())`) even lets the client RE-CREATE the
 *      deleted `profiles` row through `ensureProfile()`.
 *
 * The only call that asks the server is `auth.getUser()`. These tests assert
 * the shell does exactly that before it trusts a cached session.
 */
import React from 'react';
import { cleanup, render, screen, waitFor, act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  return {
    authCallback: null as null | ((session: any, event: string) => Promise<void> | void),
    getSession: vi.fn(),
    ensureProfile: vi.fn(),
    signout: vi.fn(async () => {}),
    clearSession: vi.fn(),
    clearDemoArtifacts: vi.fn(),
    unsubscribeAuth: vi.fn(),
    upsertCollection: vi.fn(async () => {}),
    upsertCollectionResult: vi.fn(async () => ({ ok: true })),
    fetchCollection: vi.fn(async () => []),
    fetchQuestionsSafe: vi.fn(async () => []),
    revalidateSession: vi.fn(
      async (): Promise<{ valid: boolean; reason?: string; transient?: boolean }> => ({
        valid: true,
      })
    ),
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
  clearSession: mocks.clearSession,
  ensureProfile: mocks.ensureProfile,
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

vi.mock('../../lib/analytics', async (importOriginal) => ({
  ...await importOriginal<typeof import('../analytics')>(),
  trackEvent: vi.fn(),
}));

const TEST_PROFILE = {
  id: 'auth_user_deleted',
  name: 'Riya Nair',
  email: 'riya.deleted@example.com',
  role: 'student' as const,
  accountType: 'independent' as const,
  schoolConnectId: 'SC-STU-4321',
  avatar: '',
  targetExam: 'JEE Main' as const,
  createdAt: '2026-09-09T00:00:00.000Z',
};

/** The JWT is still in localStorage and has NOT expired — exactly the state a
 *  refresh lands in after the account was deleted server-side. */
const STALE_SESSION = {
  access_token: 'still-cryptographically-valid-jwt',
  refresh_token: 'refresh-token',
  token_type: 'bearer',
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: {
    id: TEST_PROFILE.id,
    email: TEST_PROFILE.email,
    user_metadata: { name: TEST_PROFILE.name },
  },
};

/** What GoTrue answers once the row in `auth.users` is gone. */
const ACCOUNT_DELETED = {
  valid: false,
  reason: 'User from sub claim in JWT does not exist',
  transient: false,
};

function resetMocks() {
  mocks.authCallback = null;
  mocks.getSession.mockReset();
  mocks.ensureProfile.mockReset();
  mocks.signout.mockClear();
  mocks.clearSession.mockClear();
  mocks.clearDemoArtifacts.mockClear();
  mocks.unsubscribeAuth.mockClear();
  mocks.upsertCollection.mockClear();
  mocks.fetchCollection.mockClear();
  mocks.fetchQuestionsSafe.mockClear();
  mocks.revalidateSession.mockReset();
  mocks.subscribeToChatMessages.mockClear();
  mocks.subscribeToNewChannels.mockClear();
  mocks.ensureProfile.mockResolvedValue(TEST_PROFILE);
  mocks.revalidateSession.mockResolvedValue({ valid: true });
}

async function renderProbe() {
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
      <AppProvider>
        <Probe />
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

describe('account deleted in Supabase while the JWT is still cached', () => {
  it('logs the visitor out on the next refresh instead of re-authenticating', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: STALE_SESSION } });
    mocks.revalidateSession.mockResolvedValue(ACCOUNT_DELETED);

    await renderProbe();

    await waitFor(
      () => expect(screen.getByTestId('auth-state').textContent).toMatch(/^ready\|guest\|/),
      { timeout: 3000 }
    );
    expect(mocks.signout).toHaveBeenCalled();
  });

  it('does not re-create the deleted profile row', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: STALE_SESSION } });
    mocks.revalidateSession.mockResolvedValue(ACCOUNT_DELETED);

    await renderProbe();

    await waitFor(
      () => expect(screen.getByTestId('auth-state').textContent).toMatch(/^ready\|guest\|/),
      { timeout: 3000 }
    );
    // ensureProfile() is the only thing that INSERTs into `profiles`; it must
    // never run for an account the server just rejected.
    expect(mocks.ensureProfile).not.toHaveBeenCalled();
    expect(mocks.upsertCollection).not.toHaveBeenCalledWith('currentUser', expect.anything());
  });

  it('keeps a healthy session signed in (no false logout)', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: STALE_SESSION } });
    mocks.revalidateSession.mockResolvedValue({ valid: true });

    await renderProbe();

    await waitFor(
      () =>
        expect(screen.getByTestId('auth-state').textContent).toBe(
          `ready|auth|${TEST_PROFILE.id}`
        ),
      { timeout: 3000 }
    );
    expect(mocks.signout).not.toHaveBeenCalled();
  });

  it('treats a network failure as transient and keeps the user signed in', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: STALE_SESSION } });
    mocks.revalidateSession.mockResolvedValue({
      valid: true,
      transient: true,
      reason: 'fetch failed',
    });

    await renderProbe();

    await waitFor(
      () =>
        expect(screen.getByTestId('auth-state').textContent).toBe(
          `ready|auth|${TEST_PROFILE.id}`
        ),
      { timeout: 3000 }
    );
    expect(mocks.signout).not.toHaveBeenCalled();
  });

  it('does not log out when only ONE of two server checks rejects the session', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: STALE_SESSION } });
    // First check says "dead", the confirmation retry says "fine" — a blip.
    mocks.revalidateSession
      .mockResolvedValueOnce(ACCOUNT_DELETED)
      .mockResolvedValue({ valid: true });

    await renderProbe();

    await waitFor(
      () =>
        expect(screen.getByTestId('auth-state').textContent).toBe(
          `ready|auth|${TEST_PROFILE.id}`
        ),
      { timeout: 3000 }
    );
    expect(mocks.revalidateSession.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(mocks.signout).not.toHaveBeenCalled();
  });

  it('also drops a session that a live tab receives after the deletion', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: STALE_SESSION } });
    mocks.revalidateSession.mockResolvedValue({ valid: true });

    await renderProbe();
    await waitFor(
      () =>
        expect(screen.getByTestId('auth-state').textContent).toBe(
          `ready|auth|${TEST_PROFILE.id}`
        ),
      { timeout: 3000 }
    );

    // The account is deleted while the tab stays open. A later auth event
    // (TOKEN_REFRESHED when the tab regains focus, USER_UPDATED, …) must not
    // resurrect it. Time is advanced past the 15s verify cache so this models
    // a real event minutes later, not one in the same millisecond as boot.
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date(Date.now() + 60_000));
      mocks.revalidateSession.mockResolvedValue(ACCOUNT_DELETED);
      mocks.signout.mockClear();

      await act(async () => {
        await mocks.authCallback?.(STALE_SESSION, 'TOKEN_REFRESHED');
      });
    } finally {
      vi.useRealTimers();
    }

    await waitFor(
      () => expect(screen.getByTestId('auth-state').textContent).toMatch(/^ready\|guest\|/),
      { timeout: 3000 }
    );
    expect(mocks.signout).toHaveBeenCalled();
  });
});

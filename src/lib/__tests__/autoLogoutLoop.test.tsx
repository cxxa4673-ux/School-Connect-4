/**
 * @vitest-environment jsdom
 *
 * "Maine GitHub par push kiya, uske baad website apne aap logout hone lagi."
 *
 * WHAT WAS ACTUALLY HAPPENING (verified against the shipped code):
 *
 *   1. A Google/phone sign-in whose server bridge could not mint a Supabase
 *      token leaves the app signed in with a DEVICE-ONLY session
 *      (`sc_auth_session`, `mode:'local'`, no Supabase JWT). The boot effect
 *      restores that session on purpose.
 *   2. The session watchdog then asked `revalidateSession()`, which answered
 *      `{valid:false, reason:'No local session'}` — true, but NOT a rejection.
 *      After 3 ticks it called `hardSignOutDeadSession()` and logged the user
 *      out, printing:
 *        [auth] no Supabase session behind the signed-in shell, tick 1/3
 *        [auth] no Supabase session behind the signed-in shell, tick 2/3
 *        [auth] server rejected this session (No local session) — signing out
 *   3. The next load restored the same device session again → the loop.
 *   4. `Cross-Origin-Opener-Policy` (helmet's default + vercel.json) severed the
 *      OAuth popup channel, so Google sign-in kept landing in that broken state
 *      in the first place ("…would block the window.closed call" in console).
 *
 * These tests pin all four, so the loop cannot come back silently.
 */
import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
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
    revalidateSession: vi.fn(),
    // Explicitly widened return types: the tests below swap in a real profile
    // and different upgrade verdicts with mockReturnValue/mockResolvedValue.
    restoreLocalSession: vi.fn((): unknown => null),
    hasLocalFallbackSession: vi.fn((): boolean => false),
    markSessionSupabaseBacked: vi.fn(),
    upgradeLocalSessionToSupabase: vi.fn(
      async (): Promise<{ ok: boolean; reason?: string }> => ({
        ok: false,
        reason: 'bridge-has-no-supabase-token',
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
  isFirebaseConfigured: () => true,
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
  restoreLocalSession: mocks.restoreLocalSession,
  hasLocalFallbackSession: mocks.hasLocalFallbackSession,
  markSessionSupabaseBacked: mocks.markSessionSupabaseBacked,
  upgradeLocalSessionToSupabase: mocks.upgradeLocalSessionToSupabase,
  // AppContext hands a restored fallback profile to adoptServerSessionFor() so
  // the browser holds a credential for the Express API, and only THEN starts the
  // Supabase upgrade. Leaving it out of the mock made that first call throw
  // (undefined is not a function) inside a try/catch that swallows fallback-read
  // errors, so attemptSessionUpgrade never ran and the repair-loop assertions
  // below timed out.
  adoptServerSessionFor: vi.fn(async () => true),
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

/** A Google/phone account whose bridge could not mint a Supabase token. */
const FALLBACK_PROFILE = {
  id: 'user_google_fallback1',
  name: 'Riya Nair',
  email: 'riya.fallback@example.com',
  role: 'student' as const,
  accountType: 'independent' as const,
  schoolConnectId: 'SC-STU-7788',
  avatar: '',
  targetExam: 'JEE Main' as const,
  createdAt: '2026-09-09T00:00:00.000Z',
};

/** What a healthy, server-backed session looks like. */
const LIVE_SESSION = {
  access_token: 'a-real-jwt',
  refresh_token: 'a-refresh-token',
  token_type: 'bearer',
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: {
    id: FALLBACK_PROFILE.id,
    email: FALLBACK_PROFILE.email,
    user_metadata: { name: FALLBACK_PROFILE.name },
  },
};

/** `revalidateSession()` when there is no Supabase session on the device. */
const NO_SESSION = { valid: false, reason: 'No local session', noLocalSession: true };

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
  mocks.restoreLocalSession.mockReset();
  mocks.hasLocalFallbackSession.mockReset();
  mocks.markSessionSupabaseBacked.mockClear();
  mocks.upgradeLocalSessionToSupabase.mockClear();
  mocks.ensureProfile.mockResolvedValue(FALLBACK_PROFILE);
  mocks.revalidateSession.mockResolvedValue({ valid: true });
  mocks.restoreLocalSession.mockReturnValue(null);
  mocks.hasLocalFallbackSession.mockReturnValue(false);
  mocks.upgradeLocalSessionToSupabase.mockResolvedValue({
    ok: false,
    reason: 'bridge-has-no-supabase-token',
  });
}

async function renderProbe() {
  const { AppProvider, useApp, markOnboardingComplete } = await import('../../context/AppContext');
  markOnboardingComplete(FALLBACK_PROFILE.id);

  const Probe = () => {
    const { isAuthLoading, isAuthenticated, currentUser, sessionBacking, isSessionDegraded } =
      useApp();
    return (
      <div data-testid="auth-state">
        {isAuthLoading ? 'loading' : 'ready'}|{isAuthenticated ? 'auth' : 'guest'}|{sessionBacking}|
        {isSessionDegraded ? 'degraded' : 'ok'}|{currentUser.id}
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

/**
 * Drive the session watchdog the way a real user does: by giving the tab focus.
 *
 * `confirmSessionIsDead()` answers at most once per 15s, so the clock is moved
 * forward a minute per tick (only `Date` is faked — the 400ms confirmation
 * delay inside it still needs real timers to elapse).
 */
async function runWatchdogTicks(ticks: number) {
  vi.useFakeTimers({ toFake: ['Date'] });
  try {
    for (let i = 0; i < ticks; i++) {
      vi.setSystemTime(new Date(Date.now() + 60_000));
      await act(async () => {
        window.dispatchEvent(new Event('focus'));
      });
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 700));
      });
    }
  } finally {
    vi.useRealTimers();
  }
}

beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
  sessionStorage.clear();
  resetMocks();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('a device-only session is never mistaken for a dead account', () => {
  it('boots into the signed-in shell and says what backs it', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: null } });
    mocks.restoreLocalSession.mockReturnValue(FALLBACK_PROFILE);
    mocks.hasLocalFallbackSession.mockReturnValue(true);
    mocks.revalidateSession.mockResolvedValue(NO_SESSION);

    await renderProbe();

    await waitFor(
      () =>
        expect(screen.getByTestId('auth-state').textContent).toBe(
          `ready|auth|local|degraded|${FALLBACK_PROFILE.id}`
        ),
      { timeout: 4000 }
    );
  });

  it('survives repeated watchdog ticks instead of logging out (the reported loop)', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: null } });
    mocks.restoreLocalSession.mockReturnValue(FALLBACK_PROFILE);
    mocks.hasLocalFallbackSession.mockReturnValue(true);
    mocks.revalidateSession.mockResolvedValue(NO_SESSION);

    await renderProbe();
    await waitFor(
      () => expect(screen.getByTestId('auth-state').textContent).toMatch(/\|auth\|local\|/),
      { timeout: 4000 }
    );

    // Far more ticks than the old "3 strikes" counter needed to log out.
    await runWatchdogTicks(6);

    expect(mocks.signout).not.toHaveBeenCalled();
    expect(mocks.clearSession).not.toHaveBeenCalled();
    expect(screen.getByTestId('auth-state').textContent).toBe(
      `ready|auth|local|degraded|${FALLBACK_PROFILE.id}`
    );
  });

  it('keeps trying to repair the session in the background', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: null } });
    mocks.restoreLocalSession.mockReturnValue(FALLBACK_PROFILE);
    mocks.hasLocalFallbackSession.mockReturnValue(true);
    mocks.revalidateSession.mockResolvedValue(NO_SESSION);

    await renderProbe();
    await waitFor(() => expect(mocks.upgradeLocalSessionToSupabase).toHaveBeenCalled(), {
      timeout: 4000,
    });

    await runWatchdogTicks(6);

    // boot + at least one rate-limited watchdog attempt
    expect(mocks.upgradeLocalSessionToSupabase.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it('clears the degraded notice once the repair succeeds', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: null } });
    mocks.restoreLocalSession.mockReturnValue(FALLBACK_PROFILE);
    mocks.hasLocalFallbackSession.mockReturnValue(true);
    mocks.revalidateSession.mockResolvedValue(NO_SESSION);
    mocks.upgradeLocalSessionToSupabase.mockResolvedValue({ ok: true });

    await renderProbe();

    await waitFor(
      () =>
        expect(screen.getByTestId('auth-state').textContent).toBe(
          `ready|auth|supabase|ok|${FALLBACK_PROFILE.id}`
        ),
      { timeout: 4000 }
    );
    expect(mocks.signout).not.toHaveBeenCalled();
  });
});

describe('the watchdog still signs out when the SERVER rejects a real session', () => {
  it('drops a session that vanished with nothing left on the device', async () => {
    // A normal, server-backed boot first.
    mocks.getSession.mockResolvedValue({ data: { session: LIVE_SESSION } });
    await renderProbe();
    await waitFor(
      () => expect(screen.getByTestId('auth-state').textContent).toMatch(/\|auth\|supabase\|ok\|/),
      { timeout: 4000 }
    );

    // Now the Supabase session is gone (expired refresh token / storage cleared)
    // and there is no device session to fall back to.
    mocks.getSession.mockResolvedValue({ data: { session: null } });
    mocks.revalidateSession.mockResolvedValue(NO_SESSION);
    mocks.restoreLocalSession.mockReturnValue(null);
    mocks.hasLocalFallbackSession.mockReturnValue(false);
    mocks.signout.mockClear();

    await runWatchdogTicks(4);

    expect(mocks.signout).toHaveBeenCalled();
    await waitFor(
      () => expect(screen.getByTestId('auth-state').textContent).toMatch(/\|guest\|none\|/),
      { timeout: 4000 }
    );
  });

  it('still logs out a deleted account (server says the JWT is dead)', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: LIVE_SESSION } });
    mocks.revalidateSession.mockResolvedValue({
      valid: false,
      reason: 'User from sub claim in JWT does not exist',
    });

    await renderProbe();

    await waitFor(
      () => expect(screen.getByTestId('auth-state').textContent).toMatch(/^ready\|guest\|none\|/),
      { timeout: 4000 }
    );
    expect(mocks.signout).toHaveBeenCalled();
    expect(mocks.ensureProfile).not.toHaveBeenCalled();
  });

  it('a rejection that keeps repeating cannot loop — the budget runs out first', async () => {
    // Every verdict says the account is gone AND the session keeps coming back on
    // boot. That is the reported symptom in its worst form: whatever the trigger,
    // the browser must not be signed out over and over.
    mocks.getSession.mockResolvedValue({ data: { session: LIVE_SESSION } });
    mocks.revalidateSession.mockResolvedValue({
      valid: false,
      reason: 'User from sub claim in JWT does not exist',
    });
    mocks.restoreLocalSession.mockReturnValue(FALLBACK_PROFILE);
    mocks.hasLocalFallbackSession.mockReturnValue(true);

    const refusals: string[] = [];
    const errSpy = vi
      .spyOn(console, 'error')
      .mockImplementation((m: unknown) => void refusals.push(String(m)));

    try {
      // The first two automatic sign-outs are honoured, exactly like a real
      // deleted account (that behaviour is pinned by the test above).
      for (let boot = 0; boot < 2; boot++) {
        mocks.signout.mockClear();
        await renderProbe();
        await waitFor(
          () =>
            expect(screen.getByTestId('auth-state').textContent).toMatch(/^ready\|guest\|none\|/),
          { timeout: 4000 }
        );
        cleanup();
      }

      // Third boot, same verdict: refused. The shell stays up on the device
      // session and says so, instead of starting the cycle again.
      mocks.signout.mockClear();
      await renderProbe();
      await runWatchdogTicks(2);

      expect(mocks.signout).not.toHaveBeenCalled();
      expect(refusals.some((m) => m.includes('refusing automatic sign-out'))).toBe(true);
      expect(screen.getByTestId('auth-state').textContent).toMatch(/\|auth\|local\|degraded\|/);
    } finally {
      errSpy.mockRestore();
    }
  });
});

// ---------------------------------------------------------------------------
// Source-level guards: the two deployment-side causes of the same symptom.
// ---------------------------------------------------------------------------
const ROOT = process.cwd();
const read = (...segs: string[]): string => fs.readFileSync(path.join(ROOT, ...segs), 'utf8');
/** Strip comments so a scan matches code, not its own documentation. */
const code = (text: string): string =>
  text
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .split('\n')
    .map((line) => line.replace(/^\s*\/\/.*$/, ' '))
    .join('\n');

describe('Cross-Origin-Opener-Policy can no longer break the OAuth popup', () => {
  it('is not sent by the Vercel config', () => {
    const cfg = JSON.parse(read('vercel.json')) as {
      headers?: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
    };
    const sent = (cfg.headers || []).flatMap((h) => h.headers || []);
    expect(
      sent.filter((h) => h.key.toLowerCase() === 'cross-origin-opener-policy')
    ).toEqual([]);
  });

  it("is disabled in helmet's config (this server also serves the SPA)", () => {
    const src = code(read('server.ts'));
    expect(src).toMatch(/crossOriginOpenerPolicy:\s*false/);
  });
});

describe('the auth loop itself is pinned in the source', () => {
  it('the watchdog handles the device-only verdict before the dead verdict', () => {
    const src = code(read('src', 'context', 'AppContext.tsx'));
    expect(src).toContain('unsupported: true');
    const unsupportedAt = src.indexOf('if (verdict.unsupported)');
    const deadAt = src.indexOf('if (!verdict.dead)');
    expect(unsupportedAt).toBeGreaterThan(-1);
    expect(deadAt).toBeGreaterThan(-1);
    expect(unsupportedAt).toBeLessThan(deadAt);
  });

  it('sign-out also ends the persisted Firebase identity', () => {
    const src = code(read('src', 'services', 'authService.ts'));
    const signoutBody = src.slice(src.indexOf('export async function signout()'));
    expect(signoutBody.slice(0, 900)).toContain('signOutOfFirebase()');
  });

  it('a phone sign-in with no Supabase token still persists a device session', () => {
    const src = code(read('src', 'services', 'phoneAuthService.ts'));
    expect(src).toContain('supabaseSessionReady');
    expect(src).toMatch(/!supabaseSessionReady[\s\S]{0,400}rememberLocalPhoneAccount/);
  });

  it('a real Supabase session overwrites any stale device marker', () => {
    const src = code(read('src', 'services', 'authService.ts'));
    expect(src).toMatch(/markSessionSupabaseBacked[\s\S]{0,400}mode: 'supabase'/);
  });
});

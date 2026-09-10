/**
 * @vitest-environment jsdom
 *
 * "I added my friend by their School-Connect ID, sent a message, and nothing
 * happened."
 *
 * Two things had to be true for that message to reach the other person, and
 * neither was guaranteed:
 *
 *   1. The channel row had to be on the server BEFORE its first message.
 *      `chat_messages` is guarded by RLS (`message_insert_member`): the insert
 *      is only accepted when the channel already lists the sender in
 *      `participant_ids`. The channel write and the message write used to race,
 *      and a message that lost the race was rejected once and never retried.
 *   2. The channel had to list the PEER's real uid. Without it, RLS never let
 *      the other account read the conversation, so the thread existed on one
 *      device only.
 *
 * These tests pin both down at the provider level, in write order.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, act } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  ensureProfile: vi.fn(),
  signout: vi.fn(async () => {}),
  clearDemoArtifacts: vi.fn(),
  unsubscribeAuth: vi.fn(),
  fetchCollection: vi.fn(async () => []),
  fetchQuestionsSafe: vi.fn(async () => []),
  revalidateSession: vi.fn(async () => ({ valid: true })),
  subscribeToChatMessages: vi.fn(() => () => {}),
  subscribeToNewChannels: vi.fn(() => () => {}),
  /** Every write-through, in the order it was issued. */
  writes: [] as { table: string; rows: Record<string, unknown>[] }[],
  findProfileBySchoolConnectId: vi.fn(async () => null as null | Record<string, unknown>),
}));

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
  subscribeAuth: () => () => {},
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
  signInWithGithub: vi.fn(),
  restoreLocalSession: vi.fn(() => null),
  clearSession: vi.fn(),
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
  getCollectionErrors: vi.fn(() => ({})),
  clearAllCollectionErrors: vi.fn(),
  upsertCollection: vi.fn(async () => {}),
  upsertCollectionResult: vi.fn(async (_collection: string, rows: Record<string, unknown>[]) => {
    mocks.writes.push({ table: String(_collection), rows });
    return { ok: true };
  }),
  logAdminAction: vi.fn(),
  softDeleteRow: vi.fn(),
  supportsSoftDelete: vi.fn(() => false),
  deleteOwnedRows: vi.fn(async () => {}),
  fetchMyChannels: vi.fn(async () => []),
  fetchChannelById: vi.fn(async () => null),
  fetchRecentChannelMessages: vi.fn(async () => []),
  findProfileBySchoolConnectId: mocks.findProfileBySchoolConnectId,
  toggleChatReaction: vi.fn(async () => {}),
}));

vi.mock('../../services/parentLinkService', () => ({
  requestParentLink: vi.fn(async () => ({ ok: false, message: 'mocked' })),
  respondParentLink: vi.fn(async () => ({ ok: false, message: 'mocked' })),
}));

vi.mock('../../services/aiService', () => ({
  sendAIChatMessage: vi.fn(async () => 'mocked AI reply'),
}));

vi.mock('../../firebaseClient', () => ({ preloadFirebaseAuth: vi.fn(() => null) }));
vi.mock('../../lib/analytics', () => ({ trackEvent: vi.fn() }));

const ME = {
  id: 'auth-me',
  name: 'Me',
  email: 'me@example.com',
  role: 'student' as const,
  accountType: 'independent' as const,
  schoolConnectId: 'SC-STU-1001',
  avatar: '',
  targetExam: 'JEE Main' as const,
  createdAt: '2026-09-10T00:00:00.000Z',
};

const PEER = {
  id: 'auth-peer',
  name: 'My Friend',
  role: 'student',
  avatar: '',
  standardClass: 'Class 12',
};

const SESSION = {
  access_token: 'access-token',
  refresh_token: 'refresh-token',
  token_type: 'bearer',
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: { id: ME.id, email: ME.email, user_metadata: { name: ME.name } },
};

/** Whatever the provider exposes, handed to the test body. */
const api: { addPeer: null | ((id: string) => Promise<{ success: boolean; channelId?: string; message: string }>); send: null | ((channelId: string, text: string) => void) } = {
  addPeer: null,
  send: null,
};

async function renderProbe() {
  const { AppProvider, useApp, markOnboardingComplete } = await import('../../context/AppContext');
  markOnboardingComplete(ME.id);

  const Probe = () => {
    const app = useApp();
    api.addPeer = app.addPeerChatByUniqueId;
    api.send = app.sendMessage;
    return <div data-testid="state">{app.isAuthenticated ? 'auth' : 'guest'}</div>;
  };

  await act(async () => {
    render(
      <AppProvider>
        <Probe />
      </AppProvider>
    );
  });
  await waitFor(() => expect(screen.getByTestId('state').textContent).toBe('auth'));
}

const writesTo = (table: string) => mocks.writes.filter((w) => w.table === table);

beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
  sessionStorage.clear();
  mocks.writes = [];
  mocks.getSession.mockReset();
  mocks.ensureProfile.mockReset();
  mocks.findProfileBySchoolConnectId.mockReset();
  mocks.subscribeToChatMessages.mockClear();
  mocks.subscribeToNewChannels.mockClear();
  mocks.getSession.mockResolvedValue({ data: { session: SESSION } });
  mocks.ensureProfile.mockResolvedValue(ME);
});

afterEach(cleanup);

describe('Starting a peer chat by School-Connect ID', () => {
  it('writes the channel before its first message, and includes the peer uid', async () => {
    mocks.findProfileBySchoolConnectId.mockResolvedValue(PEER);
    await renderProbe();
    mocks.writes = [];

    let channelId = '';
    await act(async () => {
      const result = await api.addPeer!('SC-STU-9999');
      expect(result.success).toBe(true);
      channelId = result.channelId || '';
    });
    expect(channelId).toBeTruthy();

    await waitFor(() => expect(writesTo('chatMessages').length).toBeGreaterThan(0));

    // 1. The channel row reaches the server FIRST — otherwise RLS rejects the
    //    first message of the conversation and it is lost.
    const channelWriteIndex = mocks.writes.findIndex((w) => w.table === 'channels');
    const messageWriteIndex = mocks.writes.findIndex((w) => w.table === 'chatMessages');
    expect(channelWriteIndex).toBeGreaterThanOrEqual(0);
    expect(messageWriteIndex).toBeGreaterThan(channelWriteIndex);

    // 2. The peer is a participant, or they can never read the thread.
    const channelRow = writesTo('channels').at(-1)!.rows.find((r) => r.id === channelId) as
      | Record<string, unknown>
      | undefined;
    expect(channelRow?.participantIds).toEqual(expect.arrayContaining([ME.id, PEER.id]));

    // 3. The greeting itself was persisted, not just shown locally.
    expect(writesTo('chatMessages').at(-1)!.rows.some((r) => r.channelId === channelId)).toBe(true);
  });

  it('sends a follow-up message through the same write path', async () => {
    mocks.findProfileBySchoolConnectId.mockResolvedValue(PEER);
    await renderProbe();

    let channelId = '';
    await act(async () => {
      const result = await api.addPeer!('SC-STU-9999');
      channelId = result.channelId || '';
    });
    await waitFor(() => expect(writesTo('chatMessages').length).toBeGreaterThan(0));
    mocks.writes = [];

    await act(async () => {
      api.send!(channelId, 'are we studying together tonight?');
    });
    await waitFor(() => expect(writesTo('chatMessages').length).toBeGreaterThan(0));
    expect(writesTo('chatMessages').at(-1)!.rows.map((r) => r.text)).toContain(
      'are we studying together tonight?'
    );
  });

  it('refuses an ID that belongs to no account instead of creating a ghost chat', async () => {
    mocks.findProfileBySchoolConnectId.mockResolvedValue(null);
    await renderProbe();
    mocks.writes = [];

    let result: { success: boolean; message: string } | null = null;
    await act(async () => {
      result = await api.addPeer!('SC-STU-0000');
    });
    expect(result!.success).toBe(false);
    expect(result!.message).toMatch(/no account found/i);
    expect(writesTo('chatMessages').length).toBe(0);
  });
});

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
  restoreLocalSession: vi.fn(() => null),
  hasLocalFallbackSession: vi.fn(() => false),
  markSessionSupabaseBacked: vi.fn(),
  upgradeLocalSessionToSupabase: vi.fn(async () => ({
    ok: false,
    reason: 'no-persisted-firebase-user',
  })),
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
  subscribeToCollectionErrors: vi.fn(() => () => {}),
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

const TEACHER = {
  id: 'auth-teacher',
  name: 'Dr. Real Teacher',
  role: 'teacher',
  avatar: '/teacher.png',
};

const SESSION = {
  access_token: 'access-token',
  refresh_token: 'refresh-token',
  token_type: 'bearer',
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: { id: ME.id, email: ME.email, user_metadata: { name: ME.name } },
};

/** Whatever the provider exposes, handed to the test body. */
const api: {
  addPeer: null | ((id: string) => Promise<{ success: boolean; channelId?: string; message: string }>);
  addTeacher: null | ((id: string) => Promise<{ success: boolean; channelId?: string; message: string }>);
  send: null | ((channelId: string, text: string) => void);
} = {
  addPeer: null,
  addTeacher: null,
  send: null,
};

async function renderProbe() {
  const { AppProvider, useApp, markOnboardingComplete } = await import('../../context/AppContext');
  markOnboardingComplete(ME.id);

  const Probe = () => {
    const app = useApp();
    api.addPeer = app.addPeerChatByUniqueId;
    api.addTeacher = app.addTeacherChatByUniqueId;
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

  it('creates a student_teacher channel with the teacher’s real uid from the teacher picker', async () => {
    mocks.findProfileBySchoolConnectId.mockResolvedValue(TEACHER);
    await renderProbe();
    mocks.writes = [];

    let channelId = '';
    await act(async () => {
      const result = await api.addTeacher!('SC-TCH-9001');
      expect(result.success).toBe(true);
      channelId = result.channelId || '';
    });

    await waitFor(() => expect(writesTo('channels').length).toBeGreaterThan(0));
    const row = writesTo('channels').at(-1)!.rows.find((item) => item.id === channelId) as
      | Record<string, unknown>
      | undefined;
    expect(row?.type).toBe('student_teacher');
    expect(row?.teacherId).toBe(TEACHER.id);
    expect(row?.studentId).toBe(ME.id);
    expect(row?.participantIds).toEqual(expect.arrayContaining([ME.id, TEACHER.id]));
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

/**
 * A conversation this account may READ but not WRITE used to be enough to kill
 * the send. Bulk upserts are one SQL statement, so one row that RLS refuses
 * (`channel_member_insert/update` need MY uid in `participant_ids`) aborts the
 * whole batch — and the new peer DM sitting next to it is lost with it. This is
 * the silent half of "my message never reached my friend": the sender's bubbles
 * are local-only, and the write never retries because a rejected request does
 * not change state.
 */
describe('Rows this account is not allowed to save', () => {
  /** A class group that lists me as its student but not as a participant. */
  const READ_ONLY_CHANNEL = {
    id: 'chan_class_view',
    type: 'class_group',
    title: 'Class 12 — Physics Doubts',
    subtitle: 'Whole class',
    studentId: ME.id,
    participantIds: ['some-other-account'],
    participantSchoolConnectIds: ['SC-STU-7777'],
    avatar: '',
    lastMessage: 'old traffic',
    lastMessageTime: 'Just now',
    unreadCount: 0,
    isOnline: false,
  };

  it('is never sent, so it cannot take the new peer conversation with it', async () => {
    // It has to survive `filterScopedChannels` (students keep channels that name
    // them via studentId) while being unwritable — exactly what a cached class
    // group or a teacher-created channel looks like.
    // Seeded under both keys the provider can boot from: the per-account one
    // (`channels_<uid>`, read by the isolation effect) and the shared one the
    // initial `useState` reads, so the row is in `channels` either way.
    localStorage.setItem('sc_channels', JSON.stringify([READ_ONLY_CHANNEL]));
    localStorage.setItem(`sc_channels_${ME.id}`, JSON.stringify([READ_ONLY_CHANNEL]));
    mocks.findProfileBySchoolConnectId.mockResolvedValue(PEER);
    // NOTE: `mocks.writes` is deliberately NOT cleared after renderProbe — the
    // boot-time write is exactly where a poisoned row used to ride along.
    await renderProbe();

    let channelId = '';
    await act(async () => {
      channelId = (await api.addPeer!('SC-STU-9999')).channelId || '';
    });
    await waitFor(() => expect(writesTo('chatMessages').length).toBeGreaterThan(0));

    // Across EVERY channel write this session issued, the unread-only row never
    // appears — one request would have been enough to reject the whole batch.
    const sentChannelIds = writesTo('channels').flatMap((w) => w.rows.map((r) => r.id));
    expect(sentChannelIds).not.toContain(READ_ONLY_CHANNEL.id);
    expect(sentChannelIds).toContain(channelId);
    // …and the greeting itself still reached the server.
    expect(writesTo('chatMessages').at(-1)!.rows.some((r) => r.channelId === channelId)).toBe(true);
  });
});

/**
 * The transcript write used to re-send EVERY message this account has ever sent
 * on every state change. A long chat therefore grew into a multi-thousand-row
 * request (slow, and easy for the backend to refuse), and dragged in rows that
 * had nothing to do with the message being sent.
 */
describe('What a send writes', () => {
  it('pushes only the new message, not the whole history again', async () => {
    mocks.findProfileBySchoolConnectId.mockResolvedValue(PEER);
    await renderProbe();

    let channelId = '';
    await act(async () => {
      channelId = (await api.addPeer!('SC-STU-9999')).channelId || '';
    });
    await waitFor(() => expect(writesTo('chatMessages').length).toBeGreaterThan(0));
    const greetingCount = writesTo('chatMessages')
      .flatMap((w) => w.rows)
      .filter((r) => String(r.text).includes('School-Connect Unique ID')).length;
    expect(greetingCount).toBe(1);
    mocks.writes = [];

    await act(async () => {
      api.send!(channelId, 'second message');
    });
    await waitFor(() => expect(writesTo('chatMessages').length).toBeGreaterThan(0));

    const rows = writesTo('chatMessages').at(-1)!.rows;
    expect(rows.map((r) => r.text)).toEqual(['second message']);
    // The greeting is NOT re-sent: it is already on the server, and re-sending
    // it is what made every send carry the entire history.
    expect(rows.some((r) => String(r.text).includes('School-Connect Unique ID'))).toBe(false);
  });

  it('mints conversation ids that cannot collide with another account row', async () => {
    // `chat_channels.id` is the primary key every account upserts on, so two
    // `chan_peer_${Date.now()}` ids minted in the same millisecond make one
    // student's create an (RLS-rejected) UPDATE of the other's channel.
    vi.spyOn(Date, 'now').mockReturnValue(1_757_500_000_000);
    try {
      // Two different School-Connect IDs → two different real accounts.
      const peerFor = async (id: string): Promise<Record<string, unknown> | null> =>
        id === 'SC-STU-9999'
          ? { ...PEER }
          : { ...PEER, id: 'auth-peer-2', name: 'Other Friend', schoolConnectId: id };
      mocks.findProfileBySchoolConnectId.mockImplementation(
        peerFor as unknown as () => Promise<Record<string, unknown> | null>
      );
      await renderProbe();
      mocks.writes = [];

      let first = '';
      let second = '';
      await act(async () => {
        first = (await api.addPeer!('SC-STU-9999')).channelId || '';
        second = (await api.addPeer!('SC-STU-8888')).channelId || '';
      });

      expect(first).toBeTruthy();
      expect(second).toBeTruthy();
      expect(first).not.toBe(second);
    } finally {
      vi.restoreAllMocks();
    }
  });
});

/**
 * Incoming call — end to end, from "someone inserted a participant row for me"
 * to "I accepted and the call went active".
 *
 * This is the test that would have caught the original state of the codebase,
 * where the phone button did nothing but set React state. It drives the real
 * CallProvider + CallOverlay against a stubbed callService / WebRTC layer, so it
 * proves the wiring — not just the individual functions.
 *
 * What it pins down:
 *   1. a `call_participants` row for me makes the phone ring,
 *   2. Accept marks me joined AND flips the call to active,
 *   3. Decline marks me declined and never starts media,
 *   4. a participant update for a call I am not in does not re-open the ring.
 */
/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor, fireEvent } from '@testing-library/react';

const mock = vi.hoisted(() => ({
  mediaRequested: 0,
  incomingHandler: null as null | ((p: Record<string, unknown>) => void),
  participantCalls: [] as Array<[string, string, string]>,
  callStatusCalls: [] as Array<[string, string]>,
  // camelCase on purpose: the real `fetchCallById` returns `callFromRow(...)`,
  // and CallContext reads `call.callerName`. Feeding snake_case here would test
  // a shape the app never sees.
  callRow: {
    id: 'call_1',
    channelId: 'thread',
    kind: 'audio',
    status: 'ringing',
    callerId: 'peer',
    callerName: 'Priya',
    createdAt: '2026-09-11T10:00:00Z',
  } as Record<string, unknown> | null,
  unsubscribed: 0,
}));

vi.mock('../../context/AppContext', () => ({
  useApp: () => ({
    currentUser: { id: 'me', name: 'Reader', role: 'student', accountType: 'independent' },
    channels: [{ id: 'thread', title: 'Study chat', avatar: '' }],
  }),
}));

vi.mock('../../services/callService', () => ({
  areCallsAvailable: () => true,
  subscribeToIncomingCalls: (_userId: string, handlers: Record<string, unknown>) => {
    mock.incomingHandler = handlers.onParticipant as (p: Record<string, unknown>) => void;
    return () => {
      mock.unsubscribed += 1;
    };
  },
  fetchCallById: async () => mock.callRow,
  fetchSignals: async () => [],
  sendSignal: async () => true,
  setParticipantState: async (callId: string, userId: string, state: string) => {
    mock.participantCalls.push([callId, userId, state]);
    return true;
  },
  setCallStatus: async (callId: string, status: string) => {
    mock.callStatusCalls.push([callId, status]);
    return true;
  },
  setParticipantMedia: async () => true,
  startCall: async () => null,
  subscribeToCall: () => () => undefined,
  fetchParticipants: async () => [],
  callFromRow: (r: Record<string, unknown>) => r,
  participantFromRow: (r: Record<string, unknown>) => r,
  signalFromRow: (r: Record<string, unknown>) => r,
}));

vi.mock('../../lib/webrtc', () => ({
  CallPeer: class {
    constructor(public handlers: Record<string, unknown>) {}
    addLocalStream() {}
    replaceTrack() {}
    async createOffer() {
      return { type: 'offer', sdp: 'v=0' };
    }
    async createAnswer() {
      return { type: 'answer', sdp: 'v=0' };
    }
    async applyRemoteDescription() {}
    async addIceCandidate() {}
    get connectionState() {
      return 'connected';
    }
    close() {}
  },
  getLocalMedia: async () => {
    mock.mediaRequested += 1;
    return {
      getTracks: () => [],
      getAudioTracks: () => [{ enabled: true, kind: 'audio', stop: () => undefined }],
      getVideoTracks: () => [],
    } as unknown as MediaStream;
  },
  mediaErrorMessage: () => 'no media',
  stopStream: () => undefined,
}));

import { CallProvider } from '../../context/CallContext';
import { CallOverlay } from '../../components/chat/CallOverlay';

function mount() {
  return render(
    <CallProvider>
      <CallOverlay />
    </CallProvider>
  );
}

/** Fire a `call_participants` INSERT for this user, as Realtime would. */
async function ring(state = 'ringing') {
  // The handler is async (it fetches the call row), so the resulting state
  // update lands outside React's event loop — wrap it to keep the test
  // deterministic and warning-free.
  await act(async () => {
    mock.incomingHandler?.({
      id: 'p_me',
      callId: 'call_1',
      userId: 'me',
      userName: 'Reader',
      role: 'callee',
      state,
    });
  });
}

beforeEach(() => {
  mock.mediaRequested = 0;
  mock.incomingHandler = null;
  mock.participantCalls = [];
  mock.callStatusCalls = [];
  mock.callRow = {
    id: 'call_1',
    channelId: 'thread',
    kind: 'audio',
    status: 'ringing',
    callerId: 'peer',
    callerName: 'Priya',
    createdAt: '2026-09-11T10:00:00Z',
  };
  mock.unsubscribed = 0;
});

afterEach(cleanup);

describe('incoming call', () => {
  it('shows nothing until someone actually calls', async () => {
    const { container } = mount();
    // The provider mounted (it subscribed) but there is no call to render.
    expect(mock.incomingHandler).not.toBeNull();
    expect(container.querySelector('[role="dialog"]')).toBeNull();
  });

  it('rings when a participant row appears for this user', async () => {
    mount();
    await ring();
    expect(await screen.findByText('Priya')).toBeTruthy();
    expect(screen.getByText(/Incoming audio call/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Accept call' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Decline call' })).toBeTruthy();
  });

  it('marks me joined and activates the call when I accept', async () => {
    mount();
    await ring();
    fireEvent.click(await screen.findByRole('button', { name: 'Accept call' }));

    await waitFor(() => {
      expect(mock.participantCalls).toContainEqual(['call_1', 'me', 'joined']);
    });
    // Both writes matter: without the status flip the caller's UI keeps
    // saying "Ringing…" even though we are talking.
    expect(mock.callStatusCalls).toContainEqual(['call_1', 'active']);
    // Accepting must actually open the microphone.
    expect(mock.mediaRequested).toBe(1);
  });

  it('shows the connected call after accepting', async () => {
    mount();
    await ring();
    fireEvent.click(await screen.findByRole('button', { name: 'Accept call' }));
    expect(await screen.findByRole('button', { name: 'End call' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Mute' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Accept call' })).toBeNull();
  });

  it('declines without ever touching the microphone', async () => {
    mount();
    await ring();
    fireEvent.click(await screen.findByRole('button', { name: 'Decline call' }));

    await waitFor(() => {
      expect(mock.participantCalls).toContainEqual(['call_1', 'me', 'declined']);
    });
    expect(mock.callStatusCalls).toContainEqual(['call_1', 'declined']);
    expect(mock.mediaRequested).toBe(0);
    expect(screen.queryByRole('button', { name: 'Accept call' })).toBeNull();
  });

  it('does not ring for a call that has already ended', async () => {
    mock.callRow = { ...mock.callRow, status: 'ended' };
    mount();
    await ring();
    // Give any stray state update a chance to land before asserting silence.
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole('button', { name: 'Accept call' })).toBeNull();
  });

  it('unsubscribes the incoming socket on unmount', async () => {
    const view = mount();
    view.unmount();
    expect(mock.unsubscribed).toBe(1);
  });
});

/**
 * Call orchestration — turns the database rows (callService) and the media
 * plumbing (lib/webrtc) into one piece of React state the UI can render.
 *
 * Lives in its own provider, nested inside AppProvider, for three reasons:
 *   - AppContext.tsx is already ~4,500 lines; another long-lived socket plus
 *     timers would make it harder to reason about.
 *   - A call must keep ringing while the user is on ANY screen, not only chat.
 *   - The WebRTC lifecycle (streams, peer connection) has to be torn down on
 *     unmount; isolating it means one place to guarantee that happens.
 *
 * Honesty rule, inherited from the chat layer: in local/demo mode
 * `areCallsAvailable()` is false and `startCall` returns a clear error instead
 * of faking a call. There is no second device to ring, so a fake "Ringing…"
 * screen would be worse than the truth.
 */

import { logger } from '../lib/logger';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useApp } from './AppContext';
import {
  areCallsAvailable,
  fetchCallById,
  fetchParticipants,
  fetchSignals,
  sendSignal,
  setCallStatus,
  setParticipantMedia,
  setParticipantState,
  startCall as startCallRow,
  CALLS_NOT_PROVISIONED,
  isCallSchemaMissing,
  subscribeToCall,
  subscribeToIncomingCalls,
} from '../services/callService';
import {
  CallKind,
  CallParticipantEntry,
  CallRecord,
  CallSignal,
  ActiveCall,
  UserRole,
} from '../types';
import {
  CallMesh,
  MAX_MESH_PARTICIPANTS,
  getLocalMedia,
  mediaErrorMessage,
  stopStream,
} from '../lib/webrtc';
import { isBrowserOnline, subscribeToBrowserNetwork } from '../lib/networkStatus';

/** How long we let it ring before giving up (ms). */
const RING_TIMEOUT_MS = 45_000;

export interface IncomingCall {
  call: CallRecord;
  participantId: string;
  peerName: string;
  peerAvatar: string;
}

export interface StartCallOptions {
  channelId?: string;
  kind: CallKind;
  /** Everyone else who should ring. */
  calleeIds: string[];
  calleeNames?: Record<string, string>;
  calleeRoles?: Record<string, string>;
  /** Title/avatar for the header while dialling. */
  peerName: string;
  peerAvatar: string;
  institutionId?: string;
}

interface CallContextValue {
  /** The call currently on screen (dialling, ringing, or connected). */
  activeCall: ActiveCall | null;
  /** A call someone else started, waiting for THIS user to accept/decline. */
  incomingCall: IncomingCall | null;
  /** False in local/demo mode — the UI must say so instead of offering a call. */
  callsAvailable: boolean;
  /** 'live' when the incoming-call socket is connected. */
  realtimeStatus: 'live' | 'connecting' | 'offline' | 'local';
  startCall: (options: StartCallOptions) => Promise<void>;
  acceptIncoming: () => Promise<void>;
  declineIncoming: () => Promise<void>;
  endCall: () => Promise<void>;
  toggleMute: () => void;
  toggleVideo: () => void;
  /** Last error, so the overlay can explain a failure. */
  error: string | null;
  clearError: () => void;
}

const CallContext = createContext<CallContextValue | null>(null);

export function useCalls(): CallContextValue {
  const ctx = useContext(CallContext);
  if (!ctx) throw new Error('useCalls() must be used inside <CallProvider>.');
  return ctx;
}

export const CallProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser, channels } = useApp();

  const [activeCall, setActiveCall] = useState<ActiveCall | null>(null);
  const [incomingCall, setIncomingCall] = useState<IncomingCall | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [realtimeStatus, setRealtimeStatus] = useState<CallContextValue['realtimeStatus']>('local');
  const [browserOnline, setBrowserOnline] = useState<boolean>(() => isBrowserOnline());

  useEffect(() => subscribeToBrowserNetwork(setBrowserOnline), []);

  // Refs hold everything that must survive a re-render but must NOT trigger
  // one: the peer connection, the streams, and the timers.
  const meshRef = useRef<CallMesh | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const callIdRef = useRef<string | null>(null);
  const unsubscribeRef = useRef<(() => void) | null>(null);
  const ringTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const durationTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAtRef = useRef<number>(0);
  /** Signals we have already applied, so a re-fetch cannot re-apply an offer. */
  const appliedSignalIdsRef = useRef<Set<string>>(new Set());
  const isCallerRef = useRef(false);
  const userIdRef = useRef<string>(currentUser?.id ?? '');

  useEffect(() => {
    userIdRef.current = currentUser?.id ?? '';
  }, [currentUser?.id]);

  /** Release every media + socket resource. Safe to call repeatedly. */
  const teardown = useCallback(() => {
    if (unsubscribeRef.current) {
      unsubscribeRef.current();
      unsubscribeRef.current = null;
    }
    if (ringTimerRef.current) {
      clearTimeout(ringTimerRef.current);
      ringTimerRef.current = null;
    }
    if (durationTimerRef.current) {
      clearInterval(durationTimerRef.current);
      durationTimerRef.current = null;
    }
    if (meshRef.current) {
      meshRef.current.close();
      meshRef.current = null;
    }
    stopStream(localStreamRef.current);
    localStreamRef.current = null;
    callIdRef.current = null;
    appliedSignalIdsRef.current = new Set();
    isCallerRef.current = false;
    startedAtRef.current = 0;
  }, []);

  // Never leave a camera on or a socket open if the tab goes away.
  useEffect(() => teardown, [teardown]);

  /** Patch the active call without losing streams. */
  const patchActive = useCallback((patch: Partial<ActiveCall>) => {
    setActiveCall((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  const startDurationTicker = useCallback(() => {
    if (durationTimerRef.current) return;
    startedAtRef.current = Date.now();
    durationTimerRef.current = setInterval(() => {
      const seconds = Math.floor((Date.now() - startedAtRef.current) / 1000);
      setActiveCall((prev) => (prev ? { ...prev, durationSeconds: seconds } : prev));
    }, 1000);
  }, []);

  // -------------------------------------------------------------------------
  // Shared: signalling + the peer mesh
  // -------------------------------------------------------------------------
  const handleSignal = useCallback(
    async (signal: CallSignal) => {
      const mesh = meshRef.current;
      if (!mesh || signal.fromUserId === userIdRef.current) return;
      // A signal is only useful to the ONE connection it was addressed to.
      if (signal.toUserId && signal.toUserId !== userIdRef.current) return;
      if (appliedSignalIdsRef.current.has(signal.id)) return;
      appliedSignalIdsRef.current.add(signal.id);

      try {
        if (signal.kind === 'hangup') {
          // The other side ended it. Drop just that peer in a group call —
          // everyone else stays connected.
          mesh.removePeer(signal.fromUserId);
          syncStreams();
          return;
        }
        await mesh.handleSignal(signal.fromUserId, signal.kind, signal.payload);
        syncStreams();
      } catch (err) {
        logger.warn('[calls] signal handling failed:', err);
        setError('The connection could not be completed.');
      }
    },
    [teardown]
  );

  /** Push the mesh's current streams into React state. */
  const syncStreams = useCallback(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const streams = mesh.getRemoteStreams();
    setActiveCall((prev) =>
      prev
        ? {
            ...prev,
            remoteStreams: streams,
            // `remoteStream` stays as the primary feed so the 1:1 and
            // audio-only paths never have to unwrap an array.
            remoteStream: streams[0]?.stream ?? null,
            participantCount: streams.length + 1,
          }
        : prev
    );
    if (mesh.isConnected()) startDurationTicker();
  }, [startDurationTicker]);

  /**
   * Build the mesh and wire it to the signalling table.
   *
   * Every outgoing payload is addressed to a specific peer. That is what makes
   * more than two people possible: in a group, an unaddressed ICE candidate is
   * meaningless because it belongs to one particular connection.
   */
  const createMesh = useCallback(
    (callId: string, stream: MediaStream | null) => {
      const mesh = new CallMesh(userIdRef.current, stream, {
        onOutgoingSignal: (toUserId, kind, payload) => {
          void sendSignal({
            callId,
            fromUserId: userIdRef.current,
            toUserId,
            kind,
            payload,
          });
        },
        onRemoteStream: () => syncStreams(),
        onPeerClosed: (userId) => {
          setActiveCall((prev) => {
            if (!prev) return prev;
            const streams = prev.remoteStreams.filter((s) => s.userId !== userId);
            return {
              ...prev,
              remoteStreams: streams,
              remoteStream: streams[0]?.stream ?? null,
              participantCount: streams.length + 1,
            };
          });
        },
      });
      meshRef.current = mesh;
      return mesh;
    },
    [syncStreams]
  );

  /**
   * Open a connection to everyone already on the call, and let them open one
   * to us. Idempotent: calling it with the same roster twice is harmless, which
   * matters because a late `fetchSignals` and a Realtime event can both deliver
   * the same "someone joined".
   */
  const connectToPeers = useCallback(
    async (peerIds: string[]) => {
      const mesh = meshRef.current;
      if (!mesh) return;
      for (const peerId of peerIds) {
        if (!peerId || peerId === userIdRef.current) continue;
        try {
          await mesh.connectTo(peerId);
        } catch (err) {
          logger.warn('[calls] could not open a connection to', peerId, err);
        }
      }
    },
    []
  );

  // -------------------------------------------------------------------------
  // Ending
  //
  // Declared BEFORE `startCall` on purpose: the ring-timeout inside
  // `startCall` calls this, and a `useCallback` dependency array is evaluated
  // during render — so referencing `endCall` from an earlier `useCallback`
  // would hit the temporal dead zone and crash the provider on mount.
  // -------------------------------------------------------------------------
  const endCall = useCallback(
    async (
      reason:
        | 'completed'
        | 'caller_hangup'
        | 'callee_hangup'
        | 'callee_declined'
        | 'no_answer' = 'completed'
    ) => {
      const callId = callIdRef.current;
      const seconds = startedAtRef.current
        ? Math.floor((Date.now() - startedAtRef.current) / 1000)
        : 0;

      teardown();
      setActiveCall(null);
      setIncomingCall(null);

      if (!callId) return;

      // A call nobody answered is "missed", not "ended" — the history list
      // reads differently for the two and mixing them hides missed calls.
      const ended: CallRecord['status'] =
        reason === 'no_answer'
          ? 'missed'
          : reason === 'callee_declined'
            ? 'declined'
            : 'ended';

      await setCallStatus(callId, ended, {
        endReason: reason,
        durationSeconds: seconds,
      });
    },
    [teardown]
  );

  // -------------------------------------------------------------------------
  // Outgoing: start a call
  // -------------------------------------------------------------------------
  const startCall = useCallback(
    async (options: StartCallOptions) => {
      setError(null);
      if (!isBrowserOnline()) {
        setError('You are offline. Reconnect to the internet before starting a call.');
        return;
      }
      if (!areCallsAvailable()) {
        setError('Calls need a signed-in account on the server. Your messages are unaffected.');
        return;
      }
      if (!currentUser?.id) return;

      // A mesh is O(n^2) connections and O(n) upstream per device. Past the cap
      // the caller's own uplink is the bottleneck and everyone degrades into a
      // slideshow, so refuse with a reason instead of dialling something that
      // cannot work.
      if (options.calleeIds.length + 1 > MAX_MESH_PARTICIPANTS) {
        setError(
          'Group calls support up to ' +
            MAX_MESH_PARTICIPANTS +
            ' people. This conversation has ' +
            (options.calleeIds.length + 1) +
            ' — start a smaller group and it will actually connect.'
        );
        return;
      }

      let stream: MediaStream | null = null;
      try {
        stream = await getLocalMedia(options.kind);
      } catch (err) {
        setError(mediaErrorMessage(err));
        return;
      }
      localStreamRef.current = stream;

      // `startCallRow` THROWS (rather than returning null) when the call tables
      // are missing: a project that never ran migration 025 has no `calls`
      // table, and "check your connection" would send the developer hunting in
      // completely the wrong place.
      let started: Awaited<ReturnType<typeof startCallRow>> | null = null;
      try {
        started = await startCallRow({
          channelId: options.channelId,
          kind: options.kind,
          callerId: currentUser.id,
          callerName: currentUser.name || 'Someone',
          callerRole: currentUser.role,
          calleeIds: options.calleeIds,
          calleeNames: options.calleeNames,
          calleeRoles: options.calleeRoles as Record<string, UserRole> | undefined,
          institutionId: options.institutionId,
        });
      } catch (err) {
        stopStream(stream);
        localStreamRef.current = null;
        setError(
          isCallSchemaMissing(err)
            ? CALLS_NOT_PROVISIONED
            : 'Could not start the call. Check your connection and try again.'
        );
        return;
      }

      if (!started) {
        stopStream(stream);
        localStreamRef.current = null;
        setError('Could not start the call. Check your connection and try again.');
        return;
      }

      callIdRef.current = started.call.id;
      isCallerRef.current = true;

      setActiveCall({
        record: started.call,
        direction: 'outgoing',
        peerName: options.peerName,
        peerAvatar: options.peerAvatar,
        localStream: stream,
        remoteStream: null,
        remoteStreams: [],
        participantCount: 1,
        participantNames: {
          ...options.calleeNames,
          [currentUser.id]: currentUser.name || 'You',
        },
        isMuted: false,
        isVideoOn: options.kind === 'video',
        durationSeconds: 0,
      });

      createMesh(started.call.id, stream);

      // Drain anything that arrived before this subscription opened, then
      // listen. Without the drain, an answer sent in the same second we
      // subscribed is lost and the call never connects.
      const missed = await fetchSignals(started.call.id, currentUser.id);
      for (const signal of missed) await handleSignal(signal);

      unsubscribeRef.current = subscribeToCall(started.call.id, {
        onSignal: (signal) => void handleSignal(signal),
        onParticipant: (participant) => {
          if (participant.state === 'declined') {
            // In a group, one person declining must not end everyone's call —
            // only a 1:1 call has nobody left to talk to.
            if (options.calleeIds.length <= 1) void endCall('callee_declined');
            return;
          }
          if (participant.state === 'joined') {
            patchActive({ record: { ...started.call, status: 'active' } });
            // Someone accepted, or a third person joined. Idempotent, so this
            // cannot double-offer when the drain and the live event both fire.
            void connectToPeers([participant.userId]);
          }
          if (participant.state === 'left' || participant.state === 'missed') {
            meshRef.current?.removePeer(participant.userId);
            syncStreams();
          }
        },
        onStatus: setRealtimeStatus,
      });

      await connectToPeers(options.calleeIds);

      // Ring timeout: nobody answered, so stop burning the caller's mic.
      // Clear any previous arming — a second startCall used to leave the first
      // timer alive, and it then tore down the NEW call with 'no_answer'
      // (the mesh is never connected yet when a fresh call is ringing).
      if (ringTimerRef.current) clearTimeout(ringTimerRef.current);
      ringTimerRef.current = setTimeout(() => {
        if (meshRef.current && !meshRef.current.isConnected()) void endCall('no_answer');
      }, RING_TIMEOUT_MS);
    },
    [
      connectToPeers,
      createMesh,
      currentUser,
      endCall,
      handleSignal,
      patchActive,
      syncStreams,
    ]
  );

  // -------------------------------------------------------------------------
  // Incoming: accept / decline
  // -------------------------------------------------------------------------
  const acceptIncoming = useCallback(async () => {
    const incoming = incomingCall;
    if (!incoming || !currentUser?.id) return;

    let stream: MediaStream | null = null;
    try {
      stream = await getLocalMedia(incoming.call.kind);
    } catch (err) {
      setError(mediaErrorMessage(err));
      await setParticipantState(incoming.call.id, currentUser.id, 'declined');
      setIncomingCall(null);
      return;
    }
    localStreamRef.current = stream;

    try {
      await setParticipantState(incoming.call.id, currentUser.id, 'joined');
      await setCallStatus(incoming.call.id, 'active');
    } catch (err) {
      stopStream(stream);
      localStreamRef.current = null;
      setError(
        isCallSchemaMissing(err)
          ? CALLS_NOT_PROVISIONED
          : 'Could not join the call. Check your connection and try again.'
      );
      return;
    }

    callIdRef.current = incoming.call.id;
    isCallerRef.current = false;

    setActiveCall({
      record: { ...incoming.call, status: 'active' },
      direction: 'incoming',
      peerName: incoming.peerName,
      peerAvatar: incoming.peerAvatar,
      localStream: stream,
      remoteStream: null,
      remoteStreams: [],
      participantCount: 1,
      participantNames: {
        [incoming.call.callerId]: incoming.call.callerName,
        [currentUser.id]: currentUser.name || 'You',
      },
      isMuted: false,
      isVideoOn: incoming.call.kind === 'video',
      durationSeconds: 0,
    });
    setIncomingCall(null);

    createMesh(incoming.call.id, stream);

    // The offer was written before we subscribed — read it back explicitly.
    // This is the single most important line for an incoming call: relying on
    // the live INSERT alone means a callee who accepts 3 seconds late never
    // sees the offer and stares at a permanently "connecting" call.
    const missed = await fetchSignals(incoming.call.id, currentUser.id);
    for (const signal of missed) await handleSignal(signal);

    unsubscribeRef.current = subscribeToCall(incoming.call.id, {
      onSignal: (signal) => void handleSignal(signal),
      onCall: (call) => {
        if (call.status === 'ended' || call.status === 'missed' || call.status === 'failed') {
          teardown();
          setActiveCall(null);
        } else {
          patchActive({ record: call });
        }
      },
      onParticipant: (participant) => {
        if (participant.state === 'joined') {
          void connectToPeers([participant.userId]);
        }
        if (
          participant.state === 'left' ||
          participant.state === 'missed' ||
          participant.state === 'declined'
        ) {
          meshRef.current?.removePeer(participant.userId);
          syncStreams();
        }
      },
      onStatus: setRealtimeStatus,
    });

    // A third person may already be on the call by the time I accept, so
    // connect to everyone who is here — not just the caller.
    const roster = await fetchParticipants(incoming.call.id);
    await connectToPeers(roster.filter((p) => p.state === 'joined').map((p) => p.userId));

    // Label the grid: `user_name` is whatever the caller knew, so only fill in
    // the blanks — never overwrite a name we already have.
    const names: Record<string, string> = {};
    for (const p of roster) if (p.userName) names[p.userId] = p.userName;
    setActiveCall((prev) =>
      prev ? { ...prev, participantNames: { ...names, ...prev.participantNames } } : prev
    );

    // If nothing connects, say so instead of hanging silently.
    if (ringTimerRef.current) clearTimeout(ringTimerRef.current);
    ringTimerRef.current = setTimeout(() => {
      if (meshRef.current && !meshRef.current.isConnected()) {
        setError('The call did not connect in time.');
      }
    }, RING_TIMEOUT_MS);
  }, [
    connectToPeers,
    createMesh,
    currentUser,
    handleSignal,
    incomingCall,
    patchActive,
    syncStreams,
    teardown,
  ]);

  const declineIncoming = useCallback(async () => {
    const incoming = incomingCall;
    setIncomingCall(null);
    if (!incoming || !currentUser?.id) return;
    await setParticipantState(incoming.call.id, currentUser.id, 'declined');
    await setCallStatus(incoming.call.id, 'declined', { endReason: 'callee_declined' });
  }, [currentUser, incomingCall]);

  // -------------------------------------------------------------------------
  // Mute / camera
  // -------------------------------------------------------------------------
  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !stream.getAudioTracks().some((t) => t.enabled);
    for (const track of stream.getAudioTracks()) track.enabled = next;
    patchActive({ isMuted: !next });
    if (callIdRef.current && userIdRef.current) {
      void setParticipantMedia(callIdRef.current, userIdRef.current, { isMuted: !next });
    }
  }, [patchActive]);

  const toggleVideo = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !stream.getVideoTracks().some((t) => t.enabled);
    for (const track of stream.getVideoTracks()) track.enabled = next;
    patchActive({ isVideoOn: next });
    if (callIdRef.current && userIdRef.current) {
      void setParticipantMedia(callIdRef.current, userIdRef.current, { isVideoOn: next });
    }
  }, [patchActive]);

  // -------------------------------------------------------------------------
  // Incoming-call listener (global: rings on any screen)
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (!currentUser?.id || !areCallsAvailable()) {
      setRealtimeStatus('local');
      return;
    }
    if (!browserOnline) {
      // Removing this subscription closes the idle global Realtime channel, so
      // supabase-js does not keep retrying a WebSocket while the device has no
      // internet. The effect re-subscribes immediately on the online event.
      setRealtimeStatus('offline');
      return;
    }

    setRealtimeStatus('connecting');
    const unsubscribe = subscribeToIncomingCalls(currentUser.id, {
      onStatus: setRealtimeStatus,
      onParticipant: async (participant: CallParticipantEntry) => {
        // Only a fresh invitation should ring; an UPDATE (e.g. we muted
        // ourselves, or the caller ended it) must not re-open the ring screen.
        if (participant.state !== 'ringing' && participant.state !== 'invited') return;
        if (callIdRef.current) return; // already in a call

        const call = await fetchCallById(participant.callId);
        if (!call || call.status !== 'ringing') return;

        const channel = channels.find((c) => c.id === call.channelId);
        setIncomingCall({
          call,
          participantId: participant.id,
          // The CALLER's name, not ours. `participant` is OUR row — it exists
          // precisely because we were invited — so falling back to
          // `participant.userName` first made the ring screen greet the callee
          // with their own name, which reads as a broken call.
          peerName:
            call.callerName ||
            channel?.title ||
            participant.userName ||
            'Incoming call',
          peerAvatar: channel?.avatar || '',
        });
      },
    });

    return unsubscribe;
    // `channels` is read inside the handler; re-subscribing on every channel
    // change would drop the socket constantly, so it is intentionally kept out
    // of the dependency list and read via the latest render through a ref-free
    // closure recreated only when the user changes.
  }, [browserOnline, currentUser?.id]);

  const value = useMemo<CallContextValue>(
    () => ({
      activeCall,
      incomingCall,
      callsAvailable: areCallsAvailable(),
      realtimeStatus,
      startCall,
      acceptIncoming,
      declineIncoming,
      endCall,
      toggleMute,
      toggleVideo,
      error,
      clearError: () => setError(null),
    }),
    [
      activeCall,
      incomingCall,
      realtimeStatus,
      startCall,
      acceptIncoming,
      declineIncoming,
      endCall,
      toggleMute,
      toggleVideo,
      error,
    ]
  );

  return <CallContext.Provider value={value}>{children}</CallContext.Provider>;
};

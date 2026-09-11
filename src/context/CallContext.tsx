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
  fetchSignals,
  sendSignal,
  setCallStatus,
  setParticipantMedia,
  setParticipantState,
  startCall as startCallRow,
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
  CallPeer,
  getLocalMedia,
  mediaErrorMessage,
  stopStream,
} from '../lib/webrtc';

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

  // Refs hold everything that must survive a re-render but must NOT trigger
  // one: the peer connection, the streams, and the timers.
  const peerRef = useRef<CallPeer | null>(null);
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
    if (peerRef.current) {
      peerRef.current.close();
      peerRef.current = null;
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
  // Shared: handle a signalling message from the peer
  // -------------------------------------------------------------------------
  const handleSignal = useCallback(
    async (signal: CallSignal) => {
      const peer = peerRef.current;
      if (!peer || signal.fromUserId === userIdRef.current) return;
      if (appliedSignalIdsRef.current.has(signal.id)) return;
      appliedSignalIdsRef.current.add(signal.id);

      try {
        if (signal.kind === 'offer') {
          // Callee path: answer the offer, then send the answer back.
          await peer.applyRemoteDescription(signal.payload as unknown as RTCSessionDescriptionInit);
          const answer = await peer.createAnswer();
          await sendSignal({
            callId: signal.callId,
            fromUserId: userIdRef.current,
            toUserId: signal.fromUserId,
            kind: 'answer',
            payload: answer as unknown as Record<string, unknown>,
          });
        } else if (signal.kind === 'answer') {
          // Caller path: the peer accepted.
          await peer.applyRemoteDescription(signal.payload as unknown as RTCSessionDescriptionInit);
        } else if (signal.kind === 'ice-candidate') {
          await peer.addIceCandidate(signal.payload as unknown as RTCIceCandidateInit);
        } else if (signal.kind === 'hangup') {
          teardown();
          setActiveCall(null);
          setIncomingCall(null);
        }
      } catch (err) {
        console.warn('[calls] signal handling failed:', err);
        setError('The connection could not be completed.');
      }
    },
    [teardown]
  );

  /** Build the RTCPeerConnection for this device and wire its callbacks. */
  const createPeer = useCallback(
    (callId: string, kind: CallKind, stream: MediaStream | null) => {
      const peer = new CallPeer({
        onLocalDescription: (description) => {
          void sendSignal({
            callId,
            fromUserId: userIdRef.current,
            kind: description.type === 'offer' ? 'offer' : 'answer',
            payload: description as unknown as Record<string, unknown>,
          });
        },
        onIceCandidate: (candidate) => {
          void sendSignal({
            callId,
            fromUserId: userIdRef.current,
            kind: 'ice-candidate',
            payload: candidate as unknown as Record<string, unknown>,
          });
        },
        onRemoteStream: (remote) => {
          patchActive({ remoteStream: remote });
        },
        onConnectionState: (state) => {
          if (state === 'connected') startDurationTicker();
          if (state === 'failed') {
            setError('Could not connect the call — your network is blocking the media path.');
          }
        },
      });

      if (stream) peer.addLocalStream(stream);
      peerRef.current = peer;
      return peer;
    },
    [patchActive, startDurationTicker]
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
      if (!areCallsAvailable()) {
        setError('Calls need a backend connection. In demo mode your chat stays on this device.');
        return;
      }
      if (!currentUser?.id) return;

      let stream: MediaStream | null = null;
      try {
        stream = await getLocalMedia(options.kind);
      } catch (err) {
        setError(mediaErrorMessage(err));
        return;
      }
      localStreamRef.current = stream;

      const started = await startCallRow({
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
        isMuted: false,
        isVideoOn: options.kind === 'video',
        durationSeconds: 0,
      });

      const peer = createPeer(started.call.id, options.kind, stream);

      // Drain anything that arrived before this subscription opened, then
      // listen. Without the drain, an answer sent in the same second we
      // subscribed is lost and the call never connects.
      const missed = await fetchSignals(started.call.id, currentUser.id);
      for (const signal of missed) await handleSignal(signal);

      unsubscribeRef.current = subscribeToCall(started.call.id, {
        onSignal: (signal) => void handleSignal(signal),
        onParticipant: (participant) => {
          if (participant.state === 'declined') {
            void endCall('callee_declined');
          } else if (participant.state === 'joined' && participant.role === 'callee') {
            patchActive({ record: { ...started.call, status: 'active' } });
          }
        },
        onStatus: setRealtimeStatus,
      });

      // The caller offers; the callee answers.
      if (isCallerRef.current) {
        const offer = await peer.createOffer();
        await sendSignal({
          callId: started.call.id,
          fromUserId: currentUser.id,
          kind: 'offer',
          payload: offer as unknown as Record<string, unknown>,
        });
      }

      // Ring timeout: nobody answered, so stop burning the caller's mic.
      ringTimerRef.current = setTimeout(() => {
        setActiveCall((prev) => {
          if (prev && !prev.remoteStream) void endCall('no_answer');
          return prev;
        });
      }, RING_TIMEOUT_MS);
    },
    [createPeer, currentUser, endCall, handleSignal, patchActive]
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

    await setParticipantState(incoming.call.id, currentUser.id, 'joined');
    await setCallStatus(incoming.call.id, 'active');

    callIdRef.current = incoming.call.id;
    isCallerRef.current = false;

    setActiveCall({
      record: { ...incoming.call, status: 'active' },
      direction: 'incoming',
      peerName: incoming.peerName,
      peerAvatar: incoming.peerAvatar,
      localStream: stream,
      remoteStream: null,
      isMuted: false,
      isVideoOn: incoming.call.kind === 'video',
      durationSeconds: 0,
    });
    setIncomingCall(null);

    const peer = createPeer(incoming.call.id, incoming.call.kind, stream);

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
      onStatus: setRealtimeStatus,
    });

    // If the offer somehow never lands, say so instead of hanging silently.
    ringTimerRef.current = setTimeout(() => {
      if (peerRef.current && peerRef.current.connectionState !== 'connected') {
        setError('The call did not connect in time.');
      }
    }, RING_TIMEOUT_MS);

    void peer;
  }, [createPeer, currentUser, handleSignal, incomingCall, patchActive, teardown]);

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id]);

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

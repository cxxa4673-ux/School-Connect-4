/**
 * RTCPeerConnection plumbing for 1:1 audio/video calls.
 *
 * Kept separate from React and from the database layer on purpose:
 *   - src/services/callService.ts  → who is calling, and carrying messages
 *   - this file                    → negotiating actual media
 *   - src/context/CallContext.tsx  → wiring the two together for the UI
 *
 * That split is what makes the handshake testable without a browser.
 *
 * Deliberate limitations (do not "fix" without reading the note):
 *   - Only STUN is configured, no TURN. Two peers on symmetric NATs will
 *     connect their signalling fine and then never exchange media. A TURN
 *     server is a paid, self-hosted piece of infrastructure; shipping one here
 *     would be a lie. The `iceConnectionState` is surfaced so the UI can say
 *     "connecting…" honestly instead of pretending it worked.
 *   - Perfect negotiation is not implemented. Renegotiation (e.g. toggling the
 *     camera mid-call) is driven by the caller only, which is enough for a
 *     1:1 call started from a chat thread.
 */

import { logger } from './logger';
import type { CallSignalKind } from '../types';

/**
 * Safely read a VITE_ env var (undefined outside a Vite bundle, e.g. in tests).
 */
function envValue(key: string): string {
  try {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    const raw = env?.[key];
    return typeof raw === 'string' ? raw.trim() : '';
  } catch {
    return '';
  }
}

/**
 * ICE servers: public STUN by default, plus an optional TURN relay.
 *
 * STUN alone is enough for two peers on home/simple NATs, and NOT for symmetric
 * NATs or most mobile/corporate networks — there, signalling completes (rows are
 * written, both sides show "connected") but no media ever arrives. That failure
 * looks identical to a broken app, so it needs a real fix: a TURN server.
 *
 * TURN is not bundled because relaying media costs bandwidth and money. Set
 *   VITE_TURN_URL         e.g. turn:turn.example.com:3478  (or turns: for TLS)
 *   VITE_TURN_USERNAME
 *   VITE_TURN_CREDENTIAL
 * in .env / your host's environment variables and redeploy — no code change.
 */
function buildIceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  ];

  const url = envValue('VITE_TURN_URL');
  if (url) {
    const username = envValue('VITE_TURN_USERNAME');
    const credential = envValue('VITE_TURN_CREDENTIAL');
    servers.push(
      username && credential ? { urls: url, username, credential } : { urls: url }
    );
  }

  return servers;
}

/** True when a TURN relay is configured (i.e. media can survive symmetric NAT). */
export function hasTurnServer(): boolean {
  return Boolean(envValue('VITE_TURN_URL'));
}

export interface PeerHandlers {
  /** Fired for every trickled ICE candidate. */
  onIceCandidate: (candidate: RTCIceCandidateInit) => void;
  /** Remote media arrived — the UI attaches this to a <video>. */
  onRemoteStream: (stream: MediaStream) => void;
  /** Transport state changed; `failed` should end the call. */
  onConnectionState?: (state: RTCPeerConnectionState) => void;
}

export class CallPeer {
  private pc: RTCPeerConnection;
  private remote = new MediaStream();
  private handlers: PeerHandlers;
  /** Candidates that arrived before the remote description was applied. */
  private pendingCandidates: RTCIceCandidateInit[] = [];
  private remoteDescriptionSet = false;

  constructor(handlers: PeerHandlers) {
    this.handlers = handlers;

    const RTCPeerConnectionCtor =
      typeof window !== 'undefined'
        ? window.RTCPeerConnection ??
          (window as unknown as { webkitRTCPeerConnection?: typeof RTCPeerConnection })
            .webkitRTCPeerConnection
        : undefined;

    if (!RTCPeerConnectionCtor) {
      throw new Error('This browser does not support WebRTC (RTCPeerConnection is missing).');
    }

    this.pc = new RTCPeerConnectionCtor({ iceServers: buildIceServers() });

    this.pc.onicecandidate = (event) => {
      if (event.candidate) this.handlers.onIceCandidate(event.candidate.toJSON());
    };

    // Modern `ontrack` (Chrome/Firefox/Safari 11+) with the legacy `addstream`
    // fallback kept for older Safari, which otherwise stays silent forever.
    this.pc.ontrack = (event) => {
      if (event.streams?.[0]) {
        this.handlers.onRemoteStream(event.streams[0]);
        return;
      }
      for (const track of event.track ? [event.track] : []) this.remote.addTrack(track);
      this.handlers.onRemoteStream(this.remote);
    };

    this.pc.onconnectionstatechange = () => {
      this.handlers.onConnectionState?.(this.pc.connectionState);
    };
  }

  /** Attach local mic/camera. Tracks can be added before or after connecting. */
  addLocalStream(stream: MediaStream): void {
    for (const track of stream.getTracks()) {
      // `addTrack` is idempotent per track object, but re-adding the same
      // sender after a renegotiation duplicates it — guard on existing senders.
      const already = this.pc.getSenders().some((s) => s.track === track);
      if (!already) this.pc.addTrack(track, stream);
    }
  }

  /** Replace the outgoing audio/video track (mute / camera toggle). */
  replaceTrack(kind: 'audio' | 'video', track: MediaStreamTrack | null): void {
    const sender = this.pc.getSenders().find((s) => s.track?.kind === kind);
    if (sender) void sender.replaceTrack(track);
  }

  async createOffer(): Promise<RTCSessionDescriptionInit> {
    const offer = await this.pc.createOffer({
      offerToReceiveAudio: true,
      offerToReceiveVideo: true,
    });
    await this.pc.setLocalDescription(offer);
    return offer;
  }

  async createAnswer(): Promise<RTCSessionDescriptionInit> {
    const answer = await this.pc.createAnswer();
    await this.pc.setLocalDescription(answer);
    return answer;
  }

  async applyRemoteDescription(description: RTCSessionDescriptionInit): Promise<void> {
    await this.pc.setRemoteDescription(new RTCSessionDescription(description));
    this.remoteDescriptionSet = true;
    // ICE candidates can (and usually do) arrive before the answer/offer lands.
    // Buffering them and flushing here is the difference between a call that
    // connects and one that sits at "connecting…" forever.
    for (const candidate of this.pendingCandidates) {
      await this.pc.addIceCandidate(new RTCIceCandidate(candidate));
    }
    this.pendingCandidates = [];
  }

  async addIceCandidate(candidate: RTCIceCandidateInit): Promise<void> {
    if (!this.remoteDescriptionSet) {
      this.pendingCandidates.push(candidate);
      return;
    }
    try {
      await this.pc.addIceCandidate(new RTCIceCandidate(candidate));
    } catch (err) {
      // A single stale candidate must not kill an otherwise healthy call.
      logger.warn('[webrtc] candidate rejected:', err);
    }
  }

  get connectionState(): RTCPeerConnectionState {
    return this.pc.connectionState;
  }

  /** Tear everything down. Safe to call twice. */
  close(): void {
    try {
      this.pc.onicecandidate = null;
      this.pc.ontrack = null;
      this.pc.onconnectionstatechange = null;
      for (const sender of this.pc.getSenders()) {
        try { sender.track?.stop(); } catch { /* already stopped */ }
      }
      this.pc.close();
    } catch {
      /* closing an already-closed connection throws in some browsers */
    }
  }
}

/**
 * Mesh group calling — one RTCPeerConnection per remote participant.
 *
 * Why a mesh and not an SFU: an SFU (a server that forwards media) is real
 * infrastructure — a media server to run, pay for and keep up. This app has a
 * Postgres database and nothing else, so the honest option for a small group is
 * a full mesh: every participant connects directly to every other one.
 *
 * The cost is O(n²) connections and O(n) upstream bandwidth per device, which
 * is why `MAX_MESH_PARTICIPANTS` exists. A school "class group" channel can
 * name 45 students; silently trying to mesh 45 peers would melt the caller's
 * laptop. Past the cap the call is refused with an explanation instead.
 */
export const MAX_MESH_PARTICIPANTS = 8;

export interface MeshHandlers {
  /** Send an SDP/ICE payload to exactly one peer. */
  onOutgoingSignal: (
    toUserId: string,
    kind: 'offer' | 'answer' | 'ice-candidate',
    payload: Record<string, unknown>
  ) => void;
  /** A peer's media started flowing. */
  onRemoteStream: (userId: string, stream: MediaStream) => void;
  /** A peer's connection died (they hung up, or ICE failed). */
  onPeerClosed: (userId: string) => void;
}

export class CallMesh {
  private peers = new Map<string, CallPeer>();
  private remoteStreams = new Map<string, MediaStream>();
  private closed = false;

  constructor(
    private readonly localUserId: string,
    private localStream: MediaStream | null,
    private readonly handlers: MeshHandlers
  ) {}

  /**
   * Deterministic offerer, so two peers never offer at the same instant.
   *
   * Perfect negotiation (polite/impolite peers with rollback) is the textbook
   * answer to glare, but it is a lot of state to get right for no benefit here:
   * comparing user ids gives exactly one offerer per pair, always, on every
   * device, with no coordination.
   */
  shouldOfferTo(peerId: string): boolean {
    return this.localUserId < peerId;
  }

  /** Create the connection to a peer if it does not exist yet. */
  private ensurePeer(peerId: string): CallPeer {
    const existing = this.peers.get(peerId);
    if (existing) return existing;

    const peer = new CallPeer({
      // The mesh knows which peer each connection belongs to, so the payload
      // can be addressed here rather than making CallPeer carry an id.
      onIceCandidate: (candidate) => {
        this.handlers.onOutgoingSignal(
          peerId,
          'ice-candidate',
          candidate as unknown as Record<string, unknown>
        );
      },
      onRemoteStream: (stream) => {
        this.remoteStreams.set(peerId, stream);
        this.handlers.onRemoteStream(peerId, stream);
      },
      onConnectionState: (state) => {
        if (state === 'failed' || state === 'closed') {
          this.removePeer(peerId);
        }
      },
    });

    if (this.localStream) peer.addLocalStream(this.localStream);
    this.peers.set(peerId, peer);
    return peer;
  }

  /** Open (or re-open) the connection to a peer, offering if it is our turn. */
  async connectTo(peerId: string): Promise<void> {
    if (this.closed || peerId === this.localUserId) return;
    const peer = this.ensurePeer(peerId);
    if (!this.shouldOfferTo(peerId)) return; // they will offer; we answer
    // Guard against re-offering an already-connected peer: a second offer on a
    // stable connection forces a needless renegotiation on both ends.
    if (peer.connectionState === 'connected') return;
    const offer = await peer.createOffer();
    // `createOffer()` only RETURNS the description — nothing transmits it. The
    // mesh has to send it explicitly, addressed to this one peer.
    this.handlers.onOutgoingSignal(
      peerId,
      'offer',
      offer as unknown as Record<string, unknown>
    );
  }

  /** Apply a signalling payload that arrived from `fromUserId`. */
  async handleSignal(
    fromUserId: string,
    kind: CallSignalKind,
    payload: Record<string, unknown>
  ): Promise<void> {
    if (this.closed || fromUserId === this.localUserId) return;
    const peer = this.ensurePeer(fromUserId);

    if (kind === 'offer') {
      await peer.applyRemoteDescription(payload as unknown as RTCSessionDescriptionInit);
      const answer = await peer.createAnswer();
      this.handlers.onOutgoingSignal(fromUserId, 'answer', answer as unknown as Record<string, unknown>);
    } else if (kind === 'answer') {
      await peer.applyRemoteDescription(payload as unknown as RTCSessionDescriptionInit);
    } else if (kind === 'ice-candidate') {
      await peer.addIceCandidate(payload as unknown as RTCIceCandidateInit);
    }
  }

  /** A peer left — tear down just their connection. */
  removePeer(peerId: string): void {
    const peer = this.peers.get(peerId);
    if (peer) {
      peer.close();
      this.peers.delete(peerId);
    }
    this.remoteStreams.delete(peerId);
    this.handlers.onPeerClosed(peerId);
  }

  /** Swap the outgoing track for every peer (mute / camera toggle). */
  replaceTrack(kind: 'audio' | 'video', track: MediaStreamTrack | null): void {
    for (const peer of this.peers.values()) peer.replaceTrack(kind, track);
  }

  /** Attach a local stream that became available after the mesh was built. */
  setLocalStream(stream: MediaStream): void {
    this.localStream = stream;
    for (const peer of this.peers.values()) peer.addLocalStream(stream);
  }

  getRemoteStreams(): Array<{ userId: string; stream: MediaStream }> {
    return [...this.remoteStreams.entries()].map(([userId, stream]) => ({ userId, stream }));
  }

  get peerCount(): number {
    return this.peers.size;
  }

  isConnected(): boolean {
    for (const peer of this.peers.values()) {
      if (peer.connectionState === 'connected') return true;
    }
    return false;
  }

  close(): void {
    this.closed = true;
    for (const peer of this.peers.values()) peer.close();
    this.peers.clear();
    this.remoteStreams.clear();
  }
}

/**
 * Ask for the microphone (and camera for video calls).
 *
 * Errors are converted to short, user-readable strings because
 * `NotAllowedError` / `NotFoundError` mean very different things to a student
 * who just wants to talk: "permission denied" vs "no microphone plugged in".
 */
export async function getLocalMedia(kind: 'audio' | 'video'): Promise<MediaStream> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('This browser cannot access the microphone or camera.');
  }
  return navigator.mediaDevices.getUserMedia({
    audio: true,
    video: kind === 'video' ? { width: { ideal: 1280 }, height: { ideal: 720 } } : false,
  });
}

/** Human-readable reason a `getUserMedia` rejection happened. */
export function mediaErrorMessage(err: unknown): string {
  const name = (err as { name?: string })?.name || '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Microphone/camera permission was denied. Allow it in your browser and try again.';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return 'No microphone or camera found on this device.';
  }
  if (name === 'NotReadableError') {
    return 'The microphone or camera is already in use by another app.';
  }
  return (err as Error)?.message || 'Could not start the microphone or camera.';
}

/** Stop every track — otherwise the camera light stays on after the call. */
export function stopStream(stream: MediaStream | null): void {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    try { track.stop(); } catch { /* already stopped */ }
  }
}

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

/** Public STUN — enough for peers on the same/simple NAT, not for symmetric NAT. */
const ICE_SERVERS: RTCIceServer[] = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
];

export interface PeerHandlers {
  /** Fired when we need the other side to receive an SDP description. */
  onLocalDescription: (description: RTCSessionDescriptionInit) => void;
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

    this.pc = new RTCPeerConnectionCtor({ iceServers: ICE_SERVERS });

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
      console.warn('[webrtc] candidate rejected:', err);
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

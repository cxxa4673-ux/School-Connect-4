/**
 * Group call mesh — the logic that decides WHO dials WHOM.
 *
 * These tests exist because mesh calling fails in a very specific, very quiet
 * way: if both sides offer at the same instant (glare) neither ever answers, and
 * the call sits at "connecting…" with no error in any console. The fix is a
 * deterministic offerer, and that rule is what is pinned down here.
 *
 * A minimal fake RTCPeerConnection is installed on `window` so the real
 * `CallPeer` / `CallMesh` classes run unmodified — stubbing the classes
 * themselves would test the stub, not the code.
 */
import { beforeEach, describe, expect, it } from 'vitest';

/** Every connection this test file created, newest last. */
let created: FakeConnection[] = [];

class FakeConnection {
  onicecandidate: ((e: { candidate: unknown }) => void) | null = null;
  ontrack: ((e: { streams?: MediaStream[]; track?: MediaStreamTrack }) => void) | null = null;
  onconnectionstatechange: (() => void) | null = null;
  connectionState: RTCPeerConnectionState = 'new';
  senders: Array<{ track: MediaStreamTrack | null; replaceTrack: (t: unknown) => void }> = [];
  closed = false;

  constructor(_config?: RTCConfiguration) {
    created.push(this);
  }
  addTrack(track: MediaStreamTrack) {
    this.senders.push({ track, replaceTrack: () => undefined });
    return { track, replaceTrack: () => undefined };
  }
  getSenders() {
    return this.senders;
  }
  async createOffer() {
    return { type: 'offer', sdp: 'fake-offer' };
  }
  async createAnswer() {
    return { type: 'answer', sdp: 'fake-answer' };
  }
  async setLocalDescription(d: unknown) {
    this.localDescription = d;
  }
  async setRemoteDescription(d: unknown) {
    this.remoteDescription = d;
  }
  async addIceCandidate(c: unknown) {
    this.candidates.push(c);
  }
  close() {
    this.closed = true;
  }

  localDescription: unknown = null;
  remoteDescription: unknown = null;
  candidates: unknown[] = [];

  /** Test helper: pretend the peer's media started flowing. */
  emitTrack(stream: MediaStream) {
    this.ontrack?.({ streams: [stream] });
  }
}

class FakeSessionDescription {
  constructor(public init: unknown) {}
}
class FakeIceCandidate {
  constructor(public init: unknown) {}
}

class FakeMediaStream {
  private tracks: unknown[] = [];
  addTrack(track: unknown) {
    this.tracks.push(track);
  }
  getTracks() {
    return this.tracks as MediaStreamTrack[];
  }
}

const g = globalThis as unknown as Record<string, unknown>;
g.RTCPeerConnection = FakeConnection;
g.RTCSessionDescription = FakeSessionDescription;
g.RTCIceCandidate = FakeIceCandidate;
// CallPeer builds a MediaStream as the fallback sink for `ontrack`; neither
// jsdom nor plain node provides one, so the real classes need it stubbed to
// run unmodified.
g.MediaStream = FakeMediaStream;
// CallPeer reads the constructor off `window`.
(globalThis as unknown as { window: Record<string, unknown> }).window = {
  RTCPeerConnection: FakeConnection,
};

import { CallMesh, MAX_MESH_PARTICIPANTS } from '../webrtc';

interface Sent {
  to: string;
  kind: string;
}

function makeMesh(localUserId: string) {
  const sent: Sent[] = [];
  const streams: Array<{ userId: string; stream: MediaStream }> = [];
  const closed: string[] = [];
  const mesh = new CallMesh(localUserId, null, {
    onOutgoingSignal: (to, kind) => sent.push({ to, kind }),
    onRemoteStream: (userId, stream) => streams.push({ userId, stream }),
    onPeerClosed: (userId) => closed.push(userId),
  });
  return { mesh, sent, streams, closed };
}

const fakeStream = () => ({ id: 's' }) as unknown as MediaStream;

beforeEach(() => {
  created = [];
});

describe('deterministic offerer', () => {
  it('gives exactly one offerer per pair, on both devices', () => {
    const a = makeMesh('a');
    const b = makeMesh('b');
    // Whoever is first in sort order offers; the other must stay quiet.
    expect(a.mesh.shouldOfferTo('b')).toBe(true);
    expect(b.mesh.shouldOfferTo('a')).toBe(false);
  });

  it('never offers to itself', async () => {
    const { mesh, sent } = makeMesh('a');
    await mesh.connectTo('a');
    expect(sent).toHaveLength(0);
    expect(mesh.peerCount).toBe(0);
  });

  it('sends an offer only from the designated side', async () => {
    const offerer = makeMesh('a');
    const answerer = makeMesh('b');

    await offerer.mesh.connectTo('b');
    await answerer.mesh.connectTo('a');

    expect(offerer.sent).toContainEqual({ to: 'b', kind: 'offer' });
    // This is the glare guard: a second offer here would deadlock the pair.
    expect(answerer.sent.filter((s) => s.kind === 'offer')).toHaveLength(0);
  });
});

describe('signalling', () => {
  it('answers an incoming offer and addresses the answer to that peer', async () => {
    const { mesh, sent } = makeMesh('b');
    await mesh.handleSignal('a', 'offer', { type: 'offer', sdp: 'x' });
    expect(sent).toContainEqual({ to: 'a', kind: 'answer' });
  });

  it('applies an answer without sending anything back', async () => {
    const { mesh, sent } = makeMesh('a');
    await mesh.connectTo('b');
    sent.length = 0;
    await mesh.handleSignal('b', 'answer', { type: 'answer', sdp: 'x' });
    expect(sent).toHaveLength(0);
  });

  it('keeps one connection per peer in a group', async () => {
    const { mesh } = makeMesh('a');
    await mesh.connectTo('b');
    await mesh.connectTo('c');
    await mesh.connectTo('b'); // idempotent — a duplicate event must not fork it
    expect(mesh.peerCount).toBe(2);
  });
});

describe('group media', () => {
  it('reports one stream per connected peer', async () => {
    const { mesh, streams } = makeMesh('a');
    await mesh.connectTo('b');
    await mesh.connectTo('c');

    // Media arrives per connection, not once for the whole call.
    created[0].emitTrack(fakeStream());
    created[1].emitTrack(fakeStream());

    expect(streams.map((s) => s.userId).sort()).toEqual(['b', 'c']);
    expect(mesh.getRemoteStreams()).toHaveLength(2);
  });

  it('drops only the peer who left', async () => {
    const { mesh, closed } = makeMesh('a');
    await mesh.connectTo('b');
    await mesh.connectTo('c');
    mesh.removePeer('b');

    expect(closed).toEqual(['b']);
    expect(mesh.peerCount).toBe(1);
    // The remaining peer's connection must survive.
    expect(created[1].closed).toBe(false);
    expect(created[0].closed).toBe(true);
  });

  it('closes every connection on hangup', async () => {
    const { mesh } = makeMesh('a');
    await mesh.connectTo('b');
    await mesh.connectTo('c');
    mesh.close();
    expect(created.every((c) => c.closed)).toBe(true);
    expect(mesh.peerCount).toBe(0);
  });
});

describe('mesh limits', () => {
  it('caps the group at a size that will not melt the caller uplink', () => {
    // A school "class group" can name 45 students. O(n^2) connections at 45 is
    // ~2000 peer connections — the cap is what stops that from being attempted.
    expect(MAX_MESH_PARTICIPANTS).toBeGreaterThan(1);
    expect(MAX_MESH_PARTICIPANTS).toBeLessThanOrEqual(10);
  });
});

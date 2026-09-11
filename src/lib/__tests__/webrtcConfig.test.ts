/**
 * ICE configuration — the difference between a call that connects and one that
 * silently never carries media.
 *
 * Two peers both behind symmetric NATs (most mobile networks, many school and
 * corporate networks) cannot connect on STUN alone. Signalling still succeeds,
 * so the UI says "connected" while nothing ever arrives — indistinguishable from
 * a broken app unless you know to look for it. The fix is a TURN relay, which
 * this project cannot bundle (it costs bandwidth and money), so it must be
 * configurable without a code change.
 */
import { describe, expect, it } from 'vitest';
import { CallPeer, hasTurnServer } from '../webrtc';

describe('ICE servers', () => {
  it('reports no TURN by default', () => {
    // Packaged default is STUN only; the app must be able to SAY so, otherwise
    // "why does it work at home but not on 4G?" has no answer.
    expect(hasTurnServer()).toBe(false);
  });

  it('still constructs a peer connection on bare STUN', () => {
    class Fake {
      onicecandidate = null;
      ontrack = null;
      onconnectionstatechange = null;
      connectionState = 'new';
      addTrack() {}
      getSenders() {
        return [];
      }
      close() {}
    }
    const g = globalThis as unknown as Record<string, unknown>;
    g.RTCPeerConnection = Fake;
    g.MediaStream = class {
      addTrack() {}
      getTracks() {
        return [];
      }
    };
    (globalThis as unknown as { window: Record<string, unknown> }).window = {
      RTCPeerConnection: Fake,
    };

    const peer = new CallPeer({
      onIceCandidate: () => undefined,
      onRemoteStream: () => undefined,
    });
    expect(peer.connectionState).toBe('new');
    peer.close();
  });
});

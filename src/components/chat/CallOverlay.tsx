/**
 * The call UI: incoming ring, dialling, and the connected call (1:1 or group).
 *
 * Rendered once at app level (inside CallProvider) so a call keeps ringing no
 * matter which screen the user is on — the same reasoning that put the incoming
 * subscription in the provider rather than in the chat view.
 *
 * Everything here is presentation. It never touches the database or WebRTC
 * directly; it only calls the actions exposed by `useCalls()`.
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  Phone,
  PhoneOff,
  Mic,
  MicOff,
  Video,
  VideoOff,
  User,
  Users,
  Loader2,
} from 'lucide-react';
import { useCalls } from '../../context/CallContext';

/**
 * Circular call controls (accept / decline / mute / camera / end).
 *
 * These are NOT the rectangular Button vocabulary: a call's primary controls are
 * 48–56px discs whose shape carries the meaning (green accept, red decline/end)
 * and whose hit area must stay thumb-sized on a phone. They are therefore a marked
 * control family — `data-glyph-cell` — reviewed by
 * `src/lib/__tests__/designSystemGuard.test.ts`, exactly like the emoji cells in
 * the composer. Each one keeps an `aria-label` that states its state.
 */
const CALL_CONTROL =
  'flex items-center justify-center rounded-full transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70';
import { avatarSrc } from '../../lib/avatar';
import type { RemotePeerStream } from '../../types';
import { Button } from '../ui/Button';

/** `0:07`, `1:02`, `1:02:33` — a call can legitimately run for hours. */
function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
}

/** A short label telling the user what the call is doing right now. */
function statusLine(connected: boolean, durationSeconds: number, outgoing: boolean): string {
  if (connected) return formatDuration(durationSeconds);
  return outgoing ? 'Ringing…' : 'Connecting…';
}

/**
 * One remote participant's video.
 *
 * `srcObject` cannot be set through JSX, so it has to be bound in an effect —
 * and each tile needs its own, hence a component rather than an inline effect.
 */
const RemoteVideo: React.FC<{ stream: MediaStream; muted?: boolean }> = ({ stream, muted }) => {
  const ref = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);
  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted={muted}
      className="h-full w-full object-cover bg-[var(--ink)]"
    />
  );
};

/** One remote participant's audio. Without this a group call is silent. */
const RemoteAudio: React.FC<{ stream: MediaStream }> = ({ stream }) => {
  const ref = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    if (!ref.current) return;
    ref.current.srcObject = stream;
    // Autoplay policies can reject this; the user can still press play, and the
    // call is otherwise fully connected, so a rejection is not fatal.
    void ref.current.play().catch(() => {});
  }, [stream]);
  return <audio ref={ref} autoPlay playsInline className="hidden" />;
};

/** Local preview (always muted, or the user hears themselves echo). */
const LocalVideo: React.FC<{ stream: MediaStream }> = ({ stream }) => {
  const ref = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);
  return (
    <video ref={ref} autoPlay playsInline muted className="h-full w-full object-cover" />
  );
};

export const CallOverlay: React.FC = () => {
  const {
    activeCall,
    incomingCall,
    acceptIncoming,
    declineIncoming,
    endCall,
    toggleMute,
    toggleVideo,
    error,
  } = useCalls();

  // Escape ends the call — expected in every calling UI.
  useEffect(() => {
    if (!activeCall) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') void endCall();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeCall, endCall]);

  if (!activeCall && !incomingCall) return null;

  // -------------------------------------------------------------------------
  // Incoming ring
  // -------------------------------------------------------------------------
  if (incomingCall) {
    const isVideo = incomingCall.call.kind === 'video';
    return (
      <div
        className="fixed inset-0 z-[70] bg-[var(--bg)] backdrop-blur-sm flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-label="Incoming call"
      >
        <div className="w-full max-w-sm rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-8 text-center shadow-2xl">
          <div className="mx-auto mb-4 h-20 w-20 overflow-hidden rounded-full border-2 border-[var(--brand)] bg-[var(--surface-2)]">
            {incomingCall.peerAvatar ? (
              <img
                src={avatarSrc(incomingCall.peerAvatar)}
                alt={incomingCall.peerName || 'Caller avatar'}
                width={80}
                height={80}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <User className="h-8 w-8 text-[var(--muted)]" />
              </div>
            )}
          </div>

          <p className="text-xs font-bold uppercase tracking-wider text-[var(--brand-ink)]">
            Incoming {isVideo ? 'video' : 'audio'} call
          </p>
          <h2 className="mt-1 text-xl font-black text-[var(--ink)]">{incomingCall.peerName}</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {incomingCall.call.channelId ? 'From your conversation' : 'Direct call'}
          </p>

          <div className="mt-8 flex items-center justify-center gap-6">
            <Button variant="ghost"
              type="button"
              data-glyph-cell=""
              onClick={() => void declineIncoming()}
              className={`${CALL_CONTROL} h-14 w-14 bg-[var(--danger)] text-[var(--on-brand)] hover:bg-[var(--danger)]`}
              aria-label="Decline call" stateful>
              <PhoneOff className="h-6 w-6" aria-hidden="true" />
            </Button>
            <Button variant="ghost"
              type="button"
              data-glyph-cell=""
              onClick={() => void acceptIncoming()}
              className={`${CALL_CONTROL} h-14 w-14 bg-[var(--brand-fill)] text-[var(--on-brand)] hover:bg-[var(--brand-fill)]`}
              aria-label="Accept call" stateful>
              <Phone className="h-6 w-6" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Dialling / connected (1:1 or group)
  // -------------------------------------------------------------------------
  if (!activeCall) return null;

  const peers: RemotePeerStream[] = activeCall.remoteStreams ?? [];
  const connected = peers.length > 0;
  const isVideo = activeCall.record.kind === 'video';
  const isGroup = peers.length > 1;
  const totalPeople = peers.length + 1;

  // 1 tile → full width; 2 → side by side; 3-4 → 2x2; more → 3 columns.
  const gridCols = peers.length <= 1 ? 1 : peers.length === 2 ? 2 : peers.length <= 4 ? 2 : 3;

  return (
    <div
      className="fixed inset-0 z-[70] bg-[var(--bg)] backdrop-blur-sm flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label="Call in progress"
    >
      {/* Every remote stream needs an audio sink, or the call is silent. */}
      {peers.map((p) => (
        <RemoteAudio key={`a-${p.userId}`} stream={p.stream} />
      ))}

      <div className="relative flex-1 overflow-hidden">
        {isVideo && connected ? (
          <div
            className="grid h-full w-full gap-1 bg-[var(--ink)] p-1"
            style={{ gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))` }}
          >
            {peers.map((p) => (
              <div key={p.userId} className="relative overflow-hidden rounded-lg bg-[var(--ink)]">
                <RemoteVideo stream={p.stream} />
                <span className="absolute bottom-1 left-1 rounded bg-[var(--surface)] px-1.5 py-0.5 text-xs font-semibold text-[var(--ink)]">
                  {activeCall.participantNames?.[p.userId] ||
                    `Participant ${p.userId.slice(0, 4)}`}
                </span>
              </div>
            ))}
          </div>
        ) : isVideo && !connected ? (
          <WaitingRoom
            name={activeCall.peerName}
            avatar={activeCall.peerAvatar}
            label={statusLine(connected, activeCall.durationSeconds, activeCall.direction === 'outgoing')}
          />
        ) : (
          // Audio call: avatar tiles, one per participant.
          <div className="flex h-full w-full flex-col items-center justify-center gap-6 p-6">
            <div
              className="grid w-full max-w-2xl gap-4"
              style={{
                gridTemplateColumns: `repeat(${Math.min(totalPeople, 4)}, minmax(0, 1fr))`,
              }}
            >
              <AvatarTile name="You" avatar="" muted={activeCall.isMuted} isSelf />
              {peers.map((p) => (
                <AvatarTile
                  key={p.userId}
                  // A group of anonymous grey tiles is useless — you cannot tell
                  // who is talking. Fall back to a short id rather than nothing.
                  name={
                    activeCall.participantNames?.[p.userId] ||
                    `Participant ${p.userId.slice(0, 4)}`
                  }
                  avatar=""
                />
              ))}
              {!connected ? (
                <AvatarTile
                  name={activeCall.peerName}
                  avatar={activeCall.peerAvatar}
                  pulsing
                />
              ) : null}
            </div>
            <h2 className="text-xl font-black text-[var(--ink)]">
              {isGroup ? `Group call · ${totalPeople} people` : activeCall.peerName}
            </h2>
            <p className="text-sm text-[var(--muted)]">
              {statusLine(connected, activeCall.durationSeconds, activeCall.direction === 'outgoing')}
            </p>
          </div>
        )}

        {/* Local preview, picture-in-picture, video calls only. */}
        {isVideo && activeCall.localStream ? (
          <div className="absolute bottom-4 right-4 h-32 w-24 overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--ink)] shadow-lg">
            <LocalVideo stream={activeCall.localStream} />
          </div>
        ) : null}
      </div>

      {error ? (
        <p className="mx-auto mt-3 max-w-md rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-center text-xs text-[var(--danger-ink)]">
          {error}
        </p>
      ) : null}

      <div className="flex items-center justify-center gap-5 p-6">
        <Button variant="ghost"
          type="button"
          data-glyph-cell=""
          onClick={toggleMute}
          className={`${CALL_CONTROL} h-12 w-12 ${
            activeCall.isMuted
              ? 'bg-[var(--surface-3)] text-[var(--danger)]'
              : 'bg-[var(--surface-2)] text-[var(--ink)] hover:bg-[var(--surface-3)]'
          }`}
          aria-label={activeCall.isMuted ? 'Unmute' : 'Mute'}
          title={activeCall.isMuted ? 'Unmute' : 'Mute'} stateful>
          {activeCall.isMuted ? (
            <MicOff className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Mic className="h-5 w-5" aria-hidden="true" />
          )}
        </Button>

        {isVideo ? (
          <Button variant="ghost"
            type="button"
            data-glyph-cell=""
            onClick={toggleVideo}
            className={`${CALL_CONTROL} h-12 w-12 ${
              activeCall.isVideoOn
                ? 'bg-[var(--surface-2)] text-[var(--ink)] hover:bg-[var(--surface-3)]'
                : 'bg-[var(--surface-3)] text-[var(--danger)]'
            }`}
            aria-label={activeCall.isVideoOn ? 'Turn camera off' : 'Turn camera on'}
            title={activeCall.isVideoOn ? 'Turn camera off' : 'Turn camera on'} stateful>
            {activeCall.isVideoOn ? (
              <Video className="h-5 w-5" aria-hidden="true" />
            ) : (
              <VideoOff className="h-5 w-5" aria-hidden="true" />
            )}
          </Button>
        ) : null}

        <Button variant="ghost"
          type="button"
          data-glyph-cell=""
          onClick={() => void endCall()}
          className={`${CALL_CONTROL} h-14 w-14 bg-[var(--danger)] text-[var(--on-brand)] hover:bg-[var(--danger)]`}
          aria-label="End call" stateful>
          <PhoneOff className="h-6 w-6" aria-hidden="true" />
        </Button>
      </div>

      <p className="pb-4 text-center text-xs text-[var(--muted)]">Press Esc to hang up</p>
    </div>
  );
};

/** Big avatar + spinner, shown while a video call has no media yet. */
const WaitingRoom: React.FC<{ name: string; avatar: string; label: string }> = ({
  name,
  avatar,
  label,
}) => (
  <div className="flex h-full w-full flex-col items-center justify-center gap-4">
    <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border border-[var(--line)] bg-[var(--surface-2)]">
      {avatar ? (
        <img
          src={avatarSrc(avatar)}
          alt={name || 'Participant avatar'}
          width={96}
          height={96}
          className="h-full w-full rounded-full object-cover"
        />
      ) : (
        <User className="h-10 w-10 text-[var(--muted)]" />
      )}
    </div>
    <h2 className="text-lg font-black text-[var(--ink)]">{name}</h2>
    <div className="flex items-center gap-2 text-sm text-[var(--muted)]">
      <Loader2 className="h-4 w-4 animate-spin" />
      {label}
    </div>
  </div>
);

/** One participant's tile in an audio call. */
const AvatarTile: React.FC<{
  name: string;
  avatar: string;
  muted?: boolean;
  isSelf?: boolean;
  pulsing?: boolean;
}> = ({ name, avatar, muted, isSelf, pulsing }) => (
  <div className="flex flex-col items-center gap-2">
    <div
      className={`relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-2xl border bg-[var(--surface-2)] ${
        pulsing ? 'animate-pulse border-[var(--brand)]' : 'border-[var(--line)]'
      }`}
    >
      {avatar ? (
        <img
          src={avatarSrc(avatar)}
          alt={name || 'Participant avatar'}
          width={128}
          height={128}
          className="h-full w-full object-cover"
        />
      ) : (
        <User className="h-8 w-8 text-[var(--muted)]" />
      )}
      {muted ? (
        <span className="absolute bottom-1 right-1 rounded-full bg-[var(--surface)] p-1">
          <MicOff className="h-3 w-3 text-[var(--danger)]" />
        </span>
      ) : null}
      {isSelf ? (
        <span className="absolute bottom-1 left-1 rounded bg-[var(--surface)] px-1.5 py-0.5 text-xs font-bold text-[var(--ink-2)]">
          You
        </span>
      ) : null}
    </div>
    {name ? <span className="truncate text-xs text-[var(--ink-2)]">{name}</span> : null}
  </div>
);

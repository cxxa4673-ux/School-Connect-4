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

import React, { useEffect, useRef } from 'react';
import { Phone, PhoneOff, Mic, MicOff, Video, VideoOff, User, Loader2 } from 'lucide-react';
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
import { useIsMobilePortal } from '../layout/studentMobile/useIsMobilePortal';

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
      className="h-full w-full object-cover bg-black"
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

  // Hook must run on EVERY render — the mobile branch returns early below.
  const mobilePortal = useIsMobilePortal();

  if (!activeCall && !incomingCall) return null;

  // -------------------------------------------------------------------------
  // Incoming ring
  // -------------------------------------------------------------------------
  if (incomingCall) {
    const isVideo = incomingCall.call.kind === 'video';
    return (
      <div
        className="fixed inset-0 z-[70] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-label="Incoming call"
      >
        <div className="w-full max-w-sm rounded-3xl border border-slate-700 bg-slate-900 p-8 text-center shadow-2xl">
          <div className="mx-auto mb-4 h-20 w-20 overflow-hidden rounded-full border-2 border-indigo-500/40 bg-slate-800">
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
                <User className="h-8 w-8 text-slate-400" />
              </div>
            )}
          </div>

          <p className="text-xs font-bold uppercase tracking-wider text-indigo-400">
            Incoming {isVideo ? 'video' : 'audio'} call
          </p>
          <h2 className="mt-1 text-xl font-black text-white">{incomingCall.peerName}</h2>
          <p className="mt-1 text-sm text-slate-400">
            {incomingCall.call.channelId ? 'From your conversation' : 'Direct call'}
          </p>

          <div className="mt-8 flex items-center justify-center gap-6">
            <Button variant="ghost"
              type="button"
              data-glyph-cell=""
              onClick={() => void declineIncoming()}
              className={`${CALL_CONTROL} h-14 w-14 bg-rose-600 text-white hover:bg-rose-500`}
              aria-label="Decline call" stateful>
              <PhoneOff className="h-6 w-6" aria-hidden="true" />
            </Button>
            <Button variant="ghost"
              type="button"
              data-glyph-cell=""
              onClick={() => void acceptIncoming()}
              className={`${CALL_CONTROL} h-14 w-14 bg-emerald-600 text-white hover:bg-emerald-500`}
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

  if (mobilePortal) {
    // Phone: the supplied design (student/mobile/ConnectIDAndCall.tsx) draws the
    // connected call as one dark card — avatar, peer line, timer, and a
    // Mute / Camera / End row. The WebRTC plumbing (accept, mute, video, end)
    // and the live audio sinks below are the desktop's; this only re-skins it.
    const peerName = activeCall.peerName || (isGroup ? `Group call · ${totalPeople} people` : 'Call');
    const initials = peerName.replace(/\(.*?\)/g, '').trim().split(/\s+/).slice(0, 2).map((part: string) => part[0] || '').join('').toUpperCase() || 'SC';
    return (
      <div className="fixed inset-0 z-[70] flex items-center justify-center bg-smp-canvas p-4" role="dialog" aria-modal="true" aria-label="Call in progress">
        {peers.map((p) => (
          <RemoteAudio key={`a-${p.userId}`} stream={p.stream} />
        ))}
        <div className="w-full max-w-sm rounded-2xl bg-slate-900 p-5 text-center text-white shadow-2xl">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-smp-brand text-sm font-bold" aria-hidden="true">
            {initials}
          </div>
          <p className="mt-2 text-sm font-bold">{peerName}</p>
          <p className="mt-0.5 text-xs text-slate-400">
            {statusLine(connected, activeCall.durationSeconds, activeCall.direction === 'outgoing')}
            {connected ? ` · ${isVideo ? 'Video' : 'Audio'} connected` : ''}
          </p>
          {activeCall.error || error ? (
            <p role="alert" className="mt-2 rounded-lg bg-rose-950/60 px-2 py-1.5 text-xs text-rose-200">{activeCall.error || error}</p>
          ) : null}
          <div className={`mt-4 grid gap-2 ${isVideo ? 'grid-cols-3' : 'grid-cols-2'}`}>
            <Button
              type="button"
              variant="ghost"
              onClick={toggleMute}
              className={`smp-btn ${activeCall.isMuted ? 'smp-btn--soft' : 'bg-slate-800 text-white'}`}
              aria-label={activeCall.isMuted ? 'Unmute' : 'Mute'}
            >
              {activeCall.isMuted ? <MicOff size={13} aria-hidden="true" /> : <Mic size={13} aria-hidden="true" />}
              {activeCall.isMuted ? 'Unmute' : 'Mute'}
            </Button>
            {isVideo && (
              <Button
                type="button"
                variant="ghost"
                onClick={toggleVideo}
                className="smp-btn bg-slate-800 text-white"
                aria-label={activeCall.isVideoOn ? 'Turn camera off' : 'Turn camera on'}
              >
                {activeCall.isVideoOn ? <Video size={13} aria-hidden="true" /> : <VideoOff size={13} aria-hidden="true" />}
                Camera
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              onClick={() => void endCall()}
              className="smp-btn bg-rose-600 text-white"
              aria-label="End call"
            >
              <PhoneOff size={13} aria-hidden="true" /> End call
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/90 backdrop-blur-sm flex flex-col"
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
            className="grid h-full w-full gap-1 bg-black p-1"
            style={{ gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))` }}
          >
            {peers.map((p) => (
              <div key={p.userId} className="relative overflow-hidden rounded-lg bg-black">
                <RemoteVideo stream={p.stream} />
                <span className="absolute bottom-1 left-1 rounded bg-slate-900/80 px-1.5 py-0.5 text-xs font-semibold text-slate-100">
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
            <h2 className="text-xl font-black text-white">
              {isGroup ? `Group call · ${totalPeople} people` : activeCall.peerName}
            </h2>
            <p className="text-sm text-slate-400">
              {statusLine(connected, activeCall.durationSeconds, activeCall.direction === 'outgoing')}
            </p>
          </div>
        )}

        {/* Local preview, picture-in-picture, video calls only. */}
        {isVideo && activeCall.localStream ? (
          <div className="absolute bottom-4 right-4 h-32 w-24 overflow-hidden rounded-xl border border-slate-700 bg-black shadow-lg">
            <LocalVideo stream={activeCall.localStream} />
          </div>
        ) : null}
      </div>

      {error ? (
        <p className="mx-auto mt-3 max-w-md rounded-lg bg-rose-500/10 px-3 py-2 text-center text-xs text-rose-300">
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
              ? 'bg-slate-700 text-rose-300'
              : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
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
                ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                : 'bg-slate-700 text-rose-300'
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
          className={`${CALL_CONTROL} h-14 w-14 bg-rose-600 text-white hover:bg-rose-500`}
          aria-label="End call" stateful>
          <PhoneOff className="h-6 w-6" aria-hidden="true" />
        </Button>
      </div>

      <p className="pb-4 text-center text-xs text-slate-500">Press Esc to hang up</p>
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
    <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border border-slate-700 bg-slate-800">
      {avatar ? (
        <img
          src={avatarSrc(avatar)}
          alt={name || 'Participant avatar'}
          width={96}
          height={96}
          className="h-full w-full rounded-full object-contain"
        />
      ) : (
        <User className="h-10 w-10 text-slate-400" />
      )}
    </div>
    <h2 className="text-lg font-black text-white">{name}</h2>
    <div className="flex items-center gap-2 text-sm text-slate-400">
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
      className={`relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-2xl border bg-slate-800 ${
        pulsing ? 'animate-pulse border-indigo-500/40' : 'border-slate-700'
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
        <User className="h-8 w-8 text-slate-400" />
      )}
      {muted ? (
        <span className="absolute bottom-1 right-1 rounded-full bg-slate-900/80 p-1">
          <MicOff className="h-3 w-3 text-rose-300" />
        </span>
      ) : null}
      {isSelf ? (
        <span className="absolute bottom-1 left-1 rounded bg-slate-900/80 px-1.5 py-0.5 text-xs font-bold text-slate-300">
          You
        </span>
      ) : null}
    </div>
    {name ? <span className="truncate text-xs text-slate-300">{name}</span> : null}
  </div>
);

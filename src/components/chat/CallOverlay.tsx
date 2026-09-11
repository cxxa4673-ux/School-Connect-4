/**
 * The call UI: incoming ring, dialling, and the connected call.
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
  Loader2,
} from 'lucide-react';
import { useCalls } from '../../context/CallContext';
import { avatarSrc } from '../../lib/avatar';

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
function statusLine(
  direction: 'incoming' | 'outgoing',
  connected: boolean,
  durationSeconds: number
): string {
  if (connected) return formatDuration(durationSeconds);
  return direction === 'outgoing' ? 'Ringing…' : 'Connecting…';
}

export const CallOverlay: React.FC = () => {
  const { activeCall, incomingCall, acceptIncoming, declineIncoming, endCall, toggleMute, toggleVideo, error } =
    useCalls();

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);

  // Attach streams whenever they change. `srcObject` cannot be set through JSX,
  // so an effect is the only way to bind a MediaStream to a <video>.
  useEffect(() => {
    if (localVideoRef.current && activeCall?.localStream) {
      localVideoRef.current.srcObject = activeCall.localStream;
    }
  }, [activeCall?.localStream]);

  useEffect(() => {
    if (remoteVideoRef.current && activeCall?.remoteStream) {
      remoteVideoRef.current.srcObject = activeCall.remoteStream;
    }
  }, [activeCall?.remoteStream]);

  // Remote <audio> for audio-only calls: a video element would render a black
  // rectangle, so audio calls need a detached audio element instead.
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    if (remoteAudioRef.current && activeCall?.remoteStream) {
      remoteAudioRef.current.srcObject = activeCall.remoteStream;
      // Autoplay policies can reject this; the user can still press play, and
      // the call is otherwise fully connected, so a rejection is not fatal.
      void remoteAudioRef.current.play().catch(() => {});
    }
  }, [activeCall?.remoteStream]);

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
                alt=""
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
            <button
              type="button"
              onClick={() => void declineIncoming()}
              className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-600 text-white transition hover:bg-rose-500"
              aria-label="Decline call"
            >
              <PhoneOff className="h-6 w-6" />
            </button>
            <button
              type="button"
              onClick={() => void acceptIncoming()}
              className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white transition hover:bg-emerald-500"
              aria-label="Accept call"
            >
              <Phone className="h-6 w-6" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Dialling / connected
  // -------------------------------------------------------------------------
  if (!activeCall) return null;

  const connected = Boolean(activeCall.remoteStream);
  const isVideo = activeCall.record.kind === 'video';

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/90 backdrop-blur-sm flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label="Call in progress"
    >
      {/* Hidden audio sink — an audio-only call still has to be heard. */}
      {!isVideo && <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />}

      <div className="relative flex-1 overflow-hidden">
        {isVideo && connected ? (
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="h-full w-full object-cover bg-black"
          />
        ) : null}

        {isVideo && !connected ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-4">
            <div className="flex h-24 w-24 items-center justify-center rounded-full border border-slate-700 bg-slate-800">
              {activeCall.peerAvatar ? (
                <img
                  src={avatarSrc(activeCall.peerAvatar)}
                  alt=""
                  className="h-full w-full rounded-full object-cover"
                />
              ) : (
                <User className="h-10 w-10 text-slate-400" />
              )}
            </div>
            <div className="flex items-center gap-2 text-sm text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin" />
              {statusLine(activeCall.direction, connected, activeCall.durationSeconds)}
            </div>
          </div>
        ) : null}

        {!isVideo ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-4">
            <div className="flex h-24 w-24 items-center justify-center rounded-full border border-slate-700 bg-slate-800">
              {activeCall.peerAvatar ? (
                <img
                  src={avatarSrc(activeCall.peerAvatar)}
                  alt=""
                  className="h-full w-full rounded-full object-cover"
                />
              ) : (
                <User className="h-10 w-10 text-slate-400" />
              )}
            </div>
            <h2 className="text-xl font-black text-white">{activeCall.peerName}</h2>
            <p className="text-sm text-slate-400">
              {statusLine(activeCall.direction, connected, activeCall.durationSeconds)}
            </p>
          </div>
        ) : null}

        {/* Local preview, picture-in-picture, only for video calls. */}
        {isVideo && activeCall.localStream ? (
          <div className="absolute bottom-4 right-4 h-32 w-24 overflow-hidden rounded-xl border border-slate-700 bg-black shadow-lg">
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className="h-full w-full object-cover"
            />
          </div>
        ) : null}
      </div>

      {error ? (
        <p className="mx-auto mt-3 max-w-md rounded-lg bg-rose-500/10 px-3 py-2 text-center text-xs text-rose-300">
          {error}
        </p>
      ) : null}

      <div className="flex items-center justify-center gap-5 p-6">
        <button
          type="button"
          onClick={toggleMute}
          className={`flex h-12 w-12 items-center justify-center rounded-full transition ${
            activeCall.isMuted
              ? 'bg-slate-700 text-rose-300'
              : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
          }`}
          aria-label={activeCall.isMuted ? 'Unmute' : 'Mute'}
          title={activeCall.isMuted ? 'Unmute' : 'Mute'}
        >
          {activeCall.isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        </button>

        {isVideo ? (
          <button
            type="button"
            onClick={toggleVideo}
            className={`flex h-12 w-12 items-center justify-center rounded-full transition ${
              activeCall.isVideoOn
                ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                : 'bg-slate-700 text-rose-300'
            }`}
            aria-label={activeCall.isVideoOn ? 'Turn camera off' : 'Turn camera on'}
            title={activeCall.isVideoOn ? 'Turn camera off' : 'Turn camera on'}
          >
            {activeCall.isVideoOn ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}
          </button>
        ) : null}

        <button
          type="button"
          onClick={() => void endCall()}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-600 text-white transition hover:bg-rose-500"
          aria-label="End call"
        >
          <PhoneOff className="h-6 w-6" />
        </button>
      </div>

      <p className="pb-4 text-center text-[11px] text-slate-500">
        Press Esc to hang up
      </p>
    </div>
  );
};

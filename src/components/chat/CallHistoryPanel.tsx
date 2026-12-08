/**
 * Call history for one conversation.
 *
 * The database has recorded every call since migration 025 (status, duration,
 * who started it, why it ended) — but nothing surfaced it, so a missed call was
 * invisible unless you happened to be staring at the screen when it rang. This
 * is the missing read side of that write.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { PhoneIncoming, PhoneOutgoing, PhoneMissed, Video, X, Loader2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { fetchCallHistory } from '../../services/callService';
import { areCallsAvailable } from '../../services/callService';
import { CallRecord } from '../../types';
import { useIsMobilePortal } from '../layout/studentMobile/useIsMobilePortal';

/** `1:02`, `1:02:33`, or `42s` — a call log reads better without a leading zero. */
function duration(seconds?: number): string {
  if (!seconds && seconds !== 0) return '';
  const s = Math.max(0, Math.floor(seconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  if (m < 60) return `${m}:${String(rem).padStart(2, '0')}`;
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

/** "Today 10:34", "Yesterday 18:02", "12 Sep 09:15". */
function when(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (sameDay(d, now)) return `Today ${time}`;
  if (sameDay(d, yesterday)) return `Yesterday ${time}`;
  return `${d.toLocaleDateString([], { day: 'numeric', month: 'short' })} ${time}`;
}

export const CallHistoryPanel: React.FC<{
  channelId: string;
  channelTitle: string;
  onClose: () => void;
}> = ({ channelId, channelTitle, onClose }) => {
  const [calls, setCalls] = useState<CallRecord[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  const load = useCallback(async () => {
    if (!channelId) return;
    try {
      const rows = await fetchCallHistory(channelId);
      setCalls(rows);
    } catch {
      /**
       * `calls` starts as `null`, and `null` renders the spinner. A thrown fetch
       * therefore left the panel spinning forever with no way to tell that
       * nothing was coming.
       */
      setLoadFailed(true);
      setCalls([]);
    }
  }, [channelId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const mobilePortal = useIsMobilePortal();

  /**
   * Phone: the supplied design (student/mobile/CallHistoryDrawer.tsx) is a
   * bottom sheet over the chat list, not a centred dialog. Same rows, same
   * fetch, same "no backend" honesty — only the shell changes.
   */
  if (mobilePortal) {
    return (
      <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50" role="dialog" aria-modal="true" aria-label="Call history">
        <div className="w-full rounded-t-3xl bg-smp-card p-4 shadow-2xl">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-extrabold uppercase tracking-wider text-smp-brand">Doubt chat</p>
              <h3 className="mt-0.5 truncate text-base font-bold text-smp-ink">Call history</h3>
              <p className="truncate text-xs text-smp-ink3">{channelTitle}</p>
            </div>
            <Button variant="ghost" className="smp-iconbtn shrink-0" onClick={onClose} aria-label="Close call history">
              <X size={15} aria-hidden="true" />
            </Button>
          </div>

          <div className="mt-2 max-h-[60vh] overflow-y-auto">
            {calls === null ? (
              <div className="flex items-center justify-center gap-2 py-10 text-xs text-smp-ink3">
                <Loader2 size={14} className="animate-spin" aria-hidden="true" /> Loading…
              </div>
            ) : calls.length === 0 ? (
              <p className="py-10 text-center text-xs text-smp-ink3">
                {loadFailed
                  ? 'Call history load nahi hui — connection check karke dobara kholiye.'
                  : areCallsAvailable()
                    ? 'No calls yet in this conversation.'
                    : 'Call history needs a backend connection.'}
              </p>
            ) : (
              <ul>
                {calls.map((call) => {
                  const missed = call.status === 'missed' || call.status === 'failed';
                  const declined = call.status === 'declined';
                  const Icon = call.status === 'missed' ? PhoneMissed : call.callerName ? PhoneIncoming : PhoneOutgoing;
                  const initials = (call.callerName || 'Call').replace(/\(.*?\)/g, '').trim().split(/\s+/).slice(0, 2).map((part) => part[0] || '').join('').toUpperCase();
                  return (
                    <li key={call.id} className="flex items-center gap-2.5 border-b border-smp-line2 py-2.5 last:border-0">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-smp-brand-tint text-xs font-bold text-smp-brand">{initials}</span>
                      <div className="min-w-0 flex-1">
                        <p className={`truncate text-xs font-bold ${missed ? 'text-smp-red' : 'text-smp-ink'}`}>
                          {call.callerName || 'Call'}
                          <span className="ml-1 font-normal text-smp-ink4">{call.kind === 'video' ? 'video' : 'audio'}</span>
                        </p>
                        <p className="flex items-center gap-1 text-xs text-smp-ink3">
                          {call.kind === 'video'
                            ? <Video size={11} className={missed ? 'text-smp-red' : 'text-smp-emerald'} aria-hidden="true" />
                            : <Icon size={11} className={missed ? 'text-smp-red' : 'text-smp-emerald'} aria-hidden="true" />}
                          <span className="truncate">
                            {when(call.createdAt)}{missed ? ' · Missed' : declined ? ' · Declined' : ''}
                          </span>
                        </p>
                      </div>
                      <span className="shrink-0 text-xs text-smp-ink4">
                        {!missed && !declined ? duration(call.durationSeconds) || '—' : ''}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <p className="mt-2 text-xs leading-relaxed text-smp-ink4">
            Calls are end-to-end from this device · history kept on your account, never shared with the school.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Call history"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3">
          <div>
            <h3 className="text-sm font-black text-white">Call history</h3>
            <p className="text-xs text-slate-400">{channelTitle}</p>
          </div>
          <Button variant="ghost" onClick={onClose} aria-label="Close call history" title="Close">
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="max-h-80 overflow-y-auto px-2 py-2">
          {calls === null ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading…
            </div>
          ) : calls.length === 0 ? (
            <p className="px-3 py-10 text-center text-sm text-slate-400">
              {loadFailed
                ? 'Call history load nahi hui — connection check karke dobara kholiye.'
                : areCallsAvailable()
                  ? 'No calls yet in this conversation.'
                  : 'Call history needs a backend connection.'}
            </p>
          ) : (
            <ul className="space-y-1">
              {calls.map((call) => {
                const missed = call.status === 'missed' || call.status === 'failed';
                const declined = call.status === 'declined';
                const Icon =
                  call.status === 'missed'
                    ? PhoneMissed
                    : call.callerName
                      ? PhoneIncoming
                      : PhoneOutgoing;
                return (
                  <li
                    key={call.id}
                    className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-slate-800/60"
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                        missed
                          ? 'bg-rose-500/15 text-rose-300'
                          : declined
                            ? 'bg-slate-700 text-slate-300'
                            : 'bg-emerald-500/15 text-emerald-300'
                      }`}
                    >
                      {call.kind === 'video' ? (
                        <Video className="h-4 w-4" />
                      ) : (
                        <Icon className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-white">
                        {call.callerName || 'Call'}
                        <span className="ml-1.5 text-xs font-normal text-slate-400">
                          {call.kind === 'video' ? 'video' : 'audio'}
                        </span>
                      </p>
                      <p className="text-xs text-slate-400">
                        {when(call.createdAt)}
                        {missed ? ' · Missed' : declined ? ' · Declined' : ''}
                      </p>
                    </div>
                    {!missed && !declined ? (
                      <span className="shrink-0 text-xs text-slate-400">
                        {duration(call.durationSeconds) || '—'}
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

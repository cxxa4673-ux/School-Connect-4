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
      // `calls === null` renders the spinner: a throw left it spinning forever.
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

  return (
    <div
      className="fixed inset-0 z-[60] bg-[var(--ink)] backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Call history"
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-3">
          <div>
            <h3 className="text-sm font-black text-[var(--ink)]">Call history</h3>
            <p className="text-xs text-[var(--muted)]">{channelTitle}</p>
          </div>
          <Button variant="ghost" onClick={onClose} aria-label="Close call history" title="Close">
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="max-h-80 overflow-y-auto px-2 py-2">
          {calls === null ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-[var(--muted)]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading…
            </div>
          ) : calls.length === 0 ? (
            <p className="px-3 py-10 text-center text-sm text-[var(--muted)]">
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
                    className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-[var(--surface-2)]"
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                        missed
                          ? 'bg-[var(--danger-soft)] text-[var(--danger-ink)] border border-[var(--danger)]/40'
                          : declined
                            ? 'bg-[var(--surface-3)] text-[var(--ink-2)]'
                            : 'bg-[var(--brand-fill)] text-[var(--on-brand)]'
                      }`}
                    >
                      {call.kind === 'video' ? (
                        <Video className="h-4 w-4" />
                      ) : (
                        <Icon className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[var(--ink)]">
                        {call.callerName || 'Call'}
                        <span className="ml-1.5 text-xs font-normal text-[var(--muted)]">
                          {call.kind === 'video' ? 'video' : 'audio'}
                        </span>
                      </p>
                      <p className="text-xs text-[var(--muted)]">
                        {when(call.createdAt)}
                        {missed ? ' · Missed' : declined ? ' · Declined' : ''}
                      </p>
                    </div>
                    {!missed && !declined ? (
                      <span className="shrink-0 text-xs text-[var(--muted)]">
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

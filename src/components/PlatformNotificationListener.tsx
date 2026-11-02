import React from 'react';
import { BellRing, ChevronRight, X } from 'lucide-react';
import { Button } from './ui/Button';
import { useApp } from '../context/AppContext';
import { notificationService } from '../services/notificationService';
import { fetchMyPlatformNotifications, type PlatformNotification } from '../services/platformNotificationService';

const POLL_MS = 60_000;
const BOOTSTRAP_LOOKBACK_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_SEEN_IDS = 120;

/**
 * How far behind "now" the cursor is allowed to creep.
 *
 * The cursor used to jump to the CLIENT's `new Date()` after every empty poll.
 * Two things then vanish for good: an announcement published between the request
 * leaving and the cursor moving (a few milliseconds, but it is a race every
 * minute), and every notice whose `created_at` sits behind a client clock that
 * is even slightly fast. The id `seen` list already prevents a repeat toast, so
 * overlapping the window costs one small query and closes the gap.
 */
const CURSOR_OVERLAP_MS = 5 * 60 * 1000;

/** Move the cursor forward only — never backwards, never past the overlap. */
export function advanceCursor(current: string, candidateMs: number): string {
  const floor = Date.now() - CURSOR_OVERLAP_MS;
  const currentMs = Date.parse(current);
  const next = Math.min(Number.isFinite(candidateMs) ? candidateMs : floor, floor);
  return new Date(Number.isFinite(currentMs) ? Math.max(currentMs, next) : next).toISOString();
}

function readCursor(key: string): { since: string; seen: string[] } | null {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null') as { since?: unknown; seen?: unknown } | null;
    if (!value || typeof value.since !== 'string') return null;
    return { since: value.since, seen: Array.isArray(value.seen) ? value.seen.filter((id): id is string => typeof id === 'string') : [] };
  } catch {
    return null;
  }
}

function safeInAppPath(value: string): string | undefined {
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return undefined;
  return value;
}

export const PlatformNotificationListener: React.FC = () => {
  const { currentUser } = useApp();
  const profile = React.useMemo(
    () => ({ id: currentUser.id, email: currentUser.email, role: currentUser.role }),
    [currentUser.id, currentUser.email, currentUser.role],
  );
  const [queue, setQueue] = React.useState<PlatformNotification[]>([]);

  React.useEffect(() => {
    if (!profile.id) return;
    const key = `sc_platform_notification_cursor_${String(profile.id).replace(/[^\w-]/g, '').slice(0, 120)}`;
    const initial = readCursor(key);
    let since = initial?.since || new Date(Date.now() - BOOTSTRAP_LOOKBACK_MS).toISOString();
    let seen = new Set(initial?.seen || []);
    let firstPoll = !initial;
    let active = true;

    const poll = async () => {
      let result: Awaited<ReturnType<typeof fetchMyPlatformNotifications>>;
      try {
        result = await fetchMyPlatformNotifications(since, profile);
      } catch {
        // Polling is `void`ed by an interval: a throw here was an unhandled
        // rejection and the announcements stopped for that tick with nothing to
        // retry. Swallow it and let the next poll try again.
        return;
      }
      if (!active || !result.ok || !result.data) return;
      const notices = result.data.notifications;
      if (!notices.length) {
        firstPoll = false;
        since = advanceCursor(since, Date.now() - CURSOR_OVERLAP_MS);
        try {
          localStorage.setItem(key, JSON.stringify({ since, seen: [...seen] }));
        } catch {
          /* Browser storage may be disabled; the next poll can still deliver. */
        }
        return;
      }

      // A first-time device gets only the latest still-active announcement;
      // regular polling receives every newly published notice in order.
      const unseen = notices.filter((notice) => !seen.has(notice.id));
      const deliver = firstPoll ? unseen.slice(-1) : unseen;
      firstPoll = false;
      deliver.forEach((notice) => {
        const url = safeInAppPath(notice.click_url);
        notificationService.show('platform_announcement', notice.title, {
          body: notice.body,
          tag: `platform-notice-${notice.id}`,
          ...(url ? { url } : {}),
        });
        setQueue((previous) => [...previous, notice]);
        seen.add(notice.id);
      });

      const latestTime = notices.reduce((latest, notice) => {
        const time = Date.parse(notice.created_at);
        return Number.isFinite(time) ? Math.max(latest, time) : latest;
      }, Date.parse(since) || 0);
      if (latestTime > 0) since = advanceCursor(since, latestTime);
      const allIds = [...seen];
      if (allIds.length > MAX_SEEN_IDS) seen = new Set(allIds.slice(-MAX_SEEN_IDS));
      try {
        localStorage.setItem(key, JSON.stringify({ since, seen: [...seen] }));
      } catch {
        /* Browser storage may be disabled; the next poll can still deliver. */
      }
    };

    void poll().catch(() => { /* never an unhandled rejection from a timer */ });
    const timer = window.setInterval(() => { void poll().catch(() => {}); }, POLL_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [profile]);

  const current = queue[0];
  if (!current) return null;
  const url = safeInAppPath(current.click_url);
  return (
    <div className="fixed bottom-4 right-4 z-[100] w-[min(24rem,calc(100vw-2rem))]" aria-live="polite" aria-atomic="true">
      <section className="overflow-hidden rounded-2xl border border-amber-300/25 bg-slate-950/95 shadow-2xl shadow-black/50 backdrop-blur-xl" role="status" data-testid="platform-notification-toast">
        <div className="h-1 bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400" />
        <div className="flex items-start gap-3 p-4">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-amber-300/15 bg-amber-300/10 text-amber-200"><BellRing className="h-4 w-4" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-amber-300">School-Connect update</p>
            <h2 className="mt-1 break-words text-sm font-bold text-slate-100">{current.title}</h2>
            <p className="mt-1 break-words text-xs leading-5 text-slate-300">{current.body}</p>
            {url && <a href={url} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 hover:text-cyan-200">Open update<ChevronRight className="h-3.5 w-3.5" /></a>}
          </div>
          <Button
            variant="ghost"
            size="cell"
            data-glyph-cell="true"
            onClick={() => setQueue((previous) => previous.slice(1))}
            aria-label="Dismiss notification"
            className="h-7 w-7 shrink-0 rounded-lg text-slate-500 transition hover:bg-slate-800 hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </section>
    </div>
  );
};

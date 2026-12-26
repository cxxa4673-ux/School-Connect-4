/**
 * What the phone's bell counts. Nothing is invented: each entry is a list the
 * account already carries (unread chats, pending requests, due cards), and each
 * one opens the screen where it can be dealt with.
 *
 * An entry's id contains the number it reports, so "Mark all read" hides what
 * was seen and a new message brings the entry back.
 */
import React from 'react';
import { useApp, type AppView } from '../../context/AppContext';
import { useStudyOptional } from '../../context/StudyContext';
import { filterScopedChannels } from '../../lib/userScope';

export type MobileAlertCat = 'Tests' | 'Doubts' | 'Campus' | 'Study';

export interface MobileAlert {
  id: string;
  cat: MobileAlertCat;
  title: string;
  body: string;
  view: AppView;
  channelId?: string;
}

type App = ReturnType<typeof useApp>;

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

export function buildMobileAlerts(
  app: Partial<App>,
  study: { dueCount?: number; incomingRequests?: unknown[] } | null,
  now = Date.now(),
): MobileAlert[] {
  const user = app.currentUser;
  if (!user) return [];
  const out: MobileAlert[] = [];
  // Same scope as the chat screen: only conversations this account is part of.
  const channels = filterScopedChannels(app.channels || [], user);

  channels
    .filter((channel) => (channel.unreadCount || 0) > 0)
    .forEach((channel) =>
      out.push({
        id: `chat:${channel.id}:${channel.unreadCount}`,
        cat: 'Doubts',
        title: channel.title,
        body: `${plural(channel.unreadCount, 'new message')}${channel.lastMessage ? ` · ${channel.lastMessage}` : ''}`,
        view: 'doubt-chat',
        channelId: channel.id,
      }),
    );

  if (user.role === 'teacher') {
    const open = channels.filter((channel) => channel.isDoubtChannel && !channel.isResolved).length;
    if (open) out.push({ id: `doubts:${open}`, cat: 'Doubts', title: plural(open, 'open doubt'), body: 'Waiting for an answer', view: 'doubt-chat' });
  }

  if (user.role === 'student') {
    const parents = (user.incomingChildRequests || []).filter((request) => (request.status || 'pending') === 'pending');
    parents.forEach((request) =>
      out.push({ id: `parent:${request.id}`, cat: 'Campus', title: 'Parent link request', body: `${request.parentName || 'A parent'} asked to link with you`, view: 'dashboard' }),
    );
    const friends = study?.incomingRequests?.length || 0;
    if (friends) out.push({ id: `friends:${friends}`, cat: 'Study', title: plural(friends, 'friend request'), body: 'Accept or decline', view: 'friends' });
    const due = study?.dueCount || 0;
    if (due) out.push({ id: `cards:${due}`, cat: 'Study', title: `${plural(due, 'flashcard')} due`, body: 'Revise them today', view: 'mind-map-flashcards' });
    (app.tests || []).forEach((test) => {
      const at = test.scheduledAt ? Date.parse(test.scheduledAt) : NaN;
      if (!(at > now && at - now < 3 * 86_400_000)) return;
      out.push({ id: `test:${test.id}`, cat: 'Tests', title: test.title, body: `Starts ${new Date(at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}`, view: 'test-series' });
    });
  }

  if (user.role === 'institution_admin') {
    const waiting = (app.institution?.joinRequests || []).filter((request) => request.status === 'pending').length;
    if (waiting) out.push({ id: `join:${waiting}`, cat: 'Campus', title: plural(waiting, 'join request'), body: 'Students waiting to join', view: 'institution-join-requests' });
  }
  return out;
}

const seenKey = (userId: string) => `sc_mobile_alerts_seen_${userId}`;
const SEEN_EVENT = 'sc:mobile-alerts-seen';

const readSeen = (userId?: string): Set<string> => {
  if (!userId) return new Set();
  try {
    const saved = JSON.parse(window.localStorage.getItem(seenKey(userId)) || '[]');
    return new Set(Array.isArray(saved) ? saved.map(String) : []);
  } catch {
    return new Set();
  }
};

export function useMobileAlerts() {
  const app = useApp();
  const study = useStudyOptional();
  const userId = app.currentUser?.id;
  const [seen, setSeen] = React.useState(() => readSeen(userId));

  React.useEffect(() => {
    const sync = () => setSeen(readSeen(userId));
    sync();
    window.addEventListener(SEEN_EVENT, sync);
    return () => window.removeEventListener(SEEN_EVENT, sync);
  }, [userId]);

  const alerts = buildMobileAlerts(app, study);
  const unread = alerts.filter((alert) => !seen.has(alert.id));
  const markRead = (ids: string[]) => {
    if (!userId) return;
    // Only what is still listed is worth remembering, so the key cannot grow.
    const live = new Set(alerts.map((alert) => alert.id));
    const next = [...new Set([...seen, ...ids])].filter((id) => live.has(id));
    try {
      window.localStorage.setItem(seenKey(userId), JSON.stringify(next));
    } catch {
      // Private mode or a full disk: the list still works, it just is not remembered.
    }
    window.dispatchEvent(new Event(SEEN_EVENT));
    setSeen(new Set(next));
  };
  return { alerts, unread, seen, markRead };
}

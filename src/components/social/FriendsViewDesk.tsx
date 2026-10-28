import React, { useMemo, useState } from 'react';
import { useStudy } from '../../context/StudyContext';
import { useApp } from '../../context/AppContext';
import { CLASSMATE_DIRECTORY } from '../../data/mockData';
import { isDemoUser } from '../../lib/userScope';
import { isDevPanelEnabled } from '../../lib/devPanel';
import { computeStreak, formatMinutes, timeAgo } from '../../lib/studyKit';
import { copyText } from '../../lib/clipboard';
import { forViewer, userFacingMessage } from '../../lib/userFacingError';
import {
  UserPlus,
  Users,
  MessageCircle,
  Trash2,
  Search,
  Check,
  X,
  Loader2,
  Flame,
  Swords,
  ClipboardList,
  UserCheck,
  Sparkles,
} from 'lucide-react';

/**
 * Friends — a real social graph, not just a chat list.
 *
 * The old "friends system" was `AddClassmateModal`: type an ID, get a channel.
 * There was no list, no request protocol, no way to remove someone, and nothing
 * connected to study data. This view adds requests (send / accept / decline, with
 * a mirrored row so the other side really sees them in Supabase mode), a
 * directory-backed search, per-friend actions (message, 7-day study pact) and a
 * leaderboard built from logged study minutes.
 */


type Tab = 'friends' | 'requests' | 'find';

const Avatar: React.FC<{ src?: string; name: string; size?: number }> = ({ src, name, size = 40 }) => (
  <span
    className={`avatar av-${(name || '?').charCodeAt(0) % 6} shrink-0 overflow-hidden`}
    style={{ width: size, height: size, fontSize: size / 2.6 }}
  >
    {src ? (
      <img src={src} alt={name} className="w-full h-full object-cover" />
    ) : (
      name.slice(0, 1).toUpperCase()
    )}
  </span>
);

export const FriendsView: React.FC = () => {
  const {
    friends,
    incomingRequests,
    outgoingRequests,
    sendFriendRequest,
    acceptFriendRequest,
    declineFriendRequest,
    removeFriend,
    messageFriend,
    allSessions,
    friendRows,
  } = useStudy();
  const { currentUser, sendMessage, channels, setCurrentView, openDirectChat } = useApp();

  const [tab, setTab] = useState<Tab>('friends');
  const [query, setQuery] = useState('');
  const [idInput, setIdInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const myMinutesThisWeek = useMemo(() => {
    const cut = Date.now() - 7 * 86_400_000;
    return allSessions
      .filter((s) => new Date(`${s.day}T23:59:59`).getTime() >= cut)
      .reduce((sum, s) => sum + s.minutes, 0);
  }, [allSessions]);

  const myStreak = useMemo(() => computeStreak(allSessions), [allSessions]);

  const filteredFriends = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return friends;
    return friends.filter(
      (f) =>
        f.friendName.toLowerCase().includes(q) ||
        f.friendSchoolConnectId.toLowerCase().includes(q) ||
        (f.friendRole || '').includes(q)
    );
  }, [friends, query]);

  const suggestions = useMemo(() => {
    // Gated at the computation, not only at the render site: a real account never
    // even filters the seeded directory, so the fixtures cannot leak through a
    // second render path added later. Real users search profiles by ID instead.
    if (!isDemoUser(currentUser)) return [];
    const q = query.trim().toLowerCase();
    const known = new Set(friendRows.map((r) => r.friendSchoolConnectId));
    return CLASSMATE_DIRECTORY.filter(
      (cm) =>
        !known.has(cm.schoolConnectId) &&
        (!q || cm.name.toLowerCase().includes(q) || cm.schoolConnectId.toLowerCase().includes(q) || cm.batchName.toLowerCase().includes(q))
    );
  }, [friendRows, query, currentUser]);

  // Directory status is seeded demo flavour; only show it for demo accounts so a
  // real user is never told a stranger is "Online".
  const isDemoAccount = isDemoUser(currentUser);
  const directoryFor = (scId: string) =>
    isDemoAccount ? CLASSMATE_DIRECTORY.find((cm) => cm.schoolConnectId === scId) : undefined;

  const submitRequest = async () => {
    if (busy) return; // one lookup at a time, or two clicks make two rows
    setBusy(true);
    try {
      const res = await sendFriendRequest(idInput, nameInput);
      setFeedback({ kind: res.ok ? 'ok' : 'err', text: res.message });
      if (res.ok) {
        setIdInput('');
        setNameInput('');
      }
    } catch (err) {
      // `{feedback.text}` renders raw, and a thrown lookup error can carry the
      // backend's own wording (credentials, table names, RLS denials).
      const rawWhy = String((err as Error)?.message || 'unexpected error');
      setFeedback({
        kind: 'err',
        text: forViewer(
          `Could not check that ID: ${rawWhy}`,
          `Could not check that ID: ${userFacingMessage(rawWhy, 'unexpected error')}`
        ),
      });
    } finally {
      setBusy(false);
    }
  };

  const startPact = async (rowId: string) => {
    let channelId: string | null = null;
    try {
      channelId = await messageFriend(rowId);
    } catch {
      channelId = null;
    }
    const row = friendRows.find((r) => r.id === rowId);
    if (!channelId || !row) {
      setFeedback({ kind: 'err', text: 'Could not open the chat channel for this friend. Try Message first.' });
      return;
    }
    // The weekday has to come FROM the date. A fixed Mon…Sun list starting at
    // today sent friends a plan that said "Mon 29/10" when 29/10 was a Thursday,
    // and adding 86 400 000 ms per day also drifts across a DST change.
    const plan = Array.from({ length: 7 }, (_, i) => {
      const dt = new Date();
      dt.setDate(dt.getDate() + i);
      const weekday = dt.toLocaleDateString('en-GB', { weekday: 'short' });
      return `${weekday} ${dt.getDate()}/${dt.getMonth() + 1}: 45 min`;
    }).join(' • ');
    sendMessage(
      channelId,
      `🤝 7-day study pact with ${currentUser.name?.split(' ')[0] || 'me'} — 45 focused minutes a day, logged here when done.\n${plan}\nReply "in" to accept and we both check in daily.`,
      undefined,
      { isDoubt: false }
    );
    setCurrentView('doubt-chat');
  };

  const tiles = [
    { label: 'Friends', value: friends.length, icon: Users },
    { label: 'Pending requests', value: incomingRequests.length + outgoingRequests.length, icon: UserCheck },
    { label: 'Your week', value: formatMinutes(myMinutesThisWeek), icon: Flame },
    { label: 'Your streak', value: `${myStreak}d`, icon: Sparkles },
  ];

  return (
    <div className="max-w-[1300px] mx-auto w-full pb-12">
      <section className="page-head">
        <div className="page-head-text">
          <p className="eyebrow">
            Friends · your ID{' '}
            <span className="font-mono">{currentUser.schoolConnectId || '—'}</span>
          </p>
          <h1 className="page-title">Study partners, requests and pacts</h1>
          <p className="lede">
            Share your School-Connect ID to get added. Requests, chats and the weekly leaderboard
            all read the same account data — no separate social profile to maintain.
          </p>
        </div>
        <div className="page-head-actions">
          <button type="button" className="btn btn-primary" onClick={() => setTab('find')}>
            <UserPlus className="ic" aria-hidden="true" /> Add friend
          </button>
        </div>
      </section>

      <section className="grid grid-cols-2 md:grid-cols-4 gap-3" aria-label="Friends at a glance">
        {tiles.map((t) => {
          const Icon = t.icon;
          return (
            <div key={t.label} className="card-desk" style={{ padding: '.9rem 1rem' }}>
              <div className="flex items-center justify-between gap-2">
                <p className="card-eyebrow mb-0">{t.label}</p>
                <Icon className="ic" aria-hidden="true" style={{ color: 'var(--brand-ink)' }} />
              </div>
              <p className="class-avg-value mt-1" style={{ fontSize: '1.55rem' }}>{t.value}</p>
            </div>
          );
        })}
      </section>

      {feedback && (
        <div
          className={feedback.kind === 'ok' ? 'form-success flex items-center justify-between' : 'form-warn flex items-center justify-between'}
          role="status"
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            className="btn btn-quiet btn-sm"
            aria-label="Dismiss notification"
            onClick={() => setFeedback(null)}
          >
            <X className="ic" aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="seg" aria-label="Friends sections">
        {(
          [
            { id: 'friends', label: `Friends (${friends.length})`, icon: Users },
            {
              id: 'requests',
              label: `Requests (${incomingRequests.length + outgoingRequests.length})`,
              icon: ClipboardList,
            },
            { id: 'find', label: 'Find & add', icon: UserPlus },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              className="seg-btn"
              aria-pressed={tab === t.id}
              onClick={() => setTab(t.id)}
            >
              <Icon className="ic" aria-hidden="true" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ---------------- FRIENDS ---------------- */}
      {tab === 'friends' && (
        <div>
          <section className="card-desk">
            <div className="toolbar">
              <div className="toolbar-field toolbar-grow">
                <label className="toolbar-label" htmlFor="friend-search">
                  Search friends
                </label>
                <input
                  id="friend-search"
                  className="form-control"
                  placeholder="Search friends by name or ID…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
            </div>
          </section>

          {filteredFriends.length === 0 ? (
            <section className="card-desk text-center">
              <Users
                className="mx-auto mb-2"
                style={{ width: 30, height: 30, color: 'var(--line-2)' }}
                aria-hidden="true"
              />
              <p className="card-title">
                {friends.length === 0 ? 'No friends yet' : 'Nobody matches that search'}
              </p>
              <p className="gb-note" style={{ maxWidth: '46ch', margin: '0 auto' }}>
                {friends.length === 0
                  ? 'Add a classmate by their School-Connect ID, or pick a suggestion under Find & add.'
                  : 'Try a different name or ID.'}
              </p>
              {friends.length === 0 && (
                <button type="button" className="btn btn-primary mt-3" onClick={() => setTab('find')}>
                  <UserPlus className="ic" aria-hidden="true" /> Add your first friend
                </button>
              )}
            </section>
          ) : (
            <div className="grid md:grid-cols-2 gap-3">
              {filteredFriends.map((f) => {
                const directory = directoryFor(f.friendSchoolConnectId);
                const channel = f.channelId ? channels.find((c) => c.id === f.channelId) : undefined;
                return (
                  <section key={f.id} className="card-desk">
                    <div className="flex items-start gap-3">
                      <Avatar src={f.friendAvatar} name={f.friendName} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="class-title mb-0 truncate">{f.friendName}</p>
                          <span className="chip chip-quiet">
                            {f.friendRole?.replace('_', ' ') || 'student'}
                          </span>
                        </div>
                        <p className="gb-note mb-0 font-mono mt-0.5">{f.friendSchoolConnectId}</p>
                        <p className="gb-note mb-0 mt-1 line-clamp-2">
                          {isDemoAccount && directory
                            ? `${directory.standardClass} • ${directory.bio}`
                            : f.since
                              ? `Friends since ${new Date(f.since).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`
                              : 'Friend'}
                        </p>
                      </div>
                      {isDemoAccount && directory?.status && (
                        <span className="chip chip-emerald shrink-0">{directory.status}</span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-1 mt-3" style={{ borderTop: '1px solid var(--line-soft)', paddingTop: '.75rem' }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm flex-1"
                        onClick={() => messageFriend(f.id)}
                      >
                        <MessageCircle className="ic" aria-hidden="true" />
                        {channel ? 'Open chat' : 'Message'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm flex-1"
                        onClick={() => startPact(f.id)}
                        title="Send a 7-day study pact into the chat"
                      >
                        <Swords className="ic" aria-hidden="true" /> Study pact
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-text btn-sm"
                        aria-label={`Remove ${f.friendName}`}
                        title="Remove friend"
                        onClick={() => removeFriend(f.id)}
                      >
                        <Trash2 className="ic" aria-hidden="true" />
                      </button>
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ---------------- REQUESTS ---------------- */}
      {tab === 'requests' && (
        <div className="grid md:grid-cols-2 gap-4">
          <section className="card-desk">
            <header className="card-desk-head">
              <h2 className="card-title mb-0">Incoming</h2>
              <span className="chip chip-quiet">{incomingRequests.length}</span>
            </header>
            {incomingRequests.length === 0 ? (
              <p className="gb-note mb-0">
                Nobody is waiting on you. Share your ID:{' '}
                <span className="font-mono">{currentUser.schoolConnectId}</span>
              </p>
            ) : (
              <ul className="space-y-2" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                {incomingRequests.map((r) => (
                  <li key={r.id} className="inset-panel flex items-center gap-3 p-3">
                    <Avatar src={r.friendAvatar} name={r.friendName} size={36} />
                    <div className="min-w-0 flex-1">
                      <p className="mb-0" style={{ fontWeight: 600 }}>{r.friendName}</p>
                      <p className="gb-note mb-0">
                        {r.friendSchoolConnectId} • {timeAgo(r.requestedAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      aria-label={`Accept friend request from ${r.friendName}`}
                      title="Accept"
                      onClick={() => {
                        acceptFriendRequest(r.id);
                        setFeedback({ kind: 'ok', text: `You and ${r.friendName} are now friends.` });
                      }}
                    >
                      <Check className="ic" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="btn btn-quiet btn-sm"
                      aria-label={`Decline friend request from ${r.friendName}`}
                      title="Decline"
                      onClick={() => declineFriendRequest(r.id)}
                    >
                      <X className="ic" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card-desk">
            <header className="card-desk-head">
              <h2 className="card-title mb-0">Sent</h2>
              <span className="chip chip-quiet">{outgoingRequests.length}</span>
            </header>
            {outgoingRequests.length === 0 ? (
              <p className="gb-note mb-0">No pending requests.</p>
            ) : (
              <ul className="space-y-2" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                {outgoingRequests.map((r) => (
                  <li key={r.id} className="inset-panel flex items-center gap-3 p-3">
                    <Avatar src={r.friendAvatar} name={r.friendName} size={36} />
                    <div className="min-w-0 flex-1">
                      <p className="mb-0" style={{ fontWeight: 600 }}>{r.friendName}</p>
                      <p className="gb-note mb-0">waiting • sent {timeAgo(r.requestedAt)}</p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-quiet btn-sm"
                      aria-label={`Cancel friend request to ${r.friendName}`}
                      title="Cancel request"
                      onClick={() => removeFriend(r.id)}
                    >
                      <X className="ic" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* ---------------- FIND ---------------- */}
      {tab === 'find' && (
        <div className="grid md:grid-cols-2 gap-4">
          <section className="card-desk">
            <h2 className="card-title flex items-center gap-2">
              <UserPlus className="ic" aria-hidden="true" /> Add by School-Connect ID
            </h2>
            <p className="gb-note">
              Format <span className="font-mono">SC-STU-1234</span>. The ID is checked against real
              accounts, and your request lands in their inbox.
            </p>
            <div className="toolbar-field">
              <label className="toolbar-label" htmlFor="friend-id">
                School-Connect ID
              </label>
              <input
                id="friend-id"
                className="form-control uppercase font-mono"
                placeholder="SC-STU-XXXX"
                value={idInput}
                onChange={(e) => setIdInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !busy) void submitRequest();
                }}
              />
            </div>
            <div className="toolbar-field mt-2">
              <label className="toolbar-label" htmlFor="friend-name">
                Their name (optional)
              </label>
              <input
                id="friend-name"
                className="form-control"
                placeholder="Their name (optional)"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
              />
            </div>
            <button
              type="button"
              className="btn btn-primary w-full mt-3"
              onClick={() => void submitRequest()}
              disabled={busy || !idInput.trim()}
            >
              {busy ? (
                <Loader2 className="ic animate-spin" aria-hidden="true" />
              ) : (
                <UserPlus className="ic" aria-hidden="true" />
              )}
              {busy ? 'Checking…' : 'Send request'}
            </button>

            <div className="inset-panel p-3 mt-4">
              <p className="card-eyebrow mb-1">Your ID to share</p>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono" style={{ color: 'var(--brand-ink)' }}>
                  {currentUser.schoolConnectId || 'not set'}
                </span>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={async () => {
                    const ok = await copyText(currentUser.schoolConnectId || '');
                    setFeedback(
                      ok
                        ? { kind: 'ok', text: 'ID copied.' }
                        : {
                            kind: 'err',
                            text: 'Clipboard blocked — long-press the ID to copy it manually.',
                          },
                    );
                  }}
                >
                  Copy
                </button>
              </div>
            </div>
          </section>

          {isDemoAccount ? (
            <section className="card-desk">
              <h2 className="card-title">
                {isDevPanelEnabled()
                  ? 'Class directory suggestions (demo)'
                  : 'Class directory suggestions'}
              </h2>
              <p className="gb-note">
                {isDevPanelEnabled()
                  ? 'Seeded for the demo batch so the flow is testable without a second account. Real accounts search the profiles table by ID instead.'
                  : 'A few classmates from your batch, so you can start a conversation right away.'}
              </p>
              <input
                className="form-control mb-3"
                placeholder="Search name, ID or batch…"
                aria-label="Search the class directory"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
                {suggestions.length === 0 && (
                  <p className="gb-note mb-0">
                    {isDevPanelEnabled()
                      ? 'Everyone in the demo directory is already added.'
                      : 'You have already added everyone from your batch.'}
                  </p>
                )}
                {suggestions.map((cm) => (
                  <div key={cm.id} className="inset-panel flex items-center gap-3 p-3">
                    <Avatar src={cm.avatar} name={cm.name} size={36} />
                    <div className="min-w-0 flex-1">
                      <p className="mb-0" style={{ fontWeight: 600 }}>{cm.name}</p>
                      <p className="gb-note mb-0 truncate">
                        {cm.schoolConnectId} • {cm.batchName}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={async () => {
                        try {
                          const res = await sendFriendRequest(cm.schoolConnectId, cm.name);
                          setFeedback({ kind: res.ok ? 'ok' : 'err', text: res.message });
                        } catch {
                          setFeedback({
                            kind: 'err',
                            text: 'The directory lookup failed. Try again in a moment.',
                          });
                        }
                      }}
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      disabled={busy}
                      onClick={async () => {
                        // This used to blank the active channel (`setActiveChannelId('')`)
                        // and jump to an empty chat list — a button that looked like
                        // "message this person" and did the opposite. openDirectChat
                        // reuses an existing conversation or opens a real one with
                        // this person's School-Connect ID, and says so if the ID
                        // cannot be resolved.
                        setBusy(true);
                        try {
                          const res = await openDirectChat(cm.schoolConnectId, cm.name);
                          setFeedback({ kind: res.ok ? 'ok' : 'err', text: res.message });
                        } catch {
                          setFeedback({
                            kind: 'err',
                            text: 'Could not open that chat. Try again in a moment.',
                          });
                        } finally {
                          setBusy(false);
                        }
                      }}
                      title={`Open a chat with ${cm.name}`}
                    >
                      Chat
                    </button>
                  </div>
                ))}
              </div>
            </section>
          ) : (
            <section className="card-desk">
              <h2 className="card-title">Find classmates</h2>
              <p className="gb-note mb-0">
                There is no public directory — ask your classmate for the School-Connect ID on
                their profile and add them with the form.
              </p>
            </section>
          )}
        </div>
      )}
    </div>
  );
};

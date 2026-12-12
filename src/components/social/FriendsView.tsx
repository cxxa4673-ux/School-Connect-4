import React, { useMemo, useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { roleToMobileTone, MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileKpi, MobileKpiGrid, MobilePillStrip, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
import { formatAppDate } from '../../lib/appDate';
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
import { Button } from '../ui/Button';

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

const card = 'bg-slate-800/70 border border-slate-700/60 rounded-2xl p-5 backdrop-blur';
const inputCls =
  'bg-slate-900/60 border border-slate-700 rounded-lg px-3 py-2.5 text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500';

type Tab = 'friends' | 'requests' | 'find';

const roleTint: Record<string, string> = {
  student: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  parent: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  teacher: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  institution_admin: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
};

const Avatar: React.FC<{ src?: string; name: string; size?: number }> = ({ src, name, size = 40 }) => (
  <div
    className="rounded-full overflow-hidden bg-slate-700 border border-slate-600 shrink-0 flex items-center justify-center font-black text-white"
    style={{ width: size, height: size, fontSize: size / 2.6 }}
  >
    {src ? <img src={src} alt={name} className="w-full h-full object-cover" /> : name.slice(0, 1).toUpperCase()}
  </div>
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
  const isMobileViewport = useIsMobileViewport();
  const tone = roleToMobileTone(currentUser?.role);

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
    { label: 'Friends', value: friends.length, icon: Users, tone: 'text-cyan-300' },
    { label: 'Pending requests', value: incomingRequests.length + outgoingRequests.length, icon: UserCheck, tone: 'text-amber-300' },
    { label: 'Your week', value: formatMinutes(myMinutesThisWeek), icon: Flame, tone: 'text-emerald-300' },
    { label: 'Your streak', value: `${myStreak}d`, icon: Sparkles, tone: 'text-purple-300' },
  ];

  return (<>
    {isMobileViewport && (
      <MobileShell tone={tone}>
        <MobileSectionTitle tone={tone}>Study partners, requests and pacts</MobileSectionTitle>
        <p className={`sc-text-10 ${MOBILE_TONES[tone].muted}`}>Your ID: {currentUser.schoolConnectId || '—'}</p>
        <MobileKpiGrid cols={2}>
          {tiles.map((t) => <MobileKpi key={t.label} tone={tone} label={t.label} value={String(t.value)} />)}
        </MobileKpiGrid>
        <MobilePillStrip items={[{ id: 'friends', label: `Friends (${friends.length})`, active: tab === 'friends' }, { id: 'requests', label: `Requests (${incomingRequests.length + outgoingRequests.length})`, active: tab === 'requests' }, { id: 'find', label: 'Find & add', active: tab === 'find' }]} onSelect={(id) => setTab(id as Tab)} />
        {feedback && <p className={`sc-text-11 ${feedback.kind === 'ok' ? 'text-emerald-500' : 'text-rose-500'}`} role="status">{feedback.text}</p>}
        {tab === 'friends' && (
          <>
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search friends" aria-label="Search friends" className="w-full rounded-xl border border-slate-200 bg-transparent px-3 py-2 sc-text-11 dark:border-slate-700" />
            {filteredFriends.length === 0 ? (
              <MobileCard tone={tone}><p className="sc-text-11">No friends yet. Add your first study partner.</p><MobileButton tone={tone} variant="solid" onClick={() => setTab('find')}>Add friend</MobileButton></MobileCard>
            ) : filteredFriends.map((f) => (
              <MobileRowCard key={f.id} tone={tone} title={f.friendName} sub={`${f.friendSchoolConnectId} · ${f.friendRole?.replace('_', ' ') || 'student'}${f.since ? ` · since ${f.since}` : ''}`} right={
                <span className="flex gap-1">
                  <MobileButton tone={tone} variant="ghost" onClick={() => void messageFriend(f.id)}>Chat</MobileButton>
                  <MobileButton tone={tone} variant="ghost" onClick={() => void startPact(f.id)}>Pact</MobileButton>
                  <MobileButton tone={tone} variant="ghost" onClick={() => void removeFriend(f.id)}>Remove</MobileButton>
                </span>
              } />
            ))}
          </>
        )}
        {tab === 'requests' && (
          <>
            {incomingRequests.length === 0 && outgoingRequests.length === 0 && <MobileCard tone={tone}><p className="sc-text-11">No pending requests right now.</p></MobileCard>}
            {incomingRequests.map((r) => (
              <MobileRowCard key={r.id} tone={tone} title={r.friendName || 'Request'} sub={r.friendSchoolConnectId || ''} right={
                <span className="flex gap-1">
                  <MobileButton tone={tone} variant="solid" onClick={() => void acceptFriendRequest(r.id)}>Accept</MobileButton>
                  <MobileButton tone={tone} variant="ghost" onClick={() => void declineFriendRequest(r.id)}>Decline</MobileButton>
                </span>
              } />
            ))}
            {outgoingRequests.map((r) => (
              <MobileRowCard key={r.id} tone={tone} title={r.friendName || 'Sent'} sub={r.friendSchoolConnectId || ''} right={<MobileBadge tone={tone}>Pending</MobileBadge>} />
            ))}
          </>
        )}
        {tab === 'find' && (
          <MobileCard tone={tone} className="space-y-2">
            <p className="text-sm font-bold">Add by School-Connect ID</p>
            <input placeholder="SC-STU-XXXX" value={idInput} onChange={(e) => setIdInput(e.target.value.toUpperCase())} onKeyDown={(e) => { if (e.key === 'Enter' && !busy) void submitRequest(); }} className="w-full rounded-xl border border-slate-200 bg-transparent px-3 py-2 sc-text-11 dark:border-slate-700" />
            <input placeholder="Their name (optional)" value={nameInput} onChange={(e) => setNameInput(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-transparent px-3 py-2 sc-text-11 dark:border-slate-700" />
            <MobileButton tone={tone} variant="solid" onClick={() => void submitRequest()} disabled={busy || !idInput.trim()}>Send friend request</MobileButton>
          </MobileCard>
        )}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <div className="space-y-5 max-w-[1300px] mx-auto pb-12">
      <div className="nested-hero p-5 rounded-xl bg-gradient-to-r from-cyan-950/60 via-slate-900 to-slate-900 border border-cyan-500/30 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-200 border border-cyan-500/30">
              Friends
            </span>
            <span className="text-xs text-slate-400 font-mono">Your ID: {currentUser.schoolConnectId || '—'}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white mt-1">Study partners, requests and pacts</h1>
          <p className="text-xs text-slate-300 max-w-xl">
            Share your School-Connect ID to get added. Requests, chats and the weekly leaderboard all read the same
            account data — no separate social profile to maintain.
          </p>
        </div>
        <Button variant="primary" onClick={() => setTab('find')}>
          <UserPlus className="w-4 h-4" /> Add friend
        </Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {tiles.map((t) => {
          const Icon = t.icon;
          return (
            <div key={t.label} className="p-4 rounded-xl bg-slate-900 border border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase tracking-wider text-slate-400 font-bold">{t.label}</span>
                <Icon className={`w-4 h-4 ${t.tone}`} />
              </div>
              <p className="text-2xl font-black text-white mt-1">{t.value}</p>
            </div>
          );
        })}
      </div>

      {feedback && (
        <div
          className={`px-4 py-2.5 rounded-xl text-sm border flex items-center justify-between ${
            feedback.kind === 'ok' ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200' : 'bg-rose-500/10 border-rose-500/40 text-rose-200'
          }`}
        >
          <span>{feedback.text}</span>
          <Button variant="ghost" aria-label="Dismiss notification" onClick={() => setFeedback(null)} className="text-current/70 hover:text-white">
            <X className="w-4 h-4" />
          </Button>
        </div>
      )}

      <div className="flex items-center gap-1.5 bg-slate-900/80 p-1 rounded-xl border border-slate-800 text-xs overflow-x-auto custom-scrollbar">
        {(
          [
            { id: 'friends', label: `Friends (${friends.length})`, icon: Users },
            { id: 'requests', label: `Requests (${incomingRequests.length + outgoingRequests.length})`, icon: ClipboardList },
            { id: 'find', label: 'Find & add', icon: UserPlus },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <Button variant="ghost"
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 rounded-lg transition whitespace-nowrap flex items-center gap-1.5 font-semibold ${
                tab === t.id ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`} stateful>
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </Button>
          );
        })}
      </div>

      {/* ---------------- FRIENDS ---------------- */}
      {tab === 'friends' && (
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              className={`${inputCls} w-full pl-9`}
              placeholder="Search friends by name or ID…"
              aria-label="Search friends"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          {filteredFriends.length === 0 ? (
            <div className={card}>
              <div className="text-center py-6">
                <Users className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                <p className="text-sm font-bold text-white">
                  {friends.length === 0 ? 'No friends yet' : 'Nobody matches that search'}
                </p>
                <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                  {friends.length === 0
                    ? 'Add a classmate by their School-Connect ID, or pick a suggestion under Find & add.'
                    : 'Try a different name or ID.'}
                </p>
                {friends.length === 0 && (
                  <Button variant="primary" className="mt-3" onClick={() => setTab('find')}>
                    <UserPlus className="w-4 h-4" /> Add your first friend
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-3">
              {filteredFriends.map((f) => {
                const directory = directoryFor(f.friendSchoolConnectId);
                const channel = f.channelId ? channels.find((c) => c.id === f.channelId) : undefined;
                return (
                  <div key={f.id} className="p-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition space-y-3">
                    <div className="flex items-start gap-3">
                      <Avatar src={f.friendAvatar} name={f.friendName} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-bold text-white truncate">{f.friendName}</p>
                          <span className={`text-xs px-1.5 py-0.5 rounded border font-bold uppercase ${roleTint[f.friendRole || 'student']}`}>
                            {f.friendRole?.replace('_', ' ') || 'student'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 font-mono mt-0.5">{f.friendSchoolConnectId}</p>
                        <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                          {isDemoAccount && directory ? `${directory.standardClass} • ${directory.bio}` : f.since ? `Friends since ${formatAppDate(f.since)}` : 'Friend'}
                        </p>
                      </div>
                      {isDemoAccount && directory?.status && (
                        <span className="flex items-center gap-1 text-xs text-emerald-300 shrink-0">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                          {directory.status}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <Button variant="ghost"
                        className="flex-1 inline-flex items-center justify-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg px-3 py-2 text-xs font-bold text-slate-200 transition"
                        onClick={() => messageFriend(f.id)}
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        {channel ? 'Open chat' : 'Message'}
                      </Button>
                      <Button variant="ghost"
                        className="flex-1 inline-flex items-center justify-center gap-1.5 bg-cyan-600/20 hover:bg-cyan-600/35 border border-cyan-500/30 rounded-lg px-3 py-2 text-xs font-bold text-cyan-200 transition"
                        onClick={() => startPact(f.id)}
                        title="Send a 7-day study pact into the chat"
                      >
                        <Swords className="w-3.5 h-3.5" /> Study pact
                      </Button>
                      <Button variant="ghost"
                        className="p-2 rounded-lg text-slate-500 hover:text-rose-300 hover:bg-rose-500/10 transition"
                        aria-label={`Remove ${f.friendName}`}
                        title="Remove friend"
                        onClick={() => removeFriend(f.id)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ---------------- REQUESTS ---------------- */}
      {tab === 'requests' && (
        <div className="grid md:grid-cols-2 gap-4">
          <div className={card}>
            <h2 className="text-sm font-bold text-white mb-3">Incoming ({incomingRequests.length})</h2>
            {incomingRequests.length === 0 ? (
              <p className="text-xs text-slate-400">Nobody is waiting on you. Share your ID: <span className="font-mono text-cyan-300">{currentUser.schoolConnectId}</span></p>
            ) : (
              <div className="space-y-2">
                {incomingRequests.map((r) => (
                  <div key={r.id} className="flex items-center gap-3 p-3 rounded-xl bg-slate-950 border border-slate-800">
                    <Avatar src={r.friendAvatar} name={r.friendName} size={36} />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-white truncate">{r.friendName}</p>
                      <p className="text-xs text-slate-500">{r.friendSchoolConnectId} • {timeAgo(r.requestedAt)}</p>
                    </div>
                    <Button variant="ghost"
                      className="p-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white"
                      aria-label={`Accept friend request from ${r.friendName}`}
                      title="Accept"
                      onClick={() => {
                        acceptFriendRequest(r.id);
                        setFeedback({ kind: 'ok', text: `You and ${r.friendName} are now friends.` });
                      }}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </Button>
                    <Button variant="ghost" aria-label={`Decline friend request from ${r.friendName}`} className="p-2 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-300" title="Decline" onClick={() => declineFriendRequest(r.id)}>
                      <X className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className={card}>
            <h2 className="text-sm font-bold text-white mb-3">Sent ({outgoingRequests.length})</h2>
            {outgoingRequests.length === 0 ? (
              <p className="text-xs text-slate-400">No pending requests.</p>
            ) : (
              <div className="space-y-2">
                {outgoingRequests.map((r) => (
                  <div key={r.id} className="flex items-center gap-3 p-3 rounded-xl bg-slate-950 border border-slate-800">
                    <Avatar src={r.friendAvatar} name={r.friendName} size={36} />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-white truncate">{r.friendName}</p>
                      <p className="text-xs text-slate-500">waiting • sent {timeAgo(r.requestedAt)}</p>
                    </div>
                    <Button variant="ghost" aria-label={`Cancel friend request to ${r.friendName}`} className="p-2 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-300" title="Cancel request" onClick={() => removeFriend(r.id)}>
                      <X className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ---------------- FIND ---------------- */}
      {tab === 'find' && (
        <div className="grid md:grid-cols-[1fr_1fr] gap-4">
          <div className={card}>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-blue-400" /> Add by School-Connect ID
            </h2>
            <p className="text-xs text-slate-400 mt-1 mb-3">
              Format <span className="font-mono text-cyan-300">SC-STU-1234</span>. The ID is checked against real
              accounts, and your request lands in their inbox.
            </p>
            <div className="space-y-2">
              <input
                className={`${inputCls} w-full uppercase font-mono`}
                placeholder="SC-STU-XXXX"
                value={idInput}
                onChange={(e) => setIdInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !busy) void submitRequest();
                }}
              />
              <input
                className={`${inputCls} w-full`}
                placeholder="Their name (optional)"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
              />
              <Button variant="primary" fullWidth onClick={() => void submitRequest()} disabled={busy || !idInput.trim()}>
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                {busy ? 'Checking…' : 'Send request'}
              </Button>
            </div>

            <div className="mt-4 p-3 rounded-lg bg-slate-950 border border-slate-800">
              <p className="text-xs uppercase tracking-wide text-slate-500 font-bold mb-1">Your ID to share</p>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-sm text-cyan-300">{currentUser.schoolConnectId || 'not set'}</span>
                <Button variant="ghost"
                  className="text-xs text-slate-400 hover:text-white font-semibold"
                  onClick={async () => {
                    const ok = await copyText(currentUser.schoolConnectId || '');
                    setFeedback(ok ? { kind: 'ok', text: 'ID copied.' } : { kind: 'err', text: 'Clipboard blocked — long-press the ID to copy it manually.' });
                  }}
                >
                  Copy
                </Button>
              </div>
            </div>
          </div>

          {isDemoAccount ? (
          <div className={card}>
            <h2 className="text-sm font-bold text-white mb-1">
              {isDevPanelEnabled() ? 'Class directory suggestions (demo)' : 'Class directory suggestions'}
            </h2>
            <p className="text-xs text-slate-400 mb-3">
              {isDevPanelEnabled()
                ? 'Seeded for the demo batch so the flow is testable without a second account. Real accounts search the profiles table by ID instead.'
                : 'A few classmates from your batch, so you can start a conversation right away.'}
            </p>
            <input
              className={`${inputCls} w-full mb-3`}
              placeholder="Search name, ID or batch…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <div className="space-y-2 max-h-[320px] overflow-y-auto custom-scrollbar pr-1">
              {suggestions.length === 0 && (
                <p className="text-xs text-slate-400">
                  {isDevPanelEnabled()
                    ? 'Everyone in the demo directory is already added.'
                    : 'You have already added everyone from your batch.'}
                </p>
              )}
              {suggestions.map((cm) => (
                <div key={cm.id} className="flex items-center gap-3 p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <Avatar src={cm.avatar} name={cm.name} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-white truncate">{cm.name}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {cm.schoolConnectId} • {cm.batchName}
                    </p>
                  </div>
                  <Button variant="ghost"
                    className="text-xs font-bold px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition"
                    onClick={async () => {
                      try {
                        const res = await sendFriendRequest(cm.schoolConnectId, cm.name);
                        setFeedback({ kind: res.ok ? 'ok' : 'err', text: res.message });
                      } catch {
                        setFeedback({ kind: 'err', text: 'The directory lookup failed. Try again in a moment.' });
                      }
                    }}
                  >
                    Add
                  </Button>
                  <Button variant="ghost"
                    className="text-xs font-bold px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition disabled:opacity-50"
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
                        setFeedback({ kind: 'err', text: 'Could not open that chat. Try again in a moment.' });
                      } finally {
                        setBusy(false);
                      }
                    }}
                    title={`Open a chat with ${cm.name}`}
                  >
                    Chat
                  </Button>
                </div>
              ))}
            </div>
          </div>
          ) : (
          <div className={card}>
            <h2 className="text-sm font-bold text-white mb-1">Find classmates</h2>
            <p className="text-xs text-slate-400">
              There is no public directory — ask your classmate for the School-Connect ID on
              their profile and add them with the form.
            </p>
          </div>
          )}
        </div>
      )}
    </div>
    </DesktopShell>
  </>);
};

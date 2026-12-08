import { Button } from '../ui/Button';
import React, { useMemo, useState } from 'react';
import { Check, Loader2, Search, Swords, Trash2, UserPlus, Users, X } from 'lucide-react';
import { StudentNavigationPortal } from '../layout/studentMobile/StudentNavigationPortal';
import { avatarSrc } from '../../lib/avatar';
import { timeAgo } from '../../lib/studyKit';
import { formatAppDate } from '../../lib/appDate';

/**
 * Friends & Peers — the supplied phone design (student/mobile/FriendsPeers.tsx).
 *
 * The mockup is a clean list of rows: initials bubble, name, a one-line
 * "what they're doing / streak" sub-line, and a **Message** button on the right.
 *
 * That row is a friend row from the REAL social graph (`useStudy().friends`),
 * so the phone screen keeps every rule the desktop view implements:
 *  - requests are a two-sided protocol (incoming + sent), not a local toggle;
 *  - a friend is removed through `removeFriend`, never by hiding a row;
 *  - the study pact sends the SAME 7-day plan message;
 *  - demo-only directory suggestions never show for a real account.
 *
 * The design has no tabs, so tabs become one scrolling page: Friends, Requests,
 * then Find & add — the same three panels, stacked.
 */

export interface FriendRow {
  id: string;
  name: string;
  schoolConnectId: string;
  role?: string;
  avatar?: string;
  since?: string;
  channelId?: string;
  sub: string;
}

export interface FriendRequestRow {
  id: string;
  name: string;
  schoolConnectId: string;
  avatar?: string;
  requestedAt: string;
}

export interface FriendSuggestion {
  id: string;
  name: string;
  schoolConnectId: string;
  batchName: string;
  avatar?: string;
}

interface FriendsPeersProps {
  friends: FriendRow[];
  incoming: FriendRequestRow[];
  outgoing: FriendRequestRow[];
  suggestions: FriendSuggestion[];
  showDirectory: boolean;
  myId?: string;
  myWeek: string;
  myStreak: string;
  query: string;
  setQuery: (value: string) => void;
  idInput: string;
  setIdInput: (value: string) => void;
  nameInput: string;
  setNameInput: (value: string) => void;
  busy: boolean;
  feedback: { kind: 'ok' | 'err'; text: string } | null;
  clearFeedback: () => void;
  onSubmitRequest: () => void;
  onCopyId: () => void;
  onAccept: (id: string, name: string) => void;
  onDecline: (id: string) => void;
  onCancelSent: (id: string) => void;
  onRemove: (id: string, name: string) => void;
  onMessage: (id: string) => void;
  onStudyPact: (id: string) => void;
  onAddSuggestion: (schoolConnectId: string, name: string) => void;
  onChatSuggestion: (schoolConnectId: string, name: string) => void;
}

const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'S';

export function FriendsPeers({
  friends, incoming, outgoing, suggestions, showDirectory, myId, myWeek, myStreak,
  query, setQuery, idInput, setIdInput, nameInput, setNameInput, busy, feedback, clearFeedback,
  onSubmitRequest, onCopyId, onAccept, onDecline, onCancelSent, onRemove, onMessage,
  onStudyPact, onAddSuggestion, onChatSuggestion,
}: FriendsPeersProps) {
  const [panel, setPanel] = useState<'friends' | 'requests' | 'find'>('friends');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return friends;
    return friends.filter((f) =>
      f.name.toLowerCase().includes(q) || f.schoolConnectId.toLowerCase().includes(q));
  }, [friends, query]);

  const pendingCount = incoming.length + outgoing.length;

  return (
    <StudentNavigationPortal title="Friends & Peers" active="friends">
      <div className="smp-page">
        <div className="smp-stack flex flex-col">
          <div>
            <p className="smp-eyebrow text-smp-brand">Friends &amp; peers</p>
            <h1 className="mt-0.5 text-lg font-extrabold text-smp-ink">Study partners</h1>
            <p className="mt-0.5 text-xs text-smp-ink3">
              ID: {myId || 'not set'} · {myWeek} this week · {myStreak} streak
            </p>
          </div>

          {feedback && (
            <div
              role="status"
              className={`smp-card smp-card--tight flex items-start justify-between gap-2 text-xs ${
                feedback.kind === 'ok' ? 'text-smp-emerald' : 'text-smp-red'
              }`}
            >
              <span>{feedback.text}</span>
              <Button type="button" variant="ghost" className="shrink-0 text-smp-ink3" aria-label="Dismiss" onClick={clearFeedback}>
                <X size={14} aria-hidden="true" />
              </Button>
            </div>
          )}

          <div className="smp-tabs" aria-label="Friends sections">
            <Button type="button" variant="ghost" className="smp-tab" aria-pressed={panel === 'friends'} onClick={() => setPanel('friends')}>
              <Users size={13} aria-hidden="true" /> Friends ({friends.length})
            </Button>
            <Button type="button" variant="ghost" className="smp-tab" aria-pressed={panel === 'requests'} onClick={() => setPanel('requests')}>
              Requests ({pendingCount})
            </Button>
            <Button type="button" variant="ghost" className="smp-tab" aria-pressed={panel === 'find'} onClick={() => setPanel('find')}>
              <UserPlus size={13} aria-hidden="true" /> Find &amp; add
            </Button>
          </div>

          {panel === 'friends' && (
            <>
              <label className="smp-card smp-card--tight flex items-center gap-2">
                <Search size={16} className="shrink-0 text-smp-ink3" aria-hidden="true" />
                <input
                  aria-label="Search friends"
                  placeholder="Search friends by name or ID…"
                  className="min-w-0 flex-1 bg-transparent text-xs text-smp-ink outline-none"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>

              {filtered.length === 0 ? (
                <div className="smp-card smp-card--pad smp-empty">
                  <Users size={24} className="mx-auto text-smp-ink4" aria-hidden="true" />
                  <strong className="mt-1 block text-sm font-bold text-smp-ink">
                    {friends.length === 0 ? 'No friends yet' : 'Nobody matches that search'}
                  </strong>
                  <p className="mt-1">
                    {friends.length === 0
                      ? 'Add a classmate by their School-Connect ID.'
                      : 'Try a different name or ID.'}
                  </p>
                  {friends.length === 0 && (
                    <Button type="button" variant="primary" className="smp-btn smp-btn--primary smp-btn--block mt-3" onClick={() => setPanel('find')}>
                      <UserPlus size={13} aria-hidden="true" /> Add your first friend
                    </Button>
                  )}
                </div>
              ) : (
                <ul className="space-y-2">
                  {filtered.map((friend) => {
                    const photo = avatarSrc(friend.avatar);
                    return (
                      <li key={friend.id} className="smp-card smp-card--pad">
                        <div className="flex items-center gap-2.5">
                          <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-smp-brand-tint text-xs font-bold text-smp-brand">
                            {photo ? <img src={photo} alt="" className="h-full w-full object-cover" /> : initials(friend.name)}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold text-smp-ink">{friend.name}</p>
                            <p className="truncate text-xs text-smp-ink4">{friend.sub}</p>
                          </div>
                          <Button
                            type="button"
                            variant="secondary"
                            className="smp-btn smp-btn--sm shrink-0"
                            aria-label={`Message ${friend.name}`}
                            onClick={() => onMessage(friend.id)}
                          >
                            Message
                          </Button>
                        </div>
                        <div className="mt-2 flex items-center gap-1.5">
                          <Button
                            type="button" variant="ghost" className="smp-btn smp-btn--sm flex-1 text-smp-brand"
                            aria-label={`Study pact with ${friend.name}`} onClick={() => onStudyPact(friend.id)}
                          >
                            <Swords size={12} aria-hidden="true" /> Study pact
                          </Button>
                          <Button
                            type="button" variant="ghost" className="smp-btn smp-btn--sm text-smp-red"
                            aria-label={`Remove ${friend.name}`} onClick={() => onRemove(friend.id, friend.name)}
                          >
                            <Trash2 size={12} aria-hidden="true" /> Remove
                          </Button>
                        </div>
                        {friend.since && (
                          <p className="mt-1 text-xs text-smp-ink4">Friends since {formatAppDate(friend.since)}</p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}

          {panel === 'requests' && (
            <>
              <section className="smp-card smp-card--pad" aria-label="Incoming requests">
                <h2 className="text-xs font-bold text-smp-ink">Incoming ({incoming.length})</h2>
                {incoming.length === 0 ? (
                  <p className="mt-1 text-xs text-smp-ink4">
                    Nobody is waiting on you. Share your ID: <span className="font-mono text-smp-brand">{myId || '—'}</span>
                  </p>
                ) : (
                  <ul className="mt-2 space-y-1.5">
                    {incoming.map((request) => (
                      <li key={request.id} className="flex items-center gap-2 rounded-lg bg-smp-card2 p-2">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-bold text-smp-ink">{request.name}</span>
                          <span className="block truncate text-xs text-smp-ink4">{request.schoolConnectId} · {timeAgo(request.requestedAt)}</span>
                        </span>
                        <Button
                          type="button" variant="success" className="smp-btn smp-btn--sm"
                          aria-label={`Accept friend request from ${request.name}`}
                          onClick={() => onAccept(request.id, request.name)}
                        >
                          <Check size={12} aria-hidden="true" />
                        </Button>
                        <Button
                          type="button" variant="ghost" className="smp-btn smp-btn--sm text-smp-red"
                          aria-label={`Decline friend request from ${request.name}`}
                          onClick={() => onDecline(request.id)}
                        >
                          <X size={12} aria-hidden="true" />
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="smp-card smp-card--pad" aria-label="Sent requests">
                <h2 className="text-xs font-bold text-smp-ink">Sent ({outgoing.length})</h2>
                {outgoing.length === 0 ? (
                  <p className="mt-1 text-xs text-smp-ink4">No pending requests.</p>
                ) : (
                  <ul className="mt-2 space-y-1.5">
                    {outgoing.map((request) => (
                      <li key={request.id} className="flex items-center gap-2 rounded-lg bg-smp-card2 p-2">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-bold text-smp-ink">{request.name}</span>
                          <span className="block truncate text-xs text-smp-ink4">waiting · sent {timeAgo(request.requestedAt)}</span>
                        </span>
                        <Button
                          type="button" variant="ghost" className="smp-btn smp-btn--sm text-smp-red"
                          aria-label={`Cancel friend request to ${request.name}`}
                          onClick={() => onCancelSent(request.id)}
                        >
                          <X size={12} aria-hidden="true" /> Cancel
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}

          {panel === 'find' && (
            <>
              <section className="smp-card smp-card--pad" aria-label="Add by School-Connect ID">
                <h2 className="flex items-center gap-1.5 text-xs font-bold text-smp-ink">
                  <UserPlus size={13} className="text-smp-brand" aria-hidden="true" /> Add by School-Connect ID
                </h2>
                <p className="mt-1 text-xs text-smp-ink4">
                  Format <span className="font-mono text-smp-brand">SC-STU-1234</span>. The ID is checked against real accounts.
                </p>
                <div className="mt-2 space-y-2">
                  <input
                    aria-label="School-Connect ID"
                    className="smp-input font-mono uppercase"
                    placeholder="SC-STU-XXXX"
                    value={idInput}
                    onChange={(event) => setIdInput(event.target.value)}
                    onKeyDown={(event) => { if (event.key === 'Enter' && !busy) onSubmitRequest(); }}
                  />
                  <input
                    aria-label="Their name (optional)"
                    className="smp-input"
                    placeholder="Their name (optional)"
                    value={nameInput}
                    onChange={(event) => setNameInput(event.target.value)}
                  />
                  <Button
                    type="button" variant="primary" className="smp-btn smp-btn--primary smp-btn--block"
                    disabled={busy || !idInput.trim()} onClick={onSubmitRequest}
                  >
                    {busy ? <Loader2 size={13} className="animate-spin" aria-hidden="true" /> : <UserPlus size={13} aria-hidden="true" />}
                    {busy ? 'Checking…' : 'Send request'}
                  </Button>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-smp-card2 p-2">
                  <span className="min-w-0 truncate font-mono text-xs text-smp-brand">{myId || 'not set'}</span>
                  <Button type="button" variant="ghost" className="smp-btn smp-btn--sm shrink-0" onClick={onCopyId}>
                    Copy
                  </Button>
                </div>
              </section>

              {showDirectory && (
                <section className="smp-card smp-card--pad" aria-label="Class directory suggestions">
                  <h2 className="text-xs font-bold text-smp-ink">Class directory suggestions</h2>
                  <label className="mt-1.5 flex items-center gap-2 rounded-lg border border-smp-line bg-smp-card2 px-2 py-1.5">
                    <Search size={14} className="shrink-0 text-smp-ink3" aria-hidden="true" />
                    <input
                      aria-label="Search the class directory"
                      placeholder="Search name, ID or batch…"
                      className="min-w-0 flex-1 bg-transparent text-xs text-smp-ink outline-none"
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                    />
                  </label>
                  {suggestions.length === 0 ? (
                    <p className="mt-2 text-xs text-smp-ink4">You have already added everyone from your batch.</p>
                  ) : (
                    <ul className="mt-2 space-y-1.5">
                      {suggestions.map((mate) => (
                        <li key={mate.id} className="flex items-center gap-2 rounded-lg bg-smp-card2 p-2">
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-bold text-smp-ink">{mate.name}</span>
                            <span className="block truncate text-xs text-smp-ink4">{mate.schoolConnectId} · {mate.batchName}</span>
                          </span>
                          <Button
                            type="button" variant="ghost" className="smp-btn smp-btn--sm text-smp-brand"
                            disabled={busy} onClick={() => onAddSuggestion(mate.schoolConnectId, mate.name)}
                          >
                            Add
                          </Button>
                          <Button
                            type="button" variant="ghost" className="smp-btn smp-btn--sm"
                            disabled={busy} aria-label={`Chat with ${mate.name}`}
                            onClick={() => onChatSuggestion(mate.schoolConnectId, mate.name)}
                          >
                            Chat
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </StudentNavigationPortal>
  );
}

export default FriendsPeers;

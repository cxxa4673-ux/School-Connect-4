import { TemplateButton } from '../ui/TemplateButton';
import React, { useMemo, useState } from 'react';
import { useStudy } from '../../context/StudyContext';
import { useApp } from '../../context/AppContext';
import { timeAgo } from '../../lib/studyKit';
import { copyText } from '../../lib/clipboard';
import { userFacingMessage } from '../../lib/userFacingError';
import type { SubjectName } from '../../types';
import {
  Users,
  Plus,
  KeyRound,
  LogOut,
  Trash2,
  Megaphone,
  MessageCircle,
  Copy,
  Lock,
  Globe,
  ClipboardList,
  Sparkles,
} from 'lucide-react';

/**
 * Study Groups — create, join by code, announce, and chat.
 *
 * "Study groups" used to mean a `class_group` channel seeded in the chat list:
 * read-only, no way to start one, no members, no code. This owns the group
 * lifecycle and keeps each group's conversation a real chat channel (created once,
 * re-used forever), so group chat, unread counts and attachments all come free.
 */


export const StudyGroupsView: React.FC = () => {
  const {
    studyGroups,
    discoverableGroups,
    createGroup,
    joinGroupByCode,
    leaveGroup,
    deleteGroup,
    removeGroupMember,
    postGroupAnnouncement,
    openGroupChat,
  } = useStudy();
  const { currentUser, channels, triggerAIQuickPrompt } = useApp();

  const [isCreating, setIsCreating] = useState(false);
  const [draft, setDraft] = useState({ name: '', subject: 'Physics' as SubjectName | 'General', description: '', isPrivate: false });
  const [joinCode, setJoinCode] = useState('');
  const [announce, setAnnounce] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [tab, setTab] = useState<'mine' | 'browse'>('mine');

  const say = (kind: 'ok' | 'err', text: string) => setToast({ kind, text });

  /**
   * Join a group by its code, always with an answer.
   *
   * Every call site did `const r = await joinGroupByCode(...); say(...)` with no
   * failure path: a rejected request left the Join button doing nothing at all,
   * so a wrong code and a dead connection looked identical.
   */
  const runAction = async (operation: () => Promise<void>, message: string) => {
    try { await operation(); say('ok', message); }
    catch (err) { say('err', userFacingMessage(String((err as Error)?.message || err), 'Could not update the group. Please try again.')); }
  };
  const joinWithCode = async (code: string, onJoined?: () => void) => {
    try {
      const r = await joinGroupByCode(code);
      say(r.ok ? 'ok' : 'err', r.message);
      if (r.ok) onJoined?.();
    } catch (err) {
      say('err', userFacingMessage(String((err as Error)?.message || err), 'Group join nahi hua — connection check karke dobara try karein.'));
    }
  };

  const groupsWithChannel = useMemo(
    () =>
      (tab === 'browse' ? discoverableGroups : studyGroups).map((g) => {
        const channel = g.channelId ? channels.find((c) => c.id === g.channelId) : undefined;
        return { ...g, channel };
      }),
    [studyGroups, discoverableGroups, channels, tab]
  );

  const owned = groupsWithChannel.filter((g) => g.userId === currentUser.id);
  const joined = groupsWithChannel.filter((g) => g.userId !== currentUser.id && g.memberIds.includes(currentUser.id));

  const visible = tab === 'mine' ? [...owned, ...joined] : groupsWithChannel.filter((g) => !g.isPrivate);

  return (
    <div className="space-y-5 pb-10">
      <section className="page-head">
        <div className="page-head-text">
          <p className="eyebrow">
            Study groups · {studyGroups.length} group{studyGroups.length === 1 ? '' : 's'}
          </p>
          <h1 className="page-title">Groups you can actually run</h1>
          <p className="lede">
            A group has a join code, a member list, announcements and its own chat channel. Everything
            is saved to your account, so it survives a refresh and follows you to another device.
          </p>
        </div>
        <div className="page-head-actions">
          <TemplateButton
            type="button"
            className="btn btn-outline"
            onClick={() => setTab(tab === 'mine' ? 'browse' : 'mine')}
          >
            <Users className="ic" aria-hidden="true" />
            {tab === 'mine' ? 'Browse public' : 'My groups'}
          </TemplateButton>
          <TemplateButton type="button" className="btn btn-primary" onClick={() => setIsCreating((v) => !v)}>
            <Plus className="ic" aria-hidden="true" />
            New group
          </TemplateButton>
        </div>
      </section>

      {toast && (
        <p className={toast.kind === 'ok' ? 'form-success' : 'form-warn'} role="status">
          {toast.text}
        </p>
      )}

      {isCreating && (
        <section className="card-desk" aria-label="Create a study group">
          <header className="card-desk-head">
            <div>
              <p className="card-eyebrow">New group</p>
              <h2 className="card-title">Start a study group</h2>
            </div>
            <TemplateButton
              type="button"
              className="btn btn-sm btn-quiet"
              onClick={() => setIsCreating(false)}
            >
              Cancel
            </TemplateButton>
          </header>
          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label" htmlFor="group-name">
                Group name
              </label>
              <input
                id="group-name"
                className="form-control"
                placeholder="Thermodynamics Warriors"
                maxLength={80}
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="group-subject">
                Subject
              </label>
              <select
                id="group-subject"
                className="form-select"
                value={draft.subject}
                onChange={(e) => setDraft({ ...draft, subject: e.target.value as SubjectName | 'General' })}
              >
                {['Physics', 'Chemistry', 'Mathematics', 'Biology', 'General'].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-12">
              <label className="form-label" htmlFor="group-goal">
                Goal / description
              </label>
              <textarea
                id="group-goal"
                className="form-control"
                rows={2}
                placeholder="45 min daily, one PYQ set each, Sunday full mock + review"
                maxLength={1000}
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              />
            </div>
            <div className="col-12 flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-sm" htmlFor="group-private">
                <input
                  id="group-private"
                  type="checkbox"
                  className="form-check-input"
                  checked={draft.isPrivate}
                  onChange={(e) => setDraft({ ...draft, isPrivate: e.target.checked })}
                />
                Private — join only with the code
              </label>
              <TemplateButton
                type="button"
                className="btn btn-primary"
                onClick={async () => {
                  if (!draft.name.trim()) {
                    say('err', 'A group needs a name.');
                    return;
                  }
                  try {
                const g = await createGroup({
                    name: draft.name,
                    subject: draft.subject,
                    description: draft.description,
                    isPrivate: draft.isPrivate,
                  });
                  say('ok', `“${g.name}” created. Share code ${g.joinCode} to invite people.`);
                  setDraft({ name: '', subject: draft.subject, description: '', isPrivate: false });
                  setIsCreating(false);
                  } catch (err) { say('err', userFacingMessage(String((err as Error)?.message || err), 'Could not create the group.')); }
                }}
              >
                Create group
              </TemplateButton>
            </div>
          </div>
        </section>
      )}

      <div className="row g-4">
        <div className="col-xl-8 space-y-3">
          {visible.length === 0 ? (
            <section className="card-desk">
              <p className="empty-note">
                {tab === 'mine'
                  ? 'No study groups yet. Create one and hand the code to your batch — or join somebody else’s with the box on the right.'
                  : 'No public groups right now. Ask a friend for their 6-character code to join privately.'}
              </p>
            </section>
          ) : (
            visible.map((g) => {
              const isOwner = g.userId === currentUser.id;
              const isMember = g.memberIds.includes(currentUser.id);
              return (
                <article key={g.id} className="card-desk">
                  <header className="card-desk-head">
                    <div>
                      <p className="card-eyebrow">
                        {g.subject} · {g.members.length} member{g.members.length === 1 ? '' : 's'} ·
                        created {timeAgo(g.createdAt)}
                      </p>
                      <h2 className="card-title">{g.name}</h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {isOwner && <span className="chip chip-sci">Owner</span>}
                      {!g.isPrivate && (
                        <span className="chip chip-quiet">
                          <Globe className="ic" aria-hidden="true" />
                          Public
                        </span>
                      )}
                      {g.isPrivate && (
                        <span className="chip chip-chem">
                          <Lock className="ic" aria-hidden="true" />
                          Private
                        </span>
                      )}
                      <TemplateButton
                        type="button"
                        className="btn btn-sm btn-quiet font-mono"
                        aria-label={`Copy join code ${g.joinCode}`}
                        onClick={async () => {
                          const ok = await copyText(g.joinCode);
                          say(
                            ok ? 'ok' : 'err',
                            ok ? 'Join code copied.' : 'Clipboard blocked — copy the code manually.',
                          );
                        }}
                      >
                        {g.joinCode} <Copy className="ic" aria-hidden="true" />
                      </TemplateButton>
                    </div>
                  </header>

                  {g.description && <p className="gb-note">{g.description}</p>}

                  <div className="flex flex-wrap items-center gap-2 mt-3">
                    {g.members.slice(0, 8).map((m, index) => (
                      <span key={m.id} title={m.name} className={`avatar av-${index % 6}`}>
                        {m.avatar ? (
                          <img src={m.avatar} alt={m.name} className="w-full h-full object-contain" />
                        ) : (
                          m.name.slice(0, 1).toUpperCase()
                        )}
                      </span>
                    ))}
                    {g.members.length > 8 && (
                      <span className="gb-note">+{g.members.length - 8}</span>
                    )}
                  </div>

                  {isOwner && <div className="flex flex-wrap gap-2" aria-label={`Manage members of ${g.name}`}>
                    {(g.members || []).filter(m => m.id !== currentUser.id).map(m => <TemplateButton key={m.id} type="button" className="border border-rose-500/40 rounded px-2 py-1 text-xs text-rose-300" onClick={() => { if (window.confirm(`Remove ${m.name}? They can rejoin using the code or public listing.`)) void runAction(() => removeGroupMember(g.id, m.id), `${m.name} removed.`); }}>Remove {m.name}</TemplateButton>)}
                  </div>}

                  {g.announcements.length > 0 && (
                    <div className="space-y-2 mt-3">
                      {g.announcements.slice(0, 2).map((a) => (
                        <div key={a.id} className="inset-panel flex items-start gap-2">
                          <Megaphone className="ic" aria-hidden="true" />
                          <p className="flex-1 text-sm">{a.text}</p>
                          <span className="gb-note shrink-0">{timeAgo(a.at)}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {isOwner && (
                    <div className="flex flex-col sm:flex-row gap-2 mt-3">
                      <input
                        className="form-control"
                        placeholder={isOwner ? 'Pin an announcement for the group…' : 'Post an update…'}
                        maxLength={1000}
                        value={announce[g.id] || ''}
                        onChange={(e) => setAnnounce({ ...announce, [g.id]: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && (announce[g.id] || '').trim()) {
                            void runAction(() => postGroupAnnouncement(g.id, announce[g.id]), 'Announcement posted.');
                            setAnnounce({ ...announce, [g.id]: '' });
                          }
                        }}
                      />
                      <TemplateButton
                        type="button"
                        className="btn btn-outline"
                        onClick={() => {
                          if (!(announce[g.id] || '').trim()) {
                            say('err', 'Write something first.');
                            return;
                          }
                          void runAction(() => postGroupAnnouncement(g.id, announce[g.id]), 'Announcement posted.');
                          setAnnounce({ ...announce, [g.id]: '' });
                        }}
                      >
                        <Megaphone className="ic" aria-hidden="true" />
                        Post
                      </TemplateButton>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 rule">
                    <TemplateButton
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => {
                        if (!isMember) {
                          say('err', 'Join this group first to open its chat.');
                          return;
                        }
                        openGroupChat(g.id);
                      }}
                    >
                      <MessageCircle className="ic" aria-hidden="true" />
                      {g.channel
                        ? `Open chat (${(g.channel.unreadCount || 0) > 0 ? `${g.channel.unreadCount} new` : 'live'})`
                        : 'Create chat channel'}
                    </TemplateButton>
                    <TemplateButton
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() =>
                        triggerAIQuickPrompt(
                          `Make a 7-day group study plan for "${g.name}" (${g.subject}) with one 45-minute block a day and a Sunday test.`,
                        )
                      }
                    >
                      <Sparkles className="ic" aria-hidden="true" />
                      AI plan
                    </TemplateButton>
                    {isMember && !isOwner && (
                      <TemplateButton
                        type="button"
                        className="btn btn-sm btn-quiet"
                        onClick={() => {
                          if (window.confirm(`Leave “${g.name}”?`)) void runAction(() => leaveGroup(g.id), `Left “${g.name}”.`);
                        }}
                      >
                        <LogOut className="ic" aria-hidden="true" />
                        Leave
                      </TemplateButton>
                    )}
                    {isOwner && (
                      <TemplateButton
                        type="button"
                        className="btn btn-sm btn-danger-text ml-auto"
                        onClick={() => {
                          if (
                            window.confirm(
                              `Delete “${g.name}”? Members will lose access and the group chat and messages will be deleted.`,
                            )
                          ) {
                            void runAction(() => deleteGroup(g.id), 'Group deleted.');
                          }
                        }}
                      >
                        <Trash2 className="ic" aria-hidden="true" />
                        Delete
                      </TemplateButton>
                    )}
                    {!isMember && (
                      <TemplateButton
                        type="button"
                        className="btn btn-sm btn-primary ml-auto"
                        onClick={() => void joinWithCode(g.joinCode)}
                      >
                        <Plus className="ic" aria-hidden="true" />
                        Join group
                      </TemplateButton>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>

        <div className="col-xl-4 space-y-4">
          <section className="card-desk">
            <header className="card-desk-head">
              <div>
                <p className="card-eyebrow">Have a code?</p>
                <h2 className="card-title">
                  <KeyRound className="ic" aria-hidden="true" /> Join with a code
                </h2>
              </div>
            </header>
            <p className="gb-note">Codes are 6 characters and shown on the group card.</p>
            <div className="flex gap-2 mt-3">
              <input
                className="form-control uppercase font-mono tracking-widest"
                maxLength={6}
                placeholder="ABC123"
                aria-label="Join code"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                onKeyDown={async (e) => {
                  if (e.key === 'Enter' && joinCode.trim()) {
                    await joinWithCode(joinCode, () => setJoinCode(''));
                  }
                }}
              />
              <TemplateButton
                type="button"
                className="btn btn-primary"
                onClick={() => void joinWithCode(joinCode, () => setJoinCode(''))}
              >
                Join
              </TemplateButton>
            </div>
          </section>

          <section className="card-desk">
            <header className="card-desk-head">
              <div>
                <p className="card-eyebrow">How it works</p>
                <h2 className="card-title">
                  <ClipboardList className="ic" aria-hidden="true" /> How groups work here
                </h2>
              </div>
            </header>
            <ul className="space-y-2.5">
              {[
                'Every group keeps its own chat channel — messages, attachments and reactions are the same system the rest of the app uses.',
                'Anyone with the code can join. Public groups are visible to signed-in users; private groups only to members.',
                'Members can leave. Only the owner can remove members or delete the group. Removed members can rejoin with the code or public listing.',
                'Announcements are visible on the card; the full history lives in the group chat.',
              ].map((tip, i) => (
                <li key={i} className="flex gap-2 gb-note">
                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-current shrink-0" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
};

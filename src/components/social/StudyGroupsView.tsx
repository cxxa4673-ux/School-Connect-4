import { TemplateButton } from '../ui/TemplateButton';
import React, { useMemo, useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { roleToMobileTone, MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileInput, MobileTextArea, MobilePillStrip, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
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
import { Button } from '../ui/Button';

/**
 * Study Groups — create, join by code, announce, and chat.
 *
 * "Study groups" used to mean a `class_group` channel seeded in the chat list:
 * read-only, no way to start one, no members, no code. This owns the group
 * lifecycle and keeps each group's conversation a real chat channel (created once,
 * re-used forever), so group chat, unread counts and attachments all come free.
 */

const card = 'bg-slate-800/70 border border-slate-700/60 rounded-2xl p-5 backdrop-blur';
const inputCls =
  'bg-slate-900/60 border border-slate-700 rounded-lg px-3 py-2.5 text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500';
const btnPrimary =
  'inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl px-4 py-2.5 text-sm font-semibold shadow-lg shadow-blue-600/30 active:scale-95 transition';
const btnGhost =
  'inline-flex items-center justify-center gap-1.5 bg-slate-800 border border-slate-700 hover:bg-slate-700 text-slate-200 rounded-lg px-3 py-2 text-xs font-bold transition';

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
  const isMobileViewport = useIsMobileViewport();
  const tone = roleToMobileTone(currentUser?.role);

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

  return (<>
    {isMobileViewport && (
      <MobileShell tone={tone}>
        <MobileSectionTitle tone={tone}>Study groups</MobileSectionTitle>
        <MobilePillStrip items={[{ id: 'mine', label: 'My groups', active: tab === 'mine' }, { id: 'browse', label: 'Browse public', active: tab === 'browse' }]} onSelect={(id) => setTab(id as 'mine' | 'browse')} />
        <MobileButton tone={tone} variant="solid" onClick={() => setIsCreating((v) => !v)}>{isCreating ? 'Close create form' : 'Create study group'}</MobileButton>
        {toast && <p className={`sc-text-11 ${toast.kind === 'ok' ? 'text-emerald-500' : 'text-rose-500'}`} role="status">{toast.text}</p>}
        {isCreating && (
          <MobileCard tone={tone} className="space-y-2">
            <MobileInput tone={tone} placeholder="Group name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            <select value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value as typeof draft.subject })} className="w-full rounded-xl border border-slate-200 bg-transparent px-3 py-2 sc-text-11 dark:border-slate-700">
              {['General', 'Physics', 'Chemistry', 'Mathematics', 'Biology', 'English', 'Hindi', 'Social Science', 'Computer Science'].map((subName) => <option key={subName} value={subName}>{subName}</option>)}
            </select>
            <MobileTextArea tone={tone} rows={2} placeholder="What will this group study?" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
            <label className="flex items-center gap-2 sc-text-11"><input type="checkbox" checked={draft.isPrivate} onChange={(e) => setDraft({ ...draft, isPrivate: e.target.checked })} /> Private group</label>
            <div className="flex gap-2">
              <MobileButton tone={tone} variant="solid" onClick={async () => { const g = await createGroup({ ...draft }); setToast({ kind: 'ok', text: `“${g.name}” created. Share code ${g.joinCode} to invite people.` }); setIsCreating(false); }}>Create</MobileButton>
              <MobileButton tone={tone} variant="ghost" onClick={() => setIsCreating(false)}>Cancel</MobileButton>
            </div>
          </MobileCard>
        )}
        <MobileCard tone={tone} className="flex gap-2">
          <MobileInput tone={tone} placeholder="Join code" value={joinCode} onChange={(e) => setJoinCode(e.target.value)} />
          <MobileButton tone={tone} variant="solid" onClick={() => { void (async () => { const r = await joinGroupByCode(joinCode.trim()); setToast({ kind: r.ok ? 'ok' : 'err', text: r.message || (r.ok ? 'Joined the group.' : 'Could not join.') }); })(); }}>Join</MobileButton>
        </MobileCard>
        {(tab === 'mine' ? [...owned, ...joined] : groupsWithChannel.filter((g) => !g.isPrivate)).map((g) => {
          const isOwner = g.userId === currentUser.id;
          return (
            <MobileCard key={g.id} tone={tone} className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold">{g.name}</p>
                  <p className={`sc-text-10 ${MOBILE_TONES[tone].muted}`}>{g.subject} · {g.members.length} member{g.members.length === 1 ? '' : 's'}</p>
                </div>
                <MobileBadge tone={tone}>{g.isPrivate ? 'Private' : 'Public'}</MobileBadge>
              </div>
              {g.description && <p className={`sc-text-10 ${MOBILE_TONES[tone].muted}`}>{g.description}</p>}
              <div className="flex flex-wrap gap-2">
                <MobileButton tone={tone} variant="solid" onClick={() => void openGroupChat(g.id)}>Chat</MobileButton>
                <MobileButton tone={tone} variant="ghost" onClick={async () => { const ok = await copyText(g.joinCode); setToast({ kind: ok ? 'ok' : 'err', text: ok ? 'Join code copied.' : 'Clipboard blocked — copy the code manually.' }); }}>Copy code</MobileButton>
                {isOwner ? (
                  <MobileButton tone={tone} variant="ghost" onClick={() => { void deleteGroup(g.id); }}>Delete</MobileButton>
                ) : (
                  <MobileButton tone={tone} variant="ghost" onClick={() => { void leaveGroup(g.id); }}>Leave</MobileButton>
                )}
              </div>
              {g.announcements.length > 0 && (
                <div className="space-y-1">
                  {g.announcements.slice(0, 2).map((a) => <p key={a.id} className={`sc-text-10 ${MOBILE_TONES[tone].muted}`}>{a.text}</p>)}
                </div>
              )}
              <MobileTextArea tone={tone} rows={2} placeholder={isOwner ? 'Pin an announcement for the group…' : 'Post an update…'} value={announce[g.id] || ''} onChange={(e) => setAnnounce({ ...announce, [g.id]: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter' && (announce[g.id] || '').trim()) { void postGroupAnnouncement(g.id, announce[g.id].trim()); setAnnounce({ ...announce, [g.id]: '' }); } }} />
            </MobileCard>
          );
        })}
        {(tab === 'mine' ? [...owned, ...joined] : groupsWithChannel.filter((g) => !g.isPrivate)).length === 0 && (
          <MobileCard tone={tone}><p className="sc-text-11">{tab === 'mine' ? 'No study groups yet' : 'No public groups right now'}</p></MobileCard>
        )}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <div className="space-y-5 max-w-[1300px] mx-auto pb-12">
      <div className="nested-hero p-5 rounded-xl bg-gradient-to-r from-indigo-950/70 via-slate-900 to-slate-900 border border-indigo-500/30 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-200 border border-indigo-500/30">
              Study Groups
            </span>
            <span className="text-xs text-slate-400 font-mono">{studyGroups.length} group{studyGroups.length === 1 ? '' : 's'}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white mt-1">{currentUser.role === 'parent' ? 'Study Groups' : 'Groups you can actually run'}</h1>
          <p className="text-xs text-slate-300 max-w-xl">
            {currentUser.role === 'parent' ? 'Groups shown here belong to your account, not your child’s account.' : 'A group has a join code, a member list, announcements and its own chat channel. Everything is saved to your account, so it survives a refresh and follows you to another device.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" className={btnGhost} onClick={() => setTab(tab === 'mine' ? 'browse' : 'mine')}>
            <Users className="w-3.5 h-3.5" />
            {tab === 'mine' ? 'Browse public' : 'My groups'}
          </Button>
          <Button variant="ghost" className={btnPrimary} onClick={() => setIsCreating((v) => !v)}>
            <Plus className="w-4 h-4" /> New group
          </Button>
        </div>
      </div>

      {toast && (
        <div
          className={`px-4 py-2.5 rounded-xl text-sm border ${
            toast.kind === 'ok' ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200' : 'bg-rose-500/10 border-rose-500/40 text-rose-200'
          }`}
        >
          {toast.text}
        </div>
      )}

      {isCreating && (
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 grid gap-3 md:grid-cols-2">
          <label className="block">
            <span className="text-xs uppercase tracking-wide text-slate-400 font-bold">Group name</span>
            <input className={`${inputCls} w-full`} placeholder="Thermodynamics Warriors" maxLength={80} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </label>
          <label className="block">
            <span className="text-xs uppercase tracking-wide text-slate-400 font-bold">Subject</span>
            <select className={`${inputCls} w-full`} value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value as SubjectName | 'General' })}>
              {['Physics', 'Chemistry', 'Mathematics', 'Biology', 'General'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className="block md:col-span-2">
            <span className="text-xs uppercase tracking-wide text-slate-400 font-bold">Goal / description</span>
            <textarea
              className={`${inputCls} w-full`}
              rows={2}
              placeholder="45 min daily, one PYQ set each, Sunday full mock + review"
              maxLength={1000} value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            />
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-300">
            <input type="checkbox" checked={draft.isPrivate} onChange={(e) => setDraft({ ...draft, isPrivate: e.target.checked })} className="accent-blue-600 w-4 h-4" />
            Private — join only with the code
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" className={btnGhost} onClick={() => setIsCreating(false)}>Cancel</Button>
            <Button variant="ghost"
              className={btnPrimary}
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
            </Button>
          </div>
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[1.7fr_1fr]">
        <div className="space-y-3">
          {(tab === 'mine' ? [...owned, ...joined] : groupsWithChannel.filter((g) => !g.isPrivate)).length === 0 ? (
            <div className={card}>
              <div className="text-center py-6">
                <Users className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                <p className="text-sm font-bold text-white">
                  {tab === 'mine' ? 'No study groups yet' : 'No public groups right now'}
                </p>
                <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                  {tab === 'mine'
                    ? 'Create one and hand the code to your batch — or join somebody else’s with the box on the right.'
                    : 'Public groups appear here. Ask a friend for their 6-character code to join privately.'}
                </p>
              </div>
            </div>
          ) : (
            (tab === 'mine' ? [...owned, ...joined] : groupsWithChannel.filter((g) => !g.isPrivate)).map((g) => {
              const isOwner = g.userId === currentUser.id;
              const isMember = g.memberIds.includes(currentUser.id);
              return (
                <div key={g.id} className="p-4 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-xl bg-indigo-600/25 border border-indigo-500/40 flex items-center justify-center shrink-0">
                        <Users className="w-5 h-5 text-indigo-300" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h2 className="text-sm font-black text-white truncate">{g.name}</h2>
                          <span className="text-xs px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 font-bold uppercase">
                            {g.subject}
                          </span>
                          {isOwner && <span className="text-xs px-1.5 py-0.5 rounded bg-blue-600/20 text-blue-300 border border-blue-500/30 font-bold uppercase">Owner</span>}
                          {!g.isPrivate && <span className="text-xs px-1.5 py-0.5 rounded bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 font-bold uppercase inline-flex items-center gap-1"><Globe className="w-2.5 h-2.5" /> Public</span>}
                          {g.isPrivate && <span className="text-xs px-1.5 py-0.5 rounded bg-amber-600/20 text-amber-300 border border-amber-500/30 font-bold uppercase inline-flex items-center gap-1"><Lock className="w-2.5 h-2.5" /> Private</span>}
                        </div>
                        {g.description && <p className="text-xs text-slate-300 mt-1 leading-relaxed">{g.description}</p>}
                        <p className="text-xs text-slate-500 mt-1">
                          {g.members.length} member{g.members.length === 1 ? '' : 's'} • created {timeAgo(g.createdAt)} • code{' '}
                          <Button variant="ghost"
                            className="font-mono text-cyan-300 hover:underline"
                            onClick={async () => {
                              const ok = await copyText(g.joinCode);
                              say(ok ? 'ok' : 'err', ok ? 'Join code copied.' : 'Clipboard blocked — copy the code manually.');
                            }}
                          >
                            {g.joinCode} <Copy className="inline w-2.5 h-2.5" />
                          </Button>
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* members */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {g.members.slice(0, 8).map((m) => (
                      <span key={m.id} title={m.name} className="w-7 h-7 rounded-full overflow-hidden bg-slate-700 border border-slate-600 flex items-center justify-center text-xs font-black text-white">
                        {m.avatar ? <img src={m.avatar} alt={m.name} className="w-full h-full object-contain" /> : m.name.slice(0, 1).toUpperCase()}
                      </span>
                    ))}
                    {g.members.length > 8 && <span className="text-xs text-slate-400 font-semibold">+{g.members.length - 8}</span>}
                  </div>

                  {isOwner && <div className="flex flex-wrap gap-2" aria-label={`Manage members of ${g.name}`}>
                    {(g.members || []).filter(m => m.id !== currentUser.id).map(m => <TemplateButton key={m.id} type="button" className="border border-rose-500/40 rounded px-2 py-1 text-xs text-rose-300" onClick={() => { if (window.confirm(`Remove ${m.name}? They can rejoin using the code or public listing.`)) void runAction(() => removeGroupMember(g.id, m.id), `${m.name} removed.`); }}>Remove {m.name}</TemplateButton>)}
                  </div>}

                  {/* announcements */}
                  {g.announcements.length > 0 && (
                    <div className="space-y-1.5">
                      {g.announcements.slice(0, 2).map((a) => (
                        <div key={a.id} className="flex items-start gap-2 p-2 rounded-lg bg-slate-950 border border-slate-800">
                          <Megaphone className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                          <p className="text-xs text-slate-200 leading-relaxed flex-1">{a.text}</p>
                          <span className="text-xs text-slate-500 shrink-0">{timeAgo(a.at)}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {isOwner && (
                    <div className="flex flex-col sm:flex-row gap-2 pt-1">
                      <input
                        className={`${inputCls} flex-1 !py-2 !text-xs`}
                        placeholder={isOwner ? 'Pin an announcement for the group…' : 'Post an update…'}
                        maxLength={1000} value={announce[g.id] || ''}
                        onChange={(e) => setAnnounce({ ...announce, [g.id]: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && (announce[g.id] || '').trim()) {
                            void runAction(() => postGroupAnnouncement(g.id, announce[g.id]), 'Announcement posted.');
                            setAnnounce({ ...announce, [g.id]: '' });
                          }
                        }}
                      />
                      <Button variant="ghost"
                        className={btnGhost}
                        onClick={() => {
                          if (!(announce[g.id] || '').trim()) {
                            say('err', 'Write something first.');
                            return;
                          }
                          void runAction(() => postGroupAnnouncement(g.id, announce[g.id]), 'Announcement posted.');
                          setAnnounce({ ...announce, [g.id]: '' });
                        }}
                      >
                        <Megaphone className="w-3.5 h-3.5" /> Post
                      </Button>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800">
                    <Button variant="ghost"
                      className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg px-3 py-2 text-xs font-bold transition"
                      onClick={() => {
                        if (!isMember) {
                          say('err', 'Join this group first to open its chat.');
                          return;
                        }
                        openGroupChat(g.id);
                      }}
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      {g.channel ? `Open chat (${(g.channel.unreadCount || 0) > 0 ? `${g.channel.unreadCount} new` : 'live'})` : 'Create chat channel'}
                    </Button>
                    <Button variant="ghost"
                      className={btnGhost}
                      onClick={() => triggerAIQuickPrompt(`Make a 7-day group study plan for "${g.name}" (${g.subject}) with one 45-minute block a day and a Sunday test.`)}
                    >
                      <Sparkles className="w-3.5 h-3.5" /> AI plan
                    </Button>
                    {isMember && !isOwner && (
                      <Button variant="ghost" className={btnGhost} onClick={() => { if (window.confirm(`Leave “${g.name}”?`)) void runAction(() => leaveGroup(g.id), `Left “${g.name}”.`); }}>
                        <LogOut className="w-3.5 h-3.5" /> Leave
                      </Button>
                    )}
                    {isOwner && (
                      <Button variant="ghost"
                        className="inline-flex items-center gap-1.5 text-rose-300 hover:text-white hover:bg-rose-600 border border-rose-500/40 rounded-lg px-3 py-2 text-xs font-bold transition ml-auto"
                        onClick={() => {
                          if (window.confirm(`Delete “${g.name}”? Members will lose access and the group chat and messages will be deleted.`)) {
                            void runAction(() => deleteGroup(g.id), 'Group deleted.');
                          }
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </Button>
                    )}
                    {!isMember && (
                      <Button variant="ghost" className="inline-flex items-center gap-1.5 ml-auto bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg px-3 py-2 text-xs font-bold transition" onClick={() => void joinWithCode(g.joinCode)}>
                        <Plus className="w-3.5 h-3.5" /> Join group
                      </Button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="space-y-4">
          <div className={card}>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-emerald-400" /> Join with a code
            </h2>
            <p className="text-xs text-slate-400 mt-1">Codes are 6 characters and shown on the group card.</p>
            <div className="flex gap-2 mt-3">
              <input
                className={`${inputCls} flex-1 uppercase font-mono tracking-widest`}
                maxLength={6}
                placeholder="ABC123"
                aria-label="Group join code"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                onKeyDown={async (e) => {
                  if (e.key === 'Enter' && joinCode.trim()) {
                    await joinWithCode(joinCode, () => setJoinCode(''));
                  }
                }}
              />
              <Button variant="ghost"
                className={btnPrimary}
                onClick={() => void joinWithCode(joinCode, () => setJoinCode(''))}
              >
                Join
              </Button>
            </div>
          </div>

          <div className={card}>
            <h2 className="text-sm font-bold text-white flex items-center gap-2 mb-3">
              <ClipboardList className="w-4 h-4 text-purple-400" /> How groups work here
            </h2>
            <ul className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
              {[
                'Every group keeps its own chat channel — messages, attachments and reactions are the same system the rest of the app uses.',
                'Anyone with the code can join. Public groups are visible to signed-in users; private groups only to members.',
                'Members can leave. Only the owner can remove members or delete the group. Removed members can rejoin with the code or public listing.',
                'Announcements are visible on the card; the full history lives in the group chat.',
              ].map((tip, i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-purple-400 shrink-0" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
    </DesktopShell>
  </>);
};

import { Button } from '../ui/Button';
import React, { useState } from 'react';
import {
  ArrowRight, Copy, Globe, KeyRound, Lock, LogOut, Megaphone, MessageCircle, Plus,
  Sparkles, Trash2, Users, X,
} from 'lucide-react';
import { StudentNavigationPortal } from '../layout/studentMobile/StudentNavigationPortal';
import { timeAgo } from '../../lib/studyKit';
import { avatarSrc } from '../../lib/avatar';

/**
 * Study Groups — the supplied phone design (student/mobile/StudyGroups.tsx) plus
 * the CreateStudyGroupModal sheet from the same handoff.
 *
 * The design's three tabs — My Groups / Discover Public / Join by Code — are the
 * three things this screen already does: `studyGroups` (owned + joined),
 * `discoverableGroups` (public, not joined) and `joinGroupByCode`. Its group
 * card is the desktop card's content: name, members, invite code, the pinned
 * announcement strip, and Open Group Room / Leaderboard-ish actions.
 *
 * Nothing here invents a group. Every mutation calls the same StudyContext
 * method the desktop does (createGroup / joinGroupByCode / leaveGroup /
 * deleteGroup / postGroupAnnouncement / openGroupChat), including the owner-only
 * guards, because a second layout must not become a second rulebook.
 */

export interface MobileGroup {
  id: string;
  name: string;
  subject: string;
  description?: string;
  isPrivate: boolean;
  isOwner: boolean;
  isMember: boolean;
  memberCount: number;
  members: { id: string; name: string; avatar?: string }[];
  joinCode: string;
  createdAt: string;
  latestAnnouncement?: { id: string; text: string; at: string };
  announcementCount: number;
  unreadCount: number;
  hasChannel: boolean;
}

export interface MobileGroupDraft {
  name: string;
  subject: string;
  description: string;
  isPrivate: boolean;
}

interface StudyGroupsMobileProps {
  myGroups: MobileGroup[];
  publicGroups: MobileGroup[];
  subjects: string[];
  myId?: string;
  toast: { kind: 'ok' | 'err'; text: string } | null;
  onDismissToast: () => void;
  draft: MobileGroupDraft;
  setDraft: (draft: MobileGroupDraft) => void;
  isCreating: boolean;
  openCreate: () => void;
  closeCreate: () => void;
  onCreate: () => void;
  announce: Record<string, string>;
  setAnnounce: (next: Record<string, string>) => void;
  onPostAnnouncement: (groupId: string) => void;
  joinCode: string;
  setJoinCode: (value: string) => void;
  onJoinWithCode: () => void;
  onJoinGroup: (code: string) => void;
  onOpenChat: (groupId: string, isMember: boolean) => void;
  onAiPlan: (name: string, subject: string) => void;
  onCopyCode: (code: string) => void;
  onLeave: (groupId: string, name: string) => void;
  onDelete: (groupId: string, name: string) => void;
  onRemoveMember: (groupId: string, memberId: string, name: string) => void;
}

const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'S';

export function StudyGroupsMobile({
  myGroups, publicGroups, subjects, myId, toast, onDismissToast, draft, setDraft,
  isCreating, openCreate, closeCreate, onCreate, announce, setAnnounce, onPostAnnouncement,
  joinCode, setJoinCode, onJoinWithCode, onJoinGroup, onOpenChat, onAiPlan, onCopyCode,
  onLeave, onDelete, onRemoveMember,
}: StudyGroupsMobileProps) {
  const [tab, setTab] = useState<'mine' | 'discover' | 'code'>('mine');
  const [manageId, setManageId] = useState<string | null>(null);

  const card = (group: MobileGroup) => {
    const managing = manageId === group.id;
    return (
      <section key={group.id} className="smp-card smp-card--pad" aria-label={group.name}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-sm font-bold leading-snug text-smp-ink">{group.name}</h2>
            <p className="mt-0.5 text-xs text-smp-ink3">
              {group.memberCount} Member{group.memberCount === 1 ? '' : 's'} · Code: {group.joinCode} · {group.subject}
            </p>
          </div>
          <span className={`smp-pill shrink-0 ${group.isPrivate ? 'smp-pill--amber' : 'smp-pill--emerald'}`}>
            {group.isPrivate ? <><Lock size={10} aria-hidden="true" /> Private</> : <><Globe size={10} aria-hidden="true" /> Public</>}
          </span>
        </div>

        {group.latestAnnouncement && (
          <div className="mt-2 rounded-lg border border-smp-line bg-smp-brand-tint/60 p-2">
            <p className="text-xs font-extrabold uppercase tracking-wide text-smp-brand">Pinned update</p>
            <p className="mt-0.5 text-xs text-smp-ink2">{group.latestAnnouncement.text}</p>
            <p className="mt-0.5 text-xs text-smp-ink4">{timeAgo(group.latestAnnouncement.at)}</p>
          </div>
        )}

        <div className="mt-2 flex items-center gap-1.5">
          <Button
            type="button" variant="primary" className="smp-btn smp-btn--primary flex-1"
            onClick={() => onOpenChat(group.id, group.isMember)}
          >
            <ArrowRight size={13} aria-hidden="true" /> Open group room
          </Button>
          {!group.isMember ? (
            <Button type="button" variant="secondary" className="smp-btn smp-btn--outline" onClick={() => onJoinGroup(group.joinCode)}>
              <Plus size={13} aria-hidden="true" /> Join
            </Button>
          ) : (
            <Button
              type="button" variant="secondary" className="smp-btn smp-btn--outline"
              aria-label={`Study plan for ${group.name}`} onClick={() => onAiPlan(group.name, group.subject)}
            >
              <Sparkles size={13} aria-hidden="true" /> AI plan
            </Button>
          )}
        </div>

        <div className="mt-1.5 flex flex-wrap items-center gap-1">
          <Button type="button" variant="ghost" className="smp-btn smp-btn--sm text-smp-brand" onClick={() => onCopyCode(group.joinCode)}>
            <Copy size={11} aria-hidden="true" /> Copy code
          </Button>
          {group.isOwner && (
            <Button type="button" variant="ghost" className="smp-btn smp-btn--sm" onClick={() => setManageId(managing ? null : group.id)}>
              <Users size={11} aria-hidden="true" /> Manage
            </Button>
          )}
          {group.isMember && !group.isOwner && (
            <Button type="button" variant="ghost" className="smp-btn smp-btn--sm text-smp-red" onClick={() => onLeave(group.id, group.name)}>
              <LogOut size={11} aria-hidden="true" /> Leave
            </Button>
          )}
          {group.isOwner && (
            <Button type="button" variant="ghost" className="smp-btn smp-btn--sm text-smp-red" onClick={() => onDelete(group.id, group.name)}>
              <Trash2 size={11} aria-hidden="true" /> Delete
            </Button>
          )}
        </div>

        {managing && group.isOwner && (
          <div className="mt-2 space-y-2 rounded-lg border border-smp-line bg-smp-card2 p-2">
            <p className="text-xs font-bold text-smp-ink2">Members</p>
            <ul className="space-y-1">
              {group.members.filter((member) => member.id !== myId).map((member) => (
                <li key={member.id} className="flex items-center gap-1.5">
                  <span className="min-w-0 flex-1 truncate text-xs text-smp-ink">{member.name}</span>
                  <Button
                    type="button" variant="ghost" className="smp-btn smp-btn--sm text-smp-red"
                    onClick={() => onRemoveMember(group.id, member.id, member.name)}
                  >
                    Remove
                  </Button>
                </li>
              ))}
              {group.members.filter((member) => member.id !== myId).length === 0 && (
                <li className="text-xs text-smp-ink4">Nobody else has joined yet — share the code.</li>
              )}
            </ul>
            <label className="block">
              <span className="text-xs font-bold text-smp-ink2">Pin an announcement</span>
              <span className="mt-1 flex items-center gap-1.5">
                <input
                  aria-label={`Announcement for ${group.name}`}
                  className="smp-input min-w-0 flex-1"
                  placeholder="Tonight 9:00 PM: 20-Q speed room"
                  maxLength={1000}
                  value={announce[group.id] || ''}
                  onChange={(event) => setAnnounce({ ...announce, [group.id]: event.target.value })}
                />
                <Button type="button" variant="secondary" className="smp-btn smp-btn--sm shrink-0" onClick={() => onPostAnnouncement(group.id)}>
                  <Megaphone size={11} aria-hidden="true" /> Post
                </Button>
              </span>
            </label>
          </div>
        )}

        {group.members.length > 0 && (
          <div className="mt-2 flex items-center gap-1" aria-label="Members">
            {group.members.slice(0, 6).map((member) => {
              const photo = avatarSrc(member.avatar);
              return (
                <span key={member.id} title={member.name} className="grid h-6 w-6 place-items-center overflow-hidden rounded-full bg-smp-brand-tint text-xs font-bold text-smp-brand">
                  {photo ? <img src={photo} alt={member.name} className="h-full w-full object-cover" /> : initials(member.name)}
                </span>
              );
            })}
            {group.memberCount > 6 && <span className="text-xs font-semibold text-smp-ink4">+{group.memberCount - 6}</span>}
          </div>
        )}
      </section>
    );
  };

  const list = tab === 'mine' ? myGroups : publicGroups;

  return (
    <StudentNavigationPortal title="Study Groups" active="study-groups">
      <div className="smp-page">
        <div className="smp-stack flex flex-col">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="smp-eyebrow text-smp-brand">Study groups</p>
              <h1 className="mt-0.5 text-lg font-extrabold text-smp-ink">Groups you can run</h1>
              <p className="mt-0.5 text-xs text-smp-ink3">Join code, member list, announcements and a group chat.</p>
            </div>
            <Button type="button" variant="primary" className="smp-btn smp-btn--primary shrink-0" onClick={openCreate}>
              <Plus size={13} aria-hidden="true" /> Create
            </Button>
          </div>

          {toast && (
            <div role="status" className={`smp-card smp-card--tight flex items-start justify-between gap-2 text-xs ${toast.kind === 'ok' ? 'text-smp-emerald' : 'text-smp-red'}`}>
              <span>{toast.text}</span>
              <Button type="button" variant="ghost" className="shrink-0" aria-label="Dismiss" onClick={onDismissToast}>
                <X size={13} aria-hidden="true" />
              </Button>
            </div>
          )}

          <div className="smp-tabs overflow-x-auto" aria-label="Group sections">
            <Button type="button" variant="ghost" className="smp-tab shrink-0" aria-pressed={tab === 'mine'} onClick={() => setTab('mine')}>
              My groups ({myGroups.length})
            </Button>
            <Button type="button" variant="ghost" className="smp-tab shrink-0" aria-pressed={tab === 'discover'} onClick={() => setTab('discover')}>
              Discover public
            </Button>
            <Button type="button" variant="ghost" className="smp-tab shrink-0" aria-pressed={tab === 'code'} onClick={() => setTab('code')}>
              Join by code
            </Button>
          </div>

          {tab === 'code' ? (
            <section className="smp-card smp-card--pad" aria-label="Join with a code">
              <h2 className="flex items-center gap-1.5 text-xs font-bold text-smp-ink">
                <KeyRound size={13} className="text-smp-emerald" aria-hidden="true" /> Join with a code
              </h2>
              <p className="mt-1 text-xs text-smp-ink4">Codes are 6 characters and shown on the group card.</p>
              <div className="mt-2 flex items-center gap-1.5">
                <input
                  aria-label="Group join code"
                  className="smp-input min-w-0 flex-1 font-mono uppercase tracking-widest"
                  maxLength={6}
                  placeholder="ABC123"
                  value={joinCode}
                  onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
                  onKeyDown={(event) => { if (event.key === 'Enter' && joinCode.trim()) onJoinWithCode(); }}
                />
                <Button type="button" variant="primary" className="smp-btn smp-btn--primary shrink-0" onClick={onJoinWithCode}>
                  Join
                </Button>
              </div>
            </section>
          ) : list.length === 0 ? (
            <div className="smp-card smp-card--pad smp-empty">
              <Users size={24} className="mx-auto text-smp-ink4" aria-hidden="true" />
              <strong className="mt-1 block text-sm font-bold text-smp-ink">
                {tab === 'mine' ? 'No study groups yet' : 'No public groups right now'}
              </strong>
              <p className="mt-1">
                {tab === 'mine'
                  ? 'Create one and hand the code to your batch — or join somebody else’s with a code.'
                  : 'Public groups appear here. Ask a friend for their 6-character code to join privately.'}
              </p>
              {tab === 'mine' && (
                <Button type="button" variant="primary" className="smp-btn smp-btn--primary smp-btn--block mt-3" onClick={openCreate}>
                  <Plus size={13} aria-hidden="true" /> Create a group
                </Button>
              )}
            </div>
          ) : (
            <ul className="space-y-2">{list.map((group) => <li key={group.id}>{card(group)}</li>)}</ul>
          )}

          {isCreating && (
            <div className="fixed inset-0 z-50 flex items-end bg-black/50" role="presentation" onClick={closeCreate}>
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Create a study group"
                className="max-h-[88vh] w-full overflow-y-auto rounded-t-3xl border border-smp-line bg-smp-card p-4"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wide text-smp-brand">New group</p>
                    <h2 className="mt-0.5 text-base font-bold text-smp-ink">Create a study group</h2>
                  </div>
                  <Button type="button" variant="ghost" className="smp-iconbtn smp-iconbtn--outline" aria-label="Close" onClick={closeCreate}>
                    <X size={15} aria-hidden="true" />
                  </Button>
                </div>

                <label className="mt-3 block">
                  <span className="text-xs font-bold uppercase tracking-wide text-smp-ink3">Group name</span>
                  <input
                    aria-label="Group name"
                    className="smp-input mt-1 w-full"
                    placeholder="Thermodynamics Warriors"
                    maxLength={80}
                    value={draft.name}
                    onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                  />
                </label>

                <div className="mt-3">
                  <span className="text-xs font-bold uppercase tracking-wide text-smp-ink3">Subject</span>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {subjects.map((subject) => (
                      <Button
                        key={subject} type="button" variant="ghost"
                        className={`smp-pill ${draft.subject === subject ? 'smp-pill--brand' : 'smp-pill--muted'}`}
                        aria-pressed={draft.subject === subject}
                        onClick={() => setDraft({ ...draft, subject })}
                      >
                        {subject}
                      </Button>
                    ))}
                  </div>
                </div>

                <label className="mt-3 block">
                  <span className="text-xs font-bold uppercase tracking-wide text-smp-ink3">Goal</span>
                  <textarea
                    aria-label="Goal / description"
                    className="smp-input mt-1 w-full"
                    rows={3}
                    placeholder="45 min daily, one PYQ set each, Sunday full mock + review"
                    maxLength={1000}
                    value={draft.description}
                    onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                  />
                </label>

                <div className="mt-3 flex gap-1.5" role="group" aria-label="Who can join">
                  <Button
                    type="button" variant="ghost"
                    className={`smp-pill ${!draft.isPrivate ? 'smp-pill--brand' : 'smp-pill--muted'}`}
                    aria-pressed={!draft.isPrivate}
                    onClick={() => setDraft({ ...draft, isPrivate: false })}
                  >
                    <Globe size={11} aria-hidden="true" /> Public
                  </Button>
                  <Button
                    type="button" variant="ghost"
                    className={`smp-pill ${draft.isPrivate ? 'smp-pill--brand' : 'smp-pill--muted'}`}
                    aria-pressed={draft.isPrivate}
                    onClick={() => setDraft({ ...draft, isPrivate: true })}
                  >
                    <Lock size={11} aria-hidden="true" /> Private (code only)
                  </Button>
                </div>

                <Button type="button" variant="primary" className="smp-btn smp-btn--primary smp-btn--block mt-4" onClick={onCreate}>
                  Create group
                </Button>
                <p className="mt-2 text-xs text-smp-ink4">
                  A join code is generated for you and shown on the group card.
                </p>
              </div>
            </div>
          )}

          <p className="flex items-center justify-center gap-1 text-xs text-smp-ink4">
            <MessageCircle size={11} aria-hidden="true" /> Every group keeps its own chat channel
          </p>
        </div>
      </div>
    </StudentNavigationPortal>
  );
}

export default StudyGroupsMobile;

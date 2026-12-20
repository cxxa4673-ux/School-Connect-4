import React, { useEffect, useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
import { ArrowLeft, ArrowRight, BookOpen, MessageCircle, Users } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useStudy } from '../../context/StudyContext';
import { Button } from '../ui/Button';
import { StudyGroupsView } from './StudyGroupsView';
import { GroupActivityDialog } from './GroupActivityDialog';
import './ParentStudyGroups.css';

/** Parent account memberships only. A child link does not grant group membership. */
export function ParentStudyGroups() {
  const { currentUser } = useApp();
  const { studyGroups, openGroupChat } = useStudy();
  const [manage, setManage] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const isMobileViewport = useIsMobileViewport();
  const groups = studyGroups.filter(
    group => group.userId === currentUser.id || (group.memberIds || []).includes(currentUser.id),
  );
  const selected = groups.find(group => group.id === selectedId);

  // Don't reopen a previously selected group's activity if access is later restored.
  useEffect(() => {
    if (selectedId && !selected) setSelectedId(null);
  }, [selectedId, selected]);
  useEffect(() => {
    setSelectedId(null);
    setManage(false);
  }, [currentUser.id]);

  return (<>
    {isMobileViewport && (
      <MobileShell tone="parent">
        <MobileSectionTitle tone="parent">Study Groups</MobileSectionTitle>
        <p className={`sc-text-10 ${MOBILE_TONES.parent.muted}`}>Groups shown belong to your account, not your child’s account.</p>
        <MobileButton tone="parent" variant="solid" onClick={() => setManage(true)}>Manage groups</MobileButton>
        {groups.length ? groups.map((group) => {
          const count = (group.memberIds || []).length;
          const owner = (group.members || []).find((member) => member.id === group.userId)?.name;
          const canOpenChat = (group.memberIds || []).includes(currentUser.id);
          return (
            <MobileRowCard key={group.id} tone="parent" title={group.name} sub={`${count} member${count === 1 ? '' : 's'}${owner ? ` · Owner: ${owner}` : ''}${group.subject ? ` · ${group.subject}` : ''}`} right={
              <span className="flex gap-1">
                {canOpenChat && <MobileButton tone="parent" variant="ghost" onClick={() => openGroupChat(group.id)}>Chat</MobileButton>}
                <MobileButton tone="parent" variant="ghost" onClick={() => setSelectedId(group.id)}>Activity</MobileButton>
              </span>
            } />
          );
        }) : (
          <MobileCard tone="parent">
            <p className="sc-text-11">No study groups yet. You can create or join a group from Manage groups.</p>
          </MobileCard>
        )}
        {manage && (
          <MobileCard tone="parent" className="space-y-2">
            <MobileButton tone="parent" variant="ghost" onClick={() => setManage(false)}>Groups overview</MobileButton>
            <StudyGroupsView />
          </MobileCard>
        )}
        {selected && <GroupActivityDialog group={selected} onClose={() => setSelectedId(null)} />}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <div className="parent-study-groups" data-testid="parent-study-groups">
      {manage ? (
        <>
          <Button variant="ghost" className="psg-back" onClick={() => setManage(false)}>
            <ArrowLeft size={16} /> Groups overview
          </Button>
          <StudyGroupsView />
        </>
      ) : (
        <>
          <p className="psg-breadcrumb">Parent Portal <ArrowRight size={14} /> <strong>Study Groups</strong></p>
          <header className="psg-header">
            <div>
              <h1>Study Groups</h1>
              <p>Groups shown belong to your account, not your child’s account.</p>
              <p>Linked children’s group memberships and activity aren’t available here.</p>
            </div>
            <Button variant="secondary" onClick={() => setManage(true)}>Manage groups <ArrowRight size={15} /></Button>
          </header>
          {groups.length ? (
            <section className="psg-grid" aria-label="Your study groups">
              {groups.map((group, index) => {
                const count = (group.memberIds || []).length;
                const owner = (group.members || []).find(member => member.id === group.userId)?.name;
                const canOpenChat = (group.memberIds || []).includes(currentUser.id);
                return (
                  <article className="psg-card" key={group.id}>
                    <div className="psg-card-head">
                      <span className={`psg-icon psg-tone-${index % 4}`}><BookOpen size={26} /></span>
                      <h2>{group.name}</h2>
                    </div>
                    <div className="psg-meta">
                      <p><Users size={16} /> {count} member{count === 1 ? '' : 's'}</p>
                      {owner && <p>Owner: {owner}</p>}
                      {group.subject && <p>Subject: {group.subject}</p>}
                    </div>
                    <div className="psg-actions">
                      {canOpenChat && <Button variant="ghost" onClick={() => openGroupChat(group.id)}><MessageCircle size={15} /> Open chat</Button>}
                      <Button variant="ghost" onClick={() => setSelectedId(group.id)}>View activity <ArrowRight size={15} /></Button>
                    </div>
                  </article>
                );
              })}
            </section>
          ) : (
            <section className="psg-empty">
              <Users size={30} />
              <h2>No study groups yet</h2>
              <p>You have no study groups on this account. You can create or join a group from Manage groups.</p>
              <Button variant="secondary" onClick={() => setManage(true)}>Manage groups</Button>
            </section>
          )}
        </>
      )}
      {selected && <GroupActivityDialog group={selected} onClose={() => setSelectedId(null)} />}
    </div>
    </DesktopShell>
  </>);
}

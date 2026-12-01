import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Clock, Megaphone, MessageCircle, Users, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useStudy } from '../../context/StudyContext';
import { formatAppDateTime } from '../../lib/appDate';
import { Button } from '../ui/Button';
import { AccessibleDialog } from '../ui/AccessibleDialog';
import { StudyGroupsView } from './StudyGroupsView';
import './ParentStudyGroups.css';

/** Parent account memberships only. A child link does not grant group membership. */
export function ParentStudyGroups() {
  const { currentUser } = useApp();
  const { studyGroups, openGroupChat } = useStudy();
  const [manage, setManage] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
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

  return (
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
      {selected && (
        <div className="psg-overlay" onClick={() => setSelectedId(null)}>
          <AccessibleDialog aria-label={`Activity for ${selected.name}`} onClose={() => setSelectedId(null)} className="psg-dialog" onClick={event => event.stopPropagation()}>
            <div className="psg-dialog-head">
              <div><h2>{selected.name}</h2><p>{(selected.memberIds || []).length} member{(selected.memberIds || []).length === 1 ? '' : 's'}</p></div>
              <Button variant="ghost" aria-label="Close activity" onClick={() => setSelectedId(null)}><X size={18} /></Button>
            </div>
            <h3>Group announcements</h3>
            <p className="psg-dialog-note">Announcements are read-only here.</p>
            {(selected.announcements || []).length ? (
              <div className="psg-announcements">
                {selected.announcements.map(announcement => (
                  <article key={announcement.id}>
                    <Megaphone size={17} />
                    <div>
                      <p>{announcement.text}</p>
                      <small>{announcement.authorName || 'Unknown author'} · <Clock size={12} /> {formatAppDateTime(announcement.at, 'Date unavailable')}</small>
                    </div>
                  </article>
                ))}
              </div>
            ) : <p className="psg-no-activity">No announcements have been posted for this group.</p>}
            <div className="psg-dialog-footer"><Button variant="secondary" onClick={() => setSelectedId(null)}>Close</Button></div>
          </AccessibleDialog>
        </div>
      )}
    </div>
  );
}

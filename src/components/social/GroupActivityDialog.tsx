import React from 'react';
import { Clock, Megaphone, X } from 'lucide-react';
import { formatAppDateTime } from '../../lib/appDate';
import type { StudyGroup } from '../../types';
import { AccessibleDialog } from '../ui/AccessibleDialog';
import { Button } from '../ui/Button';
import './ParentStudyGroups.css';

/** Only pass a group the current account can access. */
export function GroupActivityDialog({ group, onClose }: { group: StudyGroup; onClose: () => void }) {
  return <div className="parent-study-groups"><div className="psg-overlay" onClick={onClose}>
    <AccessibleDialog aria-label={`Activity for ${group.name}`} onClose={onClose} className="psg-dialog" onClick={event => event.stopPropagation()}>
      <div className="psg-dialog-head">
        <div><h2>{group.name}</h2><p>{(group.memberIds || []).length} member{(group.memberIds || []).length === 1 ? '' : 's'}</p></div>
        <Button variant="ghost" aria-label="Close activity" onClick={onClose}><X size={18} /></Button>
      </div>
      <h3>Group announcements</h3>
      <p className="psg-dialog-note">Announcements are read-only here.</p>
      {(group.announcements || []).length ? <div className="psg-announcements">
        {group.announcements.map(announcement => <article key={announcement.id}>
          <Megaphone size={17} /><div><p>{announcement.text}</p><small>{announcement.authorName || 'Unknown author'} · <Clock size={12} /> {formatAppDateTime(announcement.at, 'Date unavailable')}</small></div>
        </article>)}
      </div> : <p className="psg-no-activity">No announcements have been posted for this group.</p>}
      <div className="psg-dialog-footer"><Button variant="secondary" onClick={onClose}>Close</Button></div>
    </AccessibleDialog>
  </div></div>;
}

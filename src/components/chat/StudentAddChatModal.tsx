import { TemplateButton } from '../ui/TemplateButton';
import React, { useEffect, useState } from 'react';
import { Check, GraduationCap, Heart, MessageCircle, Search, UserPlus, Users, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CLASSMATE_DIRECTORY, TEACHERS_DIRECTORY } from '../../data/mockData';
import { getStorageMode } from '../../lib/config';
import { isDemoUser } from '../../lib/userScope';
import { userFacingMessage } from '../../lib/userFacingError';
import { listLocalProfilesByRole } from '../../services/authService';
import { findProfileDirectory, findTeacherDirectory } from '../../services/dataService';
import { AccessibleDialog } from '../ui/AccessibleDialog';
import './StudentAddChatModal.css';

type Category = 'teacher' | 'classmate' | 'parent';
type Person = { id: string; name: string; schoolConnectId: string; avatar?: string; detail: string };

export function StudentAddChatModal({ initialTab, onClose, onCategoryChange }: {
  initialTab: 'teacher' | 'classmate'; onClose: () => void; onCategoryChange: (category: Category) => void;
}) {
  const { currentUser, channels, onlineUserIds, addTeacherChatByUniqueId, addPeerChatByUniqueId, openParentChat } = useApp();
  const [tab, setTab] = useState<Category>(initialTab);
  const [search, setSearch] = useState('');
  const [people, setPeople] = useState<Person[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ success: boolean; message: string } | null>(null);
  const demo = isDemoUser(currentUser);

  useEffect(() => {
    if (tab === 'parent') return;
    let cancelled = false;
    setLoading(true); setError(''); setPeople([]);
    const timer = window.setTimeout(async () => {
      try {
        let rows: Person[];
        if (demo) {
          rows = tab === 'teacher'
            ? TEACHERS_DIRECTORY.map(t => ({ id: t.id, name: t.name, schoolConnectId: t.schoolConnectId, avatar: t.avatar, detail: `${t.subject} · Teacher` }))
            : CLASSMATE_DIRECTORY.map(c => ({ id: c.id, name: c.name, schoolConnectId: c.schoolConnectId, avatar: c.avatar, detail: [c.standardClass, c.batchName].filter(Boolean).join(' · ') || 'Student' }));
        } else if (getStorageMode() === 'supabase') {
          const profiles = tab === 'teacher' ? await findTeacherDirectory(50, search) : await findProfileDirectory('student', search);
          rows = profiles.map(p => ({ ...p, detail: [p.standardClass, p.institutionName].filter(Boolean).join(' · ') || (tab === 'teacher' ? 'Teacher' : 'Student') }));
        } else {
          rows = listLocalProfilesByRole(tab === 'teacher' ? 'teacher' : 'student').map(p => ({ id: p.id, name: p.name, schoolConnectId: p.schoolConnectId, avatar: p.avatar, detail: [tab === 'teacher' ? (p.subject || p.subjects?.[0]) : p.standardClass, p.institutionName].filter(Boolean).join(' · ') || (tab === 'teacher' ? 'Teacher' : 'Student') }));
        }
        if (!cancelled) setPeople(rows);
      } catch {
        if (!cancelled) setError('Could not load the directory. Please try again.');
      } finally { if (!cancelled) setLoading(false); }
    }, 250);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [tab, search, retry, demo, currentUser.id]);

  const switchTab = (next: Category) => { setTab(next); setSearch(''); setFeedback(null); onCategoryChange(next); };
  const connect = async (id?: string) => {
    if (busy) return;
    setFeedback(null);
    const cleanId = (id || search).trim().toUpperCase();
    if (tab !== 'parent' && !cleanId) return;
    // The student picker must not route a parent ID through the generic peer action.
    if (tab === 'classmate' && !/^SC-STU-/i.test(cleanId)) {
      setFeedback({ success: false, message: 'Enter a student School-Connect ID (SC-STU-...) to start a classmate chat.' }); return;
    }
    setBusy(true);
    try {
      const result = tab === 'parent' ? await openParentChat() : tab === 'teacher' ? await addTeacherChatByUniqueId(cleanId) : await addPeerChatByUniqueId(cleanId);
      const success = 'success' in result ? result.success : result.ok;
      if (success) onClose();
      else setFeedback({ success: false, message: result.message });
    } catch (err) {
      setFeedback({ success: false, message: userFacingMessage(String((err as Error)?.message || err), 'Could not open this chat. Please try again.') });
    } finally { setBusy(false); }
  };

  const matches = people.filter(p => p.schoolConnectId && p.schoolConnectId.toUpperCase() !== (currentUser.schoolConnectId || '').toUpperCase() && [p.name, p.schoolConnectId, p.detail].some(value => value.toLowerCase().includes(search.trim().toLowerCase())));
  const connected = (p: Person) => channels.some(c => (tab === 'teacher' ? c.type === 'student_teacher' : c.type === 'peer_student') && (c.peerSchoolConnectId?.toUpperCase() === p.schoolConnectId.toUpperCase() || c.participantSchoolConnectIds?.some(id => id.toUpperCase() === p.schoolConnectId.toUpperCase()) || (tab === 'teacher' && c.teacherId === p.id)));
  const family = channels.find(c => c.type === 'student_parent');
  const linked = (currentUser.incomingChildRequests || []).some(r => r.status === 'accepted');
  const tabs: { id: Category; label: string; icon: typeof Users }[] = [{ id: 'teacher', label: 'Teacher / Mentor', icon: GraduationCap }, { id: 'classmate', label: 'Classmate', icon: Users }, { id: 'parent', label: 'Parent', icon: Heart }];

  return <div className="sac-overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <AccessibleDialog className="sac-modal" aria-labelledby="sac-title" aria-describedby="sac-description" onClose={onClose}>
      <header className="sac-header">
        <div className="sac-heading-icon"><UserPlus size={22} /></div>
        <div className="sac-heading"><h2 id="sac-title">Add to Doubt Chat</h2><p id="sac-description">Connect with people who can support your learning journey.</p></div>
        <TemplateButton type="button" className="sac-close" onClick={onClose} aria-label="Close add chat dialog"><X size={20} /></TemplateButton>
      </header>
      <div className="sac-content">
        <div className="sac-tabs" role="group" aria-label="Choose a contact type">
          {tabs.map(({ id, label, icon: Icon }) => <TemplateButton key={id} type="button" disabled={busy} aria-pressed={tab === id} onClick={() => switchTab(id)} className={tab === id ? 'active' : ''}><Icon size={16} />{label}</TemplateButton>)}
        </div>
        {tab !== 'parent' ? <>
          <label className="sac-search"><Search size={18} /><span className="sr-only">Search by name, subject or School-Connect ID</span><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name, subject or School-Connect ID" /></label>
          <div className="sac-list-heading"><div><h3>{tab === 'teacher' ? 'Teachers & mentors' : 'Classmates'}</h3><p>{demo ? 'Demo directory · Example contacts' : getStorageMode() === 'supabase' && tab === 'teacher' ? 'Browse available accounts · Subjects not shared in directory' : 'Browse available accounts'}</p></div></div>
          <div className="sac-list" aria-live="polite">
            {loading && <p className="sac-state">Loading directory…</p>}
            {!loading && error && <div className="sac-state" role="alert">{error} <TemplateButton onClick={() => setRetry(n => n + 1)}>Retry</TemplateButton></div>}
            {!loading && !error && matches.length === 0 && <p className="sac-state">No {tab === 'teacher' ? 'teachers' : 'classmates'} found. You can also connect using their School-Connect ID below.</p>}
            {!loading && !error && matches.map(person => {
              const isConnected = connected(person);
              const isOnline = (onlineUserIds || []).includes(person.id);
              return <div className="sac-person" key={person.id}>
                <div className="sac-avatar">{person.avatar ? <img src={person.avatar} alt="" referrerPolicy="no-referrer" /> : <span>{person.name.charAt(0).toUpperCase()}</span>}{isOnline && <i title="Online" />}</div>
                <div className="sac-person-info"><strong>{person.name}</strong><span>{person.detail}</span><small>{person.schoolConnectId}{isOnline ? ' · Online' : ''}</small></div>
                <TemplateButton type="button" className={isConnected ? 'sac-connected' : 'sac-connect'} disabled={busy} onClick={() => void connect(person.schoolConnectId)} aria-label={`${isConnected ? 'Open chat with' : 'Connect with'} ${person.name}`}>{isConnected ? <><Check size={15} /> Connected</> : <><UserPlus size={15} /> Connect</>}</TemplateButton>
              </div>;
            })}
          </div>
          <div className="sac-id"><div><strong>Have a School-Connect ID?</strong><p>Enter it in the search field to open a chat directly.</p></div><TemplateButton type="button" disabled={busy || !search.trim()} onClick={() => void connect()}>Connect by ID</TemplateButton></div>
        </> : <div className="sac-family"><div className="sac-family-icon"><Heart size={24} /></div><h3>{family ? 'Your family chat' : linked ? 'Your linked parent' : 'Connect with your parent'}</h3><p>{family ? `Open your conversation with ${family.title}.` : linked ? 'Start a conversation with your linked parent account.' : `Ask your parent to send a link request using your School-Connect ID (${currentUser.schoolConnectId || 'available in your profile'}), then accept it in your profile.`}</p><TemplateButton className="sac-connect" type="button" disabled={busy} onClick={() => void connect()}><MessageCircle size={16} /> {family ? 'Open family chat' : 'Open linked parent chat'}</TemplateButton></div>}
        {feedback && <p className="sac-feedback" role="alert">{feedback.message}</p>}
      </div>
      <footer className="sac-footer"><span>Find your learning community on School-Connect</span><TemplateButton type="button" onClick={onClose}>Close</TemplateButton></footer>
    </AccessibleDialog>
  </div>;
}

import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getStorageMode } from '../../lib/config';
import { isDemoUser } from '../../lib/userScope';
import { currentDemoSchool } from '../../lib/demoLocalStore';
import { getParentChild, rememberParentChild } from '../../lib/parentActiveChild';
import { peekParentSyllabusChild, takeParentSyllabusChild } from '../../lib/parentSyllabusHandoff';
import { primarySubject } from '../../lib/teacherSubject';
import { formatAppDate } from '../../lib/appDate';
import { Button } from '../ui/Button';
import { SyllabusTracker } from './SyllabusTracker';
import { SyllabusTracker as SyllabusTrackerDesk } from './SyllabusTrackerDesk';
import type { SyllabusChapter, SubjectName } from '../../types';
import './StudentSyllabusTracker.css';
import './SharedSyllabusOverview.css';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { roleToMobileTone, MobileShell, DesktopShell, MobileCard, MobileSelect, MobilePillStrip, MobileRowCard, MobileButton, MOBILE_TONES } from '../mobile/MobileLayout';

/** Read-only student-style summary, backed only by the role's existing authorized roster.
 * Role-specific editing, child contacts and teacher curriculum actions remain in the full tracker. */
export function SharedSyllabusOverview() {
  const { currentUser, studentSyllabusRecords, childMirror, institution, setCurrentView } = useApp();
  const parent = currentUser.role === 'parent';
  const isMobileViewport = useIsMobileViewport();
  const tone = roleToMobileTone(currentUser.role);
  const [details, setDetails] = useState(false);
  const [subject, setSubject] = useState('All');
  const [teacherSubjectPick, setTeacherSubjectPick] = useState('');
  const [status, setStatus] = useState('All');
  const [expanded, setExpanded] = useState<string | null>(null);
  const roster = useMemo(() => {
    const seen = new Set<string>();
    const result: { code: string; name: string }[] = [];
    const add = (value?: string, name?: string) => {
      const code = (value || '').trim().toUpperCase();
      if (!/^SC-STU-\d+$/.test(code) || seen.has(code)) return;
      seen.add(code);
      const record = studentSyllabusRecords.find(r => (r.schoolConnectId || '').trim().toUpperCase() === code);
      const demo = isDemoUser(currentUser) ? currentDemoSchool()?.profiles.find(p => p.role === 'student' && p.schoolConnectId?.trim().toUpperCase() === code)?.name : undefined;
      result.push({ code, name: name || record?.studentName || demo || code });
    };
    for (const request of currentUser.sentChildRequests || []) if (request.status === 'accepted') add(request.studentSchoolConnectId || request.childId, request.childName);
    for (const code of currentUser.linkedChildIds || []) add(code);
    return result;
  }, [currentUser, studentSyllabusRecords]);
  const rosterCodes = roster.map(r => r.code);
  const [child, setChild] = useState(() => peekParentSyllabusChild(currentUser.id, rosterCodes) || getParentChild(currentUser.id, rosterCodes) || rosterCodes[0] || '');
  const activeChild = rosterCodes.includes(child) ? child : rosterCodes[0] || '';
  const rosterKey = rosterCodes.join('|');
  useEffect(() => { if (parent) { const pending = peekParentSyllabusChild(currentUser.id, rosterCodes); if (pending) { takeParentSyllabusChild(currentUser.id, rosterCodes); setChild(pending); rememberParentChild(currentUser.id, pending); } } }, [currentUser.id, parent, rosterKey]);
  const teacherRecords = useMemo(() => {
    const ids = new Set([...(currentUser.enrolledBatches || []), ...(institution?.batches || []).filter(b => b.teacherId === currentUser.id || !b.teacherId).map(b => b.id)]);
    return studentSyllabusRecords.filter(r => ids.has(r.enrolledBatch));
  }, [currentUser, institution, studentSyllabusRecords]);
  const [studentId, setStudentId] = useState('');
  const activeStudent = teacherRecords.find(r => r.studentId === studentId) || teacherRecords[0];
  const childRecord = studentSyllabusRecords.find(r => (r.schoolConnectId || '').trim().toUpperCase() === activeChild);
  const mirror = activeChild ? childMirror[activeChild]?.syllabus || [] : [];
  const childChapters = getStorageMode() !== 'supabase' ? (mirror.length ? mirror : isDemoUser(currentUser) ? childRecord?.chapters || [] : []) : childRecord?.chapters || [];
  const teacherSubject = primarySubject(currentUser, { override: teacherSubjectPick, fallback: 'Physics' });
  const chapters: SyllabusChapter[] = parent ? childChapters : (activeStudent?.chapters || []).filter(ch => ch.subject === teacherSubject);
  const subjects = [...new Set(chapters.map(ch => ch.subject))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  // Group subjects and classes while retaining the original curriculum order within each group.
  const visible = chapters.filter(ch => (subject === 'All' || ch.subject === subject) && (status === 'All' || ch.status === status)).sort((a, b) => a.subject.localeCompare(b.subject, undefined, { numeric: true }) || (a.standardClass || '').localeCompare(b.standardClass || '', undefined, { numeric: true }));
  const total = chapters.reduce((n, ch) => n + ch.topics.length, 0);
  const completed = chapters.reduce((n, ch) => n + ch.topics.filter(t => t.completed).length, 0);
  const percent = total ? Math.round(completed * 100 / total) : null;
  return <>{isMobileViewport && <MobileShell tone={tone}>
    {details ? (
      <MobileCard tone={tone} className="space-y-2">
        <MobileButton tone={tone} variant="ghost" onClick={() => setDetails(false)}>← Syllabus overview</MobileButton>
        {parent ? <SyllabusTracker /> : <SyllabusTrackerDesk initialStudentId={activeStudent?.studentId} initialTeacherSubject={teacherSubject as SubjectName} />}
      </MobileCard>
    ) : (
      <>
        <MobileCard tone={tone} className="space-y-2">
          <h1 className="text-lg font-bold">Syllabus Tracker</h1>
          {!parent && <p className={`sc-text-11 ${MOBILE_TONES[tone].muted}`}>{teacherSubject} Portal</p>}
          <p className={`sc-text-11 ${MOBILE_TONES[tone].muted}`}>{parent ? "View a linked child's recorded progress" : 'View your assigned students’ recorded progress'}</p>
          {!parent && (
            <MobileSelect tone={tone} aria-label="Teacher subject" value={teacherSubject} onChange={e => {setTeacherSubjectPick(e.target.value); setSubject('All'); setExpanded(null);}}>
              {['Physics', 'Chemistry', 'Mathematics', 'Biology', 'Science'].map(name => <option key={name} value={name}>{name}</option>)}
            </MobileSelect>
          )}
          {parent ? roster.length ? (
            <MobileSelect tone={tone} aria-label="Child" value={activeChild} onChange={e => {setChild(e.target.value); rememberParentChild(currentUser.id, e.target.value); setSubject('All'); setExpanded(null);}}>
              {roster.map(r => <option key={r.code} value={r.code}>{r.name} ({r.code})</option>)}
            </MobileSelect>
          ) : (
            <MobileButton tone={tone} variant="ghost" onClick={() => setCurrentView('parent-link')}>Link your child</MobileButton>
          ) : (
            <MobileSelect tone={tone} aria-label="Student" disabled={!teacherRecords.length} value={activeStudent?.studentId || ''} onChange={e => {setStudentId(e.target.value); setSubject('All'); setExpanded(null);}}>
              {teacherRecords.length ? teacherRecords.map(r => <option key={r.studentId} value={r.studentId}>{r.studentName}</option>) : <option value="">No assigned students</option>}
            </MobileSelect>
          )}
        </MobileCard>
        <MobileCard tone={tone} className="space-y-2">
          <h2 className="text-sm font-bold">Overall Progress</h2>
          <div className="text-xl font-bold">{percent === null ? '—' : `${percent}%`}</div>
          <p className={`sc-text-11 ${MOBILE_TONES[tone].muted}`}>{total ? `${completed} of ${total} topics completed` : 'No recorded topics available for this selection.'}</p>
          <div className={`h-2 overflow-hidden rounded-full ${tone === 'parent' ? 'bg-[#eae1d3] dark:bg-[#34414a]' : 'bg-[#e4dac7] dark:bg-[#2c3832]'}`}>
            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${percent || 0}%` }} />
          </div>
        </MobileCard>
        <MobilePillStrip tone={tone} items={[{ id: 'All', label: 'All', active: subject === 'All' }, ...subjects.map(name => ({ id: name, label: name, active: subject === name }))]} onSelect={(id) => setSubject(subject === id ? 'All' : id)} />
        <MobilePillStrip tone={tone} items={(['All', 'Completed', 'In Progress', 'Not Started', 'Needs Revision'] as const).map(s => ({ id: s, label: s, active: status === s }))} onSelect={(id) => setStatus(id)} />
        <MobileButton tone={tone} variant="soft" onClick={() => setDetails(true)}><BookOpen size={17} /> {parent ? 'Child details & contacts' : 'Student roster & curriculum tools'}</MobileButton>
        {visible.map(ch => {
          const done = ch.topics.filter(t => t.completed).length;
          const last = ch.topics.map(t => t.lastRevisedDate).filter((v): v is string => !!v && Number.isFinite(Date.parse(v))).sort((a, b) => Date.parse(b) - Date.parse(a))[0];
          const open = expanded === ch.id;
          return (
            <MobileRowCard key={ch.id} tone={tone} title={ch.name} sub={`${ch.subject} · ${ch.status} · ${ch.standardClass || 'Chapter'} · ${done}/${ch.topics.length} topics · ${last ? formatAppDate(last) : '—'}`} onClick={() => setExpanded(open ? null : ch.id)} right={<span className={`sc-text-11 font-bold ${MOBILE_TONES[tone].text}`}>{ch.topics.length ? `${Math.round(done * 100 / ch.topics.length)}%` : '—'}</span>}>
              {open && (
                <div className={`mt-2 space-y-1 ${MOBILE_TONES[tone].muted}`}>
                  <strong className={`sc-text-10 ${MOBILE_TONES[tone].text}`}>Micro-topics</strong>
                  {ch.topics.length ? <ul>{ch.topics.map(t => <li key={t.id} className="sc-text-11">{t.completed ? '✓' : '○'} {t.name}</li>)}</ul> : <p className="sc-text-11">No topics recorded.</p>}
                </div>
              )}
            </MobileRowCard>
          );
        })}
        {!visible.length && <p className={`sc-text-11 text-center ${MOBILE_TONES[tone].muted}`}>{chapters.length ? 'No chapters match the selected filters.' : 'No syllabus progress is available for this selection.'}</p>}
        <p className={`sc-text-10 ${MOBILE_TONES[tone].muted}`}>Progress is based on recorded topic completion. Open the full tracker for role-specific actions.</p>
      </>
    )}
  </MobileShell>}<DesktopShell className="h-full">
  return <div className={`th-page sy-page sy-shared sy-role-${currentUser.role}`}><main className="sy-workspace">
    {details ? <div className="sy-role-details"><Button variant="ghost" className="sy-back" onClick={() => setDetails(false)}>← Syllabus overview</Button>{parent ? <SyllabusTracker /> : <SyllabusTrackerDesk initialStudentId={activeStudent?.studentId} initialTeacherSubject={teacherSubject as SubjectName} />}</div> : <div className="sy-content">
      <header className="sy-heading"><div><h1>Syllabus Tracker</h1>{!parent && <p>{teacherSubject} Portal</p>}<p>{parent ? "View a linked child's recorded progress" : 'View your assigned students’ recorded progress'}</p></div>
        <div className="sy-scope">{!parent && <label>Subject <select aria-label="Teacher subject" value={teacherSubject} onChange={e => {setTeacherSubjectPick(e.target.value); setSubject('All'); setExpanded(null);}}>{['Physics', 'Chemistry', 'Mathematics', 'Biology', 'Science'].map(name => <option key={name} value={name}>{name}</option>)}</select></label>}{parent ? roster.length ? <label>Child <select aria-label="Child" value={activeChild} onChange={e => {setChild(e.target.value); rememberParentChild(currentUser.id, e.target.value);setSubject('All');setExpanded(null);}}>{roster.map(r => <option key={r.code} value={r.code}>{r.name} ({r.code})</option>)}</select></label> : <Button variant="ghost" onClick={() => setCurrentView('parent-link')}>Link your child</Button> : <label>Student <select aria-label="Student" disabled={!teacherRecords.length} value={activeStudent?.studentId || ''} onChange={e => {setStudentId(e.target.value);setSubject('All');setExpanded(null);}}>{teacherRecords.length ? teacherRecords.map(r => <option key={r.studentId} value={r.studentId}>{r.studentName}</option>) : <option value="">No assigned students</option>}</select></label>}</div>
      </header>
      <section className="sy-summary" aria-label="Syllabus progress"><div className="sy-overall"><div className="sy-ring" style={{background:`conic-gradient(var(--sy-progress, #1cccf3) ${(percent || 0)*3.6}deg,var(--sy-track, #102e46) 0deg)`}}><strong>{percent === null ? '—' : `${percent}%`}</strong></div><div><h2>Overall Progress</h2><p>{total ? `${completed} of ${total} topics completed` : 'No recorded topics available for this selection.'}</p></div></div><div className="sy-subjects">{subjects.map(name => {const rows = chapters.filter(ch => ch.subject === name);const count = rows.reduce((n,ch)=>n+ch.topics.length,0);const done = rows.reduce((n,ch)=>n+ch.topics.filter(t=>t.completed).length,0);return <Button variant="ghost" key={name} className={`sy-subject-card ${subject===name?'active':''}`} aria-pressed={subject===name} onClick={()=>setSubject(subject===name?'All':name)}><BookOpen size={22}/><span className="sy-subject-name">{name}</span><strong>{count ? `${Math.round(done*100/count)}%` : '—'}</strong><small>{done} / {count} topics completed</small></Button>})}</div></section>
      <div className="sy-filters"><div className="sy-filter-buttons">{['All','Completed','In Progress','Not Started','Needs Revision'].map(s => <Button variant="ghost" key={s} className={status===s?'active':''} aria-pressed={status===s} onClick={()=>setStatus(s)}>{s}</Button>)}</div><Button variant="ghost" className="sy-full-button" onClick={()=>setDetails(true)}><BookOpen size={17}/> {parent ? 'Child details & contacts' : 'Student roster & curriculum tools'}</Button></div>
      <p className="sy-scroll-hint" aria-hidden="true">Swipe to see all columns →</p>
      <div className="sy-table-wrap overflow-x-auto"><table className="sy-table"><thead><tr><th>Chapter / Topic</th><th>Subject</th><th>Progress</th><th>Status</th><th>Last Studied</th></tr></thead><tbody>{visible.map(ch=>{const done=ch.topics.filter(t=>t.completed).length;const last=ch.topics.map(t=>t.lastRevisedDate).filter((v):v is string=>!!v && Number.isFinite(Date.parse(v))).sort((a,b)=>Date.parse(b)-Date.parse(a))[0];const open=expanded===ch.id;return <React.Fragment key={ch.id}><tr className="sy-row"><td><Button variant="ghost" className="sy-chapter" aria-expanded={open} onClick={()=>setExpanded(open?null:ch.id)}><BookOpen size={20}/><span><strong>{ch.name}</strong><small>{ch.standardClass || 'Chapter'} · {done}/{ch.topics.length} topics</small></span></Button></td><td>{ch.subject}</td><td>{ch.topics.length ? `${Math.round(done*100/ch.topics.length)}%` : '—'}</td><td>{ch.status}</td><td><span className="sy-last-studied">{last ? formatAppDate(last) : '—'}</span></td></tr>{open && <tr><td colSpan={5} className="sy-details"><strong>Micro-topics</strong>{ch.topics.length ? <ul>{ch.topics.map(t=><li key={t.id}>{t.completed ? '✓' : '○'} {t.name}</li>)}</ul> : <p>No topics recorded.</p>}</td></tr>}</React.Fragment>})}</tbody></table>{!visible.length && <div className="sy-empty">{chapters.length ? 'No chapters match the selected filters.' : 'No syllabus progress is available for this selection.'}</div>}</div>
      <p className="sy-footnote">Progress is based on recorded topic completion. Open the full tracker for role-specific actions.</p>
    </div>}
  </main></div></DesktopShell></>;
}

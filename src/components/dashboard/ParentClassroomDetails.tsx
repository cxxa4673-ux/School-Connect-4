import React, { useMemo, useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileKpi, MobileKpiGrid, MobilePillStrip, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, ClipboardList, FileText } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { dateInAppZone, formatAppDate } from '../../lib/appDate';
import { clockLabel, slotsForDay, summarizeAttendance, weekdayIndex, workItems, type LearnerCampusPayload } from '../../lib/learnerCampus';
import type { TestAttempt } from '../../types';
import { LEGAL_CONTACT_EMAIL } from '../../data/legalContent';
import { ContactSupportForm } from '../features/ContactSupportForm';
import { Button } from '../ui/Button';
import './ParentClassroomDetails.css';

export type ParentClassroomPage = 'attendance' | 'timetable' | 'assigned' | 'help';
type Props = { page: ParentClassroomPage; onBack: () => void; linkedId: string | null; childName: string; data: LearnerCampusPayload | null; loading: boolean; error: string; onRetry: () => void; attempts: TestAttempt[]; onTests: () => void; onResult: (attempt: TestAttempt) => void };
const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const titles = { attendance: 'Attendance Record', timetable: 'Timetable & Homework', assigned: 'Assigned Test Series', help: 'Help, Support & Policies' };

export function ParentClassroomDetails(p: Props) {
  const { setCurrentView } = useApp();
  const today = dateInAppZone();
  const [year, initialMonth] = today.slice(0, 7).split('-').map(Number);
  const [monthOffset, setMonthOffset] = useState(0);
  const [day, setDay] = useState(weekdayIndex());
  const [filter, setFilter] = useState('All');
  const isMobileViewport = useIsMobileViewport();
  const monthDate = new Date(Date.UTC(year, initialMonth - 1 + monthOffset, 1));
  const monthYear = monthDate.getUTCFullYear(), monthNumber = monthDate.getUTCMonth() + 1;
  const month = `${monthYear}-${String(monthNumber).padStart(2, '0')}`;
  const monthName = monthDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const rows = (p.data?.attendance || []).filter(row => row.date.startsWith(month) && row.date <= today && ['present', 'absent', 'late'].includes(row.status));
  const summary = summarizeAttendance(rows);
  const byDate = new Map(rows.map(row => [row.date, row.status]));
  const missing = (key: string) => Boolean(p.error || p.data?.missing?.includes(key));
  const work = useMemo(() => p.data?.batch ? workItems({ assignments: p.data.assignments, marks: p.data.marks, submissions: p.data.submissions }) : [], [p.data]);
  const noSubmissions = Boolean(p.data?.missing?.includes('submissions') || p.data?.missing?.includes('marks'));
  const filteredWork = filter === 'All' || noSubmissions ? work : work.filter(item => item.state === filter);
  const attendanceReady = Boolean(p.linkedId && p.data && !p.loading && !missing('attendance'));
  const slots = p.data?.batch ? slotsForDay(p.data.timetable, day) : [];
  const daysInMonth = new Date(Date.UTC(monthYear, monthNumber, 0)).getUTCDate();
  const offset = monthDate.getUTCDay();
  const unavailable = !p.linkedId ? 'Link a child to see classroom information.' : p.loading ? 'Loading classroom information…' : p.error ? p.error : '';
  return (<>
    {isMobileViewport && (
      <MobileShell tone="parent">
        <div className="flex items-center gap-2">
          <MobileButton tone="parent" variant="ghost" onClick={p.onBack}>Back</MobileButton>
          <MobileSectionTitle tone="parent">{titles[p.page]}{p.page !== 'help' && p.linkedId ? ` — ${p.childName}` : ''}</MobileSectionTitle>
        </div>
        {p.page !== 'help' && unavailable && <p className="sc-text-11 text-amber-500" role={p.error ? 'alert' : 'status'}>{unavailable}</p>}
        {p.page === 'attendance' && (
          <>
            <MobileKpiGrid cols={2}>
              <MobileKpi tone="parent" label="Attendance" value={summary.percentage === null ? '—' : `${summary.percentage}%`} sub={`${rows.length} days this month`} />
              <MobileKpi tone="parent" label="Present / Absent" value={`${summary.present ?? 0}/${summary.absent ?? 0}`} sub={monthName} />
            </MobileKpiGrid>
            <div className="flex items-center gap-2">
              <MobileButton tone="parent" variant="ghost" onClick={() => setMonthOffset((m) => m - 1)}>Prev</MobileButton>
              <MobileBadge tone="parent">{monthName}</MobileBadge>
              <MobileButton tone="parent" variant="ghost" onClick={() => setMonthOffset((m) => m + 1)}>Next</MobileButton>
            </div>
            <MobileSectionTitle tone="parent">Recent Attendance Log</MobileSectionTitle>
            {attendanceReady ? rows.slice(0, 10).map((row) => (
              <MobileRowCard key={row.date} tone="parent" title={row.date} sub={row.status} />
            )) : <p className="sc-text-11">Attendance unavailable.</p>}
          </>
        )}
        {p.page === 'timetable' && (
          <>
            <MobilePillStrip items={['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => ({ id: String(i), label: d, active: day === i }))} onSelect={(id) => setDay(Number(id))} />
            <MobileSectionTitle tone="parent">Weekly Timetable</MobileSectionTitle>
            {slots.length === 0 && <p className="sc-text-11">No classes scheduled for this day.</p>}
            {slots.map((slot) => (
              <MobileRowCard key={`${slot.periodNo}-${slot.subject}`} tone="parent" title={slot.subject} sub={`Period ${slot.periodNo}${slot.startTime ? ` · ${slot.startTime}` : ''}${slot.endTime ? `-${slot.endTime}` : ''}`} />
            ))}
            <MobileSectionTitle tone="parent">Homework &amp; Assignments</MobileSectionTitle>
            <MobilePillStrip items={[{ id: 'All', label: 'All', active: filter === 'All' }, { id: 'submitted', label: 'Submitted', active: filter === 'submitted' }, { id: 'pending', label: 'Pending', active: filter === 'pending' }]} onSelect={setFilter} />
            {filteredWork.map((item, i) => (
              <MobileRowCard key={i} tone="parent" title={item.assignment.title || 'Assignment'} sub={item.state} />
            ))}
          </>
        )}
        {p.page === 'assigned' && (
          <MobileCard tone="parent">
            <p className="sc-text-11">Assigned series not started yet — your child can begin from their own dashboard.</p>
          </MobileCard>
        )}
        {p.page === 'help' && (
          <MobileCard tone="parent">
            <p className="sc-text-11">Contact Support — send a message from the Help section of the parent portal, or reply to the weekly summary email.</p>
          </MobileCard>
        )}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
  return <section className="pcd-page" data-testid={`parent-detail-${p.page}`}>
    <Button variant="ghost" onClick={p.onBack}><ArrowLeft size={15}/> Back to overview</Button>
    <header className="pcd-heading"><div><h2>{titles[p.page]}{p.page !== 'help' && p.linkedId ? ` — ${p.childName}` : ''}</h2><p>{p.page === 'help' ? 'Find support and read the current policies.' : 'Information for your linked child.'}</p></div></header>
    {p.page !== 'help' && unavailable && <div className="pcd-notice" role={p.error ? 'alert' : 'status'}>{unavailable}{p.error && <Button variant="secondary" onClick={p.onRetry}>Try again</Button>}</div>}
    {p.page === 'attendance' && <>
      <div className="pcd-stats"><article><span>Attendance</span><strong>{summary.percentage === null ? '—' : `${summary.percentage}%`}</strong><small>Of marked days, present or late</small></article><article><span>Present</span><strong>{attendanceReady ? summary.present : '—'}</strong><small>Marked present</small></article><article><span>Absent</span><strong>{attendanceReady ? summary.absent : '—'}</strong><small>Marked absent</small></article><article><span>Late</span><strong>{attendanceReady ? summary.late : '—'}</strong><small>Marked late</small></article></div>
      <div className="pcd-grid"><section className="pcd-card"><div className="pcd-card-heading"><h3>Monthly Attendance</h3><div><Button variant="ghost" aria-label="Previous month" onClick={() => setMonthOffset(n => n - 1)}><ChevronLeft size={17}/></Button><strong>{monthName}</strong><Button variant="ghost" aria-label="Next month" onClick={() => setMonthOffset(n => n + 1)} disabled={monthOffset >= 0}><ChevronRight size={17}/></Button></div></div>
        {attendanceReady ? <><div className="pcd-calendar" aria-label={`Attendance calendar for ${monthName}`}>{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d=><b key={d}>{d}</b>)}{Array.from({length:offset},(_,i)=><span key={`blank-${i}`}/>)}{Array.from({length:daysInMonth},(_,i)=>{const n=i+1, iso=`${month}-${String(n).padStart(2,'0')}`, status=byDate.get(iso);return <span className={`pcd-day ${status || ''}`} key={iso} aria-label={`${iso}: ${status || 'not marked'}`}><strong>{n}</strong><small>{status === 'present' ? 'P' : status === 'absent' ? 'A' : status === 'late' ? 'L' : '—'}</small></span>;})}</div><p className="pcd-caption">P Present · A Absent · L Late · — Not marked</p><p className="pcd-caption">Only available records are shown; the service returns up to 400 recent attendance entries.</p></> : <p className="pcd-caption">Attendance records are not available.</p>}
      </section><section className="pcd-card"><h3>Recent Attendance Log</h3>{!attendanceReady ? <p>Attendance unavailable.</p> : rows.length ? <div className="pcd-rows">{[...rows].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,10).map((row,i)=><div className="pcd-row" key={`${row.date}-${i}`}><div><strong>{formatAppDate(row.date)}</strong><small>{p.data?.batch?.name || 'Batch not available'}</small></div><span>{row.status}</span></div>)}</div> : <p>No attendance records available for this month.</p>}</section></div>
    </>}
    {p.page === 'timetable' && <div className="pcd-grid"><section className="pcd-card"><h3>Weekly Timetable</h3><div className="pcd-filters" aria-label="Choose timetable day">{days.map((name,i)=><Button key={name} variant="ghost" aria-pressed={day===i+1} onClick={()=>setDay(i+1)}>{name.slice(0,3)}</Button>)}</div><h4>{days[day-1]}</h4>{(!p.data || missing('timetable')) ? <p>Timetable unavailable.</p> : !p.data?.batch ? <p>No linked classroom batch available.</p> : slots.length ? <div className="pcd-rows">{slots.map(slot=><div className="pcd-row" key={slot.id}><div><strong>{clockLabel(slot.startTime) || `Period ${slot.periodNo}`}{slot.endTime ? ` – ${clockLabel(slot.endTime)}` : ''} · {slot.subject || 'Subject not specified'}</strong><small>{slot.teacherName || 'Teacher not specified'}{slot.room ? ` · ${slot.room}` : ''}</small></div><span>Scheduled</span></div>)}</div> : <p>No periods scheduled for this day.</p>}</section>
      <section className="pcd-card"><h3>Homework &amp; Assignments</h3><div className="pcd-filters" aria-label="Filter homework">{(noSubmissions ? ['All'] : ['All','pending','overdue','submitted','graded']).map(f=><Button key={f} variant="ghost" aria-pressed={filter===f} onClick={()=>setFilter(f)}>{f === 'All' ? f : f[0].toUpperCase()+f.slice(1)}</Button>)}</div>{(!p.data || missing('assignments')) ? <p>Assignments unavailable.</p> : filteredWork.length ? <div className="pcd-rows">{filteredWork.map(item=><div className="pcd-row" key={item.assignment.id}><div><strong>{item.assignment.title}</strong><small>{item.assignment.subject || 'Assignment'}{item.assignment.dueDate ? ` · Due ${formatAppDate(item.assignment.dueDate)}` : ''}</small></div><span>{noSubmissions ? 'Status unavailable' : item.state}</span></div>)}</div> : <p>No assignments in this view.</p>}</section></div>}
    {p.page === 'assigned' && <><section className="pcd-card pcd-assigned"><ClipboardList size={28}/><h3>Assigned series not available</h3><p>The linked-child classroom feed does not provide assigned test series. Recorded scorecards are shown below, but are not assumed to be assigned tests.</p><Button variant="secondary" onClick={p.onTests}>View all scorecards <ArrowRight size={14}/></Button></section><section className="pcd-card"><h3>Recent Recorded Scorecards</h3>{p.attempts.length ? <div className="pcd-series">{p.attempts.slice(0,6).map(a=><article key={a.id}><FileText size={20}/><h4>{a.testTitle || 'Untitled test'}</h4><p>{formatAppDate(a.completedAt || a.startedAt)} · {a.score} / {a.maxScore}</p><Button variant="secondary" onClick={()=>p.onResult(a)}>View result <ArrowRight size={14}/></Button></article>)}</div> : <p>No scorecards recorded yet.</p>}</section></>}
    {p.page === 'help' && <div className="pcd-grid pcd-help"><section className="pcd-card"><h3>Contact Support</h3><p>Send a message to the support team, or email <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>.</p><ContactSupportForm /></section><div className="pcd-help-column"><section className="pcd-card"><h3>Policies &amp; Guidelines</h3>{([['privacy','Privacy Policy'],['tos','Terms of Service'],['refund','Refund & Cancellation Policy'],['contact','Contact & Support']] as const).map(([view,label])=><Button key={view} variant="secondary" onClick={()=>setCurrentView(view)}>{label}<ArrowRight size={14}/></Button>)}</section><section className="pcd-card"><h3>Quick Help</h3><details><summary>How do I link a child?</summary><p>Use Link child to send a request. The student must accept it.</p></details><details><summary>Why is classroom data unavailable?</summary><p>Classroom details depend on a linked child and the records available from their school.</p></details><details><summary>Where can I find test results?</summary><p>Open the CBT Scorecards tab to view recorded attempts.</p></details></section></div></div>}
  </section>
    </DesktopShell>
  </>);
}

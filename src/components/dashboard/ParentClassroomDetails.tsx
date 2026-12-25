import React, { useMemo, useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileIconButton, MobileMiniStat, MobilePillStrip, MobileSectionTitle, MobileTap, MOBILE_TONES } from '../mobile/MobileLayout';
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
const DAY_TONE: Record<string, string> = {
  present: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
  absent: 'bg-rose-500/15 text-rose-700 dark:text-rose-400',
  late: 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
};
const POLICIES = [['privacy', 'Privacy Policy'], ['tos', 'Terms of Service'], ['refund', 'Refund & Cancellation Policy'], ['contact', 'Contact & Support']] as const;
const QUICK_HELP = [
  ['How do I link a child?', 'Use Link child to send a request. The student must accept it.'],
  ['Why is classroom data unavailable?', 'Classroom details depend on a linked child and the records available from their school.'],
  ['Where can I find test results?', 'Open the CBT Scorecards tab to view recorded attempts.'],
];
const titles = { attendance: 'Attendance Record', timetable: 'Timetable & Homework', assigned: 'Assigned Test Series', help: 'Help, Support & Policies' };

export function ParentClassroomDetails(p: Props) {
  const { setCurrentView } = useApp();
  const today = dateInAppZone();
  const [year, initialMonth] = today.slice(0, 7).split('-').map(Number);
  const [monthOffset, setMonthOffset] = useState(0);
  const [day, setDay] = useState(weekdayIndex());
  const [filter, setFilter] = useState('All');
  const isMobileViewport = useIsMobileViewport();
  const t = MOBILE_TONES.parent;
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
        <MobileTap onClick={p.onBack} className={`text-xs font-semibold ${t.accent}`}>← Back to overview</MobileTap>
        <div>
          <h1 className="text-sm font-bold">{titles[p.page]}</h1>
          <p className={`sc-text-11 ${t.muted}`}>{p.page === 'help' ? 'Find support and read the current policies.' : p.linkedId ? p.childName : 'No child linked'}</p>
        </div>
        {p.page !== 'help' && unavailable && (
          <MobileCard className="space-y-2">
            <p className="text-xs" role={p.error ? 'alert' : 'status'}>{unavailable}</p>
            {p.error && <MobileButton variant="ghost" onClick={p.onRetry}>Try again</MobileButton>}
          </MobileCard>
        )}
        {p.page === 'attendance' && (
          <>
            <div className="grid grid-cols-4 gap-1.5">
              <MobileMiniStat label="Attendance" value={summary.percentage === null ? '—' : `${summary.percentage}%`} valueClass={t.accent} />
              <MobileMiniStat label="Present" value={attendanceReady ? summary.present : '—'} valueClass="text-emerald-700 dark:text-emerald-400" />
              <MobileMiniStat label="Absent" value={attendanceReady ? summary.absent : '—'} valueClass="text-rose-700 dark:text-rose-400" />
              <MobileMiniStat label="Late" value={attendanceReady ? summary.late : '—'} valueClass="text-amber-700 dark:text-amber-400" />
            </div>
            <MobileCard className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <MobileIconButton tone="parent" ariaLabel="Previous month" onClick={() => setMonthOffset((n) => n - 1)}><ChevronLeft size={16} /></MobileIconButton>
                <h2 className="text-sm font-bold">{monthName}</h2>
                <MobileIconButton tone="parent" ariaLabel="Next month" disabled={monthOffset >= 0} onClick={() => setMonthOffset((n) => n + 1)}><ChevronRight size={16} /></MobileIconButton>
              </div>
              {attendanceReady ? (
                <>
                  <div className="grid grid-cols-7 gap-1 text-center" aria-label={`Attendance calendar for ${monthName}`}>
                    {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((name, i) => <span key={i} aria-hidden="true" className={`sc-text-10 font-semibold ${t.muted}`}>{name}</span>)}
                    {Array.from({ length: offset }, (_, i) => <span key={`blank-${i}`} />)}
                    {Array.from({ length: daysInMonth }, (_, i) => {
                      const iso = `${month}-${String(i + 1).padStart(2, '0')}`;
                      const status = byDate.get(iso);
                      return <span key={iso} aria-label={`${iso}: ${status || 'not marked'}`} className={`rounded-lg py-1.5 sc-text-11 font-semibold ${status ? DAY_TONE[status] : t.muted}`}>{i + 1}</span>;
                    })}
                  </div>
                  <p className={`sc-text-10 ${t.muted}`}>Green present · Red absent · Amber late · Plain not marked</p>
                </>
              ) : <p className={t.muted}>Attendance records are not available.</p>}
            </MobileCard>
            <MobileCard className="space-y-2 text-xs">
              <h2 className="text-sm font-bold">Recent Attendance Log</h2>
              {attendanceReady && [...rows].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10).map((row, i) => (
                <div key={`${row.date}-${i}`} className={`flex items-center justify-between gap-2 p-2.5 ${t.cardSoft}`}><span className="font-semibold">{formatAppDate(row.date)}</span><span className={`rounded-full px-2 py-0.5 sc-text-10 font-semibold capitalize ${DAY_TONE[row.status]}`}>{row.status}</span></div>
              ))}
              {!attendanceReady ? <p className={t.muted}>Attendance unavailable.</p> : !rows.length && <p className={t.muted}>No attendance records available for this month.</p>}
            </MobileCard>
          </>
        )}
        {p.page === 'timetable' && (
          <>
            <MobilePillStrip items={days.map((name, i) => ({ id: String(i + 1), label: name.slice(0, 3), active: day === i + 1 }))} onSelect={(id) => setDay(Number(id))} />
            <MobileCard className="space-y-2 text-xs">
              <h2 className="text-sm font-bold">{days[day - 1]}</h2>
              {slots.map((slot) => (
                <div key={slot.id} className={`flex items-center gap-2.5 p-2.5 ${t.cardSoft}`}>
                  <span className={`w-16 shrink-0 sc-text-11 font-semibold ${t.accent}`}>{clockLabel(slot.startTime) || `Period ${slot.periodNo}`}</span>
                  <div className="min-w-0"><div className="truncate font-semibold">{slot.subject || 'Subject not specified'}</div><div className={`truncate sc-text-10 ${t.muted}`}>{[slot.teacherName || 'Teacher not specified', slot.room].filter(Boolean).join(' · ')}</div></div>
                </div>
              ))}
              {(!p.data || missing('timetable')) ? <p className={t.muted}>Timetable unavailable.</p> : !p.data.batch ? <p className={t.muted}>No linked classroom batch available.</p> : !slots.length && <p className={t.muted}>No periods scheduled for this day.</p>}
            </MobileCard>
            <MobileSectionTitle>Homework &amp; Assignments</MobileSectionTitle>
            <MobilePillStrip items={(noSubmissions ? ['All'] : ['All', 'pending', 'overdue', 'submitted', 'graded']).map((id) => ({ id, label: id[0].toUpperCase() + id.slice(1), active: filter === id }))} onSelect={setFilter} />
            {filteredWork.map((item) => (
              <MobileRowCard key={item.assignment.id} title={item.assignment.title} sub={`${item.assignment.subject || 'Assignment'}${item.assignment.dueDate ? ` · Due ${formatAppDate(item.assignment.dueDate)}` : ''}`} right={<MobileBadge className="capitalize">{noSubmissions ? 'Status unavailable' : item.state}</MobileBadge>} />
            ))}
            {(!p.data || missing('assignments')) ? <MobileCard><p className={`text-xs ${t.muted}`}>Assignments unavailable.</p></MobileCard> : !filteredWork.length && <MobileCard><p className={`text-xs ${t.muted}`}>No assignments in this view.</p></MobileCard>}
          </>
        )}
        {p.page === 'assigned' && (
          <>
            <MobileCard className="space-y-2 text-xs">
              <h2 className="text-sm font-bold">Assigned series not available</h2>
              <p className={t.muted}>The school feed does not list assigned test series. Recorded scorecards are below.</p>
              <MobileButton variant="soft" onClick={p.onTests}>View all scorecards</MobileButton>
            </MobileCard>
            {p.attempts.slice(0, 6).map((attempt) => (
              <MobileRowCard key={attempt.id} title={attempt.testTitle || 'Untitled test'} sub={`${formatAppDate(attempt.completedAt || attempt.startedAt)} · ${attempt.score} / ${attempt.maxScore}`} right={<MobileButton variant="ghost" onClick={() => p.onResult(attempt)}>View result</MobileButton>} />
            ))}
            {!p.attempts.length && <MobileCard><p className={`text-xs ${t.muted}`}>No scorecards recorded yet.</p></MobileCard>}
          </>
        )}
        {p.page === 'help' && (
          <>
            <MobileCard className="space-y-2 text-xs">
              <h2 className="text-sm font-bold">Contact Support</h2>
              <p className={t.muted}>Send a message to the support team, or email <a className={`font-semibold ${t.accent}`} href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>.</p>
              <div className="sc-mob-account" data-tone="parent"><ContactSupportForm /></div>
            </MobileCard>
            <MobileCard className="space-y-1.5 text-xs">
              <h2 className="text-sm font-bold">Policies &amp; Guidelines</h2>
              {POLICIES.map(([view, label]) => <MobileTap key={view} onClick={() => setCurrentView(view)} className={`flex w-full items-center justify-between p-2.5 text-left font-semibold ${t.cardSoft}`}><span>{label}</span><ChevronRight size={14} aria-hidden="true" /></MobileTap>)}
            </MobileCard>
            <MobileCard className="space-y-2 text-xs">
              <h2 className="text-sm font-bold">Quick Help</h2>
              {QUICK_HELP.map(([question, answer]) => <details key={question} className={`p-2.5 ${t.cardSoft}`}><summary className="font-semibold">{question}</summary><p className={`mt-1 ${t.muted}`}>{answer}</p></details>)}
            </MobileCard>
          </>
        )}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
  <section className="pcd-page" data-testid={`parent-detail-${p.page}`}>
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
    {p.page === 'help' && <div className="pcd-grid pcd-help"><section className="pcd-card"><h3>Contact Support</h3><p>Send a message to the support team, or email <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>.</p>{!isMobileViewport && <ContactSupportForm />}</section><div className="pcd-help-column"><section className="pcd-card"><h3>Policies &amp; Guidelines</h3>{POLICIES.map(([view,label])=><Button key={view} variant="secondary" onClick={()=>setCurrentView(view)}>{label}<ArrowRight size={14}/></Button>)}</section><section className="pcd-card"><h3>Quick Help</h3>{QUICK_HELP.map(([question,answer])=><details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</section></div></div>}
  </section>
    </DesktopShell>
  </>);
}

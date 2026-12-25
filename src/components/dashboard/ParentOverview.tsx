import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileKpiGrid, MobileKpi, MobileSelect, MOBILE_TONES, MobileTap } from '../mobile/MobileLayout';
import { ArrowRight, BarChart3, Bell, BookOpen, Building2, CalendarCheck, CheckSquare, ClipboardCheck, Clock, FileText, Flame, Menu, MessageSquare, Moon, Plus, RefreshCw, Sparkles, Sun, Trophy } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useOptionalTheme } from '../../context/ThemeContext';
import { fetchLearnerClassroom } from '../../services/learnerClassroomService';
import { dateInAppZone, formatAppDate, minutesInAppZone } from '../../lib/appDate';
import { clockLabel, slotsForDay, summarizeAttendance, weekdayIndex, workItems, type LearnerCampusPayload, type LearnerTimetableSlot } from '../../lib/learnerCampus';
import { lowAttendanceReading } from '../../lib/attendanceAlerts';
import type { TestAttempt } from '../../types';
import { Button } from '../ui/Button';
import { NotificationSettings } from '../settings/NotificationSettings';
import { MOBILE_NAV_SELECT_EVENT } from '../layout/MobileBottomNavigation';
import './ParentOverview.css';
import { NoticeBoard } from '../family/NoticeBoard';
import { ParentDeskPanel } from '../family/ParentDeskPanel';
import { ParentClassroomDetails, type ParentClassroomPage } from './ParentClassroomDetails';

type Props = {
  linkedId: string | null;
  childName: string;
  roster: string[];
  nameForChild: (code: string) => string;
  onChildChange: (code: string) => void;
  attempts: TestAttempt[];
  syllabusPercent: number;
  doneTopics: number;
  totalTopics: number;
  avgAccuracy: number;
  testDays: number;
  syncLabel: string;
  onLink: () => void;
  onTests: () => void;
  onReport: () => void;
  onGenerateReport: () => void;
  pendingRequests: number;
  onSyllabus: () => void;
  onChat: () => void;
  onOverview: () => void;
  onResult: (attempt: TestAttempt) => void;
  chatError: string | null;
  reportBusy: boolean;
};

type WorkFilter = 'All' | 'pending' | 'overdue' | 'submitted' | 'graded';
const timeMinutes = (value: string | null) => {
  if (!value || !/^\d{2}:\d{2}$/.test(value)) return null;
  const [hour, minute] = value.split(':').map(Number);
  return hour * 60 + minute;
};
function periodStatus(slot: LearnerTimetableSlot): string {
  const start = timeMinutes(slot.startTime), end = timeMinutes(slot.endTime), now = minutesInAppZone();
  if (start === null || end === null || end <= start) return 'Scheduled';
  return now >= end ? 'Completed' : now >= start ? 'Ongoing' : 'Upcoming';
}

export function ParentOverview(props: Props) {
  const { currentUser, toggleSidebar, setIsProfileModalOpen, notifyParentEvent } = useApp();
  const theme = useOptionalTheme();
  const [data, setData] = useState<LearnerCampusPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [filter, setFilter] = useState<WorkFilter>('All');
  const [notifications, setNotifications] = useState(false);
  const deskRef = useRef<HTMLDivElement>(null);
  const [detailPage, setDetailPage] = useState<ParentClassroomPage | null>(null);
  const isMobileViewport = useIsMobileViewport();
  useEffect(() => {
    const onMobileNavSelect = (event: Event) => {
      const detail = (event as CustomEvent<{ view?: string | null; kind?: string; isHome?: boolean }>).detail;
      if (!detail) return;
      setNotifications(false);
      if (detail.isHome || detail.view === 'parent-mirror') {
        setDetailPage(null);
      }
    };
    window.addEventListener(MOBILE_NAV_SELECT_EVENT, onMobileNavSelect);
    return () => window.removeEventListener(MOBILE_NAV_SELECT_EVENT, onMobileNavSelect);
  }, []);
  useEffect(() => {
    let cancelled = false;
    setData(null); setError('');
    if (!props.linkedId) { setLoading(false); return () => { cancelled = true; }; }
    setLoading(true);
    fetchLearnerClassroom(currentUser as unknown as Record<string, unknown>, props.linkedId)
      .then(result => {
        if (cancelled) return;
        if (result.ok && result.data) setData(result.data);
        else setError(result.message || 'Class details could not be loaded.');
      }).catch(() => { if (!cancelled) setError('Class details could not be loaded. Please try again.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [currentUser, props.linkedId, refresh]);

  const today = dateInAppZone();
  const [year, month] = today.split('-').map(Number);
  const monthPrefix = today.slice(0, 7);
  const monthRows = (data?.attendance || []).filter(row => row.date.startsWith(monthPrefix) && row.date <= today && ['present','absent','late'].includes(row.status));
  const attendance = summarizeAttendance(monthRows);

  // Low-attendance alert: real consumer of the parent's `attendanceLow`
  // preference. Fires once per child per month when the reading is under the
  // threshold; the dedupe key keeps mobile + desktop mounts from double-firing.
  const lowAttendance = useMemo(
    () => (data ? lowAttendanceReading(monthRows) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, monthPrefix, today]
  );
  const attendanceAlertOn = currentUser.notificationPrefs?.attendanceLow !== false;
  useEffect(() => {
    if (!props.linkedId || !lowAttendance || !attendanceAlertOn) return;
    const safe = (v: unknown) => String(v ?? '').replace(/[^\w-]/g, '').slice(0, 60);
    const key = `sc_attendance_alert_${safe(currentUser.id)}_${safe(props.linkedId)}_${monthPrefix}`;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, today);
    } catch {
      /* private mode: fall through, at most one alert per mount */
    }
    notifyParentEvent(
      'attendanceLow',
      `📉 ${props.childName}'s attendance is low`,
      `${lowAttendance.percentage}% present across ${lowAttendance.marked} marked days this month (alert below 75%).`,
      '/?view=parent-reports'
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lowAttendance, attendanceAlertOn, props.linkedId, props.childName, monthPrefix]);
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const offset = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const attendanceByDate = new Map(monthRows.map(row => [row.date, row.status]));
  const attendanceMissing = Boolean(error || data?.missing?.includes('attendance'));
  const timetableMissing = Boolean(error || data?.missing?.includes('timetable'));
  const assignmentsMissing = Boolean(error || data?.missing?.includes('assignments'));
  const submissionsMissing = Boolean(data?.missing?.includes('submissions'));
  const periods = data?.batch ? slotsForDay(data.timetable, weekdayIndex()) : [];
  const work = useMemo(() => data?.batch ? workItems({ assignments: data.assignments, marks: data.marks, submissions: data.submissions }) : [], [data]);
  const visibleWork = filter === 'All' || submissionsMissing ? work : work.filter(item => item.state === filter);
  const stats = [
    { title: 'Syllabus Progress', value: props.totalTopics ? `${props.syllabusPercent}%` : '—', detail: props.totalTopics ? `${props.doneTopics} of ${props.totalTopics} topics complete` : 'No syllabus data yet', icon: CalendarCheck, tone: 'green', percent: props.totalTopics ? props.syllabusPercent : null },
    { title: 'Avg Test Accuracy', value: props.attempts.length ? `${props.avgAccuracy}%` : '—', detail: props.attempts.length ? `Across ${props.attempts.length} tests` : 'No recorded tests yet', icon: Trophy, tone: 'blue', percent: props.attempts.length ? props.avgAccuracy : null },
    { title: 'Tests Completed', value: props.linkedId ? String(props.attempts.length) : '—', detail: 'Recorded scorecards', icon: ClipboardCheck, tone: 'purple', percent: null },
    { title: 'Test Activity', value: props.linkedId ? String(props.testDays) : '—', detail: 'Days with a completed test', icon: Flame, tone: 'orange', percent: null },
  ];
  const detail = detailPage && <ParentClassroomDetails key={`${props.linkedId || 'none'}-${detailPage}`} page={detailPage} onBack={() => setDetailPage(null)} linkedId={props.linkedId} childName={props.childName} data={data} loading={loading} error={error} onRetry={() => setRefresh(x => x + 1)} attempts={props.attempts} onTests={props.onTests} onResult={props.onResult} />;
  return <>{isMobileViewport && (detail ? <MobileShell tone="parent">{detail}</MobileShell> : <MobileShell tone="parent">
      {props.linkedId ? <MobileCard tone="parent" className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className={`sc-text-10 font-bold uppercase ${MOBILE_TONES.parent.accent}`}>{data?.batch ? 'Enrolled campus & batch' : 'Linked child'}</p>
            <h1 className="truncate text-base font-bold leading-snug" style={{ fontFamily: "'Newsreader', Georgia, serif" }}>{props.childName}</h1>
            <p className={`truncate sc-text-10 ${MOBILE_TONES.parent.muted}`}>{data?.batch?.name ? `${data.batch.name} · ` : ''}<span className="font-mono">{props.linkedId}</span></p>
          </div>
          <MobileButton tone="parent" className="shrink-0" onClick={() => setIsProfileModalOpen(true)}>Profile</MobileButton>
        </div>
        {props.roster.length > 1 && <MobileSelect tone="parent" aria-label="Choose child" value={props.linkedId} onChange={e=>props.onChildChange(e.target.value)}>
          {props.roster.map(code=><option key={code} value={code}>{props.nameForChild(code)}</option>)}
        </MobileSelect>}
        {props.chatError && <p role="alert" className="sc-text-11 text-rose-600 dark:text-rose-400">{props.chatError}</p>}
      </MobileCard> : <MobileCard tone="parent" className="space-y-2.5">
        <h1 className="text-base font-bold" style={{ fontFamily: "'Newsreader', Georgia, serif" }}>Child Live Overview</h1>
        <p className={`sc-text-11 ${MOBILE_TONES.parent.muted}`}>Link a child to see live progress{props.pendingRequests ? ` · ${props.pendingRequests} request pending` : ''}</p>
        <MobileButton tone="parent" full onClick={props.onLink}>Link Child</MobileButton>
      </MobileCard>}
      <MobileKpiGrid>
        <MobileKpi plain tone="parent" label="Syllabus Progress" value={stats[0].value} sub={stats[0].detail} valueClass="text-emerald-600 dark:text-emerald-400" />
        <MobileKpi plain tone="parent" label="Avg Accuracy" value={stats[1].value} sub={stats[1].detail} valueClass={MOBILE_TONES.parent.accent} />
        <MobileKpi plain tone="parent" label="Tests Completed" value={stats[2].value} sub={props.linkedId ? `On ${props.testDays} day${props.testDays === 1 ? '' : 's'}` : 'Recorded scorecards'} />
        <MobileKpi plain tone="parent" label="Attendance" value={attendance.percentage === null ? '—' : `${attendance.percentage}%`} sub={attendanceMissing ? 'Not available' : 'This month'} valueClass="text-amber-600 dark:text-amber-400" />
      </MobileKpiGrid>
      {error && <p role="alert" className="flex items-center justify-between gap-2 sc-text-11 text-rose-600 dark:text-rose-400"><span>{error}</span><MobileButton tone="parent" variant="ghost" onClick={() => setRefresh(x => x + 1)}>Try again</MobileButton></p>}
      <MobileCard tone="parent" className="space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs font-bold"><h2>Today’s Periods</h2><span className={`truncate ${MOBILE_TONES.parent.muted}`}>{data?.batch?.name || `${periods.length} periods`}</span></div>
        {periods.length ? periods.map(period=>{const state=periodStatus(period);return (
          <div key={period.id} className={`flex items-center justify-between gap-2 p-2 text-xs ${MOBILE_TONES.parent.cardSoft} !rounded-lg !border-0`}>
            <span className="min-w-0"><span className="block truncate">{period.startTime ? clockLabel(period.startTime) : `Period ${period.periodNo}`} · {period.subject}</span>{period.teacherName && <span className={`block truncate sc-text-10 ${MOBILE_TONES.parent.muted}`}>{period.teacherName}</span>}</span>
            <span className={`shrink-0 ${state==='Completed'?'text-emerald-600 dark:text-emerald-400':state==='Ongoing'?MOBILE_TONES.parent.accent:'text-amber-600 dark:text-amber-400'}`}>{state}</span>
          </div>);}) : <p className={`sc-text-11 ${MOBILE_TONES.parent.muted}`}>{loading ? 'Loading today’s classes…' : timetableMissing ? 'The timetable is not available.' : 'No periods scheduled today.'}</p>}
      </MobileCard>
      <div className="grid grid-cols-3 gap-1.5">
        {([['Attendance', () => setDetailPage('attendance')], ['Timetable', () => setDetailPage('timetable')], ['Test Series', () => setDetailPage('assigned')], ['Syllabus', props.onSyllabus], ['Message', props.onChat], ['Book PTM', () => deskRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })]] as [string, () => void][]).map(([label, open]) => (
          <MobileTap key={label} type="button" onClick={open} className={`${MOBILE_TONES.parent.card} p-2.5 text-center sc-text-11 font-semibold ${label === 'Book PTM' ? MOBILE_TONES.parent.accent : ''}`}>{label}</MobileTap>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <MobileTap onClick={() => setDetailPage('help')} className={`${MOBILE_TONES.parent.card} py-2 text-center sc-text-11 font-semibold`}>Help &amp; Support</MobileTap>
        <MobileButton tone="parent" className="font-bold" onClick={props.onGenerateReport} disabled={props.reportBusy || !props.linkedId}>{props.reportBusy ? 'Generating…' : 'Generate Report'} <Sparkles size={13} aria-hidden="true" /></MobileButton>
      </div>
      <MobileCard tone="parent" className="space-y-2">
        <div className="flex items-center justify-between text-xs font-bold"><h2>Attendance Summary ({new Date(Date.UTC(year, month - 1, 1)).toLocaleString('en-IN', { month: 'short', timeZone: 'UTC' })})</h2>{monthRows.length > 0 && <span className="text-emerald-600 dark:text-emerald-400">{attendance.present}/{monthRows.length} P</span>}</div>
        {monthRows.length ? <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: days }, (_, i) => { const date = `${monthPrefix}-${String(i + 1).padStart(2, '0')}`; const status = attendanceByDate.get(date); return (
            <div key={date} title={`${date}: ${status || 'no register'}`} className={`rounded-lg py-1.5 text-center sc-text-10 font-bold leading-tight ${status==='present'?'bg-emerald-500/20 text-emerald-700 dark:text-emerald-400':status==='absent'?'bg-rose-500/20 text-rose-700 dark:text-rose-400':status==='late'?'bg-amber-500/20 text-amber-700 dark:text-amber-400':`bg-[#f8f1e7] dark:bg-[#22313b] ${MOBILE_TONES.parent.muted}`}`}>{i + 1}<br />{status==='present'?'P':status==='absent'?'A':status==='late'?'L':'—'}</div>
          ); })}
        </div> : <p className={`sc-text-11 ${MOBILE_TONES.parent.muted}`}>{loading ? 'Loading attendance…' : attendanceMissing ? 'Attendance is not available.' : 'No attendance records this month.'}</p>}
      </MobileCard>
      {monthRows.length > 0 && <MobileCard tone="parent" className="space-y-2">
        <div className="flex items-center justify-between"><h2 className="text-sm font-bold">Recent Attendance Log</h2>{attendance.percentage !== null && <span className="sc-text-10 font-semibold text-emerald-600 dark:text-emerald-400">{attendance.percentage}% this month</span>}</div>
        <div className="grid grid-cols-5 gap-1.5 text-center">{[...monthRows].sort((a, b) => a.date.localeCompare(b.date)).slice(-5).map(row => (
          <div key={row.date} className={`${MOBILE_TONES.parent.cardSoft} !rounded-lg py-1.5`}><div className={`sc-text-10 ${MOBILE_TONES.parent.muted}`}>{formatAppDate(row.date).split(' ').slice(0, 2).join(' ')}</div><div className={`text-xs font-bold ${row.status==='present'?'text-emerald-600 dark:text-emerald-400':row.status==='late'?'text-amber-600 dark:text-amber-400':'text-rose-600 dark:text-rose-400'}`}>{row.status==='present'?'P':row.status==='late'?'L':'A'}</div></div>
        ))}</div>
      </MobileCard>}
      <MobileCard tone="parent" className="space-y-2">
        <div className="flex items-center justify-between"><h2 className="text-sm font-bold">Recent CBT Scorecards</h2><MobileTap onClick={props.onTests} className={`sc-text-11 font-semibold ${MOBILE_TONES.parent.accent}`}>View all →</MobileTap></div>
        {props.attempts.length ? props.attempts.slice(0,3).map(a=>(
          <MobileTap key={a.id} type="button" onClick={()=>props.onResult(a)} className={`flex w-full items-center justify-between gap-2 p-2.5 text-left text-xs ${MOBILE_TONES.parent.cardSoft}`}>
            <span className="min-w-0"><span className="block font-semibold">{a.testTitle||'Test'}</span><span className={`block sc-text-10 ${MOBILE_TONES.parent.muted}`}>{a.completedAt?`${formatAppDate(a.completedAt)} · `:''}Tap for solutions</span></span>
            <span className="shrink-0 text-right"><span className={`block font-bold ${MOBILE_TONES.parent.accent}`}>{a.score} / {a.maxScore}</span>{Number.isFinite(a.accuracy) && <span className="block sc-text-10 text-emerald-600 dark:text-emerald-400">{Math.round(a.accuracy)}% acc</span>}</span>
          </MobileTap>
        )) : <p className={`sc-text-11 ${MOBILE_TONES.parent.muted}`}>No recorded scorecards yet.</p>}
      </MobileCard>
      <MobileCard tone="parent" className="space-y-2">
        <div className="flex items-center justify-between gap-2"><h2 className="text-xs font-bold">Homework &amp; Assignments</h2>
          <div className="flex shrink-0 gap-1">{([['All','All'],['pending','Pending'],['submitted','Submitted']] as [WorkFilter,string][]).map(([id,label])=>(
            <MobileTap key={id} type="button" aria-pressed={filter===id} onClick={()=>setFilter(id)} className={`rounded px-2 py-0.5 sc-text-10 font-semibold ${filter===id?MOBILE_TONES.parent.accentSolid:`bg-[#f8f1e7] dark:bg-[#22313b] ${MOBILE_TONES.parent.muted}`}`}>{label}</MobileTap>
          ))}</div>
        </div>
        {visibleWork.length ? visibleWork.slice(0,6).map(item=>(
          <div key={item.assignment.id} className="flex items-center justify-between gap-2 rounded-xl bg-[#f8f1e7] p-2.5 text-xs dark:bg-[#22313b]"><span className="min-w-0">{item.assignment.title}{item.assignment.subject ? <span className={MOBILE_TONES.parent.muted}> · {item.assignment.subject}</span> : null}</span><span className={`shrink-0 font-semibold capitalize ${item.state==='submitted'||item.state==='graded'?'text-emerald-600 dark:text-emerald-400':item.state==='overdue'?'text-rose-600 dark:text-rose-400':'text-amber-600 dark:text-amber-400'}`}>{String(item.state)}</span></div>
        )) : <p className={`sc-text-11 ${MOBILE_TONES.parent.muted}`}>{loading ? 'Loading homework…' : assignmentsMissing ? 'Homework is not available.' : 'No work here.'}</p>}
        {work.length > 6 && <MobileButton tone="parent" variant="ghost" full onClick={()=>setDetailPage('timetable')}>See all {work.length}</MobileButton>}
      </MobileCard>
      {props.linkedId && <NoticeBoard tone="parent" childId={props.linkedId} />}
      <div ref={deskRef} className="scroll-mt-20">{props.linkedId && <ParentDeskPanel childId={props.linkedId} childName={props.childName} />}</div>
      <MobileButton tone="parent" variant="ghost" full aria-expanded={notifications} onClick={()=>setNotifications(!notifications)}>{notifications ? 'Close notification settings' : 'Notifications'}</MobileButton>
      {notifications && <NotificationSettings />}
    </MobileShell>)}<DesktopShell className="h-full"><div className="parent-overview" data-testid="parent-overview">
    <div className="po-top sc-mob-par-topbar">
      <div className="po-top-left"><Button variant="ghost" aria-label="Open navigation" onClick={toggleSidebar} className="po-menu"><Menu size={20}/></Button>
        {props.linkedId && props.roster.length > 1 ? <label className="po-child"><span className="po-avatar">{props.childName.slice(0,1).toUpperCase()}</span><span><strong>{props.childName}</strong><small>{props.linkedId}</small><select aria-label="Choose child" value={props.linkedId} onChange={e => props.onChildChange(e.target.value)}>{props.roster.map(code => <option key={code} value={code}>{props.nameForChild(code)} · {code}</option>)}</select></span></label> : <div className="po-child"><span className="po-avatar">{props.linkedId ? props.childName.slice(0,1).toUpperCase() : '∗'}</span><span><strong>{props.childName}</strong><small>{props.linkedId || 'Link a child to see their progress'}</small></span></div>}
      </div>
      <div className="po-controls"><Button variant="secondary" onClick={props.onLink} className="sc-mob-hide"><Plus size={16}/> Link Child{props.pendingRequests ? ` · ${props.pendingRequests} pending` : ''}</Button>{theme && <Button variant="ghost" aria-label={`Switch to ${theme.theme === 'dark' ? 'light' : 'dark'} theme`} onClick={theme.toggleTheme} className="sc-mob-par-icon"><Sun size={16}/><Moon size={16}/></Button>}<Button variant="ghost" aria-label="Notification settings" aria-expanded={notifications} onClick={() => setNotifications(!notifications)} className="sc-mob-par-icon"><Bell size={18}/></Button><Button variant="ghost" aria-label="Open profile" onClick={() => setIsProfileModalOpen(true)} className="sc-mob-only sc-mob-par-avatar"><span>{(currentUser.name || 'P').slice(0, 1).toUpperCase()}</span></Button></div>
    </div>
    <header className="po-heading"><div><h1>Child Live Overview</h1><p>{props.linkedId ? `Keep track of ${props.childName}’s learning journey, scores and progress.` : 'Link your child to see their learning journey, scores and progress.'}</p></div><span><CalendarCheck size={16}/> {props.linkedId ? props.syncLabel : 'No child linked'}</span></header>
    <div className="hidden md:block"><nav className="po-tabs no-scrollbar sc-mob-par-tabs" aria-label="Parent dashboard sections"><Button variant="ghost" aria-label="Open Overview" aria-current="page" onClick={() => { setDetailPage(null); props.onOverview(); }}>Overview</Button><Button variant="ghost" aria-label="Open AI reports" onClick={props.onReport}>AI reports</Button><Button variant="ghost" aria-label="Open Scorecards" onClick={props.onTests}>Scorecards</Button><Button variant="ghost" aria-label="Open Link child" onClick={props.onLink}>Link child</Button></nav></div>
    {notifications && <aside className="po-notifications" aria-label="Notification settings"><NotificationSettings /></aside>}
    {detail ? detail : <>
    <div className="pcd-shortcuts" aria-label="More parent resources"><Button variant="secondary" onClick={() => setDetailPage('assigned')}>Assigned Test Series</Button><Button variant="secondary" onClick={() => setDetailPage('attendance')}>Attendance Record</Button><Button variant="secondary" onClick={() => setDetailPage('timetable')}>Timetable &amp; Homework</Button><Button variant="secondary" onClick={() => setDetailPage('help')}>Help &amp; Support</Button></div>
    <section className="po-stats" aria-label="Child progress summary">{stats.map(({title,value,detail,icon:Icon,tone,percent}) => <article key={title} className={`po-stat po-${tone}`}><div><span className="po-stat-icon"><Icon size={21}/></span><div><h2>{title}</h2><strong>{value}</strong><p>{detail}</p></div></div>{percent !== null && <div className="po-track"><i style={{width:`${Math.max(0,Math.min(100,percent))}%`}}/></div>}</article>)}</section>
    {props.linkedId && !isMobileViewport && <div className="mt-4 space-y-3"><NoticeBoard tone="parent" childId={props.linkedId} /><ParentDeskPanel childId={props.linkedId} childName={props.childName} /></div>}
    <section className="po-middle"><article className="po-card po-scorecards"><div className="po-card-title"><div><h2>Recent CBT Scorecards</h2><p>{props.linkedId ? `${props.childName}’s recorded test performance.` : 'Link a child to see their results.'}</p></div><Button variant="secondary" onClick={props.onTests}>View all scorecards <ArrowRight size={14}/></Button></div>
      {props.attempts.length ? <div className="po-score-list">{props.attempts.slice(0,4).map(a => <div className="po-score" key={a.id}><span className="po-score-icon"><FileText size={18}/></span><div className="po-score-name"><strong>{a.testTitle || 'Untitled test'}</strong><small>{a.targetExam || 'Recorded test'}</small></div><div><strong>{a.score} / {a.maxScore}</strong><small>{formatAppDate(a.completedAt || a.startedAt)}</small></div><Button variant="ghost" onClick={() => props.onResult(a)} aria-label={`Open full result for ${a.testTitle}`}>View <ArrowRight size={14}/></Button></div>)}</div> : <p className="po-empty">{props.linkedId ? 'No test results recorded yet.' : 'No child linked yet.'}</p>}
      <div className="po-score-actions"><Button variant="primary" onClick={props.onGenerateReport} disabled={props.reportBusy}><Sparkles size={16}/> {props.reportBusy ? 'Building report…' : 'Generate AI report'}</Button><Button variant="secondary" onClick={props.onSyllabus}><BarChart3 size={16}/> View Syllabus Progress</Button><Button variant="ghost" onClick={props.onChat}><MessageSquare size={16}/> Chat with child</Button></div>{props.chatError && <p role="alert" className="po-error">{props.chatError}</p>}</article>
      <div className="po-rail"><article className="po-card"><div className="po-card-title"><h2>Enrolled Campus &amp; Batch</h2>{props.linkedId && <Button variant="ghost" onClick={() => setRefresh(n=>n+1)} aria-label="Refresh class details"><RefreshCw size={16}/></Button>}</div>{loading ? <p role="status">Loading class details…</p> : error ? <p className="po-error" role="alert">{error}</p> : <div className="po-campus"><Building2 size={22}/><div><strong>{data?.campus?.name || 'No campus information'}</strong><p>{data?.batch?.name || (props.linkedId ? 'No batch assigned or shared yet.' : 'Link a child to see campus details.')}</p>{data?.campus?.code && <small>Campus ID · {data.campus.code}</small>}</div></div>}</article>
      <article className="po-card"><h2>Notifications &amp; updates</h2><p>Manage browser alerts and reminders on this device.</p><Button variant="secondary" onClick={() => setNotifications(!notifications)} aria-expanded={notifications}><Bell size={16}/> {notifications ? 'Hide notification settings' : 'Manage notifications'}</Button><p className="po-note">WhatsApp alerts and automatic weekly digests are not currently configured here.</p></article></div></section>
    <section className="po-bottom" aria-label="Classroom overview"><article className="po-card"><div className="po-card-title"><h2>Attendance Summary</h2><span>{new Date(Date.UTC(year,month-1,1)).toLocaleDateString('en-IN',{month:'short',year:'numeric',timeZone:'UTC'})}</span></div><p><strong className="po-percent">{attendance.percentage === null ? '—' : `${attendance.percentage}%`}</strong> {loading ? 'Loading attendance…' : attendanceMissing ? 'Attendance unavailable' : attendance.marked ? `${attendance.present + attendance.late}/${attendance.marked} marked days present` : 'No attendance marked this month'}</p><div className="po-calendar" aria-label="Attendance calendar">{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(day=><b key={day}>{day}</b>)}{Array.from({length:offset},(_,i)=><span key={`blank-${i}`} />)}{Array.from({length:days},(_,i)=>{const day=i+1;const iso=`${monthPrefix}-${String(day).padStart(2,'0')}`;const status=attendanceByDate.get(iso);return <span key={iso} className={`po-day ${status || ''}`} title={`${iso}: ${status || 'not marked'}`} aria-label={`${iso}: ${status || 'not marked'}`}><small>{day}</small><b>{status === 'present' ? 'P' : status === 'absent' ? 'A' : status === 'late' ? 'L' : '—'}</b></span>})}</div><p className="po-legend">P Present · A Absent · L Late · — Not marked</p></article>
      <article className="po-card"><div className="po-card-title"><h2>Today’s Periods</h2><span>{periods.length} periods</span></div>{periods.length ? <div className="po-rows">{periods.map(p=><div className="po-row" key={p.id}><div><strong>{clockLabel(p.startTime) || `Period ${p.periodNo}`} · {p.subject || 'Subject not specified'}</strong><small><Clock size={12}/> {p.teacherName || 'Teacher not specified'}{p.room ? ` · ${p.room}` : ''}</small></div><span>{periodStatus(p)}</span></div>)}</div> : <p className="po-empty">{loading ? 'Loading timetable…' : timetableMissing ? 'Timetable unavailable.' : 'No periods available for today.'}</p>}</article>
      <article className="po-card"><div className="po-card-title"><h2>Homework &amp; Assignments</h2><span>{work.length} tasks</span></div><div className="po-filters" aria-label="Filter assignments">{(submissionsMissing ? (['All'] as const) : (['All','pending','overdue','submitted','graded'] as const)).map(f=><Button key={f} variant="ghost" aria-pressed={filter===f} onClick={()=>setFilter(f)}>{f === 'All' ? f : f[0].toUpperCase()+f.slice(1)}</Button>)}</div>{visibleWork.length ? <div className="po-rows">{visibleWork.map(item=><div className="po-row" key={item.assignment.id}><div><strong>{item.assignment.title}</strong><small><CheckSquare size={12}/> {item.assignment.subject || 'Assignment'}{item.assignment.dueDate ? ` · Due ${formatAppDate(item.assignment.dueDate)}` : ''}</small></div><span>{submissionsMissing ? 'Status unavailable' : item.state}</span></div>)}</div> : <p className="po-empty">{loading ? 'Loading assignments…' : assignmentsMissing ? 'Assignments unavailable.' : 'No assignments in this view.'}</p>}</article></section></>}
  </div></DesktopShell></>;
}

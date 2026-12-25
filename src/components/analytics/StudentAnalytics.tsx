import { TemplateButton } from '../ui/TemplateButton';
import React, { useEffect, useMemo, useState } from 'react';
import { Activity, ArrowLeft, BarChart3, ChevronDown, ChevronLeft, ChevronRight, Clock3, Download, FileText, Flame, Menu, Sparkles, Target, TrendingDown, TrendingUp } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useStudy } from '../../context/StudyContext';
import { StudentHistorySidebar } from '../history/StudentTestHistory';
import { useReadiness } from '../preparation/ReadinessOverview';
import { StudyAnalyticsView } from './StudyAnalyticsView';
import { ownAttempts } from '../../lib/preparation';
import { consumeAnalyticsOpen, requestRevisionOpen } from '../../lib/studyHandoff';
import { currentStreakDays } from '../../lib/dailyGoals';
import { dayKey } from '../../lib/studyKit';
import { formatAppDate } from '../../lib/appDate';
import { avatarSrc } from '../../lib/avatar';
import type { TestAttempt } from '../../types';
import { MOBILE_NAV_SELECT_EVENT } from '../layout/MobileBottomNavigation';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MistakeReasonSummary } from '../family/MistakeReasons';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileKpiGrid, MobileKpi, MobileRowCard, MobileSectionTitle, MOBILE_TONES, MobilePillStrip, MobileSelect, MobileTap } from '../mobile/MobileLayout';
import './StudentAnalytics.css';
import { MobileTopbar } from '../mobile/MobileTopbar';

type PhoneTab = 'overview' | 'time' | 'patterns' | 'performance';
const PHONE_TABS: [PhoneTab, string][] = [['overview','Overview'],['time','Time'],['patterns','Patterns'],['performance','Performance']];
const HEAT = ['rgba(148,163,184,0.14)','rgba(16,185,129,0.28)','rgba(16,185,129,0.52)','rgba(16,185,129,0.78)','rgba(16,185,129,0.98)'];
const SUBJECT_BAR: Record<string,string> = {Physics:'bg-sky-400',Chemistry:'bg-amber-400',Mathematics:'bg-violet-400',Biology:'bg-emerald-400'};
const pct = (n: number | null) => n === null ? '—' : `${Math.round(n)}%`;
const accuracy = (a: TestAttempt) => typeof a.accuracy === 'number' && Number.isFinite(a.accuracy) && a.accuracy >= 0 && a.accuracy <= 100 && a.attemptedQuestions > 0 ? a.accuracy : null;
const timeLabel = (seconds: number | null) => seconds === null ? '—' : `${Math.floor(Math.round(seconds) / 60)}m ${Math.round(seconds) % 60}s`;
const periods = [7,30,90];

export function StudentAnalytics() {
  const {currentUser,testAttempts,currentExam,setCurrentView,viewAttemptResult,setIsProfileModalOpen,dailyGoals} = useApp();
  const {allSessions} = useStudy();
  const [handoff] = useState(() => consumeAnalyticsOpen(false));
  useEffect(() => { consumeAnalyticsOpen(); }, []);
  const [details,setDetails] = useState(Boolean(handoff));
  // On a phone the four analytics tabs are one strip; Overview is this screen.
  const [phoneTab,setPhoneTab] = useState<PhoneTab>(handoff?.tab ?? 'overview');
  const [menu,setMenu] = useState(false), [collapsed,setCollapsed] = useState(false), [trendDays,setTrendDays] = useState(30), [studyDays,setStudyDays] = useState(30), [page,setPage] = useState(1), [exportError,setExportError] = useState('');
  const isMobileViewport = useIsMobileViewport();
  useEffect(() => {
    const onMobileNav = (event: Event) => {
      const d = (event as CustomEvent<{ view?: string | null; kind?: string }>).detail;
      setMenu(false);
      if (d?.kind === 'tab') { setDetails(false); setPhoneTab('overview'); }
    };
    window.addEventListener(MOBILE_NAV_SELECT_EVENT, onMobileNav);
    return () => window.removeEventListener(MOBILE_NAV_SELECT_EVENT, onMobileNav);
  }, []);
  const readiness = useReadiness(30);
  const attempts = useMemo(() => ownAttempts(testAttempts,currentUser.id).filter(a=>Number.isFinite(Date.parse(a.completedAt))).sort((a,b)=>Date.parse(b.completedAt)-Date.parse(a.completedAt)),[testAttempts,currentUser.id]);
  const summary = useMemo(() => {
    const scored = attempts.map(accuracy).filter((x):x is number => x !== null);
    const timed = attempts.filter(a=>Number.isFinite(a.timeSpentSeconds) && a.timeSpentSeconds > 0 && Number.isFinite(a.attemptedQuestions) && a.attemptedQuestions > 0);
    const buckets = new Map<string,{correct:number;attempted:number}>();
    for (const attempt of attempts) for (const [subject,row] of Object.entries(attempt.subjectScores || {})) {
      if(!row || !Number.isFinite(row.attempted) || !Number.isFinite(row.correct) || row.attempted <= 0 || row.correct < 0 || row.correct > row.attempted) continue;
      const bucket = buckets.get(subject) || {correct:0,attempted:0}; bucket.correct+=row.correct; bucket.attempted+=row.attempted; buckets.set(subject,bucket);
    }
    const subjects = [...buckets].map(([name,v])=>({name,value:100*v.correct/v.attempted})).sort((a,b)=>b.value-a.value);
    return {average:scored.length ? scored.reduce((a,b)=>a+b,0)/scored.length : null, seconds:timed.length ? timed.reduce((n,a)=>n+a.timeSpentSeconds,0)/timed.reduce((n,a)=>n+a.attemptedQuestions,0) : null, subjects};
  },[attempts]);
  const trend = useMemo(()=>attempts.filter(a=>{const ms=Date.parse(a.completedAt);return ms>=Date.now()-trendDays*86400000 && ms<=Date.now() && accuracy(a)!==null;}).reverse(),[attempts,trendDays]);
  /**
   * EST. AIR — the design's rank projection ("EST. AIR ~2.4k").
   *
   * An honest estimate, not a claim: the student's own recorded percentiles
   * are averaged and inverted against the exam's approximate candidate pool,
   * and the "~" plus the hint line keep it labelled as an estimate. No
   * percentile recorded means no number — never an invented rank.
   */
  const estAir = useMemo(() => {
    const percentiles = attempts.map((a) => a.percentile).filter((n): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 100);
    if (!percentiles.length) return null;
    const avg = percentiles.reduce((a, b) => a + b, 0) / percentiles.length;
    const pool = currentExam === 'JEE Main' ? 1_200_000 : currentExam === 'NEET UG' ? 2_400_000 : currentExam === 'CBSE' ? 1_800_000 : 500_000;
    return Math.max(1, Math.round(((100 - avg) / 100) * pool));
  }, [attempts, currentExam]);
  /** Weakest chapter from the student's own answers — "Fix <chapter> (X% acc)". */
  const weakestChapter = useMemo(() => {
    const tally = new Map<string, { attempted: number; correct: number }>();
    for (const attempt of attempts) {
      Object.values(attempt.questionResponses || {}).forEach((response) => {
        const r = response as { isCorrect?: boolean; chapter?: string; questionSnapshot?: { chapter?: string } };
        const chapter = r.questionSnapshot?.chapter || r.chapter;
        if (!chapter || typeof r.isCorrect !== 'boolean') return;
        const row = tally.get(chapter) || { attempted: 0, correct: 0 };
        row.attempted += 1;
        if (r.isCorrect) row.correct += 1;
        tally.set(chapter, row);
      });
    }
    const rows = [...tally.entries()]
      .filter(([, row]) => row.attempted >= 3)
      .map(([chapter, row]) => ({ chapter, acc: Math.round((row.correct / row.attempted) * 100) }))
      .sort((a, b) => a.acc - b.acc);
    return rows[0] || null;
  }, [attempts]);
  /** Streak & block — the design's "STREAK & BLOCK · 18 Days · Longest 3h 40m". */
  const streakBlock = useMemo(() => {
    const sampleIds = new Set(testAttempts.filter((a) => a.isSample).map((a) => `ss_${a.id}`));
    let longest = 0;
    for (const session of allSessions) {
      if (session.userId !== currentUser.id || sampleIds.has(session.id)) continue;
      if (Number.isFinite(session.minutes) && session.minutes > longest) longest = session.minutes;
    }
    const days = currentStreakDays(dailyGoals || []);
    return { days, longest };
  }, [allSessions, currentUser.id, testAttempts, dailyGoals]);
  const heat = useMemo(()=>{
    const end=dayKey(), start=new Date();start.setDate(start.getDate()-(studyDays-1));const since=dayKey(start);
    const sampleIds=new Set(testAttempts.filter(a=>a.isSample).map(a=>`ss_${a.id}`));
    const cells=Array.from({length:24},()=>Array<number>(7).fill(0));
    for(const s of allSessions) if(s.userId===currentUser.id && !sampleIds.has(s.id) && s.day>=since && s.day<=end && Number.isInteger(s.weekday) && s.weekday>=0 && s.weekday<7 && Number.isInteger(s.startHour) && s.startHour>=0 && s.startHour<24 && Number.isFinite(s.minutes) && s.minutes>0) cells[s.startHour][(s.weekday+6)%7]+=s.minutes;
    return {cells,max:Math.max(0,...cells.flat())};
  },[allSessions,currentUser.id,studyDays,testAttempts]);
  /**
   * Group 3 numbers for the phone grid. Both read the SAME range the trend and
   * the heatmap use (`trendDays` / `studyDays`), so switching 7d/30d/90d cannot
   * make one card disagree with the chart next to it.
   */
  const rangeStudyMinutes = heat.cells.reduce((sum, row) => sum + row.reduce((n, m) => n + m, 0), 0);
  const pages=Math.max(1,Math.ceil(attempts.length/5)), safePage=Math.min(page,pages), shown=attempts.slice((safePage-1)*5,safePage*5);
  const exportPdf=async()=>{try{setExportError('');const {jsPDF}=await import('jspdf');const doc=new jsPDF();let y=20;const line=(text:string)=>{const lines=doc.splitTextToSize(text,175);if(y+lines.length*7>280){doc.addPage();y=20;}doc.text(lines,18,y);y+=lines.length*7;};doc.setFontSize(16);line('Analytics & Readiness');doc.setFontSize(10);line(`Student: ${currentUser.name || 'Student'} | Exam: ${currentExam}`);line(`Overall test accuracy (mean of recorded test accuracies): ${pct(summary.average)}`);line(`Tests taken: ${attempts.length} | Test time per attempted question: ${timeLabel(summary.seconds)}`);line(`Question bank coverage (last 30 days): ${readiness.bankSize ? pct(readiness.coveragePct) : 'Unavailable'}`);line(`Latest-answer accuracy (last 30 days): ${pct(readiness.accuracyPct)}`);line('Subject accuracy (correct / attempted across tests):');summary.subjects.forEach(s=>line(`${s.name}: ${pct(s.value)}`));line('Recent tests:');attempts.forEach(a=>line(`${a.testTitle || 'Untitled test'} | ${formatAppDate(a.completedAt)} | Score ${a.score} / ${a.maxScore} | Accuracy ${pct(accuracy(a))} | Percentile ${a.percentile ?? 'Unavailable'}`));doc.save('analytics-report.pdf');}catch{setExportError('Could not export the report. Please try again.');}};
  const profile=<TemplateButton className="an-account" onClick={()=>setIsProfileModalOpen(true)} aria-label="Open profile"><span>{avatarSrc(currentUser.avatar)?<img src={avatarSrc(currentUser.avatar)} alt=""/>:(currentUser.name||'S').slice(0,1).toUpperCase()}</span><span><strong>{currentUser.name||'Student'}</strong><small>{[currentUser.standardClass,currentUser.targetExam].filter(Boolean).join(' · ')||'Student'}</small></span><ChevronDown size={17}/></TemplateButton>;
  const tools=<><span className="an-label">TOOLS &amp; ANALYTICS</span><TemplateButton onClick={()=>{setMenu(false);setCurrentView('daily-goals')}}><Target size={21}/>Daily Goals &amp; Targets</TemplateButton><TemplateButton className="active" aria-current="page" onClick={()=>setMenu(false)}><BarChart3 size={21}/>Analytics &amp; Readiness</TemplateButton><TemplateButton onClick={()=>{setMenu(false);setCurrentView('ai-tools')}}><Sparkles size={21}/>AI Tools</TemplateButton></>;
  const metrics=[{label:'Overall Accuracy',value:pct(summary.average),hint:'Average across recorded tests',icon:Target},{label:'Tests Taken',value:String(attempts.length),hint:'Completed tests',icon:FileText},{label:'Average Time per Question',value:timeLabel(summary.seconds),hint:'Timed tests · attempted questions · Target: ≤ 55s',icon:Clock3},{label:'Strongest Subject',value:summary.subjects[0]?.name || '—',hint:summary.subjects[0]?`${pct(summary.subjects[0].value)} accuracy`:'No subject data yet',icon:TrendingUp},{label:'Weakest Subject',value:summary.subjects.length>1?summary.subjects[summary.subjects.length-1].name:'—',hint:summary.subjects.length>1?`${pct(summary.subjects[summary.subjects.length-1].value)} accuracy`:'More subject data needed',icon:TrendingDown}];
  const phoneTrend = trend.slice(-7).map(a=>accuracy(a) || 0);
  const trendDelta = trend.length > 1 ? phoneTrend[phoneTrend.length-1]-phoneTrend[0] : 0;
  const phoneLow = Math.min(...phoneTrend), phoneSpan = Math.max(20, Math.max(...phoneTrend)-phoneLow);
  const phoneX = (i:number) => phoneTrend.length === 1 ? 145 : 14+i*262/(phoneTrend.length-1);
  const phoneY = (v:number) => 76-(v-phoneLow)*56/phoneSpan;
  const calendar = useMemo(()=>{
    const minutes = new Map<string,number>();
    const sampleIds = new Set(testAttempts.filter(a=>a.isSample).map(a=>`ss_${a.id}`));
    for(const s of allSessions) if(s.userId===currentUser.id && !sampleIds.has(s.id) && Number.isFinite(s.minutes) && s.minutes>0) minutes.set(s.day,(minutes.get(s.day)||0)+s.minutes);
    const today=new Date(), start=new Date(today.getFullYear(),today.getMonth(),today.getDate()-((today.getDay()+6)%7)-77), todayKey=dayKey();
    return Array.from({length:84},(_,i)=>{const key=dayKey(new Date(start.getFullYear(),start.getMonth(),start.getDate()+i)),m=minutes.get(key)||0;return {key,minutes:m,future:key>todayKey,level:m===0?0:m<30?1:m<60?2:m<120?3:4};});
  },[allSessions,currentUser.id,testAttempts]);
  const activeDays = calendar.filter(d=>d.minutes>0).length;
  const [pickedDay,setPickedDay] = useState<(typeof calendar)[number]|null>(null);
  return <>{isMobileViewport && (<MobileShell tone="student">
      <MobileTopbar title="Analytics &amp; Readiness" backHome />
      <div className="flex items-center gap-1.5">
        <MobilePillStrip className="min-w-0 flex-1" items={PHONE_TABS.map(([id,label])=>({id,label,active:phoneTab===id}))} onSelect={(id)=>setPhoneTab(id as PhoneTab)} />
        <MobileSelect aria-label="Date range" value={String(trendDays)} onChange={e=>{setTrendDays(Number(e.target.value));setStudyDays(Number(e.target.value))}} className="w-auto shrink-0">{periods.map(d=><option key={d} value={d}>{d}d</option>)}</MobileSelect>
      </div>
      {phoneTab!=='overview' ? <StudyAnalyticsView key={phoneTab} initialRequest={handoff && handoff.tab===phoneTab ? handoff : null} phoneTab={phoneTab} phoneDays={studyDays} /> : <>
      {exportError && <p role="alert" className="sc-text-11 text-rose-500">{exportError}</p>}
      <MobileCard tone="student" className="sc-mob-hero space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className={`sc-text-10 font-bold uppercase tracking-wider ${MOBILE_TONES.student.accent}`}>Test accuracy · {currentExam}</div>
            <div className="mt-0.5 text-2xl font-bold leading-tight">{pct(summary.average)}</div>
            <div className={`sc-text-11 ${MOBILE_TONES.student.muted}`}>{attempts.length ? `Average of ${attempts.length} recorded test${attempts.length === 1 ? '' : 's'}` : 'Take a test to see your accuracy'}</div>
          </div>
          <div className={`shrink-0 px-3 py-2 text-center ${MOBILE_TONES.student.cardSoft}`}>
            <div className={`sc-text-10 font-bold uppercase ${MOBILE_TONES.student.muted}`}>Coverage</div>
            <div className={`text-sm font-bold ${MOBILE_TONES.student.accent}`}>{readiness.bankSize ? pct(readiness.coveragePct) : '—'}</div>
            <div className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>of question bank</div>
            <div className={`mt-1.5 border-t border-slate-200 pt-1.5 sc-text-10 font-bold uppercase ${MOBILE_TONES.student.muted} dark:border-slate-700`}>EST. AIR</div>
            <div className={`text-sm font-bold ${MOBILE_TONES.student.accent}`}>{estAir === null ? '—' : `~${estAir >= 1000 ? `${(estAir / 1000).toFixed(1)}k` : estAir}`}</div>
            <div className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>{estAir === null ? 'Take a ranked test' : 'from your percentiles'}</div>
          </div>
        </div>
        <div className={`flex items-center justify-between gap-2.5 p-2.5 ${MOBILE_TONES.student.cardSoft}`}>
          <div className="min-w-0">
            <div className="sc-text-10 font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">Your Next Best Action</div>
            <p className="mt-0.5 text-xs font-medium leading-snug">{weakestChapter ? `Fix ${weakestChapter.chapter} (${weakestChapter.acc}% acc)` : readiness.nextAction.text}</p>
          </div>
          <MobileButton tone="student" className="shrink-0 !px-2.5" onClick={() => { if (weakestChapter) { requestRevisionOpen({ tab: 'weak' }); setCurrentView('revise'); } else { setCurrentView(readiness.nextAction.view); } }}>
            {weakestChapter ? 'Start Drill →' : readiness.nextAction.label}
          </MobileButton>
        </div>
        <div className={`flex items-center justify-between gap-2.5 p-2.5 ${MOBILE_TONES.student.cardSoft}`}>
          <div>
            <div className="sc-text-10 font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Streak &amp; Block</div>
            <p className="mt-0.5 text-xs font-medium">{streakBlock.days} day{streakBlock.days === 1 ? '' : 's'}{streakBlock.longest > 0 ? ` · Longest ${Math.floor(streakBlock.longest / 60)}h ${Math.round(streakBlock.longest % 60)}m` : ' · No focus block logged yet'}</p>
          </div>
          <Flame className="h-5 w-5 text-orange-500" aria-hidden="true" />
        </div>
      </MobileCard>
      <MobileKpiGrid>
        <MobileKpi tone="student" label="Tests in range" value={String(trend.length)} sub={`Last ${trendDays} days`} valueClass="text-emerald-600 dark:text-emerald-400" />
        <MobileKpi tone="student" label="Avg Time / Q" value={summary.seconds !== null ? timeLabel(summary.seconds) : '—'} sub="Timed attempts · Target: ≤ 55s" valueClass={MOBILE_TONES.student.accent} />
        <MobileKpi tone="student" label="Study time" value={rangeStudyMinutes ? `${Math.floor(rangeStudyMinutes/60)}h ${rangeStudyMinutes%60}m` : '0m'} sub={`Logged · last ${studyDays} days`} valueClass="text-indigo-600 dark:text-indigo-400" />
        <MobileKpi tone="student" label="Latest answers" value={pct(readiness.accuracyPct)} sub="Accuracy · last 30 days" valueClass="text-amber-600 dark:text-amber-400" />
      </MobileKpiGrid>
      {summary.subjects.length > 0 && (
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-3">
            <div className="sc-text-10 font-bold uppercase text-emerald-600 dark:text-emerald-400">Strongest Subject</div>
            <div className="mt-0.5 truncate text-sm font-bold">{summary.subjects[0].name}</div>
            <div className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>{pct(summary.subjects[0].value)} accuracy</div>
          </div>
          <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3">
            <div className="sc-text-10 font-bold uppercase text-rose-600 dark:text-rose-400">Weakest Subject</div>
            <div className="mt-0.5 truncate text-sm font-bold">{summary.subjects.length > 1 ? summary.subjects[summary.subjects.length-1].name : '—'}</div>
            <div className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>{summary.subjects.length > 1 ? `${pct(summary.subjects[summary.subjects.length-1].value)} accuracy` : 'More subject data needed'}</div>
          </div>
        </div>
      )}
      <MobileCard tone="student">
        <MobileSectionTitle
          tone="student"
          action={trend.length > 1 ? <span className={`sc-text-10 font-bold ${trendDelta >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>{trendDelta >= 0 ? '↑ +' : '↓ '}{Math.round(trendDelta)}%</span> : undefined}
        >
          Performance Trend (Accuracy %)
        </MobileSectionTitle>
        {trend.length ? (
          <>
            <svg viewBox="0 0 290 90" role="img" aria-label={`Recorded test accuracy, last ${trendDays} days`} className="mt-2 h-24 w-full overflow-visible">
              {[20, 52].map((y) => <line key={y} x1="10" x2="280" y1={y} y2={y} stroke="rgba(56,189,248,0.25)" strokeDasharray="3 3" />)}
              <polyline fill="none" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" points={phoneTrend.map((v, i) => `${phoneX(i)},${phoneY(v)}`).join(' ')} />
              {phoneTrend.map((v, i) => (
                <g key={i}>
                  <circle cx={phoneX(i)} cy={phoneY(v)} r="3.5" fill="#38bdf8" />
                  <text x={phoneX(i)} y={phoneY(v) - 7} textAnchor="middle" fill="currentColor" fontSize="8" fontWeight="700">{Math.round(v)}%</text>
                </g>
              ))}
            </svg>
            <div className={`mt-1 flex items-center justify-between sc-text-10 ${MOBILE_TONES.student.muted}`}>
              <span>{formatAppDate(trend[Math.max(0, trend.length - phoneTrend.length)].completedAt)}</span>
              <span>{trend.length > 1 ? formatAppDate(trend[trend.length - 1].completedAt) : ''}</span>
            </div>
          </>
        ) : (
          <p className={`mt-2 text-center sc-text-11 ${MOBILE_TONES.student.muted}`}>No scored test in the last {trendDays} days yet.</p>
        )}
      </MobileCard>
      <MobileCard tone="student" className="space-y-2.5">
        <MobileSectionTitle tone="student" action={<span className="sc-text-10 font-semibold text-emerald-700 dark:text-emerald-400">{Math.round(100 * activeDays / Math.max(1, calendar.filter(d => !d.future).length))}% Consistency</span>}>Heatmap Calendar (12 Weeks)</MobileSectionTitle>
        <div className="grid grid-flow-col justify-between gap-y-1 py-0.5" style={{ gridTemplateRows: 'repeat(7, minmax(0, 1fr))', gridAutoColumns: '10px' }}>
          {calendar.map(d => <span key={d.key} role="button" tabIndex={d.future ? -1 : 0} aria-label={d.future ? undefined : `${d.key}: ${d.minutes} minutes`} aria-hidden={d.future || undefined}
            onClick={() => { if (!d.future) setPickedDay(d); }} onKeyDown={e => { if (!d.future && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setPickedDay(d); } }}
            className={`h-2.5 w-2.5 rounded-[2px] ${pickedDay?.key === d.key ? 'outline outline-1 outline-sky-400' : ''}`} style={{ background: d.future ? 'transparent' : HEAT[d.level] }} />)}
        </div>
        <div className={`flex items-center justify-between gap-2 sc-text-10 ${MOBILE_TONES.student.muted}`}>
          <span role="status">{pickedDay ? `${formatAppDate(`${pickedDay.key}T12:00:00`)}: ${pickedDay.minutes} min` : 'Tap any square for study mins'}</span>
          <span className="flex items-center gap-1" aria-hidden="true">Less{HEAT.map(c => <span key={c} className="h-2 w-2 rounded-[2px]" style={{ background: c }} />)}More</span>
        </div>
        <MobileButton tone="student" variant="ghost" full onClick={() => setPhoneTab('time')}>Log a study session</MobileButton>
      </MobileCard>
      <MobileCard tone="student">
        <MobileSectionTitle tone="student" action={<MobileTap onClick={() => void exportPdf()} className={`sc-text-10 font-bold ${MOBILE_TONES.student.accent}`}>Export PDF ↗</MobileTap>}>Subject-wise Accuracy</MobileSectionTitle>
        <div className="mt-2 space-y-2">
          {summary.subjects.length ? summary.subjects.map(sub=>(
            <div key={sub.name} className="space-y-1">
              <div className="flex items-center justify-between text-xs"><span>{sub.name}</span><span className="font-bold">{sub.value.toFixed(0)}%</span></div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-[#172135]"><div className={`h-full rounded-full ${SUBJECT_BAR[sub.name] || 'bg-emerald-400'}`} style={{width:`${Math.min(100,Math.max(0,sub.value))}%`}}/></div>
            </div>
          )) : <p className={`sc-text-11 text-center ${MOBILE_TONES.student.muted}`}>Subject accuracy appears after your first scored test.</p>}
        </div>
      </MobileCard>
      <MistakeReasonSummary />
      <MobileCard tone="student">
        <MobileSectionTitle tone="student" action={<MobileButton variant="ghost" onClick={()=>setPhoneTab('performance')}>Full report</MobileButton>}>Recent Test Performance</MobileSectionTitle>
        <div className="mt-2 space-y-2">
          {shown.length ? shown.map(a=>(
            <MobileRowCard key={a.id} tone="student" title={a.testTitle||'Untitled test'} sub={`${formatAppDate(a.completedAt)} · Score ${a.score}/${a.maxScore}`} onClick={()=>viewAttemptResult(a)}
              right={<><span className="sc-text-11 font-bold text-blue-600 dark:text-blue-400">{pct(accuracy(a))}</span><span className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>{a.percentile ?? '—'}</span></>} />
          )) : <p className={`sc-text-11 text-center ${MOBILE_TONES.student.muted}`}>No completed tests yet. Your results will appear here.</p>}
        </div>
        <div className="mt-2 flex items-center justify-between gap-2">
          <MobileButton variant="ghost" disabled={safePage===1} onClick={()=>setPage(safePage-1)}>Prev</MobileButton>
          <span className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>Page {safePage} of {pages}</span>
          <MobileButton variant="ghost" disabled={safePage===pages} onClick={()=>setPage(safePage+1)}>Next</MobileButton>
        </div>
        <MobileButton variant="soft" full className="mt-2" onClick={()=>setCurrentView('history')}>View All Tests</MobileButton>
      </MobileCard>
      </>}
    </MobileShell>)}<DesktopShell className="h-full"><div className={`th-page an-page ${collapsed?'an-collapsed':''}`}>{menu && <TemplateButton className="th-backdrop" aria-label="Close navigation" onClick={()=>setMenu(false)}/>}<StudentHistorySidebar active="analytics" menuOpen={menu} close={()=>setMenu(false)} onCollapse={()=>setCollapsed(true)} footer={profile} extraNavigation={tools}/><main className="an-workspace"><TemplateButton className="an-menu" aria-label="Open navigation" onClick={()=>{if(collapsed)setCollapsed(false);else setMenu(true)}}><Menu size={22}/></TemplateButton>{details ? <div className="an-details student-nested"><TemplateButton className="an-back" onClick={()=>setDetails(false)}><ArrowLeft size={16}/> Analytics overview</TemplateButton><StudyAnalyticsView initialRequest={handoff}/></div> : <div className="an-content"><header className="an-header"><div><h1>Analytics &amp; Readiness</h1><p>Your performance insights and exam readiness</p></div><div><TemplateButton className="an-export" onClick={()=>void exportPdf()}><Download size={17}/> Export to PDF</TemplateButton><TemplateButton className="an-top-profile" onClick={()=>setIsProfileModalOpen(true)} aria-label="Open profile"><span>{(currentUser.name||'S').slice(0,1).toUpperCase()}</span><ChevronDown size={14}/></TemplateButton></div></header>{exportError && <p role="alert" className="an-error">{exportError}</p>}
  <section className="an-metrics" aria-label="Performance metrics">{metrics.map(({label,value,hint,icon:Icon},i)=><article key={label} className={`an-metric an-metric-${i}`}><span><Icon size={25}/></span><div><small>{label}</small><strong>{value}</strong><p>{hint}</p></div></article>)}</section>
  <div className="an-charts"><section className="an-card an-trend"><div className="an-card-head"><h2>Performance Trend (Accuracy %)</h2><select aria-label="Performance trend period" value={trendDays} onChange={e=>setTrendDays(Number(e.target.value))}>{periods.map(d=><option key={d} value={d}>Last {d} Days</option>)}</select></div>{trend.length ? <div className="an-plot"><div className="an-axis">{[100,80,60,40,20,0].map(v=><span key={v}>{v}%</span>)}</div><div className="an-plot-body"><svg viewBox="0 0 320 180" preserveAspectRatio="none" role="img" aria-label="Recorded test accuracy trend">{[0,36,72,108,144,180].map(y=><line key={y} x1="0" x2="320" y1={y} y2={y} stroke="#26394f" strokeDasharray="3 4"/>)}<polyline fill="none" stroke="#198cff" strokeWidth="2.5" vectorEffect="non-scaling-stroke" points={trend.map((a,i)=>`${trend.length===1?160:i*320/(trend.length-1)},${180-(accuracy(a) || 0)*1.8}`).join(' ')}/>{trend.map((a,i)=><circle key={a.id} cx={trend.length===1?160:i*320/(trend.length-1)} cy={180-(accuracy(a) || 0)*1.8} r="3" fill="#71bdff"><title>{`${a.testTitle}: ${pct(accuracy(a))}`}</title></circle>)}</svg><div className="an-plot-dates"><span>{formatAppDate(trend[0].completedAt)}</span><span>{trend.length>1?formatAppDate(trend[trend.length-1].completedAt):''}</span></div></div></div> : <p className="an-empty">No recorded test accuracy in this period.</p>}</section>
  <section className="an-card an-subjects"><div className="an-card-head"><h2>Subject-wise Accuracy</h2></div>{summary.subjects.length ? <div className="an-subject-list">{summary.subjects.map((s,i)=><div className="an-subject" key={s.name}><span title={s.name}>{s.name}</span><div><i style={{width:`${s.value}%`,background:['#2062f8','#ef4668','#7e35ef','#25bca9'][i%4]}}/></div><b>{pct(s.value)}</b></div>)}</div> : <p className="an-empty">No subject scores recorded yet.</p>}</section>
  <section className="an-card an-study"><div className="an-card-head"><h2>Time Spent Studying</h2><select aria-label="Study time period" value={studyDays} onChange={e=>setStudyDays(Number(e.target.value))}>{periods.map(d=><option key={d} value={d}>Last {d} Days</option>)}</select></div>{heat.max ? <><p className="an-heat-caption">Recorded session minutes by start hour and weekday</p><div className="an-heat"><div className="an-heat-days"><span></span>{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=><span key={d}>{d}</span>)}</div>{heat.cells.map((row,h)=><div className="an-heat-row" key={h}><span>{h%4===0?`${String(h).padStart(2,'0')}:00`:''}</span>{row.map((m,d)=><i key={d} style={{background:m?`rgba(59,157,255,${.22+.78*m/heat.max})`:'#0a1d35'}} title={`${m} minutes · ${h}:00`}/>)}</div>)}</div><div className="an-legend">Less time <i/> <i/> <i/> <i/> More time</div></> : <p className="an-empty">No study sessions recorded in this period.</p>}</section></div>
  {!isMobileViewport && <div className="mb-4"><MistakeReasonSummary /></div>}
  <div className="an-bottom"><section className="an-card an-readiness"><div className="an-card-head"><h2>Exam Readiness <span>({currentExam})</span></h2></div><div className="an-readiness-body"><div className="an-gauge"><div><Activity size={30}/><strong>{estAir === null ? '—' : `~${estAir >= 1000 ? `${(estAir / 1000).toFixed(1)}k` : estAir}`}</strong></div><p>{estAir === null ? 'No composite readiness score' : 'EST. AIR — estimated from your recorded percentiles'}</p><small>{estAir === null ? 'Based on recorded activity, not a prediction.' : 'An estimate against the approximate exam candidate pool, not a promise.'}</small></div><div className="an-breakdown"><div><span>Question bank coverage</span><strong>{readiness.bankSize?pct(readiness.coveragePct):'—'}</strong></div><div><span>Latest-answer accuracy</span><strong>{pct(readiness.accuracyPct)}</strong></div><div><span>Submitted tests</span><strong>{readiness.submittedTests}</strong></div><div><span>Test time / attempted Q</span><strong>{readiness.secondsPerQuestion === null?'—':`${readiness.secondsPerQuestion}s`}</strong></div><div><span>Study streak</span><strong>{streakBlock.days} day{streakBlock.days === 1 ? '' : 's'}</strong></div><div><span>Longest focus block</span><strong>{streakBlock.longest > 0 ? `${Math.floor(streakBlock.longest / 60)}h ${Math.round(streakBlock.longest % 60)}m` : '—'}</strong></div></div></div><p className="an-encouragement"><Sparkles size={20}/>{weakestChapter ? `Fix ${weakestChapter.chapter} (${weakestChapter.acc}% acc) — open the weak-topic drill in Revise.` : readiness.nextAction.text}</p><TemplateButton className="an-report" onClick={()=>setDetails(true)}>View Detailed Report <ChevronRight size={17}/></TemplateButton></section>
  <section className="an-card an-recent"><div className="an-card-head"><h2>Recent Test Performance</h2><TemplateButton className="an-view-tests" onClick={()=>setCurrentView('history')}>View All Tests</TemplateButton></div><div className="an-table-wrap overflow-x-auto"><table><thead><tr><th>Test Name</th><th>Date</th><th>Score</th><th>Accuracy</th><th>Percentile</th><th>Rank</th></tr></thead><tbody>{shown.map(a=><tr key={a.id}><td><TemplateButton onClick={()=>viewAttemptResult(a)}><FileText size={16}/>{a.testTitle||'Untitled test'}</TemplateButton></td><td>{formatAppDate(a.completedAt)}</td><td>{a.score} / {a.maxScore}</td><td className="an-accuracy">{pct(accuracy(a))}</td><td className="an-percentile">{a.percentile ?? '—'}</td><td>—</td></tr>)}</tbody></table>{!shown.length && <p className="an-empty">No completed tests yet. Your results will appear here.</p>}</div><div className="an-pagination"><span>{attempts.length?`Showing ${(safePage-1)*5+1} to ${Math.min(safePage*5,attempts.length)} of ${attempts.length} tests`:'No tests to show'}</span><div><TemplateButton aria-label="Previous page" disabled={safePage===1} onClick={()=>setPage(safePage-1)}><ChevronLeft size={16}/></TemplateButton><span>Page {safePage} of {pages}</span><TemplateButton aria-label="Next page" disabled={safePage===pages} onClick={()=>setPage(safePage+1)}><ChevronRight size={16}/></TemplateButton></div></div></section></div></div>}</main></div></DesktopShell></>;
}

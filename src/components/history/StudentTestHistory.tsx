import { TemplateButton } from '../ui/TemplateButton';
import { Button } from '../ui/Button';
import React, { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Bell, BookOpen, Bookmark, CalendarDays, ChevronLeft, ChevronRight, ClipboardList, Download, FileText, FlaskConical, GraduationCap, History, Home, Library, Menu, MessageCircle, Network, RotateCcw, School, Search, ShoppingBag, SlidersHorizontal, Trophy, X } from 'lucide-react';
import { useApp, type AppView } from '../../context/AppContext';
import { formatAppDate, formatAppTime } from '../../lib/appDate';
import { seesClassroomTests, seesPYQ } from '../../lib/trackRules';
import { avatarSrc } from '../../lib/avatar';
import { SAMPLE_SCORECARD_ATTEMPT } from '../../data/sampleScorecard';
import { canUserAccessView } from '../../lib/viewRoute';
import { clickableProps } from '../../lib/a11yClickable';
import { MOBILE_NAV_SELECT_EVENT } from '../layout/MobileBottomNavigation';
import { TestHistoryView } from './TestHistoryView';
import type { Test, TestAttempt } from '../../types';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { roleToMobileTone, MobileShell, DesktopShell, MobileCard, MobileButton, MobilePillStrip, MobileSelect, MOBILE_TONES, MobileIconButton, MobileSearch, MobileTap } from '../mobile/MobileLayout';
import './StudentTestHistory.css';
import './SharedTestHistory.css';
import { MobileTopbar } from '../mobile/MobileTopbar';

type Category = 'All' | 'Mock Tests' | 'Classroom Tests' | 'Practice Tests';
type Sort = 'Latest' | 'Highest Score' | 'Lowest Score';
const navigation: { label: string; view: AppView; icon: typeof Home }[] = [
  { label: 'Dashboard', view: 'dashboard', icon: Home }, { label: 'Explore Institutes', view: 'institutes', icon: School },
  { label: 'Chat', view: 'doubt-chat', icon: MessageCircle }, { label: 'Syllabus Tracker', view: 'syllabus', icon: CalendarDays },
  { label: 'Mind Map & Flashcards', view: 'mind-map-flashcards', icon: Network }, { label: 'Revise', view: 'revise', icon: RotateCcw },
  { label: 'Study', view: 'study', icon: BookOpen }, { label: 'PYQs', view: 'pyq', icon: FileText },
  { label: 'Classroom Tests', view: 'test-series', icon: ClipboardList }, { label: 'Library', view: 'ncert', icon: Library },
  { label: 'Book Store', view: 'book-store', icon: ShoppingBag }, { label: 'My Tests History', view: 'history', icon: History },
  { label: 'Bookmark Questions', view: 'bookmarks', icon: Bookmark },
];
const categories: Category[] = ['All', 'Mock Tests', 'Classroom Tests', 'Practice Tests'];
const sorts: Sort[] = ['Latest', 'Highest Score', 'Lowest Score'];
const stamp = (a: TestAttempt) => { const n = Date.parse(a.completedAt || ''); return Number.isFinite(n) ? n : 0; };
const scorePercent = (a: TestAttempt) => Number.isFinite(Number(a.score)) && Number(a.maxScore) > 0 ? 100 * Number(a.score) / Number(a.maxScore) : null;
const accuracyOf = (a: TestAttempt) => typeof a.accuracy === 'number' && Number.isFinite(a.accuracy) ? Math.max(0, Math.min(100, a.accuracy)) : null;
function categoryOf(a: TestAttempt, paper?: Test): Category | 'Other' {
  if (paper?.testType === 'Institution Assessment' || Boolean(paper?.institutionId)) return 'Classroom Tests';
  if (/^(practice_|test_bm_|test_targeted_|test_mistake_)/.test(a.testId || '')) return 'Practice Tests';
  if (paper?.testType === 'Full Mock' || paper?.testType === 'PYQ Paper') return 'Mock Tests';
  if (paper && ['Chapter Test', 'Topic Test', 'Part Test', 'AI Booster'].includes(paper.testType)) return 'Practice Tests';
  return 'Other';
}
function Avatar({ name, image, onClick }: { name: string; image?: string; onClick?: () => void }) {
  const src = avatarSrc(image);
  return <span className="th-avatar" {...(onClick ? clickableProps(onClick, 'Open profile') : {})}>{src ? <img src={src} alt="" /> : name.slice(0, 1).toUpperCase()}</span>;
}
export function StudentHistorySidebar({ active, menuOpen, close, footer, onCollapse, header, extraNavigation }: { active: AppView; menuOpen: boolean; close: () => void; footer?: React.ReactNode; onCollapse?: () => void; header?: React.ReactNode; extraNavigation?: React.ReactNode }) {
  const { currentUser, setCurrentView, setIsProfileModalOpen } = useApp();
  const username = currentUser.name || 'Student';
  const openProfile = setIsProfileModalOpen ? () => { close(); setIsProfileModalOpen(true); } : undefined;
  return <aside className={`th-sidebar ${menuOpen ? 'open' : ''}`}><div className="th-brand"><GraduationCap size={36}/><span>School-Connect</span>{onCollapse && <TemplateButton className="bs-collapse" aria-label="Collapse sidebar" onClick={onCollapse}><ChevronLeft size={22}/></TemplateButton>}<TemplateButton className="th-close" aria-label="Close navigation" onClick={close}><X size={20}/></TemplateButton></div>
    {header}
    <nav aria-label="Student navigation" className="th-nav">{navigation.filter(n => n.view === 'pyq' ? seesPYQ(currentUser) : n.view === 'test-series' ? seesClassroomTests(currentUser) : true).map(({label,view,icon:Icon}) => <TemplateButton key={view} className={view === active ? 'active' : ''} aria-current={view === active ? 'page' : undefined} onClick={() => { close(); setCurrentView(view); }}><Icon size={22} strokeWidth={1.7}/>{label}</TemplateButton>)}{extraNavigation}</nav>
    {footer ?? <div className="th-account" {...(openProfile ? clickableProps(openProfile, 'Open profile') : {})}><Avatar name={username} image={currentUser.avatar}/><div><strong>{username}</strong><span>{[currentUser.standardClass, currentUser.targetExam].filter(Boolean).join(' · ') || 'Student'}</span></div></div>}
  </aside>;
}
function Trend({ attempts }: { attempts: TestAttempt[] }) {
  const chronological = [...attempts].filter(a => accuracyOf(a) !== null).sort((a,b) => stamp(a) - stamp(b));
  const last = chronological.slice(-10), previous = chronological.slice(-20, -10);
  const avg = (list: TestAttempt[]) => list.reduce((sum, a) => sum + (accuracyOf(a) ?? 0), 0) / list.length;
  const change = previous.length ? avg(last) - avg(previous) : null;
  const points = last.map((a, i) => ({ x: last.length === 1 ? 210 : 15 + i * 390 / (last.length - 1), y: 100 - (accuracyOf(a) ?? 0) * .85 }));
  const coords = points.map(p => `${p.x},${p.y}`).join(' ');
  return <section className="th-panel th-trend"><div className="th-trend-head"><h2>Average Accuracy Trend <span title="Average accuracy for your last 10 completed tests">ⓘ</span></h2><span className="th-last">Last 10 Tests</span></div>
    {last.length ? <div className="th-trend-body"><div className="th-average"><strong>{avg(last).toFixed(1)}%</strong><span>Average Accuracy</span>{change !== null && <><em className={change < 0 ? 'negative' : ''}>{change >= 0 ? '↑' : '↓'} {Math.abs(change).toFixed(1)}%</em><small>vs previous {previous.length} tests</small></>}</div>
      <div className="th-chart"><div className="th-axis"><span>100%</span><span>75%</span><span>50%</span><span>25%</span><span>0%</span></div><div className="th-chart-plot"><svg viewBox="0 0 420 110" preserveAspectRatio="none" role="img" aria-label={`Accuracy trend for ${last.length} tests`}><defs><linearGradient id="th-fill" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#18c9df" stopOpacity=".35"/><stop offset="1" stopColor="#18c9df" stopOpacity="0"/></linearGradient></defs>{[15,36,57,78,100].map(y => <line key={y} x1="0" x2="420" y1={y} y2={y} stroke="#26344a" strokeWidth="1"/>)}{points.length > 1 && <><polygon points={`15,100 ${coords} 405,100`} fill="url(#th-fill)"/><polyline points={coords} fill="none" stroke="#1dd0e5" strokeWidth="2" vectorEffect="non-scaling-stroke"/></>}{points.map((p,i)=><circle key={i} cx={p.x} cy={p.y} r="3" fill="#23cfe2"/>)}</svg><div className="th-chart-dates"><span>{formatAppDate(last[0].completedAt)}</span><span>{last.length > 1 ? formatAppDate(last[last.length-1].completedAt) : ''}</span></div></div></div></div> : <div className="th-no-trend">Complete a test to see your accuracy trend.</div>}
  </section>;
}
function downloadCsv(attempts: TestAttempt[]) {
  const cell = (value: unknown) => { let s = String(value ?? ''); if (/^[\s]*[=+@\-\t\r]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
  const rows = [['Test', 'Completed at', 'Exam', 'Total questions', 'Correct', 'Incorrect', 'Accuracy (%)', 'Percentile', 'Score', 'Maximum score'], ...attempts.map(a => [a.testTitle, a.completedAt, a.targetExam, a.totalQuestions, a.correctAnswers, a.incorrectAnswers, a.accuracy, a.percentile, a.score, a.maxScore])];
  const url = URL.createObjectURL(new Blob([rows.map(row => row.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a'); link.href = url; link.download = 'test-history.csv'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 0);
}
const stickyHeaderCanvas: Record<ReturnType<typeof roleToMobileTone>, string> = {
  student: 'bg-white/95 dark:bg-[#020617]/95',
  teacher: 'bg-[#f3ede1]/95 dark:bg-[#111714]/95',
  parent: 'bg-[#faf6f0]/95 dark:bg-[#101921]/95',
  institution: 'bg-[#f2f5f6]/95 dark:bg-[#0c1316]/95',
  admin: 'bg-[#f8fafc]/95 dark:bg-[#020617]/95',
};

export function StudentTestHistory({ embedded = false }: { embedded?: boolean }) {
  const { tests, testAttempts, currentUser, setCurrentView, viewAttemptResult, setIsProfileModalOpen } = useApp();
  const [category, setCategory] = useState<Category>('All'); const [sort, setSort] = useState<Sort>('Latest');
  const [query, setQuery] = useState(''); const [page, setPage] = useState(1); const [menuOpen, setMenuOpen] = useState(false);
  const isMobileViewport = useIsMobileViewport();
  const tone = roleToMobileTone(currentUser.role);
  const [detailed, setDetailed] = useState(false);
  React.useEffect(() => {
    const onMobileNav = (event: Event) => {
      const d = (event as CustomEvent<{ view?: string | null; kind?: string }>).detail;
      setMenuOpen(false);
      if (d?.kind === 'tab') setDetailed(false);
    };
    window.addEventListener(MOBILE_NAV_SELECT_EVENT, onMobileNav);
    return () => window.removeEventListener(MOBILE_NAV_SELECT_EVENT, onMobileNav);
  }, []);
  const isParent = currentUser.role === 'parent';
  const canExploreTests = canUserAccessView(currentUser, 'test-series');
  const papers = useMemo(() => new Map(tests.map(t => [t.id, t])), [tests]);
  const own = useMemo(() => testAttempts.filter(a => !isParent && a.userId === currentUser.id && !a.isSample), [testAttempts, currentUser.id, isParent]);
  const filtered = useMemo(() => own.filter(a => {
    const paper = papers.get(a.testId); const subjects = Object.keys(a.subjectScores || {}).join(' ');
    return (category === 'All' || categoryOf(a, paper) === category) && [a.testTitle, a.targetExam, paper?.subject, paper?.chapter, subjects].some(v => String(v || '').toLowerCase().includes(query.trim().toLowerCase()));
  }).sort((a,b) => { if (sort === 'Latest') return stamp(b) - stamp(a); const x = scorePercent(a), y = scorePercent(b); if (x === null) return y === null ? stamp(b) - stamp(a) : 1; if (y === null) return -1; return (sort === 'Highest Score' ? y - x : x - y) || stamp(b) - stamp(a); }), [own, papers, category, query, sort]);
  const pages = Math.max(1, Math.ceil(filtered.length / 5)), safePage = Math.min(page, pages), shown = filtered.slice((safePage - 1) * 5, safePage * 5);
  const username = currentUser.name || 'Student';
  const openTopProfile = setIsProfileModalOpen ? () => setIsProfileModalOpen(true) : undefined;
  const mobileScored = own.map(accuracyOf).filter((v):v is number=>v!==null);
  const mobileAvgAcc = mobileScored.length ? mobileScored.reduce((n,v)=>n+v,0)/mobileScored.length : null;
  // Oldest to newest, so the line reads left to right.
  const accuracies = [...own].sort((a,b)=>stamp(b)-stamp(a)).map(accuracyOf).filter((v):v is number=>v!==null);
  const trendPoints = accuracies.slice(0,5).reverse();
  const mean = (values:number[]) => values.reduce((n,v)=>n+v,0)/values.length;
  const trendChange = accuracies.length>5 ? mean(accuracies.slice(0,5))-mean(accuracies.slice(5,10)) : null;
  const trendX = (i:number) => trendPoints.length===1 ? 140 : 10+i*260/(trendPoints.length-1);
  const trendY = (v:number) => 68-Math.min(100,Math.max(0,v))*0.6;
  return <>{isMobileViewport && <MobileShell tone={tone}>
      <MobileTopbar title="My Tests History" tone={tone} backHome embedded={embedded} />
      {isParent ? <MobileCard tone={tone} className="space-y-2">
        <h2 className="text-sm font-bold">Child's Tests History &amp; Scorecards</h2>
        <p className={`sc-text-11 ${MOBILE_TONES[tone].muted}`}>Tests are taken from your child's login. Open Parent Mirror to see their recorded scorecards and progress.</p>
        <MobileButton tone={tone} full onClick={()=>setCurrentView('parent-mirror')}>View Child's Scorecards</MobileButton>
      </MobileCard> : <>
        <MobileSearch aria-label="Search attempts" placeholder="Search tests, subjects..." value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}} action={<MobileButton tone={tone} ariaLabel="Export test history as CSV" disabled={!filtered.length} onClick={()=>downloadCsv(filtered)}>Export</MobileButton>} />
        {trendPoints.length>0 && <MobileCard tone={tone} className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold">Average Accuracy Trend</h2>
              <p className="sc-text-11 text-emerald-700 dark:text-emerald-400">{mobileAvgAcc===null?'—':`${mobileAvgAcc.toFixed(1)}%`} avg{trendChange===null?'':` · ${trendChange>=0?'↑':'↓'} ${Math.abs(trendChange).toFixed(1)}% vs prev`}</p>
            </div>
            <span className={`sc-text-10 ${MOBILE_TONES[tone].muted}`}>Last {trendPoints.length} Test{trendPoints.length===1?'':'s'}</span>
          </div>
          <svg viewBox="0 0 280 75" role="img" aria-label={`Accuracy of the last ${trendPoints.length} tests: ${trendPoints.map(v=>`${Math.round(v)}%`).join(', ')}`} className="h-16 w-full">
            <polyline fill="none" stroke="#1dd0e5" strokeWidth="2.5" points={trendPoints.map((v,i)=>`${trendX(i)},${trendY(v)}`).join(' ')} />
            {trendPoints.map((v,i)=><circle key={i} cx={trendX(i)} cy={trendY(v)} r="3.5" fill="#38BDF8" />)}
          </svg>
        </MobileCard>}
        <div className="flex items-center gap-1.5">
          <MobilePillStrip className="min-w-0 flex-1" items={categories.map(c=>({id:c,label:c,active:category===c}))} onSelect={id=>{setCategory(id as Category);setPage(1)}} />
          <MobileSelect aria-label="Sort tests" value={sort} onChange={e=>{setSort(e.target.value as Sort);setPage(1)}} className="!w-auto shrink-0 !rounded-full !px-2.5 !py-1 sc-text-11">{sorts.map(o=><option key={o}>{o}</option>)}</MobileSelect>
        </div>
        {shown.length ? shown.map(a=>{const paper=papers.get(a.testId);const acc=accuracyOf(a);const subjects=Object.keys(a.subjectScores||{}).join(' • ')||(paper?.subject&&paper.subject!=='All'?paper.subject:a.targetExam||'');return (
          <MobileTap key={a.id} type="button" onClick={()=>viewAttemptResult(a)} className={`w-full space-y-2 p-3.5 text-left ${MOBILE_TONES[tone].card}`}>
            <span className="flex items-start justify-between gap-2">
              <span className="min-w-0">
                <span className="block text-xs font-bold">{a.testTitle||'Untitled test'}</span>
                <span className={`block sc-text-10 ${MOBILE_TONES[tone].muted}`}>{[a.completedAt?`${formatAppDate(a.completedAt)} · ${formatAppTime(a.completedAt)}`:'',subjects].filter(Boolean).join(' · ')}</span>
              </span>
              <span className="shrink-0 rounded-xl border border-amber-500/30 bg-amber-500/15 px-2.5 py-1 text-xs font-bold text-amber-700 dark:text-amber-300">{a.score}/{a.maxScore}</span>
            </span>
            <span className={`grid grid-cols-4 gap-1.5 border-t pt-2 text-center sc-text-10 ${MOBILE_TONES[tone].hairline}`}>
              {([['Qs',a.totalQuestions,''],['Correct',a.correctAnswers,'text-emerald-700 dark:text-emerald-400'],['Wrong',a.incorrectAnswers,'text-rose-600 dark:text-rose-400'],['Acc / %ile',`${acc===null?'—':`${Math.round(acc)}%`} · ${a.percentile??'—'}`,'text-sky-700 dark:text-sky-400']] as const).map(([label,value,cls])=><span key={label}><span className={`block ${MOBILE_TONES[tone].muted}`}>{label}</span><span className={`block font-bold ${cls}`}>{value}</span></span>)}
            </span>
          </MobileTap>
        );}) : <MobileCard tone={tone}><p className={`text-center text-xs ${MOBILE_TONES[tone].muted}`}>{own.length?'No attempts match these filters.':'No completed tests yet. Your results will appear here.'}</p></MobileCard>}
        {filtered.length>0 && <div className="flex items-center justify-between gap-2">
          <MobileButton variant="ghost" disabled={safePage===1} onClick={()=>setPage(safePage-1)}>Prev</MobileButton>
          <span className={`sc-text-10 ${MOBILE_TONES[tone].muted}`}>Page {safePage} of {pages}</span>
          <MobileButton variant="ghost" disabled={safePage===pages} onClick={()=>setPage(safePage+1)}>Next</MobileButton>
        </div>}
        <MobileButton tone={tone} variant="ghost" full onClick={()=>setDetailed(true)}>More filters and detailed history</MobileButton>
      </>}
    </MobileShell>}<DesktopShell className="h-full"><div className={`th-page ${embedded ? `th-shared th-role-${currentUser.role}` : ''}`}>{!embedded && menuOpen && <TemplateButton className="th-backdrop" aria-label="Close navigation" onClick={() => setMenuOpen(false)}/>}
    {!embedded && <StudentHistorySidebar active="history" menuOpen={menuOpen} close={() => setMenuOpen(false)} />}
    <main className="th-workspace">{detailed ? <div className="th-detail"><Button variant="ghost" className="th-detail-back" onClick={() => setDetailed(false)}>← History overview</Button><TestHistoryView /></div> : <><div className="th-top">{!embedded && <TemplateButton className="th-menu" aria-label="Open navigation" onClick={() => setMenuOpen(true)}><Menu size={24}/></TemplateButton>}<label className="th-search"><Search size={17}/><input aria-label="Search tests, subjects, topics" placeholder="Search tests, subjects, topics..." value={query} onChange={e => { setQuery(e.target.value); setPage(1); }}/></label>{!embedded && <><div className="th-notification" aria-label="Notifications"><Bell size={18}/></div><Avatar name={username} image={currentUser.avatar} onClick={openTopProfile}/></>}</div>
      <header className="th-heading"><div><h1>My Tests History</h1><p>{isParent ? 'Your child’s recorded scorecards are available in Parent Mirror.' : 'Review all your past test attempts and scorecards'}</p></div><TemplateButton className="th-primary" disabled={!filtered.length} onClick={() => downloadCsv(filtered)}><Download size={17}/> Export Scorecard</TemplateButton></header>
      {isParent ? <section className="th-panel th-empty"><h2>Child's Tests History &amp; Scorecards</h2><p>Tests are taken from your child's login. Open Parent Mirror to see their recorded scorecards and progress.</p><Button variant="primary" className="th-primary" onClick={() => setCurrentView('parent-mirror')}>View Child's Scorecards</Button></section> : <><div className="th-overview"><section className="th-panel th-filters"><div className="th-categories">{categories.map(c => <TemplateButton key={c} className={category === c ? 'active' : ''} aria-pressed={category === c} onClick={() => { setCategory(c); setPage(1); }}>{c}</TemplateButton>)}</div><div className="th-sorts"><span>Sort by:</span>{sorts.map((s,i) => <TemplateButton key={s} className={sort === s ? 'active' : ''} aria-pressed={sort === s} onClick={() => { setSort(s); setPage(1); }}>{i === 0 ? <SlidersHorizontal size={16}/> : i === 1 ? <ArrowUpRight size={16}/> : <ArrowDownRight size={16}/>} {s}</TemplateButton>)}</div></section><Trend attempts={own}/></div>
      {own.length ? <div className="th-results"><section className="th-list" aria-label="Past test attempts">{shown.length ? shown.map(a => { const paper = papers.get(a.testId), acc = accuracyOf(a); const subjects = Object.keys(a.subjectScores || {}).join(' • ') || (paper?.subject && paper.subject !== 'All' ? paper.subject : a.targetExam || ''); return <article className="th-attempt" key={a.id}><div className="th-test-icon"><ClipboardList size={30}/></div><div className="th-details"><h3>{a.testTitle || 'Untitled paper'}</h3><span><CalendarDays size={12}/> {formatAppDate(a.completedAt)} • {formatAppTime(a.completedAt)}</span><small>{subjects}</small></div><div className="th-metrics"><div><span>Total Questions</span><strong>{a.totalQuestions ?? '—'}</strong></div><div><span>Correct</span><strong className="correct">{a.correctAnswers ?? '—'}</strong></div><div><span>Incorrect</span><strong className="incorrect">{a.incorrectAnswers ?? '—'}</strong></div><div><span>Accuracy</span><strong className="accuracy">{acc === null ? '—' : `${acc.toFixed(1)}%`}</strong><i><b style={{width:`${acc ?? 0}%`}}/></i></div><div><span>Percentile</span><strong className="percentile">{a.percentile == null ? '—' : a.percentile}</strong></div></div><TemplateButton className="th-score" onClick={() => viewAttemptResult(a)} aria-label={`Open scorecard for ${a.testTitle || 'Untitled paper'}`}><Trophy size={26}/><span><small>Score</small><strong>{a.score ?? '—'} / {a.maxScore ?? '—'}</strong></span></TemplateButton></article>; }) : <div className="th-panel th-empty-search">No attempts match these filters.</div>}
        {filtered.length > 0 && <div className="th-pagination"><span>Showing {(safePage-1)*5+1} to {Math.min(safePage*5,filtered.length)} of {filtered.length} tests</span><div><TemplateButton aria-label="Previous page" disabled={safePage === 1} onClick={() => setPage(safePage-1)}><ChevronLeft size={16}/></TemplateButton>{Array.from({length: pages}, (_,i) => i+1).filter(n => pages <= 7 || n === 1 || n === pages || Math.abs(n-safePage) <= 1).map((n,i,arr) => <React.Fragment key={n}>{i > 0 && n-arr[i-1] > 1 && <span>…</span>}<TemplateButton aria-label={`Page ${n}`} aria-current={n === safePage ? 'page' : undefined} className={n === safePage ? 'active' : ''} onClick={() => setPage(n)}>{n}</TemplateButton></React.Fragment>)}<TemplateButton aria-label="Next page" disabled={safePage === pages} onClick={() => setPage(safePage+1)}><ChevronRight size={16}/></TemplateButton></div></div>}</section><aside className="th-panel th-side-note"><Trophy size={44}/><h2>Keep going!</h2><p>Review your scorecards to see your progress and find areas to improve.</p>{canExploreTests && <TemplateButton className="th-primary" onClick={() => setCurrentView('test-series')}>Explore Tests</TemplateButton>}</aside></div> : <div className="th-empty-layout"><section className="th-panel th-empty"><div className="th-empty-icon"><ClipboardList size={78} strokeWidth={1.2}/></div><h2>No Tests Yet</h2><p>You haven’t attempted any tests yet.<br/>Start practicing to see your<br/>performance here.</p>{canExploreTests && <TemplateButton className="th-primary" onClick={() => setCurrentView('test-series')}>Explore Tests</TemplateButton>}</section><section className="th-panel th-sample"><FlaskConical size={23}/><h2>See how a scorecard works</h2><p>Preview a labelled sample. It won’t be added to your history or progress.</p><TemplateButton onClick={() => viewAttemptResult(SAMPLE_SCORECARD_ATTEMPT)}>Open Sample Scorecard <ChevronRight size={16}/></TemplateButton></section></div>}
      {embedded && own.length > 0 && <Button variant="ghost" className="th-detail-back" onClick={() => setDetailed(true)}>More filters and detailed history →</Button>}</>}
    </>}</main></div></DesktopShell></>;
}

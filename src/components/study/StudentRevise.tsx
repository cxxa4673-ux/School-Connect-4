import { TemplateButton } from '../ui/TemplateButton';
import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Atom, BookOpen, CalendarDays, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, FlaskConical, Layers, Leaf, Menu, Network, Pi, Sparkles, Target } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useStudy } from '../../context/StudyContext';
import { StudentHistorySidebar } from '../history/StudentTestHistory';
import { isDue, dayKey } from '../../lib/studyKit';
import { formatAppDate } from '../../lib/appDate';
import { hasPendingRevisionOpen, requestDeckOpen, requestRevisionOpen, type RevisionTab } from '../../lib/studyHandoff';
import { useWeakTopicPack } from './useWeakTopicPack';
import { RevisionHub } from './RevisionHub';
import { Pagination } from '../common/Pagination';
import { useRevisionSeed } from './useRevisionSeed';
import { useChapterKnowledge } from '../../data/chapterKnowledge';
import { useExamChapterScope } from '../../lib/useExamChapterScope';
import { subjectScope } from '../../lib/subjectScope';
import { canSelectExam, examSwitchOptions, isSchoolOnly } from '../../lib/trackRules';
import type { Flashcard } from '../../types';
import { MOBILE_NAV_SELECT_EVENT } from '../layout/MobileBottomNavigation';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobilePillStrip, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
import './StudentRevise.css';
import { MobileTopbar } from '../mobile/MobileTopbar';

type StateTab = 'Due Today' | 'Upcoming' | 'Completed';
type Group = { name: string; subject: Flashcard['subject']; cards: Flashcard[] };
const subjects: Record<string, {icon: typeof Atom; color: string}> = { Physics:{icon:Atom,color:'#54a9ff'}, Chemistry:{icon:FlaskConical,color:'#4fcf8d'}, Mathematics:{icon:Pi,color:'#aa76fa'}, Biology:{icon:Leaf,color:'#53cbb6'}, General:{icon:BookOpen,color:'#9db8db'} };
const validDate = (value: string | null | undefined) => { const t = value ? Date.parse(value) : NaN; return Number.isFinite(t) ? new Date(t) : null; };
function groupCards(cards: Flashcard[]): Group[] {
  const groups = new Map<string, Group>();
  cards.forEach(card => { const name = card.deck || 'Untitled deck'; const key = `${card.subject}|${name}`; const existing = groups.get(key); if (existing) existing.cards.push(card); else groups.set(key, {name, subject: card.subject || 'General', cards:[card]}); });
  return [...groups.values()].sort((a,b) => a.name.localeCompare(b.name));
}
function SubjectIcon({subject}: {subject:string}) { const item = subjects[subject] || subjects.General; const Icon = item.icon; return <div className="rv-subject-icon" style={{color:item.color, background:`${item.color}20`}}><Icon size={25}/></div>; }
function Schedule({cards, month, setMonth}: {cards: Flashcard[]; month: Date; setMonth: (d: Date) => void}) {
  const now = new Date(); const start = new Date(month.getFullYear(), month.getMonth(), 1); const total = new Date(month.getFullYear(), month.getMonth()+1, 0).getDate();
  const scheduled = new Set(cards.filter(c => !c.mastered).map(c => validDate(c.dueAt)).filter((x): x is Date => !!x).map(dayKey));
  const completed = new Set(cards.map(c => validDate(c.lastReviewedAt)).filter((x): x is Date => !!x).map(dayKey));
  const dates = Array.from({length: Math.ceil((start.getDay()+total)/7)*7}, (_,i) => new Date(month.getFullYear(),month.getMonth(),i-start.getDay()+1));
  return <section className="rv-panel rv-calendar"><h2>Revision Schedule</h2><div className="rv-month"><TemplateButton aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(),month.getMonth()-1,1))}><ChevronLeft size={21}/></TemplateButton><strong>{month.toLocaleDateString('en-IN',{month:'long',year:'numeric'})}</strong><TemplateButton aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(),month.getMonth()+1,1))}><ChevronRight size={21}/></TemplateButton></div><div className="rv-cal-grid">{['SUN','MON','TUE','WED','THU','FRI','SAT'].map(d=><span className="rv-weekday" key={d}>{d}</span>)}{dates.map((date,i) => { const key=dayKey(date); return <div className={`rv-day ${date.getMonth() !== month.getMonth() ? 'muted' : ''} ${key === dayKey(now) ? 'today' : ''}`} key={i}><span>{date.getDate()}</span><div>{scheduled.has(key) && <i className="upcoming"/>}{completed.has(key) && <i className="completed"/>}</div></div>; })}</div><div className="rv-legend"><span><i className="today"/> Today</span><span><i className="upcoming"/> Scheduled</span><span><i className="completed"/> Reviewed</span></div></section>;
}
function SevenDayPlan({cards}: {cards:Flashcard[]}) {
  const today = new Date(); today.setHours(0,0,0,0);
  const data = Array.from({length:7},(_,i) => { const date = new Date(today); date.setDate(today.getDate()+i); const key = dayKey(date); const count = cards.filter(c => !c.mastered && (validDate(c.dueAt) ? dayKey(validDate(c.dueAt)!) === key : i === 0)).length; return {date,count}; });
  const max = Math.max(1,...data.map(d=>d.count));
  return <section className="rv-panel rv-plan"><div className="rv-panel-head"><h2>7-Day Revision Plan</h2><span>Scheduled cards</span></div>{data.map(({date,count},i)=><div className="rv-plan-row" key={i}><i className={i===0?'today':''}/><span>{i===0 ? 'Today' : date.toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short'})}</span><small>{count} cards</small><div className="rv-track"><b style={{width:`${count/max*100}%`,background:i===0?'#146cff':'#833dec'}}/></div></div>)}<p>Overdue cards are shown in Due Today.</p></section>;
}
function Mastery({cards}:{cards:Flashcard[]}) {
  const names = ['Mathematics','Physics','Chemistry','Biology'];
  return <section className="rv-panel rv-mastery"><div className="rv-panel-head"><h2>Subject Mastery</h2><span>Mastered cards</span></div>{names.map(name => { const list=cards.filter(c=>c.subject===name), percent=list.length?Math.round(list.filter(c=>c.mastered).length/list.length*100):null; const icon=subjects[name]; const Icon=icon.icon; return <div className="rv-mastery-row" key={name}><span className="rv-mini-icon" style={{color:icon.color,background:`${icon.color}20`}}><Icon size={18}/></span><span>{name}</span><div className="rv-track"><b style={{width:`${percent ?? 0}%`,background:icon.color}}/></div><strong>{percent === null ? '—' : `${percent}%`}</strong></div>;})}</section>;
}
export function StudentRevise() {
  const { currentUser, institution, currentExam, setCurrentView, availableExams, setCurrentExam, enrollExam, setIsProfileModalOpen } = useApp(); const { flashcards, cardsHydrated, importLibraryCards } = useStudy();
  const { items, ready } = useChapterKnowledge(); const examScope = useExamChapterScope(items);
  const scope = useMemo(() => subjectScope(currentUser, institution, currentExam), [currentUser, institution, currentExam]);
  const chapters = useMemo(() => items.filter(k => (scope.subjects.length ? scope.subjects.includes(k.subject) : ['Physics','Chemistry','Mathematics','Biology'].includes(k.subject)) && examScope.covered && examScope.matches(k)), [items, scope, examScope]);
  const seedNote = useRevisionSeed({covered:examScope.covered, ready, cardsHydrated, userId:currentUser.id, exam:currentExam, chapters, importLibraryCards});
  const { weak } = useWeakTopicPack();
  const isMobileViewport = useIsMobileViewport();
  // Phones open on the revision tools; the planner is one tap away.
  const [studio, setStudio] = useState(() => isMobileViewport || hasPendingRevisionOpen()); const [tab,setTab] = useState<StateTab>('Due Today'); const [page,setPage] = useState(1), [weakExpanded,setWeakExpanded] = useState(false), [menuOpen,setMenuOpen] = useState(false);
  const [examOpen,setExamOpen] = useState(false);
  useEffect(() => {
    const onMobileNav = (event: Event) => {
      const d = (event as CustomEvent<{ view?: string | null; kind?: string }>).detail;
      setMenuOpen(false);
      setExamOpen(false);
      if (d?.kind === 'tab' && (d.view === 'revise' || d.view === 'pyq' || d.view === 'syllabus')) {
        setStudio(isMobileViewport);
      }
    };
    window.addEventListener(MOBILE_NAV_SELECT_EVENT, onMobileNav);
    return () => window.removeEventListener(MOBILE_NAV_SELECT_EVENT, onMobileNav);
  }, [isMobileViewport]);
  const examSwitch = examSwitchOptions(currentUser, availableExams || []);
  const [month,setMonth] = useState(() => new Date(new Date().getFullYear(),new Date().getMonth(),1));
  const now = new Date();
  const groups = useMemo(() => ({ 'Due Today':groupCards(flashcards.filter(c => isDue(c))), 'Upcoming':groupCards(flashcards.filter(c => !c.mastered && !!validDate(c.dueAt) && !isDue(c))), 'Completed':groupCards(flashcards.filter(c => c.mastered)) }), [flashcards]);
  const openStudio = (target?: RevisionTab, knowledgeId?: string) => { if (target) requestRevisionOpen({tab:target, knowledgeId}); setStudio(true); };
  const openDeck = (name: string) => { requestDeckOpen(name); setCurrentView('mind-maps'); };
  const pageSize = tab === 'Due Today' ? 6 : 10;
  const safePage = Math.min(page, Math.max(1, Math.ceil(groups[tab].length / pageSize)));
  useEffect(() => { setPage(p => Math.min(p, Math.max(1, Math.ceil(groups[tab].length / pageSize)))); }, [groups, tab, pageSize]);
  const shown = groups[tab].slice((safePage-1)*pageSize, safePage*pageSize);
  const planDays = Array.from({ length: 7 }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + i)).map((date, i) => ({
    label: i === 0 ? 'Today' : date.toLocaleDateString('en-IN', { weekday: 'short' }),
    count: flashcards.filter(c => { if (c.mastered) return false; if (i === 0) return isDue(c); const due = validDate(c.dueAt); return !!due && !isDue(c) && due.toDateString() === date.toDateString(); }).length,
  }));
  const planMax = Math.max(1, ...planDays.map(d => d.count));
  return <>{isMobileViewport && <MobileShell tone="student">
      <MobileTopbar title="Revise" backHome />
      <div className="flex items-center justify-between gap-2">
        <div><h2 className="text-xs font-bold">Revision Hub</h2><p className={`sc-text-11 ${MOBILE_TONES.student.muted}`}>Spaced repetition &amp; smart revision</p></div>
        <MobileButton variant="ghost" className={MOBILE_TONES.student.accent} onClick={()=>studio?setStudio(false):openStudio()}>{studio?'Planner & Calendar':'Revision Tools'}</MobileButton>
      </div>
      {studio ? <RevisionHub /> : <>
      <MobilePillStrip items={(['Due Today','Upcoming','Completed'] as StateTab[]).map(t=>({id:t,label:`${t} (${groups[t].length})`,active:tab===t}))} onSelect={id=>{setTab(id as StateTab);setPage(1)}} />
      {seedNote && <div role="status" className="sc-text-11 rounded-xl border border-blue-500/40 bg-blue-500/10 p-2.5 text-blue-600 dark:text-blue-400">{seedNote}</div>}
      <MobileCard tone="student" className="space-y-2">
        <h2 className="text-xs font-bold">7-Day Revision Plan</h2>
        {planDays.map(d=><div key={d.label} className="flex items-center gap-2 text-xs">
          <span className={`w-10 shrink-0 ${MOBILE_TONES.student.muted}`}>{d.label}</span>
          <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-[#172135]"><div className="h-full rounded-full bg-sky-500" style={{width:`${Math.round(d.count/planMax*100)}%`}}/></div>
          <span className="w-6 shrink-0 text-right font-mono sc-text-11">{d.count}</span>
        </div>)}
      </MobileCard>
      {!cardsHydrated ? <MobileCard tone="student"><p className={`text-center text-xs ${MOBILE_TONES.student.muted}`}>Loading your flashcards…</p></MobileCard>
        : shown.length ? shown.map(group=>{const date=group.cards.map(c=>validDate(c.dueAt)).filter((d):d is Date=>!!d).sort((a,b)=>a.getTime()-b.getTime())[0];const deckCards=flashcards.filter(c=>c.deck===group.name&&c.subject===group.subject);const mastery=deckCards.length?Math.round(deckCards.filter(c=>c.mastered).length/deckCards.length*100):0;return (
          <MobileCard key={`${group.subject}|${group.name}`} tone="student" className="flex items-center justify-between gap-2 !p-3">
            <div className="min-w-0">
              <h3 className="truncate text-xs font-bold">{group.name}</h3>
              <div className={`truncate sc-text-11 ${MOBILE_TONES.student.muted}`}>{group.subject} · {group.cards.length} card{group.cards.length===1?'':'s'}{date?` · next ${dayKey(date)}`:''} · {mastery}% mastered</div>
            </div>
            <MobileButton variant="soft" className="shrink-0" onClick={()=>openDeck(group.name)}>Study Deck</MobileButton>
          </MobileCard>
        );}) : <MobileCard tone="student"><p className={`text-center text-xs ${MOBILE_TONES.student.muted}`}>No flashcards in this tab yet.</p></MobileCard>}
      {groups[tab].length>pageSize && <div className="flex items-center justify-between gap-2">
        <MobileButton variant="ghost" disabled={safePage===1} onClick={()=>setPage(safePage-1)}>Previous</MobileButton>
        <span className={`sc-text-11 ${MOBILE_TONES.student.muted}`}>Page {safePage} of {Math.ceil(groups[tab].length/pageSize)}</span>
        <MobileButton variant="ghost" disabled={safePage*pageSize>=groups[tab].length} onClick={()=>setPage(safePage+1)}>Next</MobileButton>
      </div>}
      {weak.length>0 && <>
        <MobileSectionTitle tone="student" action={weak.length>3 ? <MobileButton variant="ghost" onClick={()=>setWeakExpanded(!weakExpanded)}>{weakExpanded?'Show less':'View All'}</MobileButton> : undefined}>Weak Topics ({weak.length})</MobileSectionTitle>
        {(weakExpanded ? weak : weak.slice(0,3)).map(w=>(
          <MobileCard key={w.key} tone="student" className="flex items-center justify-between gap-2 !p-3">
            <div className="min-w-0"><div className="truncate text-xs font-bold">{w.chapter}</div><div className={`sc-text-11 ${MOBILE_TONES.student.muted}`}>{w.subject || 'General'} · {w.wrongCount} wrong</div></div>
            <MobileButton variant="soft" className="shrink-0" onClick={()=>openStudio(w.knowledgeId?'shortnotes':'weak',w.knowledgeId)}>Revise</MobileButton>
          </MobileCard>
        ))}
      </>}
      </>}
    </MobileShell>}<DesktopShell className="h-full"><div className="th-page rv-page">{menuOpen && <TemplateButton className="th-backdrop" aria-label="Close navigation" onClick={() => setMenuOpen(false)}/>}<StudentHistorySidebar active="revise" menuOpen={menuOpen} close={() => setMenuOpen(false)} footer={<div className="rv-footer"><div className="rv-upgrade"><strong>Upgrade to Pro</strong><p>Unlock AI packs, unlimited<br/> flashcards, and more.</p><TemplateButton disabled title="Upgrade is not available yet">Upgrade Now <ArrowRight size={16}/></TemplateButton></div><TemplateButton className="rv-account" onClick={() => setIsProfileModalOpen(true)} aria-label="Open profile"><span>{(currentUser.name || 'Student').split(' ').slice(0,2).map(n=>n[0]).join('').toUpperCase()}</span><div><strong>{currentUser.name || 'Student'}</strong><small>{currentUser.standardClass || 'Student'}{currentUser.targetExam ? ` · ${currentUser.targetExam}` : ''}</small></div></TemplateButton></div>}/>
    <main className="rv-workspace"><TemplateButton className="rv-menu" aria-label="Open navigation" onClick={() => setMenuOpen(true)}><Menu size={24}/></TemplateButton>{!isSchoolOnly(currentUser) && canSelectExam(currentUser.standardClass) && <div className="rv-exam"><TemplateButton title="Change Target Exam" aria-expanded={examOpen} onClick={() => setExamOpen(!examOpen)}>{currentExam} <ChevronDown size={14}/></TemplateButton>{examOpen && <div className="rv-exam-menu"><strong>Your exams</strong>{examSwitch.enrolled.map(exam => <TemplateButton key={exam} onClick={() => {setCurrentExam(exam);setExamOpen(false)}}>{exam}</TemplateButton>)}{examSwitch.more.length > 0 && <><strong>Add another exam</strong>{examSwitch.more.map(exam => <TemplateButton key={exam} onClick={() => {enrollExam(exam);setExamOpen(false)}}>{exam}</TemplateButton>)}</>}</div>}</div>}{studio ? <div className="rv-studio student-nested"><TemplateButton className="rv-back" onClick={() => setStudio(false)}><ArrowLeft size={16}/> Revision overview</TemplateButton>{!isMobileViewport && <RevisionHub />}</div> : <div className="rv-layout"><div className="rv-main"><header className="rv-heading"><div><h1>Revise</h1><p>Spaced repetition and smart revision planner</p></div><div className="rv-tools"><TemplateButton className="rv-ai" onClick={() => openStudio('weak')}><Sparkles size={17}/> Weak-Topic AI Pack</TemplateButton><div><TemplateButton onClick={() => setCurrentView('mind-maps')}><Layers size={14}/> Flashcards</TemplateButton><TemplateButton onClick={() => setCurrentView('mind-map-flashcards')}><Network size={14}/> Mind Map</TemplateButton><TemplateButton onClick={() => openStudio('shortnotes')}><BookOpen size={14}/> Notes</TemplateButton></div></div></header>
      {seedNote && <div className="rv-seed" role="status">{seedNote}</div>}<div className="rv-tabs">{(['Due Today','Upcoming','Completed'] as StateTab[]).map(t=><TemplateButton key={t} className={tab===t?'active':''} aria-pressed={tab===t} onClick={()=>{setTab(t);setPage(1)}}>{t} ({groups[t].length})</TemplateButton>)}</div><div className="rv-section-head"><h2>{tab === 'Due Today' ? 'Topics Due Today' : tab === 'Upcoming' ? 'Upcoming Topics' : 'Completed Topics'} <span>{groups[tab].length}</span></h2><span className="rv-hint">Counts are decks</span></div>
      <div className="rv-topic-list">{!cardsHydrated ? <div className="rv-empty">Loading your flashcards…</div> : shown.length ? shown.map(group => { const dates=group.cards.map(c=>validDate(c.dueAt)).filter((d):d is Date=>!!d).sort((a,b)=>a.getTime()-b.getTime()); const date=dates[0]; const deckCards=flashcards.filter(c => c.deck === group.name && c.subject === group.subject); const mastery=deckCards.length?Math.round(deckCards.filter(c=>c.mastered).length/deckCards.length*100):0; return <article className="rv-topic" key={`${group.subject}|${group.name}`}><SubjectIcon subject={group.subject}/><div className="rv-topic-info"><h3>{group.name}</h3><span>{group.subject} · {group.cards.length} card{group.cards.length === 1 ? '' : 's'}</span></div><div className="rv-topic-meta"><small>{tab === 'Completed' ? 'Status' : 'Next Revision'}</small><span><CalendarDays size={14}/>{tab === 'Completed' ? 'Mastered' : date ? `${date <= now ? 'Due · ' : ''}${formatAppDate(date)}` : 'Unscheduled'}</span></div><div className="rv-topic-confidence"><small>Mastery</small><strong>{mastery}%</strong></div><div className="rv-topic-actions"><TemplateButton onClick={()=>openDeck(group.name)}>Start Revision</TemplateButton><span>Review cards to reschedule</span></div></article>; }) : <div className="rv-empty">{tab === 'Due Today' ? 'No cards due right now. Open Revision Tools to explore chapter decks.' : tab === 'Upcoming' ? 'No upcoming reviews scheduled yet.' : 'No mastered cards yet.'}</div>}</div><Pagination label={tab === 'Due Today' ? 'Topics due today' : tab === 'Upcoming' ? 'Upcoming topics' : 'Completed topics'} page={safePage} total={cardsHydrated ? groups[tab].length : 0} pageSize={pageSize} onPageChange={setPage}/>
      <div className="rv-weak-head"><div><h2>Weak Topics <span>{weak.length}</span></h2><p>These topics need more attention. Prioritize revision.</p></div><TemplateButton onClick={()=>openStudio('weak')}><Target size={16}/> Review Weak Topics</TemplateButton></div><div className="rv-topic-list">{weak.length ? (weakExpanded ? weak : weak.slice(0,3)).map(w=><article className="rv-topic weak" key={w.key}><SubjectIcon subject={w.subject}/><div className="rv-topic-info"><h3>{w.chapter}</h3><span>{w.subject || 'General'}</span></div><div className="rv-topic-meta"><small>Evidence</small><span>{w.wrongCount} incorrect answer{w.wrongCount===1?'':'s'}</span></div><div className="rv-topic-confidence"><small>Priority</small><strong>Needs review</strong></div><div className="rv-topic-actions"><TemplateButton onClick={()=>openStudio(w.knowledgeId ? 'shortnotes' : 'weak',w.knowledgeId)}>Start Revision</TemplateButton></div></article>) : <div className="rv-empty">No weak topics recorded yet. Complete a test or practice to see suggestions.</div>}</div>{weak.length>3 && <TemplateButton className="rv-more weak" onClick={()=>setWeakExpanded(!weakExpanded)}>{weakExpanded?'Show fewer':'View all weak topics'} <ChevronRight size={15}/></TemplateButton>}
      <TemplateButton className="rv-open-studio" onClick={()=>openStudio()}>Open Revision Tools <ArrowRight size={16}/></TemplateButton>
    </div><aside className="rv-insights"><Schedule cards={flashcards} month={month} setMonth={setMonth}/><SevenDayPlan cards={flashcards}/><Mastery cards={flashcards}/></aside></div>}</main></div></DesktopShell></>;
}

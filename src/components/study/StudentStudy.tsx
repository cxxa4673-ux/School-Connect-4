import { TemplateButton } from '../ui/TemplateButton';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import { ArrowLeft, BookOpen, CalendarDays, ChevronRight, Clock3, Download, FileText, Library, ListChecks, Menu, Network, PlayCircle, Search, Sigma, Video } from 'lucide-react';
import { useApp, type AppView } from '../../context/AppContext';
import { useStudy } from '../../context/StudyContext';
import { StudentHistorySidebar } from '../history/StudentTestHistory';
import { StudyHub, type StudyHubInitialFilters } from './StudyHub';
import { StudyRevisionNotes } from './StudyRevisionNotes';
import { StudyPracticeWorksheets } from './StudyPracticeWorksheets';
import { StudyVideoLectures, isVideoLecture } from './StudyVideoLectures';
import { useChapterKnowledge } from '../../data/chapterKnowledge';
import { STUDY_REPOSITORY_ITEMS } from '../../data/studyRepository';
import { NCERT_BOOKS } from '../../data/ncertBooks';
import { ncertClassesFor, ncertSubjectsForClass } from '../../lib/ncertScope';
import { itemMatchesShelf, visibleLibraryItems, type LibraryShelf } from '../../lib/libraryScope';
import { buildAllChapterResources } from '../../lib/chapterContent';
import { useExamBundledFilter } from '../../lib/useExamChapterScope';
import { hasPendingStudyOpen, requestRevisionOpen } from '../../lib/studyHandoff';
import { requestReferenceBooks } from '../../lib/libraryFocus';
import { useOwnedReferenceBooks } from './useOwnedReferenceBooks';
import { requestNcertFocus } from '../../lib/ncertFocus';
import { avatarSrc } from '../../lib/avatar';
import { canSelectExam, examSwitchOptions, isSchoolOnly, seesPYQ } from '../../lib/trackRules';
import { formatAppDateTime } from '../../lib/appDate';
import type { SubjectName } from '../../types';
import { MOBILE_NAV_SELECT_EVENT } from '../layout/MobileBottomNavigation';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobilePillStrip, MobileInput, MobileKpiGrid, MobileRowCard, MOBILE_TONES, MobileIconButton } from '../mobile/MobileLayout';
import './StudentStudy.css';

type Resource = {name:string; description:string; shelf?:LibraryShelf; icon:typeof BookOpen; color:string; kind:'ncert'|'shelf'|'videos'|'unavailable'};
const resources:Resource[]=[
  {name:'NCERT Books',description:'Catalog across classes & subjects',kind:'ncert',icon:BookOpen,color:'#2866b9'},
  {name:'Reference Books',description:'Books and courses',kind:'shelf',shelf:'Books',icon:Library,color:'#9058c9'},
  {name:'Formula Sheets',description:'Formulas for revision',kind:'shelf',shelf:'Formula Sheets',icon:Sigma,color:'#e29e2a'},
  {name:'Revision Notes',description:'Notes and study material',kind:'shelf',shelf:'Notes',icon:FileText,color:'#2e75d9'},
  {name:'Video Lectures',description:'Videos from study materials',kind:'videos',icon:Video,color:'#e65058'},
  {name:'Practice Worksheets',description:'Practice sets and tests',kind:'shelf',shelf:'Practice',icon:ListChecks,color:'#38a371'},
];
const sessionLabel:Record<string,string>={'focus-timer':'Focus session','manual':'Study session','cbt-test':'Test session','revision':'Flashcard revision'};
export function StudentStudy(){
  const {currentUser,currentExam,marketplaceItems,setCurrentView,setIsProfileModalOpen,triggerAIQuickPrompt,availableExams,setCurrentExam,enrollExam}=useApp();
  const {studySessions}=useStudy();
  const {items:knowledge,ready}=useChapterKnowledge();
  const {scope,showGeneral,setShowGeneral,keep}=useExamBundledFilter(knowledge);
  const [subject,setSubject]=useState<SubjectName|'All'>('All'),[query,setQuery]=useState(''),[menuOpen,setMenuOpen]=useState(false),[showAll,setShowAll]=useState(false);
  const [examOpen,setExamOpen]=useState(false);
  const isMobileViewport=useIsMobileViewport();
  const workspaceRef=useRef<HTMLElement>(null);
  const examSwitch=examSwitchOptions(currentUser,availableExams || []);
  const [detail,setDetail]=useState<(StudyHubInitialFilters & {section?: 'videos'})|null>(()=>hasPendingStudyOpen()?{}:null);
  useEffect(()=>{ if(detail && workspaceRef.current) workspaceRef.current.scrollTop=0; },[detail]);
  useEffect(()=>{
    const onMobileNav=(event:Event)=>{
      const d=(event as CustomEvent<{view?:string|null;kind?:string}>).detail;
      setMenuOpen(false);
      setExamOpen(false);
      if(d?.kind==='tab' && (d.view==='study' || d.view==='pyq' || d.view==='syllabus')) setDetail(null);
    };
    window.addEventListener(MOBILE_NAV_SELECT_EVENT,onMobileNav);
    return ()=>window.removeEventListener(MOBILE_NAV_SELECT_EVENT,onMobileNav);
  },[]);
  const chapters=useMemo(()=>knowledge.filter(scope.covered?scope.matches:showGeneral?scope.general:()=>false),[knowledge,scope,showGeneral]);
  const allItems=useMemo(()=>{const authored=visibleLibraryItems(marketplaceItems,currentUser);const ids=new Set(authored.map(i=>i.id));const chapterItems=buildAllChapterResources(chapters);const chapterIds=new Set(chapterItems.map(i=>i.id));return [...STUDY_REPOSITORY_ITEMS.filter(i=>!ids.has(i.id)&&!chapterIds.has(i.id)),...chapterItems,...authored];},[marketplaceItems,currentUser,chapters]);
  const items=useMemo(()=>allItems.filter(keep),[allItems,keep]);
  const ncertUser=isSchoolOnly(currentUser) || !(currentUser.targetExam || currentUser.enrolledExams?.length) ? currentUser : {...currentUser,targetExam:currentExam};
  const classes=ncertClassesFor(ncertUser);
  const subjects=useMemo(()=>{const base=ncertSubjectsForClass(classes[0]||12,ncertUser);const all=new Set<SubjectName>(base);items.forEach(i=>{if(i.subject)all.add(i.subject)});return [...all];},[classes.join('|'),currentExam,items]);
  useEffect(()=>{ if(subject!=='All' && !subjects.includes(subject)) setSubject('All'); },[subject,subjects]);
  const {books: ownedBooks, loading: booksLoading} = useOwnedReferenceBooks(currentUser, marketplaceItems);
  const q=query.trim().toLowerCase();
  const scoped=items.filter(i=>(subject==='All'||i.subject===subject)&&(!q||[i.title,i.description,i.authorName,i.subject,i.chapter,...(i.topics||[]),...(i.sections||[]).flatMap(s=>[s.heading,s.body,...(s.points||[])])].filter(Boolean).join(' ').toLowerCase().includes(q)));
  const ncert=NCERT_BOOKS.filter(b=>classes.includes(b.classLevel)&&ncertSubjectsForClass(b.classLevel,ncertUser).includes(b.subject as SubjectName)&&(subject==='All'||b.subject===subject)&&(!q||[b.name,b.subject,...b.chapterTitles].join(' ').toLowerCase().includes(q)));
  const sessions=useMemo(()=>[...studySessions].filter(s=>s.userId===currentUser.id && Number.isFinite(Date.parse(s.startedAt))).sort((a,b)=>Date.parse(b.startedAt)-Date.parse(a.startedAt)),[studySessions,currentUser.id]);
  const openResource=(resource:Resource)=>{if(resource.kind==='videos'){setDetail({section:'videos',subject,query});}else if(resource.kind==='ncert'){const first=ncert[0]; requestNcertFocus({subject:subject==='All'?first?.subject:subject,classLevel:first?.classLevel,query});setCurrentView('ncert');}else if(resource.shelf==='Formula Sheets'){requestRevisionOpen({tab:'formulas',subject,query,showGeneral});setCurrentView('revise');}else if(resource.shelf==='Books'){requestReferenceBooks({subject,query});setCurrentView('ncert');}else if(resource.kind==='shelf')setDetail({shelf:resource.shelf,subject,query,showGeneral});};
  const quick:{name:string;view:AppView;icon:typeof BookOpen}[]=[{name:'Mind Map & Flashcards',view:'mind-map-flashcards',icon:Network},{name:'Syllabus Tracker',view:'syllabus',icon:CalendarDays},...(seesPYQ(currentUser)?[{name:'PYQs',view:'pyq' as AppView,icon:FileText}]:[]),{name:'Library',view:'ncert',icon:Library}];
  const profile=avatarSrc(currentUser.avatar);
  return <>{isMobileViewport && <MobileShell tone="student">
      <header className="sticky top-0 z-30 -mx-3 flex items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 py-2.5 backdrop-blur-md dark:border-slate-800 dark:bg-[#020617]/95">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <MobileIconButton tone="student" ariaLabel="Open mobile menu" data-open-student-drawer=""><Menu size={18} /></MobileIconButton>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-bold">Study</h1>
            <p className={`truncate sc-text-10 ${MOBILE_TONES.student.muted}`}>Access your study materials and resources</p>
          </div>
        </div>
      </header>
      {!isSchoolOnly(currentUser) && canSelectExam(currentUser.standardClass) && <MobilePillStrip items={[...examSwitch.enrolled.map(exam=>({id:exam,label:exam,active:currentExam===exam})),...examSwitch.more.map(exam=>({id:`add:${exam}`,label:`+ ${exam}`}))]} onSelect={id=>{if(id.startsWith('add:'))enrollExam(id.slice(4) as typeof currentExam);else setCurrentExam(id as typeof currentExam);}} />}
      <MobileInput aria-label="Search study materials" placeholder="Search study materials..." value={query} onChange={e=>setQuery(e.target.value)} />
      <MobilePillStrip items={(['All',...subjects] as (SubjectName|'All')[]).map(s=>({id:s,label:s,active:subject===s}))} onSelect={id=>setSubject(id as SubjectName|'All')} />
      <div className="space-y-2.5">
        {resources.map(r=>{const amount=r.kind==='videos'?scoped.filter(isVideoLecture).length:r.kind==='ncert'?ncert.length:r.shelf==='Books'?ownedBooks.filter(i=>(subject==='All'||i.subject===subject)&&(!q||[i.title,i.description,i.authorName,i.subject,i.chapter,...(i.topics||[])].filter(Boolean).join(' ').toLowerCase().includes(q))).length:r.shelf==='Formula Sheets'?chapters.filter(k=>(subject==='All'||k.subject===subject)&&(!q||`${k.chapter} ${k.subject} ${(k.aliases||[]).join(' ')} ${k.formulas.map(f=>`${f.name} ${f.expr} ${f.note||''}`).join(' ')}`.toLowerCase().includes(q))).length:r.shelf?scoped.filter(i=>itemMatchesShelf(i,r.shelf!)).length:null;const Icon=r.icon;return (
          <MobileCard key={r.name} tone="student" className="flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl" style={{color:r.color,background:`${r.color}18`}}><Icon size={22}/></span>
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-bold">{r.name}</h2>
              <p className={`sc-text-11 line-clamp-1 ${MOBILE_TONES.student.muted}`}>{r.description}</p>
              <div className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>{amount===null?'Not available':((!ready && (r.kind==='shelf' || r.kind==='videos')) || (r.shelf==='Books' && booksLoading))?'Loading…':`${amount} ${r.kind==='ncert'?'books':'resources'}`}</div>
            </div>
            <MobileButton variant="soft" disabled={r.kind==='unavailable'} onClick={()=>openResource(r)}>Open</MobileButton>
          </MobileCard>
        );})}
      </div>
      <MobileCard tone="student">
        <div className="text-sm font-bold">Quick Links</div>
        <div className="mt-2 grid grid-cols-1 min-[480px]:grid-cols-2 gap-2">
          {quick.map(({name,view,icon:Icon})=>(
            <MobileButton variant="ghost" key={view} type="button" onClick={()=>setCurrentView(view)} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-left dark:border-slate-800 dark:bg-[#0f172a]/60">
              <Icon size={17} className="shrink-0 text-blue-600 dark:text-blue-400" /><span className="sc-text-11 font-semibold">{name}</span>
            </MobileButton>
          ))}
        </div>
      </MobileCard>
      <MobileCard tone="student">
        <div className="flex items-center justify-between"><div className="text-sm font-bold">Recent Activity</div>{sessions.length>4 && <MobileButton variant="ghost" onClick={()=>setShowAll(!showAll)}>{showAll?'Show less':'View All'}</MobileButton>}</div>
        <div className="mt-2 space-y-2">
          {sessions.length ? (showAll?sessions:sessions.slice(0,4)).map(s=>(
            <MobileRowCard key={s.id} tone="student" title={s.topic || s.subject || 'Study session'} sub={`${sessionLabel[s.source] || 'Study session'} · ${s.minutes} min · ${formatAppDateTime(s.startedAt)}`} />
          )) : <p className={`sc-text-11 text-center ${MOBILE_TONES.student.muted}`}>No study sessions recorded yet. Start a study session to see it here.</p>}
        </div>
      </MobileCard>
    </MobileShell>}<DesktopShell className="h-full"><div className="th-page ss-page">{menuOpen && <TemplateButton className="th-backdrop" aria-label="Close navigation" onClick={()=>setMenuOpen(false)}/>}<StudentHistorySidebar active="study" menuOpen={menuOpen} close={()=>setMenuOpen(false)} header={<TemplateButton className="ss-profile" aria-label="Open profile" onClick={()=>setIsProfileModalOpen(true)}><span className="ss-avatar">{profile?<img src={profile} alt=""/>:(currentUser.name||'S').slice(0,1).toUpperCase()}</span><span><strong>{currentUser.name||'Student'}</strong><em>Student</em>{currentUser.schoolConnectId && <small>ID: {currentUser.schoolConnectId}</small>}</span></TemplateButton>} footer={<span/>}/>
  <main ref={workspaceRef} className="ss-workspace"><TemplateButton className="ss-menu" aria-label="Open navigation" onClick={()=>setMenuOpen(true)}><Menu size={23}/></TemplateButton>{!isSchoolOnly(currentUser) && canSelectExam(currentUser.standardClass) && <div className="ss-exam"><TemplateButton aria-expanded={examOpen} onClick={()=>setExamOpen(!examOpen)} title="Change Target Exam">{currentExam} ▾</TemplateButton>{examOpen && <div className="ss-exam-menu"><strong>Your exams</strong>{examSwitch.enrolled.map(exam=><TemplateButton key={exam} onClick={()=>{setCurrentExam(exam);setExamOpen(false)}}>{exam}</TemplateButton>)}{examSwitch.more.length>0 && <><strong>Add another exam</strong>{examSwitch.more.map(exam=><TemplateButton key={exam} onClick={()=>{enrollExam(exam);setExamOpen(false)}}>{exam}</TemplateButton>)}</>}</div>}</div>}{detail ? <div className={`ss-detail ${detail.shelf === 'Notes' || detail.shelf === 'Practice' || detail.section === 'videos' ? 'ss-notes-detail' : ''}`}>{detail.section === 'videos' ? <StudyVideoLectures items={items} ready={ready} initialSubject={detail.subject} initialQuery={detail.query} onBack={()=>setDetail(null)} onBrowseAll={()=>setDetail({subject,query,showGeneral})}/> : detail.shelf === 'Notes' ? <StudyRevisionNotes items={items} allItems={allItems} ready={ready} initialSubject={detail.subject} initialQuery={detail.query} examCovered={scope.covered} showGeneral={showGeneral} onToggleGeneral={()=>setShowGeneral(!showGeneral)} onBack={()=>setDetail(null)} onBrowseAll={()=>setDetail({subject,query,showGeneral})}/> : detail.shelf === 'Practice' ? <StudyPracticeWorksheets items={items} allItems={allItems} ready={ready} initialSubject={detail.subject} initialQuery={detail.query} examCovered={scope.covered} showGeneral={showGeneral} onToggleGeneral={()=>setShowGeneral(!showGeneral)} onBack={()=>setDetail(null)} onBrowseAll={()=>setDetail({subject,query,showGeneral})}/> : <><TemplateButton className="ss-back" onClick={()=>setDetail(null)}><ArrowLeft size={16}/> Study overview</TemplateButton><StudyHub key={detail.shelf || 'all'} initialFilters={detail} embedded onBrowseAll={()=>setDetail({subject,query,showGeneral})}/></>}</div>:<div className="ss-content"><header className="ss-heading"><div><h1>Study</h1><p>Access your study materials and resources</p></div><label className="ss-search"><Search size={22}/><input aria-label="Search study materials" placeholder="Search study materials..." value={query} onChange={e=>setQuery(e.target.value)}/></label><TemplateButton className="ss-download" disabled title="Bulk download is not available"><Download size={17}/> Download All</TemplateButton></header>
  <div className="ss-subjects">{(['All',...subjects] as (SubjectName|'All')[]).map(s=><TemplateButton key={s} className={subject===s?'active':''} aria-pressed={subject===s} onClick={()=>setSubject(s)}>{s}</TemplateButton>)}</div>
  {!scope.covered && <div className="ss-scope">{showGeneral?`Showing general chapter resources, not ${currentExam}-specific material.`:`No bundled chapter resources for ${currentExam} yet.`} <TemplateButton onClick={()=>setShowGeneral(!showGeneral)}>{showGeneral?'Hide general material':'Show general material'}</TemplateButton><TemplateButton onClick={()=>triggerAIQuickPrompt(`Build a study guide for ${currentExam}.`)}>Ask AI</TemplateButton></div>}
  <section className="ss-resource-grid" aria-label="Study resources">{resources.map(r=>{const amount=r.kind==='videos'?scoped.filter(isVideoLecture).length:r.kind==='ncert'?ncert.length:r.shelf==='Books'?ownedBooks.filter(i=>(subject==='All'||i.subject===subject)&&(!q||[i.title,i.description,i.authorName,i.subject,i.chapter,...(i.topics||[])].filter(Boolean).join(' ').toLowerCase().includes(q))).length:r.shelf==='Formula Sheets'?chapters.filter(k=>(subject==='All'||k.subject===subject)&&(!q||`${k.chapter} ${k.subject} ${(k.aliases||[]).join(' ')} ${k.formulas.map(f=>`${f.name} ${f.expr} ${f.note||''}`).join(' ')}`.toLowerCase().includes(q))).length:r.shelf?scoped.filter(i=>itemMatchesShelf(i,r.shelf!)).length:null;const Icon=r.icon;return <article className="ss-resource" key={r.name}><span className="ss-art" style={{color:r.color,background:`${r.color}18`}}><Icon size={43}/></span><div><h2>{r.name}</h2><p>{r.description}</p><div className="ss-resource-bottom"><span><FileText size={15}/>{amount===null?'Not available': ((!ready && (r.kind==='shelf' || r.kind==='videos')) || (r.shelf==='Books' && booksLoading))?'Loading…':`${amount} ${r.kind==='ncert'?'books':'resources'}`}</span><TemplateButton disabled={r.kind==='unavailable'} onClick={()=>openResource(r)} aria-label={`Open ${r.name}`}>Open</TemplateButton></div></div></article>})}</section>
  <div className="ss-columns"><section className="ss-live"><h2>Live Video Lecture <span aria-hidden="true">●</span></h2><div className="ss-live-empty"><div><PlayCircle size={48}/></div><p><strong>No live lecture available</strong><span>Live lecture schedules are not available here.</span></p></div></section><section className="ss-quick"><h2>Quick Links</h2>{quick.map(({name,view,icon:Icon})=><TemplateButton key={view} onClick={()=>setCurrentView(view)}><Icon size={21}/><span>{name}</span><ChevronRight size={20}/></TemplateButton>)}</section></div>
  <section className="ss-recent"><div className="ss-recent-head"><h2>Recent Activity</h2>{sessions.length>4 && <TemplateButton onClick={()=>setShowAll(!showAll)}>{showAll?'Show less':'View All'}</TemplateButton>}</div>{sessions.length ? <div className="ss-activity-grid">{(showAll?sessions:sessions.slice(0,4)).map(s=><article key={s.id}><span className="ss-activity-icon"><Clock3 size={23}/></span><div><strong>{s.topic || s.subject || 'Study session'}</strong><span>{sessionLabel[s.source] || 'Study session'} · {s.minutes} min</span><small>{formatAppDateTime(s.startedAt)}</small></div></article>)}</div>:<p className="ss-empty">No study sessions recorded yet. Start a study session to see it here.</p>}</section>
  <TemplateButton className="ss-browse" onClick={()=>setDetail({subject,query,showGeneral})}>Explore all study materials <ChevronRight size={17}/></TemplateButton>
  </div>}</main></div></DesktopShell></>;
}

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
import './StudentStudy.css';
import { useIsMobilePortal } from '../layout/studentMobile/useIsMobilePortal';
import { StudentNavigationPortal } from '../layout/studentMobile/StudentNavigationPortal';
import { StudyMaterialsMobile } from './StudyMaterialsMobile';
import { Button } from '../ui/Button';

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
  const workspaceRef=useRef<HTMLElement>(null);
  const examSwitch=examSwitchOptions(currentUser,availableExams || []);
  const [detail,setDetail]=useState<(StudyHubInitialFilters & {section?: 'videos'})|null>(()=>hasPendingStudyOpen()?{}:null);
  useEffect(()=>{ if(detail && workspaceRef.current) workspaceRef.current.scrollTop=0; },[detail]);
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
  /**
   * Har resource card ka count — ek hi jagah, taaki desktop grid aur phone
   * screen kabhi do alag numbers na dikhayein.
   */
  const amountFor=(r:Resource):number|null=> r.kind==='videos'?scoped.filter(isVideoLecture).length:r.kind==='ncert'?ncert.length:r.shelf==='Books'?ownedBooks.filter(i=>(subject==='All'||i.subject===subject)&&(!q||[i.title,i.description,i.authorName,i.subject,i.chapter,...(i.topics||[])].filter(Boolean).join(' ').toLowerCase().includes(q))).length:r.shelf==='Formula Sheets'?chapters.filter(k=>(subject==='All'||k.subject===subject)&&(!q||`${k.chapter} ${k.subject} ${(k.aliases||[]).join(' ')} ${k.formulas.map(f=>`${f.name} ${f.expr} ${f.note||''}`).join(' ')}`.toLowerCase().includes(q))).length:r.shelf?scoped.filter(i=>itemMatchesShelf(i,r.shelf!)).length:null;
  const loadingFor=(r:Resource)=>((!ready && (r.kind==='shelf' || r.kind==='videos')) || (r.shelf==='Books' && booksLoading));
  const mobilePortal=useIsMobilePortal();
  const quick:{name:string;view:AppView;icon:typeof BookOpen}[]=[{name:'Mind Map & Flashcards',view:'mind-map-flashcards',icon:Network},{name:'Syllabus Tracker',view:'syllabus',icon:CalendarDays},...(seesPYQ(currentUser)?[{name:'PYQs',view:'pyq' as AppView,icon:FileText}]:[]),{name:'Library',view:'ncert',icon:Library}];
  const profile=avatarSrc(currentUser.avatar);
  const mobileBadge=(r:Resource,n:number|null)=>{
    if(n===null) return 'Not available';
    if(r.kind==='ncert'||r.shelf==='Books') return `${n} Book${n===1?'':'s'}`;
    if(r.shelf==='Notes') return `${n} Chapter${n===1?'':'s'}`;
    if(r.shelf==='Practice'||r.shelf==='Formula Sheets') return `${n} Sheet${n===1?'':'s'}`;
    if(r.kind==='videos') return `${n} Lecture${n===1?'':'s'}`;
    return `${n} Resource${n===1?'':'s'}`;
  };
  const mobileResume=(()=>{
    const last=sessions[0];
    if(!last) return null;
    return {
      title: last.topic || last.subject || 'Study session',
      subtitle: `${sessionLabel[last.source] || 'Study session'} · ${last.minutes} min · ${formatAppDateTime(last.startedAt)}`,
      source: last.source,
    };
  })();
  if(mobilePortal && !detail){
    return (
      <StudyMaterialsMobile
        resume={mobileResume ? {title:mobileResume.title,subtitle:mobileResume.subtitle} : null}
        onResume={()=>{
          const source=mobileResume?.source;
          if(source==='revision') setCurrentView('revise');
          else if(source==='cbt-test') setCurrentView('history');
          else setDetail({subject,query,showGeneral});
        }}
        cards={resources.map(r=>({name:r.name,description:r.description,icon:r.icon,amount:amountFor(r),loading:loadingFor(r),kind:r.kind,badge:mobileBadge(r,amountFor(r))}))}
        onOpenCard={(name)=>{const r=resources.find(x=>x.name===name); if(r) openResource(r);}}
        subjects={subjects}
        subject={subject}
        setSubject={setSubject}
        query={query}
        setQuery={setQuery}
        sessions={sessions.map(x=>({id:x.id,title:x.topic||x.subject||'Study session',sub:sessionLabel[x.source]||'Study session',when:formatAppDateTime(x.startedAt)}))}
        quickLinks={quick}
        onNavigate={(view)=>setCurrentView(view)}
        onBrowseAll={()=>setDetail({subject,query,showGeneral})}
        scopeNotice={!scope.covered ? (
          <div className="smp-note">
            {showGeneral?`Showing general chapter resources, not ${currentExam}-specific material.`:`No bundled chapter resources for ${currentExam} yet.`}{' '}
            <Button type="button" variant="ghost" className="font-bold text-smp-brand" onClick={()=>setShowGeneral(!showGeneral)}>
              {showGeneral?'Hide general material':'Show general material'}
            </Button>
          </div>
        ) : null}
      />
    );
  }

  if(mobilePortal && detail){
    return (
      <StudentNavigationPortal title={detail.section==='videos'?'Video Lectures':detail.shelf||'Study materials'} active="study">
        <div className="smp-page">
          <div className="smp-stack flex flex-col">
            <Button type="button" variant="ghost" className="self-start text-xs font-bold text-smp-brand" onClick={()=>setDetail(null)}>
              ← Study overview
            </Button>
            {detail.section === 'videos' ? <StudyVideoLectures items={items} ready={ready} initialSubject={detail.subject} initialQuery={detail.query} onBack={()=>setDetail(null)} onBrowseAll={()=>setDetail({subject,query,showGeneral})}/> : detail.shelf === 'Notes' ? <StudyRevisionNotes items={items} allItems={allItems} ready={ready} initialSubject={detail.subject} initialQuery={detail.query} examCovered={scope.covered} showGeneral={showGeneral} onToggleGeneral={()=>setShowGeneral(!showGeneral)} onBack={()=>setDetail(null)} onBrowseAll={()=>setDetail({subject,query,showGeneral})}/> : detail.shelf === 'Practice' ? <StudyPracticeWorksheets items={items} allItems={allItems} ready={ready} initialSubject={detail.subject} initialQuery={detail.query} examCovered={scope.covered} showGeneral={showGeneral} onToggleGeneral={()=>setShowGeneral(!showGeneral)} onBack={()=>setDetail(null)} onBrowseAll={()=>setDetail({subject,query,showGeneral})}/> : <StudyHub key={detail.shelf || 'all'} initialFilters={detail} embedded onBrowseAll={()=>setDetail({subject,query,showGeneral})}/>}
          </div>
        </div>
      </StudentNavigationPortal>
    );
  }

  return <div className="th-page ss-page">{menuOpen && <TemplateButton className="th-backdrop" aria-label="Close navigation" onClick={()=>setMenuOpen(false)}/>}<StudentHistorySidebar active="study" menuOpen={menuOpen} close={()=>setMenuOpen(false)} header={<TemplateButton className="ss-profile" aria-label="Open profile" onClick={()=>setIsProfileModalOpen(true)}><span className="ss-avatar">{profile?<img src={profile} alt=""/>:(currentUser.name||'S').slice(0,1).toUpperCase()}</span><span><strong>{currentUser.name||'Student'}</strong><em>Student</em>{currentUser.schoolConnectId && <small>ID: {currentUser.schoolConnectId}</small>}</span></TemplateButton>} footer={<span/>}/>
  <main ref={workspaceRef} className="ss-workspace"><TemplateButton className="ss-menu" aria-label="Open navigation" onClick={()=>setMenuOpen(true)}><Menu size={23}/></TemplateButton>{!isSchoolOnly(currentUser) && canSelectExam(currentUser.standardClass) && <div className="ss-exam"><TemplateButton aria-expanded={examOpen} onClick={()=>setExamOpen(!examOpen)} title="Change Target Exam">{currentExam} ▾</TemplateButton>{examOpen && <div className="ss-exam-menu"><strong>Your exams</strong>{examSwitch.enrolled.map(exam=><TemplateButton key={exam} onClick={()=>{setCurrentExam(exam);setExamOpen(false)}}>{exam}</TemplateButton>)}{examSwitch.more.length>0 && <><strong>Add another exam</strong>{examSwitch.more.map(exam=><TemplateButton key={exam} onClick={()=>{enrollExam(exam);setExamOpen(false)}}>{exam}</TemplateButton>)}</>}</div>}</div>}{detail ? <div className={`ss-detail ${detail.shelf === 'Notes' || detail.shelf === 'Practice' || detail.section === 'videos' ? 'ss-notes-detail' : ''}`}>{detail.section === 'videos' ? <StudyVideoLectures items={items} ready={ready} initialSubject={detail.subject} initialQuery={detail.query} onBack={()=>setDetail(null)} onBrowseAll={()=>setDetail({subject,query,showGeneral})}/> : detail.shelf === 'Notes' ? <StudyRevisionNotes items={items} allItems={allItems} ready={ready} initialSubject={detail.subject} initialQuery={detail.query} examCovered={scope.covered} showGeneral={showGeneral} onToggleGeneral={()=>setShowGeneral(!showGeneral)} onBack={()=>setDetail(null)} onBrowseAll={()=>setDetail({subject,query,showGeneral})}/> : detail.shelf === 'Practice' ? <StudyPracticeWorksheets items={items} allItems={allItems} ready={ready} initialSubject={detail.subject} initialQuery={detail.query} examCovered={scope.covered} showGeneral={showGeneral} onToggleGeneral={()=>setShowGeneral(!showGeneral)} onBack={()=>setDetail(null)} onBrowseAll={()=>setDetail({subject,query,showGeneral})}/> : <><TemplateButton className="ss-back" onClick={()=>setDetail(null)}><ArrowLeft size={16}/> Study overview</TemplateButton><StudyHub key={detail.shelf || 'all'} initialFilters={detail} embedded onBrowseAll={()=>setDetail({subject,query,showGeneral})}/></>}</div>:<div className="ss-content"><header className="ss-heading"><div><h1>Study</h1><p>Access your study materials and resources</p></div><label className="ss-search"><Search size={22}/><input aria-label="Search study materials" placeholder="Search study materials..." value={query} onChange={e=>setQuery(e.target.value)}/></label><TemplateButton className="ss-download" disabled title="Bulk download is not available"><Download size={17}/> Download All</TemplateButton></header>
  <div className="ss-subjects">{(['All',...subjects] as (SubjectName|'All')[]).map(s=><TemplateButton key={s} className={subject===s?'active':''} aria-pressed={subject===s} onClick={()=>setSubject(s)}>{s}</TemplateButton>)}</div>
  {!scope.covered && <div className="ss-scope">{showGeneral?`Showing general chapter resources, not ${currentExam}-specific material.`:`No bundled chapter resources for ${currentExam} yet.`} <TemplateButton onClick={()=>setShowGeneral(!showGeneral)}>{showGeneral?'Hide general material':'Show general material'}</TemplateButton><TemplateButton onClick={()=>triggerAIQuickPrompt(`Build a study guide for ${currentExam}.`)}>Ask AI</TemplateButton></div>}
  <section className="ss-resource-grid" aria-label="Study resources">{resources.map(r=>{const amount=amountFor(r);const Icon=r.icon;return <article className="ss-resource" key={r.name}><span className="ss-art" style={{color:r.color,background:`${r.color}18`}}><Icon size={43}/></span><div><h2>{r.name}</h2><p>{r.description}</p><div className="ss-resource-bottom"><span><FileText size={15}/>{amount===null?'Not available': loadingFor(r)?'Loading…':`${amount} ${r.kind==='ncert'?'books':'resources'}`}</span><TemplateButton disabled={r.kind==='unavailable'} onClick={()=>openResource(r)} aria-label={`Open ${r.name}`}>Open</TemplateButton></div></div></article>})}</section>
  <div className="ss-columns"><section className="ss-live"><h2>Live Video Lecture <span aria-hidden="true">●</span></h2><div className="ss-live-empty"><div><PlayCircle size={48}/></div><p><strong>No live lecture available</strong><span>Live lecture schedules are not available here.</span></p></div></section><section className="ss-quick"><h2>Quick Links</h2>{quick.map(({name,view,icon:Icon})=><TemplateButton key={view} onClick={()=>setCurrentView(view)}><Icon size={21}/><span>{name}</span><ChevronRight size={20}/></TemplateButton>)}</section></div>
  <section className="ss-recent"><div className="ss-recent-head"><h2>Recent Activity</h2>{sessions.length>4 && <TemplateButton onClick={()=>setShowAll(!showAll)}>{showAll?'Show less':'View All'}</TemplateButton>}</div>{sessions.length ? <div className="ss-activity-grid">{(showAll?sessions:sessions.slice(0,4)).map(s=><article key={s.id}><span className="ss-activity-icon"><Clock3 size={23}/></span><div><strong>{s.topic || s.subject || 'Study session'}</strong><span>{sessionLabel[s.source] || 'Study session'} · {s.minutes} min</span><small>{formatAppDateTime(s.startedAt)}</small></div></article>)}</div>:<p className="ss-empty">No study sessions recorded yet. Start a study session to see it here.</p>}</section>
  <TemplateButton className="ss-browse" onClick={()=>setDetail({subject,query,showGeneral})}>Explore all study materials <ChevronRight size={17}/></TemplateButton>
  </div>}</main></div>;
}

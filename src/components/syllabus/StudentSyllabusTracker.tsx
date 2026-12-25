import { MobileTopbar } from '../mobile/MobileTopbar';
import { TemplateButton } from '../ui/TemplateButton';
import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Atom, BarChart3, BookOpen, CalendarDays, Check, ChevronDown, Circle, Clock3, FlaskConical, Leaf, Menu, MessageCircle, Pi, Sparkles, Target, TrendingUp, Users } from 'lucide-react';
import { useApp, type AppView } from '../../context/AppContext';
import { StudentHistorySidebar } from '../history/StudentTestHistory';
import { FullSyllabus } from './FullSyllabus';
import { ChapterLinks } from '../study/ChapterLinks';
import { avatarSrc } from '../../lib/avatar';
import { requestPyqOpen } from '../../lib/studyHandoff';
import { formatAppDate } from '../../lib/appDate';
import { examMatches, normExamKey } from '../../lib/pyqExamMatch';
import { subjectsForExam } from '../../lib/subjectScope';
import { mergeChapterProgress } from '../../lib/syllabusProgress';
import { canSelectExam, isSchoolOnly } from '../../lib/trackRules';
import type { ExamType, SyllabusChapter } from '../../types';
import { MOBILE_NAV_SELECT_EVENT } from '../layout/MobileBottomNavigation';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobilePillStrip, MobileSelect, MobileKpiGrid, MobileBar, MobileRing, MOBILE_TONES, MobileTap } from '../mobile/MobileLayout';
import './StudentSyllabusTracker.css';

type Filter = 'All' | 'Completed' | 'In Progress' | 'Not Started' | 'Needs Revision';
const tones: Record<string, {color:string; icon:typeof Atom}> = {Physics:{color:'#a35bf4',icon:Atom},Chemistry:{color:'#14c6d4',icon:FlaskConical},Mathematics:{color:'#287fff',icon:Pi},Biology:{color:'#36c85a',icon:Leaf},Science:{color:'#14c6d4',icon:FlaskConical}};
/** The phone design's subject colours, as on the dashboard graph and the PYQ list. */
const phoneColor = (subject:string) => ({Physics:'#38bdf8',Chemistry:'#a855f7',Mathematics:'#00c9dc'} as Record<string,string>)[subject] || tone(subject).color;
const tone = (subject:string) => tones[subject] || {color:'#70aaff',icon:BookOpen};
const chapterKey = (ch:SyllabusChapter) => `${ch.standardClass}|${ch.subject}|${ch.name}`;
const topicStats = (chapters:SyllabusChapter[]) => { const total=chapters.reduce((n,c)=>n+c.topics.length,0); const done=chapters.reduce((n,c)=>n+c.topics.filter(t=>t.completed).length,0); return {total,done,percent:total ? Math.round(done/total*100) : null}; };
const lastStudy = (ch:SyllabusChapter) => ch.topics.map(t=>t.lastRevisedDate).filter((v):v is string=>Boolean(v) && Number.isFinite(Date.parse(v!))).sort((a,b)=>Date.parse(b)-Date.parse(a))[0];
function SubjectIcon({subject}:{subject:string}) {const {color,icon:Icon}=tone(subject);return <span className="sy-icon" style={{color,background:`${color}20`}}><Icon size={23}/></span>;}
function SummaryCard({subject, chapters, selected, onClick}:{subject:string;chapters:SyllabusChapter[];selected:boolean;onClick:()=>void}) { const stat=topicStats(chapters), completed=chapters.filter(ch=>ch.status==='Completed').length; const {color}=tone(subject); return <TemplateButton className={`sy-subject-card ${selected?'active':''}`} onClick={onClick} aria-pressed={selected}><SubjectIcon subject={subject}/><span className="sy-subject-name">{subject}</span><strong style={{color}}>{stat.percent === null ? '—' : `${stat.percent}%`}</strong><span className="sy-bar"><i style={{width:`${stat.percent || 0}%`,background:color}}/></span><small>{chapters.length ? `${completed} / ${chapters.length} chapters completed` : 'No chapters published yet'}</small></TemplateButton>; }
function AdditionalNav() { const {setCurrentView}=useApp(); const items: {label:string;view:AppView;icon:typeof Target;group?:string}[]=[{label:'Daily Goals & Targets',view:'daily-goals',icon:Target,group:'TOOLS & PERFORMANCE'},{label:'Analytics & Readiness',view:'analytics',icon:BarChart3},{label:'AI Tools',view:'ai-tools',icon:Sparkles},{label:'Friends',view:'friends',icon:Users,group:'COMMUNITY'},{label:'Study Groups',view:'study-groups',icon:Users},{label:'Discussion Forum',view:'forum',icon:MessageCircle}];return <>{items.map(({label,view,icon:Icon,group})=><React.Fragment key={view}>{group && <span className="sy-nav-group">{group}</span>}<TemplateButton onClick={()=>setCurrentView(view)}><Icon size={20}/>{label}</TemplateButton></React.Fragment>)}</>; }
export function StudentSyllabusTracker() {
  const {setCurrentView,currentUser,currentExam,setCurrentExam,availableExams,classes:classCatalog,syllabus,studentSyllabusRecords,toggleTopicCompletion,updateChapterStatus,setIsProfileModalOpen} = useApp();
  const [classFilter,setClassFilter]=useState(()=>{const n=parseInt(String(currentUser.standardClass || '').replace(/\D/g,''),10);return n>=1&&n<=12 ? `Class ${n}`:'All';});
  const [subject,setSubject]=useState('All'), [filter,setFilter]=useState<Filter>('All'), [expanded,setExpanded]=useState<string|null>(null), [menuOpen,setMenuOpen]=useState(false), [full,setFull]=useState(false);
  const isMobileViewport=useIsMobileViewport();
  useEffect(()=>{
    const onMobileNav=(event:Event)=>{
      const d=(event as CustomEvent<{view?:string|null;kind?:string}>).detail;
      setMenuOpen(false);
      if(d?.kind==='tab' && (d.view==='syllabus' || d.view==='pyq')) setFull(false);
    };
    window.addEventListener(MOBILE_NAV_SELECT_EVENT,onMobileNav);
    return ()=>window.removeEventListener(MOBILE_NAV_SELECT_EVENT,onMobileNav);
  },[]);
  useEffect(()=>{const n=parseInt(String(currentUser.standardClass || '').replace(/\D/g,''),10);if(n>=1&&n<=12)setClassFilter(`Class ${n}`);},[currentUser.standardClass]);
  const record = studentSyllabusRecords.find(r=>r.studentId===currentUser.id) || studentSyllabusRecords.find(r=>currentUser.schoolConnectId && r.schoolConnectId?.trim().toUpperCase()===currentUser.schoolConnectId.trim().toUpperCase());
  const own = useMemo(()=>new Map((record?.chapters || []).map(ch=>[chapterKey(ch),ch])),[record]);
  const classes = useMemo(()=>['All',...Array.from(new Set([...(classCatalog || []),...syllabus.map(ch=>ch.standardClass).filter(Boolean),...(currentUser.standardClass ? [currentUser.standardClass] : [])].filter(c=>c && c !== 'All'))).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}))],[classCatalog,syllabus,currentUser.standardClass]);
  const selectedClassNumber = classFilter === 'All' ? null : Number((classFilter.match(/\b(1[0-2]|[1-9])\b/) || [])[1]) || null;
  // A school-only learner, or a class 1–8 scope, must never inherit a stale
  // entrance-exam selection. The selected class may differ from the profile.
  const schoolScope = isSchoolOnly(currentUser) || (selectedClassNumber !== null && selectedClassNumber <= 8);
  const scopeExam = schoolScope ? 'Boards' : currentExam;
  const knownExam = ['jeemain','jeeadvance','neetug','wbjee'].includes(normExamKey(scopeExam));
  const coreSubjects = !schoolScope && knownExam && (selectedClassNumber === null || selectedClassNumber >= 11) ? subjectsForExam(scopeExam) : null;
  const expectedSubjects = selectedClassNumber !== null && selectedClassNumber >= 6 && selectedClassNumber <= 10
    ? ['Science', 'Mathematics']
    : coreSubjects || [];
  const scoped = useMemo(()=>syllabus.filter(ch=>{
    const tags=[...(ch.exams||[]),...(ch.targetExam?[ch.targetExam]:[])].filter(Boolean);
    if(tags.length && !tags.some(t=>examMatches(t,scopeExam)))return false;
    if(classFilter!=='All'){const a=parseInt(String(ch.standardClass||'').replace(/\D/g,''),10),b=parseInt(classFilter.replace(/\D/g,''),10);if(Number.isFinite(a)&&Number.isFinite(b)?a!==b:Boolean(ch.standardClass && ch.standardClass.toLowerCase().replace(/\s+/g,'')!==classFilter.toLowerCase().replace(/\s+/g,'')))return false;}
    // Some old shared/demo chapters are tagged for every exam; do not let a
    // Biology chapter change JEE to PCMB or Mathematics change NEET to PCMB.
    if(coreSubjects && ['Physics','Chemistry','Mathematics','Biology'].includes(ch.subject) && !coreSubjects.includes(ch.subject)) return false;
    return true;
  }).map(ch=>{const progress=own.get(chapterKey(ch));return progress?mergeChapterProgress(ch,progress):ch;}),[syllabus,own,scopeExam,classFilter,coreSubjects?.join('|')]);
  const overall=topicStats(scoped); const subjectNames=Array.from(new Set([...expectedSubjects,...scoped.map(ch=>ch.subject)])); const order=['Science','Physics','Chemistry','Mathematics','Biology']; subjectNames.sort((a,b)=>{const x=order.indexOf(a),y=order.indexOf(b);return (x<0?99:x)-(y<0?99:y)||a.localeCompare(b)});
  useEffect(()=>{setExpanded(null); setSubject('All');},[classFilter,scopeExam]);
  const displayed=scoped.filter(ch=>(subject==='All'||ch.subject===subject)&&(filter==='All'||ch.status===filter));
  const avatar=avatarSrc(currentUser.avatar); const extras = <AdditionalNav/>;
  return <>{isMobileViewport && <MobileShell tone="student">
      <MobileTopbar title="Syllabus Tracker" backHome />
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-xs font-bold">Track Chapter-wise Progress</h2>
          <p className={`truncate sc-text-11 ${MOBILE_TONES.student.muted}`}>{[classFilter==='All'?'All classes':classFilter,schoolScope?'':currentExam].filter(Boolean).join(' · ')}</p>
        </div>
        <MobileButton tone="student" variant="soft" className="shrink-0" ariaLabel="View Full Syllabus" onClick={()=>setFull(true)}>Full Syllabus</MobileButton>
      </div>
      <MobileCard tone="student">
        <div className="flex items-center gap-3.5">
          <MobileRing tone="student" percent={overall.percent} size={56} label={`Syllabus ${overall.percent===null?'not available':`${overall.percent}% complete`}`} />
          <div className="min-w-0">
            <div className="text-sm font-bold">Overall Progress</div>
            <div className={`sc-text-11 ${MOBILE_TONES.student.muted}`}>{overall.total ? `You've completed ${overall.done} of ${overall.total} topics` : 'No topics available for this scope yet'}</div>
          </div>
        </div>
      </MobileCard>
      <MobileKpiGrid cols={3}>
        {subjectNames.map(name=>{const stat=topicStats(scoped.filter(ch=>ch.subject===name));const {icon:SubjectIcon}=tone(name),color=phoneColor(name);return (
          <MobileButton variant="ghost" key={name} aria-pressed={subject===name} onClick={()=>setSubject(subject===name?'All':name)} className={`!block !h-auto min-w-0 !rounded-2xl !p-2.5 text-left ${subject===name?'!border-sky-500/70':''}`}>
            <span className="flex items-center justify-between">
              <SubjectIcon size={16} style={{color}} aria-hidden="true" />
              <span className="font-mono sc-text-11 font-bold" style={{color}}>{stat.percent===null?'—':`${stat.percent}%`}</span>
            </span>
            <span className={`mt-1.5 block truncate sc-text-11 font-semibold ${MOBILE_TONES.student.text}`}>{name}</span>
            <MobileBar className="mt-1.5" percent={stat.percent} color={color} />
          </MobileButton>
        );})}
      </MobileKpiGrid>
      <div className="grid grid-cols-2 gap-2">
        <MobileSelect aria-label="Class scope" value={classFilter} onChange={e=>{setClassFilter(e.target.value);setSubject('All')}}>
          {classes.map(c=><option key={c} value={c}>{c==='All'?'All classes':c}</option>)}
        </MobileSelect>
        {!schoolScope && canSelectExam(currentUser.standardClass) && <MobileSelect aria-label="Target Exam" value={currentExam} onChange={e=>{setCurrentExam(e.target.value as ExamType);setSubject('All')}}>
          {(availableExams.includes(currentExam)?availableExams:[currentExam,...availableExams]).map(ex=><option key={ex} value={ex}>{ex}</option>)}
        </MobileSelect>}
      </div>
      <MobilePillStrip items={(['All','Completed','In Progress','Not Started','Needs Revision'] as Filter[]).map(f=>({id:f,label:f,active:filter===f}))} onSelect={id=>setFilter(id as Filter)} />
      {!displayed.length && <MobileCard tone="student"><p className={`text-center text-xs ${MOBILE_TONES.student.muted}`}>{!syllabus.length?'No syllabus has been published yet.':'No chapters match the selected class, exam or filters.'}</p></MobileCard>}
      {displayed.map(ch=>{const stat=topicStats([ch]),color=phoneColor(ch.subject),date=lastStudy(ch),open=expanded===ch.id;return (
        <MobileCard key={ch.id} tone="student" className="p-3">
          <MobileButton variant="ghost" type="button" onClick={()=>setExpanded(open?null:ch.id)} aria-expanded={open} className={`!flex !h-auto w-full !justify-between !gap-2 !rounded-none !border-0 !bg-transparent !p-0 text-left !font-normal ${MOBILE_TONES.student.text}`}>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="sc-text-10 font-bold" style={{color}}>{ch.subject}</span>
                <span className={`sc-text-10 rounded-full px-2 py-0.5 ${ch.status==='Completed'?'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400':ch.status==='Needs Revision'?'bg-amber-500/15 text-amber-600 dark:text-amber-400':'bg-blue-500/15 text-blue-600 dark:text-blue-400'}`}>{ch.status}</span>
              </div>
              <div className="mt-0.5 truncate text-sm font-bold">{ch.name}</div>
              <div className={`sc-text-10 mt-0.5 ${MOBILE_TONES.student.muted}`}>{stat.done}/{stat.total} topics · Last studied {date ? formatAppDate(date) : '—'}</div>
            </div>
            <div className="shrink-0 text-right">
              <div className="sc-text-11 font-mono font-bold" style={{color}}>{stat.percent===null?'—':`${stat.percent}%`}</div>
              <ChevronDown size={15} className={`ml-auto mt-1 transition-transform ${open?'rotate-180':''}`} />
            </div>
          </MobileButton>
          {open && <div className="mt-3 space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
            <div className="flex flex-wrap gap-1.5">
              {(['Not Started','In Progress','Completed','Needs Revision'] as const).map(st=>(
                <MobileButton variant="ghost" key={st} type="button" onClick={()=>updateChapterStatus(ch.id,st)} className={`rounded-full border px-2.5 py-1 sc-text-10 font-semibold ${ch.status===st?'border-blue-500/50 bg-blue-500/15 text-blue-600 dark:text-blue-400':'border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400'}`}>{st}</MobileButton>
              ))}
            </div>
            <div className="flex gap-3">
              <MobileTap onClick={()=>{requestPyqOpen({subject:ch.subject,chapter:ch.name});setCurrentView('pyq');}} className="sc-text-11 font-semibold text-sky-600 dark:text-sky-400">Open PYQs →</MobileTap>
              <MobileTap onClick={()=>setCurrentView('mind-map-flashcards')} className="sc-text-11 font-semibold text-purple-600 dark:text-purple-400">Flashcards →</MobileTap>
            </div>
            <div className="space-y-1.5">
              {ch.topics.length ? ch.topics.map(t=>(
                <MobileButton variant="ghost" key={t.id} type="button" role="checkbox" aria-checked={t.completed} onClick={()=>toggleTopicCompletion(ch.id,t.id)} className="flex w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-2 text-left dark:border-slate-800 dark:bg-[#0f172a]/60">
                  <span className={`grid h-4 w-4 shrink-0 place-items-center rounded border ${t.completed?'border-emerald-500 bg-emerald-500 text-white':'border-slate-400'}`}>{t.completed?<Check size={11}/>:null}</span>
                  <span className={`sc-text-11 ${t.completed?'text-slate-400 line-through':''}`}>{t.name}</span>
                </MobileButton>
              )) : <p className={`sc-text-11 ${MOBILE_TONES.student.muted}`}>No micro-topics published for this chapter.</p>}
            </div>
          </div>}
        </MobileCard>
      );})}
    </MobileShell>}<DesktopShell className="h-full"><div className="th-page sy-page">{menuOpen && <TemplateButton className="th-backdrop" aria-label="Close navigation" onClick={()=>setMenuOpen(false)}/>}<StudentHistorySidebar active="syllabus" menuOpen={menuOpen} close={()=>setMenuOpen(false)} header={<TemplateButton className="sy-profile" onClick={()=>setIsProfileModalOpen(true)} aria-label="Open profile">{avatar?<img src={avatar} alt=""/>:<span className="sy-avatar">{(currentUser.name||'S').slice(0,1).toUpperCase()}</span>}<span><strong>{currentUser.name || 'Student'}</strong><em>Student</em><small>{currentUser.schoolConnectId || ''}</small></span></TemplateButton>} extraNavigation={extras} footer={<span/>}/>
    <main className="sy-workspace"><TemplateButton className="sy-menu" onClick={()=>setMenuOpen(true)} aria-label="Open navigation"><Menu size={23}/></TemplateButton>{full ? <div className="sy-full"><TemplateButton className="sy-back" onClick={()=>setFull(false)}><ArrowLeft size={16}/> Syllabus overview</TemplateButton><FullSyllabus chapters={scoped} classes={classes} classFilter={classFilter} setClassFilter={setClassFilter} subjects={subjectNames} exam={scopeExam} exams={availableExams} showExam={!schoolScope && canSelectExam(currentUser.standardClass)} onExamChange={setCurrentExam}/></div> : <div className="sy-content"><header className="sy-heading"><div><h1>Syllabus Tracker</h1><p>Track your chapter-wise progress across all subjects</p></div><div className="sy-scope"><label>Class <select aria-label="Class scope" value={classFilter} onChange={e=>{setClassFilter(e.target.value);setSubject('All')}}>{classes.map(c=><option key={c} value={c}>{c==='All'?'All classes':c}</option>)}</select></label>{!schoolScope && canSelectExam(currentUser.standardClass) && <label>Exam <select aria-label="Target Exam" value={currentExam} onChange={e=>{setCurrentExam(e.target.value as ExamType);setSubject('All')}}>{(availableExams.includes(currentExam)?availableExams:[currentExam,...availableExams]).map(ex=><option key={ex} value={ex}>{ex}</option>)}</select></label>}{schoolScope && <span className="sy-school-scope">School syllabus</span>}</div></header>
      <section className="sy-summary" aria-label="Syllabus progress"><div className="sy-overall"><div className="sy-ring" style={{background:`conic-gradient(#1cccf3 ${(overall.percent || 0)*3.6}deg,#102e46 0deg)`}}><strong>{overall.percent === null ? '—' : `${overall.percent}%`}</strong></div><div><h2>Overall Progress</h2><p>{overall.total ? `You've completed ${overall.done} of ${overall.total} topics` : 'No topics available for this scope yet'}</p><span><TrendingUp size={16}/> Keep going! You're doing great.</span></div></div><div className="sy-subjects">{subjectNames.map(name=><SummaryCard key={name} subject={name} chapters={scoped.filter(ch=>ch.subject===name)} selected={subject===name} onClick={()=>setSubject(subject===name?'All':name)}/>)}</div></section>
      <div className="sy-filters"><div className="sy-filter-buttons">{(['All','Completed','In Progress','Not Started','Needs Revision'] as Filter[]).map(f=><TemplateButton key={f} className={filter===f?'active':''} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{f==='Completed'?<Check size={16}/>:f==='In Progress'?<Clock3 size={16}/>:f==='Not Started'?<Circle size={16}/>:null}{f}</TemplateButton>)}</div>{subject!=='All' && <TemplateButton className="sy-subject-reset" onClick={()=>setSubject('All')}>Subject: {subject} ×</TemplateButton>}<TemplateButton className="sy-full-button" onClick={()=>setFull(true)}><BookOpen size={17}/> View Full Syllabus</TemplateButton></div>
      <div className="sy-table-wrap overflow-x-auto"><table className="sy-table"><thead><tr><th>Chapter / Topic</th><th>Subject</th><th>Progress</th><th>Status</th><th>Last Studied</th></tr></thead><tbody>{displayed.map(ch=>{const stat=topicStats([ch]), color=tone(ch.subject).color, date=lastStudy(ch), open=expanded===ch.id;return <React.Fragment key={ch.id}><tr className="sy-row"><td><TemplateButton className="sy-chapter" onClick={()=>setExpanded(open?null:ch.id)} aria-expanded={open}><SubjectIcon subject={ch.subject}/><span><strong>{ch.name}</strong><small>{ch.standardClass || 'Chapter'} · {stat.done}/{stat.total} topics</small></span></TemplateButton></td><td><span className="sy-subject-badge" style={{color,borderColor:color}}>{ch.subject}</span></td><td><div className="sy-progress"><span>{stat.percent === null ? '—' : `${stat.percent}%`}</span><div className="sy-bar"><i style={{width:`${stat.percent || 0}%`,background:color}}/></div></div></td><td><span className={`sy-status ${ch.status.toLowerCase().replace(/\s+/g,'-')}`}>{ch.status === 'Completed'?<Check size={15}/>:ch.status === 'In Progress'?<Clock3 size={15}/>:<Circle size={15}/>} {ch.status}</span></td><td><div className="sy-date"><CalendarDays size={16}/>{date ? formatAppDate(date) : '—'}<TemplateButton onClick={()=>setExpanded(open?null:ch.id)} aria-label={`${open?'Close':'Open'} ${ch.name} details`} aria-expanded={open}><ChevronDown size={18}/></TemplateButton></div></td></tr>{open && <tr><td colSpan={5} className="sy-details"><div><strong>Chapter status</strong><div className="sy-status-controls">{(['Not Started','In Progress','Completed','Needs Revision'] as const).map(st=><TemplateButton key={st} aria-pressed={ch.status===st} onClick={()=>updateChapterStatus(ch.id,st)}>{st}</TemplateButton>)}</div></div><ChapterLinks subject={ch.subject} chapter={ch.name}/><div className="sy-topics"><strong>Micro-topics checklist</strong>{ch.topics.length ? ch.topics.map(t=><TemplateButton key={t.id} role="checkbox" aria-checked={t.completed} onClick={()=>toggleTopicCompletion(ch.id,t.id)}><span>{t.completed?<Check size={14}/>:null}</span>{t.name}{t.syllabusStatus && t.syllabusStatus!=='in' && <small>{t.syllabusStatus==='out'?'Out of syllabus':'Reduced'}</small>}</TemplateButton>):<p>No micro-topics published for this chapter.</p>}</div></td></tr>}</React.Fragment>})}</tbody></table>{!displayed.length && <div className="sy-empty">{!syllabus.length?'No syllabus has been published yet.': 'No chapters match the selected class, exam or filters.'}</div>}</div><p className="sy-footnote">Showing chapters and topics published for this scope; unpublished syllabus content is not included. Progress is based on completed micro-topics. Last studied reflects recorded revision dates.</p></div>}</main></div></DesktopShell></>;
}

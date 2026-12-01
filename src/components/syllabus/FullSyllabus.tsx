import { TemplateButton } from '../ui/TemplateButton';
import React, { useEffect, useState } from 'react';
import { BookOpen, ChevronDown, Flame, MessageSquare, Search, Sparkles } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { userFacingMessage } from '../../lib/userFacingError';
import { ChapterLinks } from '../study/ChapterLinks';
import type { ExamType, SyllabusChapter } from '../../types';
import './FullSyllabus.css';

type Props = {
  chapters: SyllabusChapter[];
  classes: string[];
  classFilter: string;
  setClassFilter: (value:string)=>void;
  subjects: string[];
  exam: string;
  exams: ExamType[];
  showExam: boolean;
  onExamChange: (value:ExamType)=>void;
};
const statuses = ['Not Started', 'In Progress', 'Completed', 'Needs Revision'] as const;

/** Student-only full syllabus; the overview supplies the same scoped personal progress. */
export function FullSyllabus({chapters, classes, classFilter, setClassFilter, subjects, exam, exams, showExam, onExamChange}:Props) {
  const {toggleTopicCompletion, updateChapterStatus, openChatWithTeacher, triggerAIQuickPrompt} = useApp();
  const [subject,setSubject] = useState('All');
  const [query,setQuery] = useState('');
  const [expanded,setExpanded] = useState<Record<string,boolean>>({});
  const [chatError,setChatError] = useState('');
  useEffect(()=>{setSubject('All');setExpanded({});setChatError('');},[classFilter,exam,showExam]);
  const words=query.trim().toLowerCase();
  const filtered=chapters.filter(ch=>(subject==='All'||ch.subject===subject)&&(!words||`${ch.name} ${ch.subject} ${ch.topics.map(t=>t.name).join(' ')}`.toLowerCase().includes(words)));
  const total=filtered.reduce((sum,ch)=>sum+ch.topics.length,0), completed=filtered.reduce((sum,ch)=>sum+ch.topics.filter(t=>t.completed).length,0);
  const percentage=total ? Math.round(completed/total*100) : null;
  const askFaculty = async (ch:SyllabusChapter) => {
    setChatError('');
    try { const result=await openChatWithTeacher(ch.subject,undefined,`Ma'am/Sir, I have a doubt in chapter ${ch.name}. Could you please guide me on the high-yield topics?`); if(!result.ok)setChatError(result.message); }
    catch(error) { setChatError(userFacingMessage(String((error as Error)?.message || error),'Could not open chat. Please try again.')); }
  };
  return <div className="full-syllabus student-nested">
    <header className="fs-hero"><div><span className="fs-eyebrow"><BookOpen size={15}/> YOUR LEARNING PLAN</span><h1>Full Syllabus</h1><p>Explore every chapter, track your topics and pick up where you left off.</p></div><div className="fs-hero-progress"><span>Topics completed</span><strong>{percentage === null ? '—' : `${percentage}%`}</strong><small>{completed} of {total} topics · current filters</small></div></header>
    <section className="fs-controls" aria-label="Syllabus filters"><div className="fs-controls-top"><div><h2>Explore chapters</h2><p>Choose your class and subject to find a chapter.</p></div><label className="fs-search"><Search size={18}/><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search chapters or topics" aria-label="Search chapters or topics"/></label></div><div className="fs-selectors"><label>Class <select value={classFilter} onChange={e=>setClassFilter(e.target.value)} aria-label="Full syllabus class scope">{classes.map(c=><option key={c} value={c}>{c==='All'?'All classes':c}</option>)}</select></label>{showExam ? <label>Exam <select value={exam} onChange={e=>onExamChange(e.target.value as ExamType)} aria-label="Full syllabus target exam">{(exams.includes(exam as ExamType)?exams:[exam as ExamType,...exams]).map(ex=><option key={ex} value={ex}>{ex}</option>)}</select></label> : <span className="fs-scope">School syllabus</span>}</div><div className="fs-subjects" aria-label="Filter by subject">{['All',...subjects].map(name=><TemplateButton type="button" key={name} aria-pressed={subject===name} onClick={()=>setSubject(name)}>{name==='All'?'All subjects':name}</TemplateButton>)}</div></section>
    <div className="fs-list-heading"><div><h2>Chapters <span>{filtered.length}</span></h2><p>Open a chapter to manage its topics and status.</p></div><span>{classFilter==='All'?'All classes':classFilter} · {showExam ? exam : 'School syllabus'}</span></div>
    {chatError && <p className="fs-error" role="alert">{chatError}</p>}
    {filtered.length ? <div className="fs-list">{filtered.map(ch=>{const done=ch.topics.filter(t=>t.completed).length, n=ch.topics.length, progress=n?Math.round(done/n*100):null, open=Boolean(expanded[ch.id]);return <article className={`fs-chapter ${open?'is-open':''}`} key={ch.id}>
      <TemplateButton type="button" className="fs-chapter-toggle" aria-label={`${open?'Collapse':'Expand'} ${ch.name}`} aria-expanded={open} onClick={()=>setExpanded(prev=>({...prev,[ch.id]:!prev[ch.id]}))}><span className="fs-icon"><BookOpen size={20}/></span><span className="fs-chapter-info"><span className="fs-tags"><span>{ch.subject}</span>{ch.standardClass && <span>{ch.standardClass}</span>}{ch.isHighYield && <span className="fs-high-yield"><Flame size={13}/> High yield</span>}</span><strong>{ch.name}</strong><small>{done} / {n} topics{ch.weightagePercent != null ? ` · ${ch.weightagePercent}% weightage` : ''}{ch.expectedQuestions != null ? ` · ${ch.expectedQuestions} questions` : ''}</small></span><span className="fs-chapter-progress"><strong>{progress===null?'—':`${progress}%`}</strong><span className="fs-track"><i style={{width:`${progress || 0}%`}}/></span></span><ChevronDown className="fs-chevron" size={19}/></TemplateButton>
      {open && <div className="fs-details"><div className="fs-detail-title">Chapter status <span>{ch.status}</span></div><div className="fs-statuses">{statuses.map(st=><TemplateButton type="button" key={st} aria-pressed={ch.status===st} onClick={()=>updateChapterStatus(ch.id,st)}>{st}</TemplateButton>)}</div><ChapterLinks subject={ch.subject} chapter={ch.name} className="fs-links"/><div className="fs-detail-title">Micro-topics <span>{done} of {n} completed</span></div>{n ? <div className="fs-topics">{ch.topics.map(t=><TemplateButton type="button" key={t.id} className="fs-topic" role="checkbox" aria-checked={t.completed} onClick={()=>toggleTopicCompletion(ch.id,t.id)}><span className="fs-check" aria-hidden="true">{t.completed?'✓':''}</span><span className="fs-topic-name">{t.name}</span><span className="fs-topic-meta">{t.syllabusStatus && t.syllabusStatus!=='in' && <small>{t.syllabusStatus==='out'?'Out of syllabus':'Reduced'}</small>}{t.difficulty && <small>{t.difficulty}</small>}{t.confidenceLevel && <small>{t.confidenceLevel}</small>}</span></TemplateButton>)}</div> : <p className="fs-empty-topics">No micro-topics published for this chapter.</p>}<div className="fs-actions"><TemplateButton type="button" onClick={()=>void askFaculty(ch)}><MessageSquare size={15}/> Ask faculty</TemplateButton><TemplateButton type="button" onClick={()=>triggerAIQuickPrompt(`Generate a 5-question diagnostic test on chapter: ${ch.name}`)}><Sparkles size={15}/> AI diagnostic</TemplateButton></div></div>}
    </article>})}</div> : <div className="fs-empty"><BookOpen size={27}/><strong>No chapters found</strong><p>{chapters.length?'Try another subject or search term.':'No chapters are published for this class and exam yet.'}</p>{(subject!=='All'||query) && <TemplateButton type="button" onClick={()=>{setSubject('All');setQuery('');}}>Clear filters</TemplateButton>}</div>}
  </div>;
}

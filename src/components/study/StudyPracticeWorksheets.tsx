import { TemplateButton } from '../ui/TemplateButton';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileInput, MobileSelect, MobilePillStrip, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Download, FileText, FlaskConical, Play, Search, Sigma, Sparkles, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { itemMatchesShelf } from '../../lib/libraryScope';
import { useEscapeClose } from '../../lib/useEscapeClose';
import { userFacingMessage } from '../../lib/userFacingError';
import { contentUrlFor, loadOrders, ownedItemIds } from '../../services/storeService';
import type { ResourceItem, SubjectName } from '../../types';
import './StudyRevisionNotes.css';
import './StudyPracticeWorksheets.css';

type Props = {
  items: ResourceItem[];
  allItems?: ResourceItem[];
  ready: boolean;
  initialSubject?: SubjectName | 'All';
  initialQuery?: string;
  examCovered: boolean;
  showGeneral: boolean;
  onToggleGeneral: () => void;
  onBrowseAll: () => void;
  onBack: () => void;
};

export function StudyPracticeWorksheets({items, allItems = items, ready, initialSubject = 'All', initialQuery = '', examCovered, showGeneral, onToggleGeneral, onBrowseAll, onBack}: Props) {
  const {currentUser, currentExam, triggerAIQuickPrompt} = useApp();
  const [subject, setSubject] = useState<SubjectName | 'All'>(initialSubject);
  const [query, setQuery] = useState(initialQuery);
  const [mineOnly, setMineOnly] = useState(false);
  const [classFilter, setClassFilter] = useState('All');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const isMobileViewport = useIsMobileViewport();
  const [fileNote, setFileNote] = useState('');
  const closeRef = useRef<HTMLButtonElement>(null);
  const owned = useMemo(() => new Set(ownedItemIds(currentUser.purchasedItems, loadOrders(currentUser.id))), [currentUser.id, currentUser.purchasedItems]);
  const worksheets = useMemo(() => (mineOnly ? allItems : items).filter(item => itemMatchesShelf(item, 'Practice') && (!mineOnly || owned.has(item.id))), [items, allItems, mineOnly, owned]);
  const subjects = Array.from(new Set(worksheets.map(item => item.subject).filter((s): s is SubjectName => Boolean(s))));
  if (subject !== 'All' && !subjects.includes(subject)) subjects.push(subject);
  const classes = Array.from(new Set(worksheets.map(item => item.classLevel).filter((s): s is string => Boolean(s)))).sort();
  const classKey = classes.join('|');
  useEffect(() => { if (ready && classFilter !== 'All' && !classes.includes(classFilter)) setClassFilter('All'); }, [ready, classFilter, classKey]);
  const q = query.trim().toLowerCase();
  const visible = worksheets.filter(item => (subject === 'All' || item.subject === subject) && (classFilter === 'All' || !item.classLevel || item.classLevel === classFilter) && (!q || [item.title,item.subject,item.chapter,item.description,item.authorName,...(item.topics || []),...(item.sections || []).flatMap(s=>[s.heading,s.body,...(s.points || [])])].filter(Boolean).join(' ').toLowerCase().includes(q)));
  const selected = worksheets.find(item=>item.id === selectedId) || null;
  useEscapeClose(Boolean(selected), () => setSelectedId(null));
  useEffect(() => { if (ready && selectedId && !selected) setSelectedId(null); }, [ready, selectedId, selected]);
  useEffect(() => {
    if (!selected) return;
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => { if (previous?.isConnected) previous.focus(); };
  }, [Boolean(selected)]);
  const openFile = async (item: ResourceItem) => {
    setFileNote('');
    try {
      const url = await contentUrlFor(item);
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
      else setFileNote('This material does not have a file link yet.');
    } catch (error) { setFileNote(userFacingMessage(String((error as Error)?.message || error), 'Could not open the file. Please try again.')); }
  };
    return (<>
    {isMobileViewport && (
      <MobileShell tone="student">
        <div className="flex items-center gap-2">
          <MobileButton tone="student" variant="ghost" onClick={onBack}>Back</MobileButton>
          <MobileSectionTitle tone="student">Practice Worksheets</MobileSectionTitle>
        </div>
        <MobilePillStrip items={[{ id: 'All', label: 'All', active: subject === 'All' }, ...subjects.map((sub) => ({ id: sub, label: sub, active: subject === sub }))]} onSelect={(id) => setSubject(id as typeof subject)} />
        <MobileSelect aria-label="Class" value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
          {['All', '6', '7', '8', '9', '10', '11', '12'].map((c) => <option key={c} value={c}>{c === 'All' ? 'All classes' : `Class ${c}`}</option>)}
        </MobileSelect>
        <MobileButton tone="student" variant={mineOnly ? 'solid' : 'ghost'} onClick={() => setMineOnly(!mineOnly)}>Only mine{mineOnly ? ' ✓' : ''}</MobileButton>
        {!ready ? <p className="sc-text-11" role="status">Loading practice worksheets…</p> : visible.length === 0 ? (
          <MobileCard tone="student"><p className={`sc-text-11 ${MOBILE_TONES.student.muted}`}>Koi worksheet nahi mili.</p></MobileCard>
        ) : visible.map((item) => (
          <MobileRowCard key={item.id} tone="student" title={item.title} sub={`${item.subject || 'General'} · ${item.contentType}${item.classLevel ? ` · ${item.classLevel}` : ''}`} onClick={() => setSelectedId(item.id)} />
        ))}
        {selected && (
          <MobileCard tone="student" className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="sc-text-11 font-bold">{selected.subject || 'General'} · {selected.contentType}</p>
                <h2 className="text-sm font-bold">{selected.title}</h2>
                <p className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>{selected.authorName || 'School Connect'}{selected.chapter ? ` · ${selected.chapter}` : ''}</p>
              </div>
              <MobileButton tone="student" variant="ghost" onClick={() => setSelectedId(null)}>X</MobileButton>
            </div>
            {selected.description && <p className={`sc-text-11 ${MOBILE_TONES.student.muted}`}>{selected.description}</p>}
            <div className="flex flex-wrap gap-2">
              <MobileButton tone="student" variant="solid" onClick={() => void openFile(selected)}>Open file</MobileButton>
              <MobileButton tone="student" variant="ghost" onClick={() => { setSelectedId(null); triggerAIQuickPrompt(`Make me a practice worksheet based on: ${selected.title}`); }}>AI worksheet</MobileButton>
            </div>
            {fileNote && <p className="sc-text-11">{fileNote}</p>}
          </MobileCard>
        )}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    return <div className="study-notes study-worksheets" data-testid="study-practice-worksheets">
    <div className="study-notes-breadcrumb"><TemplateButton type="button" onClick={onBack}><ArrowLeft size={15}/> Study overview</TemplateButton><span>/</span> Practice Worksheets</div>
    <header className="worksheet-header"><div><h1>Practice Worksheets</h1><p>{ready ? `${worksheets.length} ${worksheets.length === 1 ? 'practice set or test resource' : 'practice sets and test resources'} available` : 'Loading practice materials…'}</p></div><div className="worksheet-header-controls"><label className="study-notes-search"><Search size={17}/><input aria-label="Search practice sets" placeholder="Search practice sets..." value={query} onChange={e=>setQuery(e.target.value)}/></label><TemplateButton className="worksheet-download" type="button" disabled title="Bulk download is not available"><Download size={16}/> Download All</TemplateButton></div></header>
    {!examCovered && <div className="study-notes-notice">{showGeneral ? `Showing general chapter resources, not ${currentExam}-specific material.` : `No bundled chapter resources for ${currentExam} yet.`} <TemplateButton type="button" onClick={onToggleGeneral}>{showGeneral ? 'Hide general material' : 'Show general material'}</TemplateButton></div>}
    <div className="study-notes-filters" aria-label="Practice worksheet subject filters">{(['All', ...subjects] as (SubjectName | 'All')[]).map(s=><TemplateButton type="button" key={s} aria-pressed={subject===s} onClick={()=>setSubject(s)}>{s}{s==='All' ? ` (${worksheets.length})` : ''}</TemplateButton>)}</div>
    <div className="study-notes-extra"><div className="study-notes-class"><label htmlFor="worksheet-class">Class</label><select id="worksheet-class" value={classFilter} onChange={e=>setClassFilter(e.target.value)}><option value="All">All classes</option>{classes.map(c=><option key={c} value={c}>{c}</option>)}</select></div><TemplateButton type="button" aria-pressed={mineOnly} onClick={()=>setMineOnly(!mineOnly)}>{mineOnly ? 'Show all materials' : 'My materials'}</TemplateButton><TemplateButton type="button" onClick={onBrowseAll}>Browse all materials</TemplateButton><span>{visible.length} shown</span></div>
    {!ready ? <div className="study-notes-empty" role="status">Loading practice worksheets…</div> : visible.length ? <section className="worksheet-grid" aria-label="Practice worksheets">{visible.map(item=>{const Icon=item.subject==='Chemistry'?FlaskConical:item.subject==='Mathematics'?Sigma:FileText;return <article className="worksheet-card" key={item.id}><div><div className="worksheet-card-top"><span className={`worksheet-icon ${item.subject?.toLowerCase() || 'general'}`}><Icon size={20}/></span><div><h2>{item.title}</h2><span className={`worksheet-subject ${item.subject?.toLowerCase() || 'general'}`}>{item.subject || 'General'}</span></div></div><p className="worksheet-meta"><FileText size={15}/>{item.contentType}{item.classLevel ? ` · ${item.classLevel}` : ''}</p>{item.chapter && <p className="worksheet-chapter">{item.chapter}</p>}<p className="worksheet-status">Progress not tracked for this material</p></div><TemplateButton type="button" className="worksheet-open" onClick={()=>{setSelectedId(item.id);setFileNote('')}}><Play size={14}/> Open material</TemplateButton></article>})}</section> : <div className="study-notes-empty">{worksheets.length === 0 ? (mineOnly ? 'No practice materials in My materials yet.' : 'No practice worksheets available yet.') : 'No practice worksheets match your search or filter.'}</div>}
    {selected && <div className="study-notes-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setSelectedId(null)}}><section className="study-notes-dialog" role="dialog" aria-modal="true" aria-labelledby="worksheet-dialog-title" onKeyDown={e=>{if(e.key!=='Tab')return;const nodes=Array.from(e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),[tabindex]:not([tabindex="-1"])'));if(!nodes.length)return;const first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey && document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey && document.activeElement===last){e.preventDefault();first.focus()}}}>
      <header className="study-notes-dialog-header"><div><h2 id="worksheet-dialog-title">{selected.title}</h2><div><span className={`worksheet-subject ${selected.subject?.toLowerCase() || 'general'}`}>{selected.subject || 'General'}</span><span>{selected.contentType}{selected.classLevel ? ` · ${selected.classLevel}` : ''}</span></div><p>{selected.authorName || 'School Connect'}{selected.chapter ? ` · ${selected.chapter}` : ''}</p></div><TemplateButton type="button" ref={closeRef} aria-label="Close material" onClick={()=>setSelectedId(null)}><X size={20}/></TemplateButton></header>
      <div className="study-notes-dialog-body" tabIndex={0} aria-label="Practice material content">{selected.description && <p>{selected.description}</p>}{(selected.sections || []).map((section,i)=><section key={`${section.heading}-${i}`}><h3>{section.heading}</h3>{section.body && <p>{section.body}</p>}{section.points?.length ? <ul>{section.points.map((point,j)=><li key={j}>{point}</li>)}</ul> : null}</section>)}{!selected.description && !selected.sections?.length && <p>No written content is available for this material.</p>}{fileNote && <p role="status">{fileNote}</p>}</div>
      <div className="study-notes-dialog-tools"><TemplateButton type="button" onClick={()=>{setSelectedId(null);triggerAIQuickPrompt(`Generate 5 challenging practice questions with full explanations based on: ${selected.title}`)}}><Sparkles size={15}/> Practice with AI</TemplateButton>{(selected.url || owned.has(selected.id)) && <TemplateButton type="button" onClick={()=>void openFile(selected)}>Open PDF / file ↗</TemplateButton>}</div>
      <footer className="study-notes-dialog-footer"><TemplateButton type="button" className="primary" onClick={()=>setSelectedId(null)}>Done</TemplateButton></footer>
    </section></div>}
  </div>
    </DesktopShell>
  </>);
}
